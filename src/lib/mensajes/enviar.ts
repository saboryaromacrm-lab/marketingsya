import 'server-only'
import { randomBytes } from 'node:crypto'
import sharp from 'sharp'
import { and, asc, eq, sql } from 'drizzle-orm'
import { db, esquema } from '@/lib/db'
import type { Adjunto } from '@/lib/db/esquema'
import { leerConfig } from '@/lib/configuracion'
import { fotoEfectiva } from '@/lib/catalogo/fotos-propias'
import { detalleBase, pesosPromo } from '@/lib/promos/calculo'
import { rutaProducto } from '@/lib/enlaces/reglas'
import { borrarMedia, guardarMedia, urlMedia } from '@/lib/media'
import { ErrorMeta } from '@/lib/meta/errores'
import { ErrorIA } from '@/lib/ia/claude'
import { borrarComentario, clienteMensajes, enviarMensaje, ocultarComentario, responderComentario, type MensajeSaliente } from '@/lib/meta/mensajes'
import { charlaDeMensajes, sumarMensaje } from './datos'
import { MAX_COMENTARIO, MAX_TEXTO, privadoPosible, quedaVentana } from './reglas'

// Contestar desde el centro de mensajes: por mensaje directo (texto, foto o tarjeta de producto) y los comentarios
// (en público, por privado, ocultar y borrar). Lo que sale queda en la charla como «plataforma».

const { charlas, contactos, mensajes, productos } = esquema

export class ErrorMensaje extends Error {}

async function charla(id: number) {
  const [c] = await db.select({ id: charlas.id, red: charlas.red, tipo: charlas.tipo, externo: charlas.externo, ultimoClienteEn: charlas.ultimoClienteEn, privadoEn: charlas.privadoEn, contactoId: charlas.contactoId })
    .from(charlas).where(eq(charlas.id, id))
  if (!c) throw new ErrorMensaje('Esa charla ya no existe.')
  return c
}

/** La charla para un mensaje directo: solo dentro de las 24 h desde el último mensaje de la persona (regla de Meta). */
async function charlaParaMandar(id: number) {
  const c = await charla(id)
  if (c.tipo !== 'mensaje') throw new ErrorMensaje('Esto es un comentario: contestalo en público o por privado.')
  if (!quedaVentana(c.ultimoClienteEn)) throw new ErrorMensaje('Pasaron más de 24 h desde su último mensaje: Meta no deja contestar desde acá. Seguí la charla en la app.')
  return c
}

async function mandar(c: { id: number; externo: string }, mensaje: MensajeSaliente, guardado: { texto: string; adjuntos: Adjunto[] }) {
  const { mid } = await enviarMensaje(await clienteMensajes(), { id: c.externo }, mensaje)
  await sumarMensaje({ charlaId: c.id, tipo: 'mensaje', externo: mid, autor: 'plataforma', en: new Date(), ...guardado })
}

export async function enviarTexto(id: number, texto: string) {
  const t = texto.trim()
  if (!t) throw new ErrorMensaje('Escribí el mensaje.')
  if (t.length > MAX_TEXTO) throw new ErrorMensaje(`El mensaje es muy largo: Instagram deja hasta ${MAX_TEXTO} letras.`)
  await mandar(await charlaParaMandar(id), { text: t }, { texto: t, adjuntos: [] })
}

/** Una foto: se guarda en JPEG en la carpeta pública (Meta la tiene que poder bajar) y se manda. Si no sale, se borra. */
export async function enviarFoto(id: number, datos: Buffer) {
  const c = await charlaParaMandar(id)
  let jpeg: Buffer
  try {
    jpeg = await sharp(datos).rotate().resize(1600, 1600, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer()
  } catch {
    throw new ErrorMensaje('No se pudo abrir la foto. Probá con un JPG, PNG o WebP (las HEIC del iPhone no: compartila como JPG).')
  }
  const archivo = `mensajes/enviados/${id}-${Date.now().toString(36)}${randomBytes(3).toString('hex')}.jpg`
  await guardarMedia(archivo, jpeg)
  const { meta } = await leerConfig()
  try {
    await mandar(c, { attachment: { type: 'image', payload: { url: `${meta.urlPublica}${urlMedia(archivo)}`, is_reusable: false } } }, { texto: '', adjuntos: [{ tipo: 'imagen', archivo, mime: 'image/jpeg' }] })
  } catch (e) {
    await borrarMedia(archivo)
    throw e
  }
}

/** Un producto del catálogo como tarjeta: foto, nombre, precio de la lista de Configuración y «Ver en la tienda». */
export async function enviarProducto(id: number, productoId: number) {
  const ch = await charlaParaMandar(id)
  const [p] = await db.select({
    id: productos.id, nombre: sql<string>`coalesce(${productos.nombrePiezas}, ${productos.nombreSugerido})`, erpNombre: sql<string>`${productos.erp}->>'nombre'`,
    erp: productos.erp, tipo: productos.tipo, foto: fotoEfectiva, baja: productos.dadoDeBaja,
  }).from(productos).where(eq(productos.id, productoId))
  if (!p || p.baja) throw new ErrorMensaje('Ese producto ya no está en el catálogo.')
  const c = await leerConfig()
  const det = detalleBase(p.erp, p.tipo === 'granel', c.piezas.listaId)
  const precio = det ? `${pesosPromo(det.precio)} ${det.unidad}` : null
  // La dirección de la tienda se arma con el nombre del ERP (como la arma la tienda)
  const enlace = `https://${c.contacto.web}${rutaProducto({ id: p.id, nombre: p.erpNombre || p.nombre })}`
  const titulo = p.nombre.slice(0, 80)
  await mandar(ch, {
    attachment: { type: 'template', payload: { template_type: 'generic', elements: [{
      title: titulo,
      ...(precio ? { subtitle: precio } : {}),
      ...(p.foto ? { image_url: `${c.meta.urlPublica}${urlMedia(p.foto)}` } : {}),
      default_action: { type: 'web_url', url: enlace },
      buttons: [{ type: 'web_url', url: enlace, title: 'Ver en la tienda' }],
    }] } },
  }, { texto: '', adjuntos: [{ tipo: 'tarjeta', titulo, detalle: precio, enlace, archivo: p.foto }] })
}

/** Responde un comentario en público, en su hilo (Instagram no deja responder más abajo). */
export async function responderEnPublico(id: number, texto: string) {
  const c = await charla(id)
  const t = texto.trim()
  if (c.tipo !== 'comentario') throw new ErrorMensaje('Esto no es un comentario.')
  if (!t) throw new ErrorMensaje('Escribí la respuesta.')
  if (t.length > MAX_COMENTARIO) throw new ErrorMensaje(`La respuesta es muy larga: hasta ${MAX_COMENTARIO} letras.`)
  const externo = await responderComentario(await clienteMensajes(), c.red, c.externo, t)
  await sumarMensaje({ charlaId: c.id, tipo: 'comentario', externo, autor: 'plataforma', texto: t, adjuntos: [], en: new Date() })
}

/**
 * Responde un comentario por privado: una sola vez y dentro de los 7 días (regla de Meta). Si la persona contesta, sigue como
 * una charla de mensajes; el mensaje queda ahí.
 */
export async function responderPorPrivado(id: number, texto: string) {
  const c = await charla(id)
  const t = texto.trim()
  if (c.tipo !== 'comentario') throw new ErrorMensaje('Esto no es un comentario.')
  if (!t) throw new ErrorMensaje('Escribí el mensaje.')
  if (t.length > MAX_TEXTO) throw new ErrorMensaje(`El mensaje es muy largo: hasta ${MAX_TEXTO} letras.`)
  // El comentario de quien abrió el hilo (el de arriba; si no llegó, su primero)
  const [primero] = await db.select({ externo: mensajes.externo, en: mensajes.creadoEn }).from(mensajes)
    .where(and(eq(mensajes.charlaId, c.id), eq(mensajes.autor, 'cliente'))).orderBy(sql`${mensajes.externo} = ${c.externo} desc`, asc(mensajes.creadoEn)).limit(1)
  if (!primero?.externo) throw new ErrorMensaje('No está el comentario de la persona.')
  if (!privadoPosible(primero.en, c.privadoEn)) {
    throw new ErrorMensaje(c.privadoEn ? 'Ya le escribiste por privado por este comentario: Meta deja una sola vez.' : 'Pasaron más de 7 días del comentario: Meta ya no deja escribirle por privado.')
  }
  const { mid, persona } = await enviarMensaje(await clienteMensajes(), { comment_id: primero.externo }, { text: t })
  await db.update(charlas).set({ privadoEn: new Date(), actualizadoEn: sql`now()` }).where(eq(charlas.id, c.id))
  if (persona) {
    const [k] = await db.select({ nombre: contactos.nombre, usuario: contactos.usuario }).from(contactos).where(eq(contactos.id, c.contactoId))
    const dm = await charlaDeMensajes(c.red, persona, k?.nombre, k?.usuario)
    await sumarMensaje({ charlaId: dm, tipo: 'mensaje', externo: mid, autor: 'plataforma', texto: t, adjuntos: [], en: new Date() })
  }
}

async function comentario(id: number, mensajeId: number) {
  const c = await charla(id)
  const [m] = await db.select({ id: mensajes.id, externo: mensajes.externo, autor: mensajes.autor, estado: mensajes.estado }).from(mensajes).where(and(eq(mensajes.id, mensajeId), eq(mensajes.charlaId, id)))
  if (c.tipo !== 'comentario' || !m?.externo) throw new ErrorMensaje('Ese comentario ya no está.')
  return { c, m }
}

/** Oculta un comentario (solo lo ve quien lo escribió) o lo vuelve a mostrar. Los tuyos no se ocultan: se borran. */
export async function ocultar(id: number, mensajeId: number, ocultarlo: boolean) {
  const { c, m } = await comentario(id, mensajeId)
  if (m.autor !== 'cliente') throw new ErrorMensaje('Tus respuestas no se ocultan: si querés, borralas.')
  if (m.estado === 'borrado') throw new ErrorMensaje('Ese comentario ya se borró.')
  await ocultarComentario(await clienteMensajes(), c.red, m.externo!, ocultarlo)
  await db.update(mensajes).set({ estado: ocultarlo ? 'oculto' : 'visible' }).where(eq(mensajes.id, m.id))
}

/** Borra un comentario en Instagram o Facebook (queda en el registro como borrado). */
export async function borrar(id: number, mensajeId: number) {
  const { c, m } = await comentario(id, mensajeId)
  if (m.estado === 'borrado') return
  try {
    await borrarComentario(await clienteMensajes(), c.red, m.externo!)
  } catch (e) {
    // Si ya no existía en Meta (lo borró la persona), queda borrado igual
    if (!(e instanceof ErrorMeta) || !/does not exist|no existe|cannot be loaded/i.test(e.message)) throw e
  }
  await db.update(mensajes).set({ estado: 'borrado' }).where(eq(mensajes.id, m.id))
}

/** El error para la pantalla: los nuestros y los de Meta ya vienen en castellano; lo demás, uno general. */
export function textoDeError(e: unknown): string {
  if (e instanceof ErrorMensaje || e instanceof ErrorMeta || e instanceof ErrorIA) return e.message
  console.error('[mensajes]', e)
  return 'No se pudo. Probá de nuevo en un rato.'
}
