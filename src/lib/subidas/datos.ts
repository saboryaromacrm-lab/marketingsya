import 'server-only'
import { randomBytes } from 'node:crypto'
import { copyFile, link, mkdir, open, readFile, readdir, rename, rm, stat } from 'node:fs/promises'
import path from 'node:path'
import sharp, { type Metadata } from 'sharp'
import { and, asc, desc, eq, inArray, isNull, lt, max, notExists, sql } from 'drizzle-orm'
import { db, esquema } from '@/lib/db'
import type { AcomodoSubida, FormaSubida, TipoSubida } from '@/lib/db/esquema'
import { cola, COLA_RENDER } from '@/lib/cola'
import { estaApagando } from '@/lib/apagado'
import { borrarMedia, rutaSegura, urlMedia } from '@/lib/media'
import { esHeic as esHeicDatos } from '@/lib/catalogo/fotos'
import { hoyFormosa } from '@/lib/promos/fechas'
import { MENSAJE_DUDOSO } from '@/lib/publicaciones/reglas'
import { correrFfmpeg, cuadroJpeg, puedeCorregirTono, sondearVideo } from '@/lib/render/video-propio'
import { argumentosComprimir, PEDAZO } from '@/lib/video/propios/reglas'
import {
  AVISO_HEIC, bloqueoSubida, claseDe, esAcomodo, esForma, esTipo, estadoSubida, LADO_FOTO, MAX_DURACION, MIN_DURACION, problemaArchivo, segundoPortada, subidaCerrada, tituloInicial,
  type EstadoSubidaVista,
} from './reglas'

// Subidas propias: fotos y videos que no armó la plataforma. Se suben en pedazos (como «Mis videos»), las fotos se pasan
// a JPEG enseguida y los videos se comprimen a 1080p en la cola. Todo queda guardado para siempre (es el registro).

const { subidas, subidaArchivos, publicaciones, publicacionDestinos, exportaciones, videos } = esquema

const sufijo = () => randomBytes(6).toString('hex')
const CARPETA_TEMPORAL = 'tmp/propias'
const nombreLimpio = (n: string) => n.replace(/[\\/]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'archivo'

export type ArchivoVista = {
  id: number; orden: number; clase: 'foto' | 'video'; nombre: string; estado: string; avance: number; error: string | null
  tamano: number; recibido: number; ancho: number | null; alto: number | null; duracion: number | null; conAudio: boolean; peso: number | null
  acomodo: AcomodoSubida; url: string | null; miniatura: string | null; deMisVideos: boolean
}
export type DestinoVista = { red: string; ubicacion: string; estado: string; error: string | null; enlace: string | null; placas: number[]; publicadoEn: string | null }
export type PublicacionVista = { id: number; estado: string; formato: string; texto: string; programadaPara: string; terminadoEn: string | null; destinos: DestinoVista[]; promocionable: boolean; archivos: string[] }
export type SubidaVista = {
  id: number; titulo: string; tipo: TipoSubida; forma: FormaSubida; texto: string | null; textoAlt: string | null
  productos: { id: number; nombre: string; foto: string | null }[]; archivos: ArchivoVista[]; publicaciones: PublicacionVista[]
  cerrada: boolean; estado: EstadoSubidaVista; creadoEn: string; actualizadoEn: string
}

/** Las publicaciones de unas subidas con sus destinos (para el estado, el registro y saber si se pueden tocar). */
async function publicacionesDe(ids: number[]) {
  if (!ids.length) return []
  const pubs = await db.select().from(publicaciones).where(and(eq(publicaciones.tipo, 'subida'), inArray(publicaciones.referenciaId, ids))).orderBy(desc(publicaciones.programadaPara))
  const ds = pubs.length ? await db.select().from(publicacionDestinos).where(inArray(publicacionDestinos.publicacionId, pubs.map((p) => p.id))).orderBy(asc(publicacionDestinos.id)) : []
  return pubs.map((p) => ({ ...p, destinos: ds.filter((d) => d.publicacionId === p.id).map((d) => ({ ...d, dudoso: d.estado === 'error' && d.error === MENSAJE_DUDOSO })) }))
}

export async function estaCerrada(id: number): Promise<boolean> {
  return subidaCerrada(await publicacionesDe([id]))
}

const vistaArchivo = (a: typeof subidaArchivos.$inferSelect): ArchivoVista => ({
  id: a.id, orden: a.orden, clase: a.clase, nombre: a.nombre, estado: a.estado, avance: a.avance, error: a.error,
  tamano: a.tamano, recibido: a.recibido, ancho: a.ancho, alto: a.alto, duracion: a.duracion, conAudio: a.conAudio, peso: a.peso,
  acomodo: a.acomodo, url: a.archivo ? urlMedia(a.archivo) : null, miniatura: a.miniatura ? urlMedia(a.miniatura) : null, deMisVideos: a.videoId != null,
})

export async function archivosDeSubida(id: number) {
  return db.select().from(subidaArchivos).where(eq(subidaArchivos.subidaId, id)).orderBy(asc(subidaArchivos.orden), asc(subidaArchivos.id))
}

export async function verSubida(id: number): Promise<SubidaVista | null> {
  if (!Number.isInteger(id) || id <= 0) return null
  const [s] = await db.select().from(subidas).where(eq(subidas.id, id))
  if (!s) return null
  const [archivos, pubs] = await Promise.all([archivosDeSubida(id), publicacionesDe([id])])
  const expIds = [...new Set(pubs.map((p) => p.exportacionId).filter((x): x is number => x != null))]
  const exps = expIds.length ? await db.select({ id: exportaciones.id, archivos: exportaciones.archivos }).from(exportaciones).where(inArray(exportaciones.id, expIds)) : []
  const { productosPieza } = await import('@/lib/carruseles/datos')
  const prods = await productosPieza(s.productos)
  return {
    id: s.id, titulo: s.titulo, tipo: s.tipo, forma: s.forma, texto: s.texto, textoAlt: s.textoAlt,
    productos: s.productos.map((p) => prods.get(p)).filter((p) => !!p).map((p) => ({ id: p.id, nombre: p.nombre, foto: p.foto })),
    archivos: archivos.map(vistaArchivo),
    publicaciones: pubs.map((p) => ({
      id: p.id, estado: p.estado, formato: p.formato, texto: p.texto, programadaPara: p.programadaPara.toISOString(), terminadoEn: p.terminadoEn?.toISOString() ?? null,
      destinos: p.destinos.map((d) => ({ red: d.red, ubicacion: d.ubicacion, estado: d.estado, error: d.error, enlace: d.enlace, placas: d.placas, publicadoEn: d.publicadoEn?.toISOString() ?? null })),
      // Se promociona un posteo del feed o un reel de Instagram, o un posteo del feed de Facebook
      promocionable: p.destinos.some((d) => d.estado === 'ok' && d.metaId && (d.red === 'instagram' ? d.ubicacion !== 'historia' : d.ubicacion === 'feed' && p.formato === 'imagenes')),
      archivos: (exps.find((e) => e.id === p.exportacionId)?.archivos ?? []).map(urlMedia),
    })),
    cerrada: subidaCerrada(pubs), estado: estadoSubida(pubs), creadoEn: s.creadoEn.toISOString(), actualizadoEn: s.actualizadoEn.toISOString(),
  }
}

export async function crearSubida(tipo: TipoSubida): Promise<number> {
  const [{ id }] = await db.insert(subidas).values({ titulo: tituloInicial(hoyFormosa()), tipo: esTipo(tipo) ? tipo : 'carrusel', forma: '4:5' }).returning({ id: subidas.id })
  return id
}

const tocar = (id: number) => db.update(subidas).set({ actualizadoEn: new Date() }).where(eq(subidas.id, id))
const CERRADA = 'Ya salió (o está programada): los archivos quedan como salieron. Para cambiar algo, duplicala.'

/** Título, texto y productos se cambian siempre; tipo y forma, solo mientras no salió nada. */
export async function cambiarSubida(id: number, c: { titulo?: unknown; tipo?: unknown; forma?: unknown; texto?: unknown; textoAlt?: unknown; productos?: unknown }): Promise<{ ok: true } | { error: string }> {
  const set: Partial<typeof subidas.$inferInsert> = {}
  if (typeof c.titulo === 'string') set.titulo = c.titulo.replace(/\s+/g, ' ').trim().slice(0, 80) || tituloInicial(hoyFormosa())
  if (typeof c.texto === 'string') set.texto = c.texto.slice(0, 2200)
  if (typeof c.textoAlt === 'string') set.textoAlt = c.textoAlt.slice(0, 1000)
  if (Array.isArray(c.productos)) set.productos = [...new Set(c.productos.map(Number).filter((x) => Number.isInteger(x) && x > 0))].slice(0, 20)
  if (c.tipo !== undefined || c.forma !== undefined) {
    if (await estaCerrada(id)) return { error: CERRADA }
    if (esTipo(c.tipo)) set.tipo = c.tipo
    if (esForma(c.forma)) set.forma = c.forma
    // «Como viene» es solo para la foto suelta
    if (set.tipo && set.tipo !== 'foto') {
      const [s] = await db.select({ forma: subidas.forma }).from(subidas).where(eq(subidas.id, id))
      if ((set.forma ?? s?.forma) === 'original') set.forma = '4:5'
    }
  }
  if (!Object.keys(set).length) return { ok: true }
  await db.update(subidas).set({ ...set, actualizadoEn: new Date() }).where(eq(subidas.id, id))
  return { ok: true }
}

export async function ordenarArchivos(id: number, ids: number[]): Promise<{ ok: true } | { error: string }> {
  if (await estaCerrada(id)) return { error: CERRADA }
  const actuales = await archivosDeSubida(id)
  const pedidos = ids.filter((x) => actuales.some((a) => a.id === x))
  const orden = [...pedidos, ...actuales.map((a) => a.id).filter((x) => !pedidos.includes(x))]
  for (const [i, aid] of orden.entries()) await db.update(subidaArchivos).set({ orden: i }).where(and(eq(subidaArchivos.id, aid), eq(subidaArchivos.subidaId, id)))
  await tocar(id)
  return { ok: true }
}

export async function acomodarArchivo(id: number, archivoId: number, acomodo: unknown): Promise<{ ok: true } | { error: string }> {
  if (!esAcomodo(acomodo)) return { error: 'Elegí cómo acomodarla.' }
  if (await estaCerrada(id)) return { error: CERRADA }
  await db.update(subidaArchivos).set({ acomodo }).where(and(eq(subidaArchivos.id, archivoId), eq(subidaArchivos.subidaId, id)))
  await tocar(id)
  return { ok: true }
}

/** Saca un archivo de la subida y lo borra del disco. */
export async function sacarArchivo(id: number, archivoId: number): Promise<{ ok: true } | { error: string }> {
  if (await estaCerrada(id)) return { error: CERRADA }
  const [a] = await db.delete(subidaArchivos).where(and(eq(subidaArchivos.id, archivoId), eq(subidaArchivos.subidaId, id))).returning()
  if (a) for (const r of [a.archivo, a.miniatura, a.temporal]) await borrarMedia(r)
  await tocar(id)
  return { ok: true }
}

async function siguienteOrden(id: number) {
  const [r] = await db.select({ m: max(subidaArchivos.orden) }).from(subidaArchivos).where(eq(subidaArchivos.subidaId, id))
  return (r?.m ?? -1) + 1
}

// ---------------------------------------------------------------------------
// Subida en pedazos
// ---------------------------------------------------------------------------
export async function empezarArchivo(id: number, o: { nombre: string; tamano: number; tipoMime?: string }): Promise<{ id: number; pedazo: number } | { error: string }> {
  const [s] = await db.select().from(subidas).where(eq(subidas.id, id))
  if (!s) return { error: 'Esa subida ya no existe.' }
  if (await estaCerrada(id)) return { error: CERRADA }
  const hay = (await archivosDeSubida(id)).filter((a) => a.estado !== 'error').length
  const problema = problemaArchivo(s.tipo, { nombre: o.nombre, tamano: o.tamano, tipoMime: o.tipoMime }, hay)
  if (problema) return { error: problema }
  const clase = claseDe(o.nombre, o.tipoMime)!
  const [a] = await db.insert(subidaArchivos).values({ subidaId: id, orden: await siguienteOrden(id), clase, nombre: nombreLimpio(o.nombre), estado: 'subiendo', tamano: Math.round(o.tamano) }).returning({ id: subidaArchivos.id })
  // A medias va fuera de lo que sirve /media (la extensión .part no se sirve)
  const temporal = `${CARPETA_TEMPORAL}/${a.id}-${sufijo()}.part`
  const ruta = rutaSegura(temporal)!
  await mkdir(path.dirname(ruta), { recursive: true })
  await (await open(ruta, 'w')).close()
  await db.update(subidaArchivos).set({ temporal }).where(eq(subidaArchivos.id, a.id))
  await tocar(id)
  return { id: a.id, pedazo: PEDAZO }
}

/** Suma un pedazo. «desde» tiene que ser lo que ya llegó (si se repite un pedazo, no se duplica). */
export async function recibirPedazo(archivoId: number, desde: number, datos: Uint8Array): Promise<{ recibido: number } | { error: string; recibido?: number }> {
  const [a] = await db.select().from(subidaArchivos).where(eq(subidaArchivos.id, archivoId))
  if (!a || a.estado !== 'subiendo' || !a.temporal) return { error: 'Esa subida ya no está abierta.' }
  const ruta = rutaSegura(a.temporal)
  if (!ruta) return { error: 'Ruta inválida.' }
  const actual = (await stat(ruta).catch(() => null))?.size ?? 0
  if (desde !== actual) return { error: 'Se desordenó la subida.', recibido: actual }
  if (datos.length > PEDAZO) return { error: 'El pedazo es demasiado grande.' }
  if (actual + datos.length > a.tamano) return { error: 'Llegó más de lo anunciado.' }
  const f = await open(ruta, 'a')
  try { await f.write(datos) } finally { await f.close() }
  const recibido = actual + datos.length
  await db.update(subidaArchivos).set({ recibido }).where(eq(subidaArchivos.id, archivoId))
  return { recibido }
}

/** Llegó todo: la foto se prepara enseguida (tarda menos de un segundo); el video va a la cola. */
export async function terminarArchivo(archivoId: number): Promise<{ ok: true } | { error: string }> {
  const [a] = await db.select().from(subidaArchivos).where(eq(subidaArchivos.id, archivoId))
  if (!a || a.estado !== 'subiendo') return { error: 'Esa subida ya no está abierta.' }
  if (a.recibido !== a.tamano) return { error: `Faltan ${Math.max(1, Math.round((a.tamano - a.recibido) / 1048576))} MB por subir.` }
  await db.update(subidaArchivos).set({ estado: 'preparando', avance: 0 }).where(eq(subidaArchivos.id, archivoId))
  if (a.clase === 'foto') {
    await procesarArchivoSubida(archivoId)
    const [b] = await db.select({ estado: subidaArchivos.estado, error: subidaArchivos.error }).from(subidaArchivos).where(eq(subidaArchivos.id, archivoId))
    return b?.estado === 'error' ? { error: b.error ?? 'No se pudo preparar la foto.' } : { ok: true }
  }
  try {
    await (await cola()).send(COLA_RENDER, { subidaArchivo: archivoId })
  } catch {
    await db.update(subidaArchivos).set({ estado: 'error', error: 'No se pudo poner en la cola de tareas.' }).where(eq(subidaArchivos.id, archivoId))
    return { error: 'No se pudo poner en la cola de tareas.' }
  }
  return { ok: true }
}

/** Prepara la foto o el video subido: JPEG derecho (según el celular) o video 1080p, con su miniatura. Lo usa la cola. */
export async function procesarArchivoSubida(archivoId: number) {
  const [a] = await db.select().from(subidaArchivos).where(eq(subidaArchivos.id, archivoId))
  if (!a || a.estado !== 'preparando' || !a.temporal) return
  const original = rutaSegura(a.temporal)
  const fallar = async (error: string) => {
    await db.update(subidaArchivos).set({ estado: 'error', error, temporal: null }).where(eq(subidaArchivos.id, archivoId))
    if (original) await rm(original, { force: true })
  }
  if (!original) return fallar('Ruta inválida.')
  const base = `subidas/${a.subidaId}/a${a.id}-${sufijo()}`
  try {
    if (a.clase === 'foto') {
      const datos = await readFile(original)
      if (esHeicDatos(datos)) return fallar(AVISO_HEIC)
      let info: Metadata
      try { info = await sharp(datos).metadata() } catch { return fallar('No es una foto o está dañada. Usá JPG, PNG o WebP.') }
      if (!info.format || !['jpeg', 'png', 'webp'].includes(info.format)) return fallar('Formato no admitido. Usá JPG, PNG o WebP.')
      const archivo = `${base}.jpg`, miniatura = `${base}-mini.jpg`
      await mkdir(path.dirname(rutaSegura(archivo)!), { recursive: true })
      const derecha = () => sharp(datos, { animated: false }).rotate().flatten({ background: '#ffffff' })
      const r = await derecha().resize({ width: LADO_FOTO, height: LADO_FOTO, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 90 }).toFile(rutaSegura(archivo)!)
      if (Math.max(r.width, r.height) < 320) { await borrarMedia(archivo); return fallar(`La foto es muy chica (${r.width}×${r.height}): Instagram pide por lo menos 320 px.`) }
      await derecha().resize({ width: 480, height: 480, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 80 }).toFile(rutaSegura(miniatura)!)
      await db.update(subidaArchivos).set({ estado: 'lista', avance: 100, archivo, miniatura, temporal: null, error: null, ancho: r.width, alto: r.height, peso: r.size }).where(eq(subidaArchivos.id, archivoId))
      await rm(original, { force: true })
      return
    }
    // Restos de un intento que cortó un reinicio
    const carpeta = path.dirname(rutaSegura(base)!)
    for (const n of await readdir(carpeta).catch(() => [] as string[])) if (n.startsWith(`a${a.id}-`) && n.endsWith('.tmp.mp4')) await rm(path.join(carpeta, n), { force: true })
    const info = await sondearVideo(original)
    if (!info) return fallar('No se pudo leer ese video. Probá con un MP4 o un MOV del celular.')
    if (info.duracion > MAX_DURACION + 0.5) return fallar(`El video dura ${Math.round(info.duracion)} s: el máximo es ${MAX_DURACION / 60} minutos. Recortalo antes de subirlo.`)
    if (info.duracion < MIN_DURACION - 0.05) return fallar(`El video dura menos de ${MIN_DURACION} segundos: Instagram pide ${MIN_DURACION} o más.`)
    const archivo = `${base}.mp4`, miniatura = `${base}-mini.jpg`
    const destino = rutaSegura(archivo)!, temporal = `${destino}.${process.pid}.tmp.mp4`
    await mkdir(path.dirname(destino), { recursive: true })
    const args = argumentosComprimir({ entrada: original, salida: temporal, ancho: info.ancho, alto: info.alto, hdr: info.hdr, conAudio: info.conAudio, tonemap: await puedeCorregirTono() })
    let ultimo = 0
    await correrFfmpeg(args, info.duracion, (pct) => {
      const avance = Math.round(pct * 95)
      if (avance >= ultimo + 5) { ultimo = avance; db.update(subidaArchivos).set({ avance }).where(and(eq(subidaArchivos.id, archivoId), eq(subidaArchivos.estado, 'preparando'))).catch(() => {}) }
    })
    const final = await sondearVideo(temporal)
    if (!final) { await rm(temporal, { force: true }); return fallar('No se pudo preparar la copia del video.') }
    await rename(temporal, destino)
    await cuadroJpeg(destino, segundoPortada(final.duracion), rutaSegura(miniatura)!, 480)
    const peso = (await stat(destino)).size
    await db.update(subidaArchivos).set({
      estado: 'lista', avance: 100, archivo, miniatura, temporal: null, error: null, peso,
      duracion: Math.round(final.duracion * 100) / 100, ancho: final.ancho, alto: final.alto, conAudio: final.conAudio,
    }).where(eq(subidaArchivos.id, archivoId))
    await rm(original, { force: true })
  } catch (e) {
    // Si el servidor se está apagando, queda «preparando» y lo retoma el servidor nuevo (el original no se borra)
    if (estaApagando()) return
    console.error(`[subida ${a.subidaId} archivo ${archivoId}]`, e)
    await fallar(e instanceof Error ? e.message.split('\n')[0] : 'No se pudo preparar el archivo.')
  }
}

/** Copia sin ocupar lugar de más (un enlace al mismo archivo); si no se puede, una copia. */
export async function copiarMedia(desde: string, hacia: string) {
  const a = rutaSegura(desde), b = rutaSegura(hacia)
  if (!a || !b) throw new Error('ruta inválida')
  await mkdir(path.dirname(b), { recursive: true })
  await link(a, b).catch(() => copyFile(a, b))
}

/** Suma videos de «Mis videos» tal cual (se copian: la subida no depende de la biblioteca). */
export async function sumarDeMisVideos(id: number, ids: number[]): Promise<{ ok: true } | { error: string }> {
  const [s] = await db.select().from(subidas).where(eq(subidas.id, id))
  if (!s) return { error: 'Esa subida ya no existe.' }
  if (await estaCerrada(id)) return { error: CERRADA }
  const elegidos = ids.length ? await db.select().from(videos).where(and(inArray(videos.id, ids.slice(0, 10)), eq(videos.estado, 'listo'))) : []
  let hay = (await archivosDeSubida(id)).filter((a) => a.estado !== 'error').length
  for (const v of elegidos) {
    if (!v.archivo) continue
    const problema = problemaArchivo(s.tipo, { nombre: `${v.nombre}.mp4`, tamano: v.tamano || 1 }, hay)
    if (problema) return { error: problema }
    if ((v.duracion ?? 0) < MIN_DURACION - 0.05) return { error: `«${v.nombre}» dura menos de ${MIN_DURACION} segundos: Instagram pide ${MIN_DURACION} o más.` }
    const [a] = await db.insert(subidaArchivos).values({ subidaId: id, orden: await siguienteOrden(id), clase: 'video', nombre: v.nombre, videoId: v.id, estado: 'preparando' }).returning({ id: subidaArchivos.id })
    const base = `subidas/${id}/a${a.id}-${sufijo()}`
    await copiarMedia(v.archivo, `${base}.mp4`)
    if (v.miniatura) await copiarMedia(v.miniatura, `${base}-mini.jpg`)
    const peso = (await stat(rutaSegura(`${base}.mp4`)!)).size
    await db.update(subidaArchivos).set({
      estado: 'lista', avance: 100, archivo: `${base}.mp4`, miniatura: v.miniatura ? `${base}-mini.jpg` : null, tamano: peso, recibido: peso, peso,
      duracion: v.duracion, ancho: v.ancho, alto: v.alto, conAudio: v.conAudio,
    }).where(eq(subidaArchivos.id, a.id))
    await db.update(videos).set({ usadoEn: new Date() }).where(eq(videos.id, v.id))
    hay++
  }
  await tocar(id)
  return { ok: true }
}

/** Una copia como borrador nuevo, con los mismos archivos (para cambiar algo de lo que ya salió o publicarlo de otra forma). */
export async function duplicarSubida(id: number): Promise<{ id: number } | { error: string }> {
  const [s] = await db.select().from(subidas).where(eq(subidas.id, id))
  if (!s) return { error: 'Esa subida ya no existe.' }
  const [nueva] = await db.insert(subidas).values({ titulo: `${s.titulo} (copia)`.slice(0, 80), tipo: s.tipo, forma: s.forma, texto: s.texto, textoAlt: s.textoAlt, productos: s.productos }).returning({ id: subidas.id })
  for (const a of (await archivosDeSubida(id)).filter((x) => x.estado === 'lista' && x.archivo)) {
    const [b] = await db.insert(subidaArchivos).values({ subidaId: nueva.id, orden: a.orden, clase: a.clase, nombre: a.nombre, videoId: a.videoId, estado: 'preparando' }).returning({ id: subidaArchivos.id })
    const base = `subidas/${nueva.id}/a${b.id}-${sufijo()}`
    const ext = a.clase === 'foto' ? 'jpg' : 'mp4'
    await copiarMedia(a.archivo!, `${base}.${ext}`)
    if (a.miniatura) await copiarMedia(a.miniatura, `${base}-mini.jpg`)
    await db.update(subidaArchivos).set({
      estado: 'lista', avance: 100, archivo: `${base}.${ext}`, miniatura: a.miniatura ? `${base}-mini.jpg` : null, tamano: a.tamano, recibido: a.recibido, peso: a.peso,
      ancho: a.ancho, alto: a.alto, duracion: a.duracion, conAudio: a.conAudio, acomodo: a.acomodo,
    }).where(eq(subidaArchivos.id, b.id))
  }
  return { id: nueva.id }
}

export type ResultadoBorrarSubida = { ok: true } | { ok: false; titulo: string; motivo: string; enlace: string | null }

/** Borra una subida que nunca salió (con sus archivos). Lo publicado queda en el registro para siempre. */
export async function borrarSubida(id: number): Promise<ResultadoBorrarSubida> {
  const [s] = await db.select().from(subidas).where(eq(subidas.id, id))
  if (!s) return { ok: true }
  const pubs = await publicacionesDe([id])
  const exps = await db.select().from(exportaciones).where(and(eq(exportaciones.tipo, 'subida'), eq(exportaciones.referenciaId, id)))
  const bloqueo = bloqueoSubida(pubs, exps.some((e) => e.estado === 'en_cola' || e.estado === 'corriendo'))
  if (bloqueo) return { ok: false, titulo: s.titulo, ...bloqueo }
  const archivos = await archivosDeSubida(id)
  await db.transaction(async (tx) => {
    if (exps.length) await tx.delete(exportaciones).where(inArray(exportaciones.id, exps.map((e) => e.id)))
    await tx.delete(subidas).where(eq(subidas.id, id))
  })
  for (const a of archivos) for (const r of [a.archivo, a.miniatura, a.temporal]) await borrarMedia(r)
  for (const e of exps) for (const r of e.archivos) { await borrarMedia(r); if (r.endsWith('.mp4')) await borrarMedia(`${r.slice(0, -4)}.jpg`) }
  const carpeta = rutaSegura(`subidas/${id}`)
  if (carpeta) await rm(carpeta, { recursive: true, force: true })
  return { ok: true }
}

/**
 * Limpieza (cada hora): las subidas de archivos que quedaron a medias hace más de un día, los borradores vacíos de más
 * de un día y los restos de la carpeta temporal. Lo que está listo no se toca nunca (es el registro).
 */
export async function limpiarSubidas() {
  const ayer = new Date(Date.now() - 864e5)
  const colgados = await db.select().from(subidaArchivos).where(and(eq(subidaArchivos.estado, 'subiendo'), lt(subidaArchivos.creadoEn, ayer)))
  for (const a of colgados) {
    await db.delete(subidaArchivos).where(eq(subidaArchivos.id, a.id))
    await borrarMedia(a.temporal)
  }
  const vacias = await db
    .select({ id: subidas.id })
    .from(subidas)
    .where(and(lt(subidas.creadoEn, ayer), notExists(db.select({ x: sql`1` }).from(subidaArchivos).where(eq(subidaArchivos.subidaId, subidas.id))), notExists(db.select({ x: sql`1` }).from(publicaciones).where(and(eq(publicaciones.tipo, 'subida'), eq(publicaciones.referenciaId, subidas.id))))))
  if (vacias.length) await db.delete(subidas).where(inArray(subidas.id, vacias.map((v) => v.id)))
  const vivos = new Set((await db.select({ t: subidaArchivos.temporal }).from(subidaArchivos).where(sql`${subidaArchivos.temporal} is not null`)).map((x) => x.t))
  const carpeta = rutaSegura(CARPETA_TEMPORAL)
  if (carpeta) {
    for (const nombre of await readdir(carpeta).catch(() => [] as string[])) {
      if (vivos.has(`${CARPETA_TEMPORAL}/${nombre}`)) continue
      const info = await stat(path.join(carpeta, nombre)).catch(() => null)
      if (info && info.mtimeMs < ayer.getTime()) await rm(path.join(carpeta, nombre), { force: true })
    }
  }
  // Y los videos a medio armar que dejó un reinicio (los de verdad nunca terminan en .tmp.mp4)
  const raiz = rutaSegura('subidas')
  for (const sub of raiz ? await readdir(raiz).catch(() => [] as string[]) : []) {
    const dir = path.join(raiz!, sub)
    for (const n of (await readdir(dir).catch(() => [] as string[])).filter((x) => x.endsWith('.tmp.mp4'))) {
      const info = await stat(path.join(dir, n)).catch(() => null)
      if (info && info.mtimeMs < ayer.getTime()) await rm(path.join(dir, n), { force: true })
    }
  }
  if (colgados.length || vacias.length) console.log(`[subidas] limpieza: ${colgados.length} archivos a medias y ${vacias.length} borradores vacíos`)
}

/** Al arrancar: lo que se estaba preparando quedó cortado; se vuelve a poner en la cola. */
export async function recuperarSubidas() {
  const pendientes = await db.select({ id: subidaArchivos.id }).from(subidaArchivos).where(and(eq(subidaArchivos.estado, 'preparando'), sql`${subidaArchivos.temporal} is not null`))
  for (const a of pendientes) await (await cola()).send(COLA_RENDER, { subidaArchivo: a.id }).catch(() => {})
  // Los que quedaron «preparando» sin el original (por ejemplo, copiando de Mis videos) no se pueden retomar
  await db.update(subidaArchivos).set({ estado: 'error', error: 'Se interrumpió porque se reinició el servidor. Sacalo y subilo de nuevo.' }).where(and(eq(subidaArchivos.estado, 'preparando'), isNull(subidaArchivos.temporal)))
}

/** Para Mis piezas: las subidas con algún archivo, su estado y su miniatura. */
export async function listarSubidas() {
  const filas = await db.select().from(subidas).orderBy(desc(subidas.actualizadoEn)).limit(300)
  const ids = filas.map((s) => s.id)
  const [archivos, pubs] = await Promise.all([
    ids.length ? db.select({ subidaId: subidaArchivos.subidaId, clase: subidaArchivos.clase, miniatura: subidaArchivos.miniatura, orden: subidaArchivos.orden, estado: subidaArchivos.estado }).from(subidaArchivos).where(inArray(subidaArchivos.subidaId, ids)).orderBy(asc(subidaArchivos.orden), asc(subidaArchivos.id)) : [],
    publicacionesDe(ids),
  ])
  const prodIds = [...new Set(filas.flatMap((s) => s.productos))]
  const { productosPieza } = await import('@/lib/carruseles/datos')
  const prods = await productosPieza(prodIds)
  return filas
    .map((s) => {
      const suyos = archivos.filter((a) => a.subidaId === s.id)
      const mias = pubs.filter((p) => p.referenciaId === s.id)
      return {
        id: s.id, titulo: s.titulo, tipo: s.tipo, actualizadoEn: s.actualizadoEn, clases: suyos.map((a) => a.clase),
        miniatura: suyos.find((a) => a.miniatura)?.miniatura ?? null, estado: estadoSubida(mias), cerrada: subidaCerrada(mias),
        productos: s.productos.map((p) => prods.get(p)?.nombre).filter((x): x is string => !!x),
      }
    })
    .filter((s) => s.clases.length > 0)
}
