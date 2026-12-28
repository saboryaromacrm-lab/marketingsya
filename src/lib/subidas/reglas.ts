// Reglas de las subidas propias (fotos y videos que no armó la plataforma). Puras: sin base ni red.
// Las usan el servidor y la pantalla, y se prueban solas.

import type { AcomodoSubida, FormaSubida, TipoSubida } from '@/lib/db/esquema'
import type { FilaDestino, RedesElegidas } from '@/lib/publicaciones/reglas'
import { mismaForma } from '@/lib/video/propios/reglas'

export const MAX_FOTO = 20 * 1024 * 1024
export const MAX_VIDEO = 300 * 1024 * 1024
export const MAX_DURACION = 180
// Instagram: los videos del carrusel y de las historias, de 3 a 60 segundos; los reels, desde 3
export const MAX_DURACION_CORTO = 60
export const MIN_DURACION = 3
export const EXTENSIONES_FOTO = ['jpg', 'jpeg', 'png', 'webp'] as const
export const EXTENSIONES_VIDEO = ['mp4', 'mov', 'webm', 'm4v'] as const
// La foto preparada: hasta 2160 px del lado largo (Instagram usa 1080; queda margen para recortar)
export const LADO_FOTO = 2160

export const TIPOS: Record<TipoSubida, { nombre: string; detalle: string; icono: string; maximo: number; minimo: number; acepta: ('foto' | 'video')[] }> = {
  foto: { nombre: 'Foto suelta', detalle: 'Una foto al feed', icono: 'image', maximo: 1, minimo: 1, acepta: ['foto'] },
  carrusel: { nombre: 'Carrusel', detalle: 'De 2 a 10 fotos y videos', icono: 'view_carousel', maximo: 10, minimo: 2, acepta: ['foto', 'video'] },
  reel: { nombre: 'Reel', detalle: 'Un video, hasta 3 min', icono: 'smart_display', maximo: 1, minimo: 1, acepta: ['video'] },
  historias: { nombre: 'Historias', detalle: 'Cada archivo, una historia', icono: 'stay_current_portrait', maximo: 10, minimo: 1, acepta: ['foto', 'video'] },
}
export const ORDEN_TIPOS: TipoSubida[] = ['foto', 'carrusel', 'reel', 'historias']
export const esTipo = (t: unknown): t is TipoSubida => typeof t === 'string' && t in TIPOS

export const ACOMODOS: Record<AcomodoSubida, string> = { recortar: 'Recortar al centro', blanco: 'Fondo blanco', desenfoque: 'Fondo desenfocado' }
export const esAcomodo = (a: unknown): a is AcomodoSubida => typeof a === 'string' && a in ACOMODOS
export const FORMAS: Record<FormaSubida, string> = { '4:5': '4:5 (como las piezas)', '1:1': 'Cuadrada', original: 'Como viene' }
export const esForma = (f: unknown): f is FormaSubida => typeof f === 'string' && f in FORMAS

const extension = (nombre: string) => (nombre.split('.').pop() ?? '').toLowerCase()

/** Qué es el archivo por su nombre y su tipo (el celular a veces no manda la extensión). null: no se acepta. */
export function claseDe(nombre: string, tipoMime = ''): 'foto' | 'video' | null {
  const e = extension(nombre)
  if ((EXTENSIONES_VIDEO as readonly string[]).includes(e) || tipoMime.startsWith('video/')) return 'video'
  if ((EXTENSIONES_FOTO as readonly string[]).includes(e) || /^image\/(jpeg|png|webp)$/.test(tipoMime)) return 'foto'
  return null
}

/** Las fotos del iPhone en HEIC (sharp no las abre): se avisan aparte, con cómo resolverlo. */
export const esHeic = (nombre: string, tipoMime = '') => /^(heic|heif)$/.test(extension(nombre)) || /^image\/hei[cf]/.test(tipoMime)
export const AVISO_HEIC = 'Es una foto HEIC del iPhone y no se puede abrir. Subila desde el iPhone (la pasa sola a JPEG) o, en el iPhone, Ajustes › Cámara › Formatos › «Más compatible».'

/** Por qué no se acepta un archivo para esta subida (null si se acepta). */
export function problemaArchivo(tipo: TipoSubida, a: { nombre: string; tamano: number; tipoMime?: string }, yaHay: number): string | null {
  if (esHeic(a.nombre, a.tipoMime)) return `«${a.nombre}»: ${AVISO_HEIC}`
  const clase = claseDe(a.nombre, a.tipoMime)
  if (!clase) return `«${a.nombre}» no es una foto (JPG, PNG o WebP) ni un video (MP4, MOV o WEBM).`
  const t = TIPOS[tipo]
  if (!t.acepta.includes(clase)) return clase === 'video' ? `«${a.nombre}» es un video: en ${t.nombre.toLowerCase()} va una foto.` : `«${a.nombre}» es una foto: en un reel va un video.`
  if (yaHay >= t.maximo) return t.maximo === 1 ? `En ${t.nombre.toLowerCase()} va un solo archivo: sacá el que está para poner otro.` : `Ya hay ${t.maximo} archivos: es el máximo.`
  if (!(a.tamano > 0)) return `«${a.nombre}» está vacío.`
  const max = clase === 'foto' ? MAX_FOTO : MAX_VIDEO
  if (a.tamano > max) return `«${a.nombre}» pesa ${Math.round(a.tamano / 1048576)} MB: el máximo para ${clase === 'foto' ? 'una foto' : 'un video'} es ${max / 1048576} MB.`
  return null
}

// ---------------------------------------------------------------------------
// Formas: cada destino tiene su medida. Lo que no tiene esa forma se acomoda (recortar, fondo blanco o desenfocado).
// ---------------------------------------------------------------------------
export type Medida = { ancho: number; alto: number }
export const MEDIDA_HISTORIA: Medida = { ancho: 1080, alto: 1920 }
// Instagram acepta en el feed desde 4:5 (vertical) hasta 1,91:1 (apaisada)
export const PROPORCION_MIN = 0.8
export const PROPORCION_MAX = 1.91

/** La foto suelta puede ir como viene si está entre 4:5 y 1,91:1. */
export const entraComoViene = (m: Medida) => m.ancho / m.alto >= PROPORCION_MIN - 0.005 && m.ancho / m.alto <= PROPORCION_MAX + 0.005

/** La medida de lo que sale: 1080 de ancho en el feed (4:5, cuadrada o la original) y 1080×1920 en reels e historias. */
export function medidaDestino(tipo: TipoSubida, forma: FormaSubida, original: Medida | null): Medida {
  if (tipo === 'reel' || tipo === 'historias') return MEDIDA_HISTORIA
  if (forma === '1:1') return { ancho: 1080, alto: 1080 }
  if (forma === 'original' && tipo === 'foto' && original && original.ancho > 0 && original.alto > 0) {
    const r = Math.min(PROPORCION_MAX, Math.max(PROPORCION_MIN, original.ancho / original.alto))
    return { ancho: 1080, alto: Math.round(1080 / r / 2) * 2 }
  }
  return { ancho: 1080, alto: 1350 }
}

/** Si hay que elegir cómo acomodarlo (no tiene la forma del destino). */
export const necesitaAcomodo = (original: Medida | null, destino: Medida) => !!original && original.ancho > 0 && original.alto > 0 && !mismaForma(original, destino)

/** «Muy ancha para el carrusel», «Muy alta para la historia». */
export function textoAcomodo(tipo: TipoSubida, original: Medida, destino: Medida): string {
  const que = tipo === 'reel' ? 'el reel' : tipo === 'historias' ? 'la historia' : tipo === 'foto' ? 'el feed' : 'el carrusel'
  return `${original.ancho / original.alto > destino.ancho / destino.alto ? 'Muy ancha' : 'Muy alta'} para ${que}. ¿Cómo la acomodamos?`
}

// ---------------------------------------------------------------------------
// Antes de publicar
// ---------------------------------------------------------------------------
export type ArchivoParaRevisar = { nombre: string; clase: 'foto' | 'video'; estado: string; error?: string | null; duracion?: number | null }

/** Lo que impide seguir a publicar. */
export function problemasSubida(tipo: TipoSubida, forma: FormaSubida, archivos: ArchivoParaRevisar[]): string[] {
  const t = TIPOS[tipo]
  const p: string[] = []
  if (!archivos.length) return [`Subí ${t.maximo === 1 ? (tipo === 'reel' ? 'el video' : 'la foto') : 'los archivos'}.`]
  const subiendo = archivos.filter((a) => a.estado === 'subiendo' || a.estado === 'preparando')
  if (subiendo.length) p.push(`Esperá a que ${subiendo.length === 1 ? 'termine de prepararse 1 archivo' : `terminen de prepararse ${subiendo.length} archivos`}.`)
  const conError = archivos.filter((a) => a.estado === 'error')
  if (conError.length) p.push(`Sacá ${conError.length === 1 ? `«${conError[0].nombre}», que no se pudo subir` : `los ${conError.length} archivos que no se pudieron subir`}.`)
  const fuera = archivos.filter((a) => !t.acepta.includes(a.clase))
  if (fuera.length) p.push(tipo === 'reel' ? 'En un reel va solo un video: sacá las fotos.' : 'En una foto suelta no van videos: sacalos o elegí Carrusel.')
  if (archivos.length > t.maximo) p.push(t.maximo === 1 ? `En ${t.nombre.toLowerCase()} va un solo archivo: dejá uno.` : `Van hasta ${t.maximo} archivos: sacá ${archivos.length - t.maximo}.`)
  if (archivos.length < t.minimo) p.push(tipo === 'carrusel' ? 'Un carrusel lleva por lo menos 2 archivos: sumá otro o elegí Foto suelta o Reel.' : `Subí ${t.minimo} archivo.`)
  const listos = archivos.filter((a) => a.estado === 'lista' && a.clase === 'video')
  if (tipo === 'carrusel' || tipo === 'historias') {
    const largos = listos.filter((a) => (a.duracion ?? 0) > MAX_DURACION_CORTO + 0.5)
    if (largos.length) p.push(`${largos.map((a) => `«${a.nombre}»`).join(', ')} ${largos.length === 1 ? 'dura' : 'duran'} más de ${MAX_DURACION_CORTO} s: en ${tipo === 'carrusel' ? 'el carrusel' : 'las historias'} Instagram acepta hasta ${MAX_DURACION_CORTO} s. Recortalo en el celular o publicalo como reel.`)
  }
  const cortos = listos.filter((a) => (a.duracion ?? 0) < MIN_DURACION - 0.05)
  if (cortos.length) p.push(`${cortos.map((a) => `«${a.nombre}»`).join(', ')}: Instagram pide videos de ${MIN_DURACION} segundos o más.`)
  if (forma === 'original' && tipo !== 'foto') p.push('«Como viene» es solo para la foto suelta.')
  return p
}

/** «3 fotos y 1 video», «1 foto», «2 videos». */
export function cuentaArchivos(clases: ('foto' | 'video')[]): string {
  const f = clases.filter((c) => c === 'foto').length, v = clases.length - f
  return [f && `${f} ${f === 1 ? 'foto' : 'fotos'}`, v && `${v} ${v === 1 ? 'video' : 'videos'}`].filter(Boolean).join(' y ') || 'sin archivos'
}

// ---------------------------------------------------------------------------
// Destinos: qué sale en cada red. Las posiciones son las de los archivos de la exportación (en orden).
// ---------------------------------------------------------------------------

/**
 * Foto suelta y carrusel → el feed (en Facebook, las fotos en un posteo y cada video en uno aparte: Facebook no deja
 * mezclarlos); reel → reels de Instagram y Facebook; historias → una historia por archivo en cada red.
 * Primero Instagram, después Facebook.
 */
export function planDestinosSubida(tipo: TipoSubida, clases: ('foto' | 'video')[], redes: RedesElegidas): FilaDestino[] {
  const todos = clases.map((_, i) => i)
  const filas: FilaDestino[] = []
  if (tipo === 'reel') {
    if (redes.instagram) filas.push({ red: 'instagram', ubicacion: 'reel', placas: [0] })
    if (redes.facebook) filas.push({ red: 'facebook', ubicacion: 'reel', placas: [0] })
    return filas
  }
  if (tipo === 'historias') {
    for (const red of ['instagram', 'facebook'] as const) if (redes[red]) for (const i of todos) filas.push({ red, ubicacion: 'historia', placas: [i] })
    return filas
  }
  if (!clases.length) return filas
  if (redes.instagram) filas.push({ red: 'instagram', ubicacion: 'feed', placas: todos })
  if (redes.facebook) {
    const fotos = todos.filter((i) => clases[i] === 'foto')
    if (fotos.length) filas.push({ red: 'facebook', ubicacion: 'feed', placas: fotos })
    for (const i of todos.filter((x) => clases[x] === 'video')) filas.push({ red: 'facebook', ubicacion: 'feed', placas: [i] })
  }
  return filas
}

/** Cómo sale en Facebook un carrusel (para avisarlo antes de publicar). */
export function detalleFacebook(tipo: TipoSubida, clases: ('foto' | 'video')[]): string {
  if (tipo === 'reel') return 'Reel de la página'
  if (tipo === 'historias') return `${clases.length} ${clases.length === 1 ? 'historia' : 'historias'} · si Facebook rechaza una, las de Instagram salen igual`
  const f = clases.filter((c) => c === 'foto').length, v = clases.length - f
  if (!v) return f === 1 ? 'Foto sola' : `Un posteo con las ${f} fotos`
  if (!f) return v === 1 ? 'El video en la página' : `Cada video en un posteo aparte (${v}), con el mismo texto`
  return `Un posteo con ${f === 1 ? 'la foto' : `las ${f} fotos`} y ${v === 1 ? 'el video aparte' : `cada video aparte (${v})`}, con el mismo texto (Facebook no deja mezclarlos)`
}

// ---------------------------------------------------------------------------
// Exportación: qué archivo se arma para cada lugar. Se guarda como texto en exportaciones.placas.
// ---------------------------------------------------------------------------
export type PasoExportacion = { archivoId: number; ancho: number; alto: number; acomodo: AcomodoSubida | 'justo' }

/** El texto que queda en la exportación: «subida:12:1080x1350:desenfoque». */
export const pasoATexto = (p: PasoExportacion) => `subida:${p.archivoId}:${p.ancho}x${p.alto}:${p.acomodo}`
export function pasoDeTexto(t: string): PasoExportacion | null {
  const m = /^subida:(\d+):(\d+)x(\d+):(recortar|blanco|desenfoque|justo)$/.exec(t)
  return m ? { archivoId: Number(m[1]), ancho: Number(m[2]), alto: Number(m[3]), acomodo: m[4] as PasoExportacion['acomodo'] } : null
}

/** Un paso por archivo, en orden. Si ya tiene la forma, va «justo» (se agranda o achica sin acomodar). */
export function pasosExportacion(tipo: TipoSubida, forma: FormaSubida, archivos: { id: number; ancho: number | null; alto: number | null; acomodo: AcomodoSubida }[]): PasoExportacion[] {
  return archivos.map((a) => {
    const original = a.ancho && a.alto ? { ancho: a.ancho, alto: a.alto } : null
    const m = medidaDestino(tipo, forma, original)
    return { archivoId: a.id, ...m, acomodo: necesitaAcomodo(original, m) ? a.acomodo : 'justo' }
  })
}

/** El cuadro del video que se usa de portada y de miniatura (cerca del comienzo, sin ser el primero, que suele ser negro). */
export const segundoPortada = (duracion: number) => Math.max(0, Math.min(1, duracion / 2))

/** El poster de un video exportado (va al lado, con el mismo nombre): sirve de miniatura en Publicaciones y Pautas. */
export const posterDe = (ruta: string) => (ruta.endsWith('.mp4') ? `${ruta.slice(0, -4)}.jpg` : ruta)

/**
 * ffmpeg: el video acomodado a la medida del destino. Si ya tiene la medida justa, no se vuelve a comprimir (solo el
 * audio, si no tiene: Meta pide una pista de sonido). Sin sonido, va una pista en silencio.
 */
export function argumentosAcomodar(o: { entrada: string; salida: string; ancho: number; alto: number; conAudio: boolean; W: number; H: number; acomodo: PasoExportacion['acomodo'] }): string[] {
  const { W, H } = o
  const igual = o.ancho === W && o.alto === H
  const audioEntrada = o.conAudio ? [] : ['-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo']
  const mapas = ['-map', '0:v:0', '-map', o.conAudio ? '0:a:0' : '1:a:0']
  const audio = ['-c:a', 'aac', '-b:a', '128k', '-ac', '2', '-ar', '44100']
  const fin = ['-shortest', '-movflags', '+faststart', '-f', 'mp4', o.salida]
  const comienzo = ['-y', '-loglevel', 'error', '-nostats', '-progress', 'pipe:1', '-i', o.entrada, ...audioEntrada]
  if (igual) return [...comienzo, ...mapas, '-c:v', 'copy', ...audio, ...fin]
  const comun = 'setsar=1,fps=30,format=yuv420p'
  let filtro: string
  if (o.acomodo === 'blanco') filtro = `[0:v]scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:color=white,${comun}[v]`
  else if (o.acomodo === 'desenfoque') {
    // Fondo: el mismo video, chico, desenfocado y agrandado (como en «Mis videos»)
    const fw = Math.round(W / 4), fh = Math.round(H / 4)
    filtro = `[0:v]split[f][d];[f]scale=${fw}:${fh}:force_original_aspect_ratio=increase,crop=${fw}:${fh},boxblur=10:2,scale=${W}:${H},eq=brightness=-0.06:saturation=0.9[fb];[d]scale=${W}:${H}:force_original_aspect_ratio=decrease[fd];[fb][fd]overlay=(W-w)/2:(H-h)/2,${comun}[v]`
  } else filtro = `[0:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},${comun}[v]`
  return [...comienzo, '-filter_complex', filtro, '-map', '[v]', '-map', o.conAudio ? '0:a:0' : '1:a:0', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-profile:v', 'high', '-threads', '2', ...audio, ...fin]
}

// ---------------------------------------------------------------------------
// Estado en Mis piezas y si se puede borrar
// ---------------------------------------------------------------------------
export type EstadoSubidaVista = 'borrador' | 'programada' | 'publicada'

/** publicada si algo salió; programada si algo está por salir; si no, borrador. */
export function estadoSubida(pubs: { estado: string }[]): EstadoSubidaVista {
  if (pubs.some((p) => p.estado === 'publicada' || p.estado === 'parcial')) return 'publicada'
  if (pubs.some((p) => p.estado === 'programada' || p.estado === 'publicando' || p.estado === 'reintentando')) return 'programada'
  return 'borrador'
}

/**
 * Cerrada: ya salió algo (o pudo haber salido: «no sabemos si salió») o hay algo programado. Los archivos quedan como
 * salieron (para cambiarlos, se duplica). Lo que falló o se canceló entero no la cierra.
 */
export function subidaCerrada(pubs: { estado: string; destinos: { estado: string; dudoso: boolean }[] }[]): boolean {
  return pubs.some((p) => ['programada', 'publicando', 'reintentando'].includes(p.estado) || p.destinos.some((d) => d.estado === 'ok' || d.estado === 'publicando' || d.dudoso))
}

/** Título de entrada: «Subida 28/12». */
export const tituloInicial = (fecha: string) => `Subida ${fecha.slice(8, 10)}/${fecha.slice(5, 7)}`

/** Texto alternativo automático: «Carrusel de Sabor y Aroma con avena y pasta de maní». */
export function altSubida(tipo: TipoSubida, nombres: string[]): string {
  const unicos = [...new Set(nombres.map((n) => n.trim()).filter(Boolean))]
  const lista = unicos.length > 1 ? `${unicos.slice(0, -1).join(', ')} y ${unicos[unicos.length - 1]}` : unicos[0] ?? ''
  const inicio = tipo === 'carrusel' ? 'Carrusel de fotos de Sabor y Aroma' : 'Foto de Sabor y Aroma'
  return (lista ? `${inicio} con ${lista}.` : `${inicio}.`).slice(0, 1000)
}

/**
 * Por qué no se puede borrar una subida (null si se puede). Lo que ya salió (o pudo haber salido) queda en el registro
 * para siempre, con sus archivos; lo programado se cancela primero.
 */
export function bloqueoSubida(pubs: { estado: string; destinos: { estado: string; dudoso: boolean }[] }[], exportando: boolean): { motivo: string; enlace: string | null } | null {
  if (pubs.some((p) => p.destinos.some((d) => d.estado === 'ok' || d.estado === 'publicando' || d.dudoso)))
    return { motivo: 'Ya salió en Instagram o Facebook: queda en el registro con sus archivos y no se puede borrar.', enlace: null }
  const pendientes = pubs.filter((p) => ['programada', 'publicando', 'reintentando'].includes(p.estado)).length
  if (pendientes) return { motivo: `Tiene ${pendientes === 1 ? 'una publicación programada' : `${pendientes} publicaciones programadas`}: cancelala primero en Publicaciones.`, enlace: '/publicaciones' }
  if (exportando) return { motivo: 'Se están preparando sus archivos para publicar: esperá a que termine.', enlace: null }
  return null
}
