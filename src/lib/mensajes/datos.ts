import 'server-only'
import { randomBytes } from 'node:crypto'
import sharp from 'sharp'
import { and, eq, exists, isNull, lt, or, sql } from 'drizzle-orm'
import { db, esquema } from '@/lib/db'
import type { Adjunto, AutorMensaje, EstadoMensaje, PosteoCharla, RedMensajes, TipoCharla } from '@/lib/db/esquema'
import { borrarAjuste, guardarAjuste, guardarAjusteSiFalta, leerAjuste } from '@/lib/ajustes'
import { cifrar, descifrar } from '@/lib/ia/cifrado'
import { borrarMedia, CARPETA_PRIVADA, guardarMedia } from '@/lib/media'
import { cola, COLA_MENSAJES } from '@/lib/cola'
import { leerCuentas } from '@/lib/meta/conexion'
import { conDetalle, ErrorMeta } from '@/lib/meta/errores'
import {
  clienteMensajes, comentariosDe, conversaciones, infoPosteo, mensajesDe, perfil, PERMISOS_MENSAJES, posteosRecientes, suscribirPagina, type ClienteMensajes,
} from '@/lib/meta/mensajes'
import { comentarioDeApi, DIAS_IMPORTAR, fechaMeta, mensajeDeApi, resumenImportacion, vistaPrevia, type Evento, type EventoComentario, type IdsCuenta, type ResultadoImportacion } from './reglas'

// Centro de mensajes: lo que llega de Meta (avisos e importación) se guarda acá. Los archivos se bajan después, en la cola,
// porque los links de Meta se vencen; quedan en la carpeta privada (se ven con sesión).

const { contactos, charlas, mensajes } = esquema
export const CARPETA_MENSAJES = `${CARPETA_PRIVADA}/mensajes`
const MAX_ADJUNTO = 25 * 1024 * 1024

// ── Conexión: el secreto de la app (cifrado), el token de verificación de los avisos y el estado de la importación ──

export type Importacion = { estado: 'importando' | 'lista' | 'error'; detalle: string; cuantos: number; en: string }
export type ConexionMensajes = { verificacion: string; conectadoEn: string | null; importacion: Importacion | null }

export async function leerSecreto(): Promise<string | null> {
  const v = await leerAjuste('meta_secreto')
  return v ? descifrar(v, 'secreto-meta') : null
}
export const guardarSecreto = (s: string) => guardarAjuste('meta_secreto', cifrar(s, 'secreto-meta'))
export const borrarSecreto = () => borrarAjuste('meta_secreto')

/** Lo guardado de la conexión. El token de verificación se crea la primera vez (lo pide Meta al configurar los avisos). */
export async function conexionMensajes(): Promise<ConexionMensajes> {
  const leer = async () => { try { return JSON.parse((await leerAjuste('mensajes')) ?? 'null') as ConexionMensajes | null } catch { return null } }
  const guardada = await leer()
  if (guardada?.verificacion) return guardada
  await guardarAjusteSiFalta('mensajes', JSON.stringify({ verificacion: randomBytes(18).toString('base64url'), conectadoEn: null, importacion: null }))
  return (await leer())!
}

async function cambiarConexion(cambio: Partial<ConexionMensajes>) {
  await guardarAjuste('mensajes', JSON.stringify({ ...(await conexionMensajes()), ...cambio }))
}

// El último aviso de Meta con firma válida (para ver en Configuración que llegan). Se anota como mucho una vez por minuto.
let anotado = 0
export async function anotarAviso() {
  if (Date.now() - anotado < 60_000) return
  anotado = Date.now()
  await guardarAjuste('mensajes_aviso', new Date().toISOString())
}

/** Lo que muestra Configuración › Meta › Mensajes (y mira cada 2 s mientras se importa). */
export type EstadoMensajes = ConexionMensajes & { secreto: boolean; ultimoAviso: string | null; faltan: string[] | null }
export async function estadoMensajes(): Promise<EstadoMensajes> {
  const [conexion, secreto, aviso, cuentas] = await Promise.all([conexionMensajes(), leerAjuste('meta_secreto'), leerAjuste('mensajes_aviso'), leerCuentas()])
  const permisos = cuentas?.permisos
  return { ...conexion, secreto: !!secreto, ultimoAviso: aviso ?? null, faltan: permisos ? PERMISOS_MENSAJES.filter((x) => !permisos.includes(x)) : null }
}

export async function idsCuenta(): Promise<IdsCuenta | null> {
  const c = await leerCuentas()
  return c ? { pagina: c.paginaId, instagram: c.instagramId } : null
}

// ── Guardar lo que llega ──

type Nuevo = { charlaId: number; tipo: TipoCharla; externo: string | null; autor: AutorMensaje; texto: string; adjuntos: Adjunto[]; en: Date; de?: string | null; estado?: EstadoMensaje }

/**
 * Cómo cuenta lo que llega para los no leídos. `importadoHasta`: lo que trae la importación de antes de ese momento (cuando
 * se conectó) ya se vio en la app y no cuenta; lo de después pudo llegar acá antes que su aviso, y sí cuenta.
 */
type OpcionesSumar = { importadoHasta?: Date }

/**
 * Suma un mensaje a su charla (si ya estaba, no se repite: el mismo aviso puede llegar dos veces) y pone al día la charla:
 * lo último que se ve en la lista, la ventana de 24 h, los no leídos (lo que escribiste vos los pone en cero, salvo que la
 * persona haya escrito después: los avisos pueden llegar desordenados) y el archivo (si la persona escribe de nuevo, la
 * charla vuelve). Devuelve si era nuevo.
 */
export async function sumarMensaje(m: Nuevo, opciones: OpcionesSumar = {}): Promise<boolean> {
  const cliente = m.autor === 'cliente'
  const importado = !!opciones.importadoHasta && m.en < opciones.importadoHasta
  const fila = db.insert(mensajes).values({ charlaId: m.charlaId, externo: m.externo, autor: m.autor, texto: m.texto, adjuntos: m.adjuntos, de: m.de ?? null, estado: m.estado ?? 'visible', creadoEn: m.en })
  // Lo mandado desde la plataforma puede llegar antes como eco («app»): en ese caso queda como de la plataforma
  const nuevo = m.autor === 'plataforma'
    ? (await fila.onConflictDoUpdate({ target: [mensajes.charlaId, mensajes.externo], set: { autor: 'plataforma', adjuntos: sql`excluded.adjuntos` } }).returning({ nuevo: sql<boolean>`xmax = 0` }))[0]?.nuevo
    : (await fila.onConflictDoNothing().returning({ id: mensajes.id })).length > 0
  if (!nuevo) return false
  const en = m.en.toISOString()
  await db.update(charlas).set({
    ultimoTexto: sql`case when ${en}::timestamptz >= ${charlas.ultimoEn} then ${vistaPrevia(m.autor, m.texto, m.adjuntos)} else ${charlas.ultimoTexto} end`,
    ultimoEn: sql`greatest(${charlas.ultimoEn}, ${en}::timestamptz)`,
    ...(cliente && m.tipo === 'mensaje' ? { ultimoClienteEn: sql`greatest(coalesce(${charlas.ultimoClienteEn}, ${en}::timestamptz), ${en}::timestamptz)` } : {}),
    ...(importado ? {} : cliente
      ? { noLeidos: sql`${charlas.noLeidos} + 1`, archivada: false }
      : { noLeidos: sql`case when ${en}::timestamptz >= ${charlas.ultimoEn} then 0 else ${charlas.noLeidos} end` }),
    actualizadoEn: sql`now()`,
  }).where(eq(charlas.id, m.charlaId))
  return true
}

async function contactoDe(red: RedMensajes, persona: string, nombre?: string, usuario?: string | null): Promise<number> {
  const [c] = await db.insert(contactos).values({ red, externo: persona, nombre: nombre ?? '', usuario: usuario ?? null })
    .onConflictDoUpdate({
      target: [contactos.red, contactos.externo],
      set: { nombre: sql`coalesce(nullif(excluded.nombre, ''), ${contactos.nombre})`, usuario: sql`coalesce(excluded.usuario, ${contactos.usuario})` },
    })
    .returning({ id: contactos.id })
  return c.id
}

/** La charla de mensajes directos con una persona (la crea si es la primera vez). */
export async function charlaDeMensajes(red: RedMensajes, persona: string, nombre?: string, usuario?: string | null): Promise<number> {
  const contactoId = await contactoDe(red, persona, nombre, usuario)
  const [ch] = await db.insert(charlas).values({ red, tipo: 'mensaje', externo: persona, contactoId, ultimoEn: new Date(0) })
    .onConflictDoUpdate({ target: [charlas.red, charlas.tipo, charlas.externo], set: { contactoId } })
    .returning({ id: charlas.id })
  return ch.id
}

async function registrarComentario(e: EventoComentario, opciones: OpcionesSumar): Promise<boolean> {
  const [hilo] = await db.select({ id: charlas.id }).from(charlas).where(and(eq(charlas.red, e.red), eq(charlas.tipo, 'comentario'), eq(charlas.externo, e.hilo)))
  if (e.accion !== 'nuevo') {
    if (!hilo) return false
    const cambio = e.accion === 'editado' ? { texto: e.texto } : { estado: e.accion as EstadoMensaje }
    await db.update(mensajes).set(cambio).where(and(eq(mensajes.charlaId, hilo.id), eq(mensajes.externo, e.externo)))
    await db.update(charlas).set({ actualizadoEn: sql`now()` }).where(eq(charlas.id, hilo.id))
    return false
  }
  let charlaId = hilo?.id
  if (!charlaId) {
    // Un hilo nuevo lo abre la persona que comentó (lo que escribe la cuenta sola, sin nadie arriba, no es una charla)
    if (e.autor !== 'cliente') return false
    const contactoId = await contactoDe(e.red, e.persona, e.nombre, e.usuario)
    const [ch] = await db.insert(charlas).values({ red: e.red, tipo: 'comentario', externo: e.hilo, contactoId, posteo: { id: e.posteo }, ultimoEn: new Date(0) })
      .onConflictDoUpdate({ target: [charlas.red, charlas.tipo, charlas.externo], set: { actualizadoEn: sql`now()` } })
      .returning({ id: charlas.id })
    charlaId = ch.id
  }
  return sumarMensaje({
    charlaId, tipo: 'comentario', externo: e.externo, autor: e.autor, texto: e.texto, adjuntos: e.adjuntos, en: e.en,
    de: e.autor === 'cliente' ? (e.usuario || e.nombre || null) : null, estado: e.oculto ? 'oculto' : 'visible',
  }, opciones)
}

/** Guarda los eventos de un aviso (o de la importación). Devuelve cuántos mensajes nuevos quedaron. */
export async function registrarEventos(eventos: Evento[], opciones: OpcionesSumar = {}): Promise<number> {
  let nuevos = 0
  for (const e of eventos) {
    if (e.clase === 'comentario') {
      if (await registrarComentario(e, opciones)) nuevos++
      continue
    }
    if (e.borrado) {
      const [ch] = await db.select({ id: charlas.id }).from(charlas).where(and(eq(charlas.red, e.red), eq(charlas.tipo, 'mensaje'), eq(charlas.externo, e.persona)))
      if (!ch) continue
      await db.update(mensajes).set({ estado: 'borrado' }).where(and(eq(mensajes.charlaId, ch.id), eq(mensajes.externo, e.externo)))
      await db.update(charlas).set({ actualizadoEn: sql`now()` }).where(eq(charlas.id, ch.id))
      continue
    }
    const charlaId = await charlaDeMensajes(e.red, e.persona, e.nombre, e.usuario)
    if (await sumarMensaje({ charlaId, tipo: 'mensaje', externo: e.externo, autor: e.autor, texto: e.texto, adjuntos: e.adjuntos, en: e.en }, opciones)) nuevos++
  }
  return nuevos
}

// ── Completar en la cola: archivos, perfiles y posteos ──

const EXTENSION: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif',
  'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm',
  'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/aac': 'aac', 'audio/ogg': 'ogg', 'audio/wav': 'wav', 'audio/x-wav': 'wav',
  'application/pdf': 'pdf',
}

/** Un pedido que sigue las redirecciones de los servidores de Meta, pero solo a direcciones https (nunca a la red de adentro). */
async function pedirHttps(url: string): Promise<Response> {
  let destino = url
  for (let saltos = 0; saltos <= 5; saltos++) {
    if (!destino.startsWith('https://')) throw new Error('la dirección no es https')
    const res = await fetch(destino, { redirect: 'manual', signal: AbortSignal.timeout(60_000), cache: 'no-store' })
    const siguiente = res.status >= 300 && res.status < 400 ? res.headers.get('location') : null
    if (!siguiente) return res
    destino = new URL(siguiente, destino).href
  }
  throw new Error('demasiadas redirecciones')
}

/** Baja un archivo de Meta (sus links se vencen). `achicar`: foto cuadrada en JPEG (perfiles y posteos). */
async function bajar(url: string, sinExtension: string, achicar?: number): Promise<{ archivo: string; mime: string }> {
  let ultimo: unknown
  for (let intento = 0; intento < 2; intento++) {
    try {
      const res = await pedirHttps(url)
      if (!res.ok) throw new Error(`respondió ${res.status}`)
      if (Number(res.headers.get('content-length') || 0) > MAX_ADJUNTO) throw new Error('pesa más de 25 MB')
      const datos = Buffer.from(await res.arrayBuffer())
      if (datos.length > MAX_ADJUNTO) throw new Error('pesa más de 25 MB')
      const mime = (res.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase()
      if (achicar) {
        const archivo = `${sinExtension}.jpg`
        await guardarMedia(archivo, await sharp(datos).rotate().resize(achicar, achicar, { fit: 'cover' }).jpeg({ quality: 82 }).toBuffer())
        return { archivo, mime: 'image/jpeg' }
      }
      // Lo que no es de un tipo conocido se guarda como archivo para bajar (nunca se muestra como imagen ni se abre en el navegador)
      const conocido = !!EXTENSION[mime]
      const archivo = `${sinExtension}.${conocido ? EXTENSION[mime] : 'bin'}`
      await guardarMedia(archivo, datos)
      return { archivo, mime: conocido ? mime : 'application/octet-stream' }
    } catch (e) {
      ultimo = e
      if (e instanceof Error && /25 MB/.test(e.message)) break
    }
  }
  throw ultimo
}

async function completarAdjuntos() {
  for (;;) {
    const filas = await db.select({ id: mensajes.id, charlaId: mensajes.charlaId, adjuntos: mensajes.adjuntos }).from(mensajes)
      .where(sql`${mensajes.adjuntos} @? '$[*].url'`).limit(20)
    if (!filas.length) return
    for (const f of filas) {
      const adjuntos = await Promise.all(f.adjuntos.map(async (a, n): Promise<Adjunto> => {
        if (!a.url) return a
        const { url, ...resto } = a
        try {
          return { ...resto, ...(await bajar(url, `${CARPETA_MENSAJES}/${f.charlaId}/${f.id}-${n}`)) }
        } catch (e) {
          console.warn(`[mensajes] no se pudo bajar un adjunto del mensaje ${f.id}:`, e instanceof Error ? e.message : e)
          return { ...resto, falla: true }
        }
      }))
      await db.update(mensajes).set({ adjuntos }).where(eq(mensajes.id, f.id))
      await db.update(charlas).set({ actualizadoEn: sql`now()` }).where(eq(charlas.id, f.charlaId))
    }
  }
}

/** Nombre y foto de quien escribió por mensaje (y de nuevo cada 30 días si sigue escribiendo). */
async function completarPerfiles(c: ClienteMensajes) {
  const hace30 = new Date(Date.now() - 30 * 86400_000)
  for (;;) {
    const filas = await db.select({ id: contactos.id, red: contactos.red, externo: contactos.externo, foto: contactos.foto }).from(contactos)
      .where(and(
        or(isNull(contactos.perfilEn), lt(contactos.perfilEn, hace30)),
        exists(db.select({ x: sql`1` }).from(charlas).where(and(eq(charlas.contactoId, contactos.id), eq(charlas.tipo, 'mensaje'),
          or(isNull(contactos.perfilEn), sql`${charlas.ultimoClienteEn} > ${contactos.perfilEn}`)))),
      )).limit(20)
    if (!filas.length) return
    for (const f of filas) {
      try {
        const p = await perfil(c, f.red, f.externo)
        const foto = p.foto ? (await bajar(p.foto, `${CARPETA_MENSAJES}/perfiles/${f.red}-${f.id}-${Date.now().toString(36)}`, 160).catch(() => null))?.archivo : null
        await db.update(contactos).set({
          ...(p.nombre ? { nombre: p.nombre } : {}), ...(p.usuario ? { usuario: p.usuario } : {}), ...(foto ? { foto } : {}), perfilEn: new Date(),
        }).where(eq(contactos.id, f.id))
        if (foto && f.foto) await borrarMedia(f.foto)
        await db.update(charlas).set({ actualizadoEn: sql`now()` }).where(eq(charlas.contactoId, f.id))
      } catch (e) {
        console.warn(`[mensajes] no se pudo leer el perfil del contacto ${f.id}:`, e instanceof Error ? e.message : e)
        await db.update(contactos).set({ perfilEn: new Date() }).where(eq(contactos.id, f.id))
      }
    }
  }
}

/** El posteo de cada comentario (link, miniatura y texto), una vez por posteo. */
async function completarPosteos(c: ClienteMensajes) {
  for (;;) {
    const filas = await db.selectDistinct({ red: charlas.red, id: sql<string>`${charlas.posteo}->>'id'` }).from(charlas)
      .where(and(eq(charlas.tipo, 'comentario'), sql`${charlas.posteo}->>'listo' is null`)).limit(20)
    if (!filas.length) return
    for (const f of filas) {
      const delPosteo = and(eq(charlas.red, f.red), eq(charlas.tipo, 'comentario'), sql`${charlas.posteo}->>'id' = ${f.id}`)
      const [ya] = await db.select({ posteo: charlas.posteo }).from(charlas).where(and(delPosteo, sql`${charlas.posteo}->>'listo' is not null`)).limit(1)
      let posteo: PosteoCharla = ya?.posteo ?? { id: f.id, listo: true }
      if (!ya) {
        try {
          const info = await infoPosteo(c, f.red, f.id)
          const imagen = info.imagen ? (await bajar(info.imagen, `${CARPETA_MENSAJES}/posteos/${f.red}-${f.id.replace(/\W/g, '_')}`, 320).catch(() => null))?.archivo ?? null : null
          posteo = { id: f.id, enlace: info.enlace, imagen, texto: info.texto?.slice(0, 300) ?? null, listo: true }
        } catch (e) {
          console.warn(`[mensajes] no se pudo leer el posteo ${f.id}:`, e instanceof Error ? e.message : e)
        }
      }
      await db.update(charlas).set({ posteo, actualizadoEn: sql`now()` }).where(and(delPosteo, sql`${charlas.posteo}->>'listo' is null`))
    }
  }
}

/** Lo que falta de lo que llegó. Cada cosa se intenta una vez (un link vencido no se reintenta para siempre). */
export async function completarMensajes() {
  await completarAdjuntos()
  let c: ClienteMensajes
  try { c = await clienteMensajes() } catch { return } // sin Meta conectado, los perfiles y posteos esperan
  await completarPerfiles(c)
  await completarPosteos(c)
}

export async function pedirCompletar() {
  await (await cola()).send(COLA_MENSAJES, { tipo: 'completar' }, { singletonKey: 'completar' })
}

// ── Conectar e importar los últimos 30 días ──

/** «Conectar mensajes»: suscribe la página a los avisos y trae lo de los últimos 30 días (en la cola). */
export async function conectarMensajes() {
  const c = await clienteMensajes()
  await suscribirPagina(c)
  await cambiarConexion({ conectadoEn: new Date().toISOString(), importacion: { estado: 'importando', detalle: 'Empezando…', cuantos: 0, en: new Date().toISOString() } })
  await (await cola()).send(COLA_MENSAJES, { tipo: 'importar' }, { singletonKey: 'importar' })
}

export async function importarMensajes() {
  const avance = (estado: Importacion['estado'], detalle: string, cuantos: number) => cambiarConexion({ importacion: { estado, detalle, cuantos, en: new Date().toISOString() } })
  let cuantos = 0
  // Lo que Meta no deja leer no frena lo demás: una conversación o un posteo se cuenta; una parte entera (por ejemplo, los
  // mensajes de Instagram) se nombra con lo que dijo Meta. El token vencido sí corta todo.
  const resultado: ResultadoImportacion = { partes: 0, fallidas: [], fallas: 0, primerError: '' }
  const siNoEsToken = (e: unknown) => { if (e instanceof ErrorMeta && e.token) throw e }
  const probar = async (hacer: () => Promise<void>) => {
    try { await hacer() } catch (e) {
      siNoEsToken(e)
      resultado.fallas++
      resultado.primerError ||= conDetalle(e)
    }
  }
  const parte = async (nombre: string, hacer: () => Promise<void>) => {
    resultado.partes++
    await avance('importando', `${nombre}…`, cuantos)
    try { await hacer() } catch (e) {
      siNoEsToken(e)
      console.error(`[mensajes] falló la importación de ${nombre}:`, e)
      resultado.fallidas.push({ parte: nombre, error: conDetalle(e) })
    }
  }
  try {
    const c = await clienteMensajes()
    const ids: IdsCuenta = { pagina: c.cuentas.paginaId, instagram: c.cuentas.instagramId }
    const desde = new Date(Date.now() - DIAS_IMPORTAR * 86400_000)
    // Desde que se suscribió la página llegan los avisos: lo de después cuenta como sin leer aunque la importación lo traiga primero
    const { conectadoEn } = await conexionMensajes()
    const importadoHasta = conectadoEn ? new Date(conectadoEn) : new Date()
    const redes: RedMensajes[] = c.cuentas.instagramId ? ['instagram', 'facebook'] : ['facebook']
    for (const red of redes) {
      const nombreRed = red === 'instagram' ? 'Instagram' : 'Facebook'
      await parte(`Mensajes de ${nombreRed}`, async () => {
        for await (const conv of conversaciones(c, red)) {
          if (conv.updated_time && fechaMeta(conv.updated_time) < desde) break
          const persona = conv.participants?.data?.find((p) => p.id !== ids.pagina && p.id !== ids.instagram)
          if (!persona) continue
          const eventos: Evento[] = []
          // Si Meta corta a mitad de la charla, se guarda lo que ya trajo
          await probar(async () => {
            for await (const m of mensajesDe(c, conv.id)) {
              const e = mensajeDeApi(red, ids, persona.id, m)
              if (!e) continue
              if (e.en < desde) break
              eventos.push({ ...e, nombre: persona.name || persona.username || '', usuario: persona.username ?? null })
            }
          })
          cuantos += await registrarEventos(eventos.reverse(), { importadoHasta })
        }
      })
      await parte(`Comentarios de ${nombreRed}`, async () => {
        for await (const p of posteosRecientes(c, red, desde)) {
          await probar(async () => {
            for await (const k of comentariosDe(c, red, p.id)) {
              const arriba = comentarioDeApi(red, ids, p.id, k.arriba)
              if (!arriba) continue
              const respuestas = k.respuestas.map((r) => comentarioDeApi(red, ids, p.id, r, arriba.externo))
              cuantos += await registrarEventos([arriba, ...respuestas].filter((x): x is EventoComentario => !!x).sort((a, b) => +a.en - +b.en), { importadoHasta })
            }
          })
        }
      })
    }
    const fin = resumenImportacion(resultado)
    await avance(fin.estado, fin.detalle, cuantos)
  } catch (e) {
    console.error('[mensajes] falló la importación:', e)
    await avance('error', e instanceof Error ? conDetalle(e) : 'No se pudo importar.', cuantos)
  }
  await pedirCompletar()
}

/**
 * Al arrancar, antes de atender la cola: lo que quedó a medias (archivos sin bajar, una importación cortada por un reinicio).
 * Lo que el servidor anterior estaba haciendo quedó «activo» en la cola y, como es de a uno por tipo, frenaría lo nuevo
 * hasta vencer (30 min): se da por cortado y se pide de nuevo.
 */
export async function recuperarMensajes() {
  const boss = await cola()
  for (const key of ['completar', 'importar']) {
    const cortados = (await boss.findJobs(COLA_MENSAJES, { key, limit: 100_000 })).filter((j) => j.state === 'active').map((j) => j.id)
    if (cortados.length) await boss.fail(COLA_MENSAJES, cortados)
  }
  const conexion = await conexionMensajes()
  if (conexion.importacion?.estado === 'importando') await boss.send(COLA_MENSAJES, { tipo: 'importar' }, { singletonKey: 'importar' })
  await pedirCompletar()
}
