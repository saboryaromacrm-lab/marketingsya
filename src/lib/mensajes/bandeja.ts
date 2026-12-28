import 'server-only'
import { and, asc, desc, eq, gt, ilike, or, sql, type SQL } from 'drizzle-orm'
import { db, esquema } from '@/lib/db'
import type { Adjunto, AutorMensaje, EstadoMensaje, RedMensajes, TipoAdjunto, TipoCharla } from '@/lib/db/esquema'
import { leerAjuste } from '@/lib/ajustes'
import { leerCuentas } from '@/lib/meta/conexion'
import { urlMedia } from '@/lib/media'
import { CARPETA_MENSAJES } from './datos'
import { enlaceApp, limpiarGuardadas, POR_PAGINA, privadoPosible, quedaVentana, type ColorEtiqueta, type FiltrosBandeja, type Guardada } from './reglas'

// Lo que muestra la bandeja: la lista de charlas, la charla abierta y los contadores (para el menú y los avisos).

const { contactos, charlas, mensajes, etiquetas } = esquema
const EPOCA = new Date(0)

/** Lo recibido es privado (se ve con sesión); lo que mandaste, público (Meta lo tuvo que bajar). */
export function urlArchivo(relativa: string | null | undefined): string | null {
  if (!relativa) return null
  return relativa.startsWith(`${CARPETA_MENSAJES}/`) ? `/api/mensajes/archivo/${relativa.slice(CARPETA_MENSAJES.length + 1)}` : urlMedia(relativa)
}

export type Etiqueta = { id: number; nombre: string; color: ColorEtiqueta }
export const leerEtiquetas = async (): Promise<Etiqueta[]> =>
  (await db.select({ id: etiquetas.id, nombre: etiquetas.nombre, color: etiquetas.color }).from(etiquetas).orderBy(asc(etiquetas.orden), asc(etiquetas.id))) as Etiqueta[]

export async function leerGuardadas(): Promise<Guardada[]> {
  try { return limpiarGuardadas(JSON.parse((await leerAjuste('mensajes_guardadas')) ?? '[]')) } catch { return [] }
}

export type FilaCharla = { id: number; red: RedMensajes; tipo: TipoCharla; nombre: string; usuario: string | null; foto: string | null; texto: string; en: Date; noLeidos: number; etiquetas: number[]; posteo: string | null }

function condiciones(f: FiltrosBandeja): SQL[] {
  const w: SQL[] = [gt(charlas.ultimoEn, EPOCA), eq(charlas.archivada, f.ver === 'archivo')]
  // La charla abierta sigue en «No leídos» mientras está abierta (al abrirla queda leída)
  if (f.ver === 'sinleer') w.push(f.c ? or(gt(charlas.noLeidos, 0), eq(charlas.id, f.c))! : gt(charlas.noLeidos, 0))
  if (f.ver === 'mensajes') w.push(eq(charlas.tipo, 'mensaje'))
  if (f.ver === 'comentarios') w.push(eq(charlas.tipo, 'comentario'))
  if (f.red) w.push(eq(charlas.red, f.red))
  if (f.etiqueta) w.push(sql`${f.etiqueta} = any(${contactos.etiquetas})`)
  if (f.q) {
    const patron = `%${f.q.replace(/[\\%_]/g, (x) => `\\${x}`)}%`
    w.push(or(ilike(contactos.nombre, patron), ilike(contactos.usuario, patron), sql`exists (select 1 from ${mensajes} where ${mensajes.charlaId} = ${charlas.id} and ${mensajes.texto} ilike ${patron})`)!)
  }
  return w
}

/** Las charlas de la vista, de la más nueva a la más vieja (de a 50, «Ver más» suma otras 50). */
export async function listarCharlas(f: FiltrosBandeja): Promise<{ filas: FilaCharla[]; hayMas: boolean }> {
  const tope = POR_PAGINA * f.mas
  const filas = await db.select({
    id: charlas.id, red: charlas.red, tipo: charlas.tipo, nombre: contactos.nombre, usuario: contactos.usuario, foto: contactos.foto,
    texto: charlas.ultimoTexto, en: charlas.ultimoEn, noLeidos: charlas.noLeidos, etiquetas: contactos.etiquetas, posteo: sql<string | null>`${charlas.posteo}->>'imagen'`,
  }).from(charlas).innerJoin(contactos, eq(contactos.id, charlas.contactoId)).where(and(...condiciones(f))).orderBy(desc(charlas.ultimoEn), desc(charlas.id)).limit(tope + 1)
  return { filas: filas.slice(0, tope).map((x) => ({ ...x, foto: urlArchivo(x.foto), posteo: urlArchivo(x.posteo) })), hayMas: filas.length > tope }
}

export type EstadoBandeja = { firma: string; sinLeer: number; mensajes: number; ultima: { id: number; nombre: string; texto: string } | null }

/**
 * Cuántas charlas tienen algo sin leer (el número del menú), cuántos mensajes (si sube, llegó algo: suena y avisa, aunque
 * sea en una charla que ya estaba sin leer) y la firma para saber si cambió algo.
 */
export async function estadoBandeja(): Promise<EstadoBandeja> {
  const [e] = await db.select({
    cambio: sql<string>`coalesce(max(${charlas.actualizadoEn})::text, '')`,
    sinLeer: sql<number>`(count(*) filter (where ${charlas.noLeidos} > 0))::int`,
    total: sql<number>`coalesce(sum(${charlas.noLeidos}), 0)::int`,
  }).from(charlas)
  const [ultima] = e.sinLeer ? await db.select({ id: charlas.id, nombre: sql<string>`coalesce(nullif(${contactos.nombre}, ''), ${contactos.usuario}, '')`, texto: charlas.ultimoTexto })
    .from(charlas).innerJoin(contactos, eq(contactos.id, charlas.contactoId)).where(gt(charlas.noLeidos, 0)).orderBy(desc(charlas.ultimoEn)).limit(1) : []
  return { firma: `${e.cambio}|${e.total}`, sinLeer: e.sinLeer, mensajes: e.total, ultima: ultima ?? null }
}

export type AdjuntoVista = { tipo: TipoAdjunto; src: string | null; mime: string | null; titulo: string | null; detalle: string | null; enlace: string | null; falla: boolean; pendiente: boolean }
export type MensajeVista = { id: number; autor: AutorMensaje; texto: string; adjuntos: AdjuntoVista[]; de: string | null; estado: EstadoMensaje; en: Date }
export type CharlaVista = {
  id: number; red: RedMensajes; tipo: TipoCharla; archivada: boolean
  contacto: { id: number; nombre: string; usuario: string | null; foto: string | null; etiquetas: number[]; nota: string; perfil: string | null }
  posteo: { enlace: string | null; imagen: string | null; texto: string | null } | null
  mensajes: MensajeVista[]; hayAnteriores: boolean
  queda: number // ms para contestar por mensaje directo (0: se cerró la ventana)
  privado: { posible: boolean; enviadoEn: Date | null } | null // solo comentarios
  enlaceApp: string
}

const vistaAdjunto = (a: Adjunto): AdjuntoVista => ({
  tipo: a.tipo, src: urlArchivo(a.archivo), mime: a.mime ?? null, titulo: a.titulo ?? null, detalle: a.detalle ?? null, enlace: a.enlace ?? null, falla: !!a.falla, pendiente: !!a.url,
})

const MAX_MENSAJES = 300

/** La charla abierta (los últimos 300 mensajes). Abrirla la marca como leída. */
export async function abrirCharla(id: number): Promise<CharlaVista | null> {
  const [ch] = await db.select({
    id: charlas.id, red: charlas.red, tipo: charlas.tipo, archivada: charlas.archivada, posteo: charlas.posteo, ultimoClienteEn: charlas.ultimoClienteEn,
    privadoEn: charlas.privadoEn, noLeidos: charlas.noLeidos,
    cId: contactos.id, nombre: contactos.nombre, usuario: contactos.usuario, foto: contactos.foto, etiquetas: contactos.etiquetas, nota: contactos.nota,
  }).from(charlas).innerJoin(contactos, eq(contactos.id, charlas.contactoId)).where(eq(charlas.id, id))
  if (!ch) return null
  if (ch.noLeidos) await db.update(charlas).set({ noLeidos: 0 }).where(eq(charlas.id, id))
  const filas = (await db.select({ id: mensajes.id, autor: mensajes.autor, texto: mensajes.texto, adjuntos: mensajes.adjuntos, de: mensajes.de, estado: mensajes.estado, en: mensajes.creadoEn })
    .from(mensajes).where(eq(mensajes.charlaId, id)).orderBy(desc(mensajes.creadoEn), desc(mensajes.id)).limit(MAX_MENSAJES + 1))
  const lista = filas.slice(0, MAX_MENSAJES).reverse().map((m) => ({ ...m, adjuntos: m.adjuntos.map(vistaAdjunto) }))
  const primero = lista.find((m) => m.autor === 'cliente')
  const cuentas = await leerCuentas()
  return {
    id: ch.id, red: ch.red, tipo: ch.tipo, archivada: ch.archivada,
    contacto: {
      id: ch.cId, nombre: ch.nombre, usuario: ch.usuario, foto: urlArchivo(ch.foto), etiquetas: ch.etiquetas, nota: ch.nota,
      perfil: ch.red === 'instagram' && ch.usuario ? `https://www.instagram.com/${encodeURIComponent(ch.usuario)}/` : null,
    },
    posteo: ch.posteo ? { enlace: ch.posteo.enlace ?? null, imagen: urlArchivo(ch.posteo.imagen), texto: ch.posteo.texto ?? null } : null,
    mensajes: lista, hayAnteriores: filas.length > MAX_MENSAJES,
    queda: ch.tipo === 'mensaje' ? quedaVentana(ch.ultimoClienteEn) : 0,
    privado: ch.tipo === 'comentario' ? { posible: !!primero && privadoPosible(primero.en, ch.privadoEn), enviadoEn: ch.privadoEn } : null,
    enlaceApp: enlaceApp(ch.red, ch.usuario, cuentas?.paginaId ?? null),
  }
}
