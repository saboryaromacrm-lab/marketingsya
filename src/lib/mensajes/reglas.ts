import type { Adjunto, AutorMensaje, RedMensajes, TipoAdjunto } from '@/lib/db/esquema'

// Centro de mensajes: reglas puras (sin base ni red), con pruebas.
// Meta avisa por webhooks («avisos») los mensajes directos de Instagram y Messenger y los comentarios de los posteos;
// acá se leen esos avisos (y lo que trae la importación de los últimos 30 días) y se pasan a eventos simples.

export const REDES: Record<RedMensajes, string> = { instagram: 'Instagram', facebook: 'Facebook' }

/** Lo que Meta deja contestar por mensaje directo: 24 h desde el último mensaje de la persona. */
export const VENTANA_MS = 24 * 3600_000
/** Un comentario se puede contestar por privado una sola vez y dentro de los 7 días. */
export const PRIVADO_MS = 7 * 24 * 3600_000
export const DIAS_IMPORTAR = 30

/** Cómo terminó la importación: cuántas partes se intentaron, cuáles fallaron enteras y cuántas charlas o posteos sueltos. */
export type ResultadoImportacion = { partes: number; fallidas: { parte: string; error: string }[]; fallas: number; primerError: string }

/** El cartel del final: «Listo», «Listo, menos: …» con lo que dijo Meta, o error si no salió ninguna parte. */
export function resumenImportacion(r: ResultadoImportacion): { estado: 'lista' | 'error'; detalle: string } {
  const partes = r.fallidas.map((f) => `${f.parte} (${f.error})`).join(' · ')
  if (r.partes > 0 && r.fallidas.length >= r.partes) return { estado: 'error', detalle: `No se pudo importar: ${partes}` }
  const sueltas = r.fallas ? `${r.fallas} que Meta no dejó leer (${r.primerError})` : ''
  const menos = [partes, sueltas].filter(Boolean).join(' · ')
  return { estado: 'lista', detalle: menos ? `Listo, menos: ${menos}` : 'Listo' }
}
export const MAX_TEXTO = 1000 // Instagram corta los mensajes en 1.000 letras
export const MAX_COMENTARIO = 2200

export type EventoMensaje = {
  clase: 'mensaje'
  red: RedMensajes
  persona: string // el id de la persona para la página o el Instagram (PSID o IGSID)
  autor: Exclude<AutorMensaje, 'plataforma'> // cliente, o «app»: contestaste desde el celular (el eco)
  externo: string
  texto: string
  adjuntos: Adjunto[]
  en: Date
  borrado?: boolean // la persona anuló el mensaje
  nombre?: string // en la importación vienen el nombre y el usuario (en los avisos, se piden después)
  usuario?: string | null
}

export type EventoComentario = {
  clase: 'comentario'
  red: RedMensajes
  accion: 'nuevo' | 'editado' | 'borrado' | 'oculto' | 'visible'
  externo: string // el comentario
  hilo: string // el comentario de arriba (las respuestas van en su charla)
  posteo: string
  persona: string
  nombre: string
  usuario: string | null
  autor: Exclude<AutorMensaje, 'plataforma'>
  texto: string
  adjuntos: Adjunto[]
  en: Date
  oculto?: boolean // en la importación: ya estaba oculto
}

export type Evento = EventoMensaje | EventoComentario
export type IdsCuenta = { pagina: string; instagram: string | null }

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {})
const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const txt = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '')
const url = (v: unknown): string | null => { const s = txt(v); return /^https:\/\//.test(s) ? s : null }

/** Fecha de Meta: milisegundos (mensajes), segundos (comentarios de Facebook) o texto ISO (la API). */
export function fechaMeta(v: unknown, siNo = new Date()): Date {
  if (typeof v === 'number' && Number.isFinite(v)) return new Date(v < 1e12 ? v * 1000 : v)
  if (typeof v === 'string' && v) {
    const d = new Date(/^\d+$/.test(v) ? Number(v) * (v.length <= 10 ? 1000 : 1) : v.replace(/([+-]\d{2})(\d{2})$/, '$1:$2'))
    if (!Number.isNaN(d.getTime())) return d
  }
  return siNo
}

const TIPOS_ADJUNTO: Record<string, TipoAdjunto> = {
  image: 'imagen', animated_image: 'imagen', sticker: 'imagen', photo: 'imagen',
  video: 'video', audio: 'audio', file: 'archivo',
  story_mention: 'mencion',
  share: 'compartido', ig_reel: 'compartido', reel: 'compartido', ig_post: 'compartido', fallback: 'compartido', template: 'compartido',
}

/** Un adjunto de un aviso (`{type, payload: {url, title}}`). `url` queda solo si hay un archivo para bajar. */
function adjuntoDeAviso(a: unknown): Adjunto | null {
  const x = obj(a), p = obj(x.payload)
  const tipo = TIPOS_ADJUNTO[txt(x.type)]
  if (!tipo) return null
  const u = url(p.url)
  const titulo = txt(p.title || x.title).slice(0, 300) || null
  if (tipo === 'compartido') {
    // Un posteo o reel compartido trae el archivo (se baja: el link de Meta se vence) y a veces un link fijo para abrirlo.
    // Un link compartido (fallback, template) es la dirección que eligió la persona: se muestra para abrir, nunca se baja.
    const soloLink = x.type === 'fallback' || x.type === 'template'
    const enlace = url(x.url) ?? url(p.link) ?? (soloLink ? u : null)
    if (!enlace && !u) return null
    return { tipo, titulo, ...(enlace ? { enlace } : {}), ...(u && !soloLink && u !== enlace ? { url: u } : {}) }
  }
  return u ? { tipo, url: u, titulo } : null
}

/** Un adjunto de la API de conversaciones (importación): `image_data`, `video_data` o `file_url`. */
function adjuntoDeApi(a: unknown): Adjunto | null {
  const x = obj(a)
  const mime = txt(x.mime_type).toLowerCase()
  const img = url(obj(x.image_data).url) ?? url(obj(x.image_data).preview_url)
  const vid = url(obj(x.video_data).url)
  const archivo = url(x.file_url)
  const nombre = txt(x.name).slice(0, 200) || null
  if (vid || mime.startsWith('video/')) return vid || archivo ? { tipo: 'video', url: (vid ?? archivo)!, mime: mime || null, titulo: nombre } : null
  if (img) return { tipo: 'imagen', url: img, mime: mime || null, titulo: nombre }
  if (archivo) return { tipo: mime.startsWith('audio/') ? 'audio' : mime.startsWith('image/') ? 'imagen' : 'archivo', url: archivo, mime: mime || null, titulo: nombre }
  return null
}

const SIN_SOPORTE = 'Mensaje que Meta no deja ver acá (abrilo en la app).'

/** Un mensaje de un aviso (`entry[].messaging[]`). null: no es un mensaje (leído, entregado, reacción…) o no es de nuestra cuenta. */
function mensajeDeAviso(red: RedMensajes, nuestros: Set<string>, ev: Record<string, unknown>): EventoMensaje | null {
  const m = obj(ev.message)
  const mid = txt(m.mid)
  if (!mid) return null
  const de = txt(obj(ev.sender).id), para = txt(obj(ev.recipient).id)
  const eco = m.is_echo === true || nuestros.has(de)
  const persona = eco ? para : de
  if (!persona || nuestros.has(persona)) return null
  const adjuntos = lista(m.attachments).map(adjuntoDeAviso).filter((a): a is Adjunto => !!a)
  const historia = obj(obj(m.reply_to).story)
  if (url(historia.url)) adjuntos.unshift({ tipo: 'historia', url: url(historia.url)! })
  const texto = txt(m.text).slice(0, 4000) || (m.is_unsupported === true ? SIN_SOPORTE : '')
  return { clase: 'mensaje', red, persona, autor: eco ? 'app' : 'cliente', externo: mid, texto, adjuntos, en: fechaMeta(ev.timestamp), ...(m.is_deleted === true ? { borrado: true } : {}) }
}

const ACCION_FB: Record<string, EventoComentario['accion']> = { add: 'nuevo', edited: 'editado', remove: 'borrado', hide: 'oculto', unhide: 'visible' }

/** Un comentario de un aviso: Instagram (`field: comments`) o el feed de la página (`field: feed`, `item: comment`). */
function comentarioDeAviso(red: RedMensajes, ids: IdsCuenta, cambio: Record<string, unknown>): EventoComentario | null {
  const v = obj(cambio.value)
  if (red === 'instagram') {
    if (cambio.field !== 'comments') return null
    const id = txt(v.id), de = obj(v.from), posteo = txt(obj(v.media).id)
    if (!id || !posteo || !txt(de.id)) return null
    const nuestro = txt(de.id) === ids.instagram
    return {
      clase: 'comentario', red, accion: 'nuevo', externo: id, hilo: txt(v.parent_id) || id, posteo,
      persona: txt(de.id), nombre: txt(de.username), usuario: txt(de.username) || null, autor: nuestro ? 'app' : 'cliente',
      texto: txt(v.text).slice(0, 4000), adjuntos: [], en: fechaMeta(v.timestamp ?? v.created_time),
    }
  }
  // Del feed solo sirven los comentarios (llegan también reacciones y posteos). Va como expresión y no entre comillas:
  // la prueba de la fuente de íconos toma cualquier palabra entre comillas que sea el nombre de un ícono
  if (cambio.field !== 'feed' || !/^comment$/.test(txt(v.item))) return null
  const accion = ACCION_FB[txt(v.verb)]
  const id = txt(v.comment_id), posteo = txt(v.post_id)
  if (!accion || !id || !posteo) return null
  const de = obj(v.from)
  const padre = txt(v.parent_id)
  const foto = url(v.photo)
  return {
    clase: 'comentario', red, accion, externo: id, hilo: padre && padre !== posteo ? padre : id, posteo,
    persona: txt(de.id) || `anonimo-${id}`, nombre: txt(de.name), usuario: null, autor: txt(de.id) === ids.pagina ? 'app' : 'cliente',
    texto: txt(v.message).slice(0, 4000), adjuntos: foto ? [{ tipo: 'imagen', url: foto }] : [], en: fechaMeta(v.created_time),
  }
}

/**
 * Los eventos de un aviso de Meta. Solo los de nuestra página o nuestro Instagram: lo demás (y la prueba del panel de Meta,
 * que llega con ids inventados) se ignora. Sin texto ni adjuntos tampoco cuenta (reacciones, «visto»).
 */
export function leerAviso(cuerpo: unknown, ids: IdsCuenta): Evento[] {
  const c = obj(cuerpo)
  const red: RedMensajes | null = c.object === 'instagram' ? 'instagram' : c.object === 'page' ? 'facebook' : null
  if (!red) return []
  const nuestros = new Set([ids.pagina, ids.instagram].filter((x): x is string => !!x))
  const eventos: Evento[] = []
  for (const e of lista(c.entry)) {
    const entrada = obj(e)
    if (!nuestros.has(txt(entrada.id))) continue
    for (const ev of lista(entrada.messaging)) {
      const m = mensajeDeAviso(red, nuestros, obj(ev))
      if (m && (m.texto || m.adjuntos.length || m.borrado)) eventos.push(m)
    }
    for (const cambio of lista(entrada.changes)) {
      const k = comentarioDeAviso(red, ids, obj(cambio))
      if (k) eventos.push(k)
    }
  }
  return eventos
}

/** Un mensaje de la API de conversaciones (importación de los últimos 30 días). */
export function mensajeDeApi(red: RedMensajes, ids: IdsCuenta, persona: string, m: unknown): EventoMensaje | null {
  const x = obj(m)
  const id = txt(x.id)
  if (!id) return null
  const de = txt(obj(x.from).id)
  const nuestro = de === ids.pagina || de === ids.instagram
  const adjuntos = lista(obj(x.attachments).data).map(adjuntoDeApi).filter((a): a is Adjunto => !!a)
  const historia = obj(x.story)
  const mencion = url(obj(historia.mention).link), respuesta = url(obj(historia.reply_to).link)
  if (mencion) adjuntos.push({ tipo: 'mencion', url: mencion })
  if (respuesta) adjuntos.unshift({ tipo: 'historia', url: respuesta })
  for (const s of lista(obj(x.shares).data)) {
    const enlace = url(obj(s).link)
    if (enlace) adjuntos.push({ tipo: 'compartido', enlace, titulo: txt(obj(s).name).slice(0, 300) || null })
  }
  const texto = txt(x.message).slice(0, 4000)
  if (!texto && !adjuntos.length) return null
  return { clase: 'mensaje', red, persona, autor: nuestro ? 'app' : 'cliente', externo: id, texto, adjuntos, en: fechaMeta(x.created_time) }
}

/** Un comentario de la API (importación). `hilo`: el comentario de arriba si es una respuesta. */
export function comentarioDeApi(red: RedMensajes, ids: IdsCuenta, posteo: string, c: unknown, hilo?: string): EventoComentario | null {
  const x = obj(c)
  const id = txt(x.id)
  if (!id) return null
  const de = obj(x.from)
  const persona = txt(de.id) || `anonimo-${id}`
  const usuario = txt(x.username) || txt(de.username) || null
  return {
    clase: 'comentario', red, accion: 'nuevo', externo: id, hilo: hilo ?? id, posteo, ...(x.hidden === true || x.is_hidden === true ? { oculto: true } : {}),
    persona, nombre: txt(de.name) || usuario || '', usuario,
    autor: persona === ids.pagina || persona === ids.instagram ? 'app' : 'cliente',
    texto: txt(x.text ?? x.message).slice(0, 4000), adjuntos: [], en: fechaMeta(x.timestamp ?? x.created_time),
  }
}

const VISTA_ADJUNTO: Record<TipoAdjunto, string> = {
  imagen: '📷 Foto', video: '🎥 Video', audio: '🎤 Audio', archivo: '📎 Archivo', historia: 'Respondió a tu historia',
  mencion: 'Te mencionó en su historia', compartido: '↪ Compartió un posteo', tarjeta: '🛒 Producto',
}

/** La línea que se ve en la lista: el texto o qué mandó, con «Vos:» si lo escribiste vos. */
export function vistaPrevia(autor: AutorMensaje, texto: string, adjuntos: Adjunto[]): string {
  const base = texto.trim().replace(/\s+/g, ' ') || (adjuntos[0] ? VISTA_ADJUNTO[adjuntos[0].tipo] : '')
  return `${autor === 'cliente' ? '' : 'Vos: '}${base}`.slice(0, 160)
}

/** Cuánto queda para contestar por mensaje directo (0: se cerró). */
export function quedaVentana(ultimoCliente: Date | null, ahora = new Date()): number {
  return ultimoCliente ? Math.max(0, ultimoCliente.getTime() + VENTANA_MS - ahora.getTime()) : 0
}

/** «23 h para contestar», «40 min para contestar». */
export function textoVentana(ms: number): string {
  if (ms <= 0) return 'Pasaron más de 24 h'
  const min = Math.ceil(ms / 60_000)
  return min < 60 ? `${min} min para contestar` : `${Math.floor(min / 60)} h para contestar`
}

/** Si se puede contestar un comentario por privado: una sola vez y dentro de los 7 días. */
export function privadoPosible(comentarioEn: Date, privadoEn: Date | null, ahora = new Date()): boolean {
  return !privadoEn && ahora.getTime() - comentarioEn.getTime() < PRIVADO_MS
}

/** Para seguir la charla fuera de la ventana: el chat en Instagram (por el usuario) o la bandeja de la página en Meta. */
export function enlaceApp(red: RedMensajes, usuario: string | null, paginaId: string | null): string {
  if (red === 'instagram' && usuario && /^[\w.]+$/.test(usuario)) return `https://ig.me/m/${usuario}`
  return `https://business.facebook.com/latest/inbox/all${paginaId ? `?asset_id=${paginaId}` : ''}`
}

// Etiquetas de los contactos: las arma Lucas; el color sale de esta lista (los de la interfaz, como el ERP)
export const COLORES_ETIQUETA = ['verde', 'azul', 'naranja', 'rojo', 'violeta', 'gris'] as const
export type ColorEtiqueta = (typeof COLORES_ETIQUETA)[number]
export const MAX_ETIQUETAS = 30

export function limpiarEtiqueta(v: { nombre?: unknown; color?: unknown }): { nombre: string; color: ColorEtiqueta } | null {
  const nombre = txt(v.nombre).trim().replace(/\s+/g, ' ').slice(0, 24)
  if (!nombre) return null
  const color = COLORES_ETIQUETA.find((c) => c === v.color) ?? 'gris'
  return { nombre, color }
}

// Respuestas guardadas: un título corto para elegirla y el texto que se pega en la caja
export type Guardada = { titulo: string; texto: string }
export const MAX_GUARDADAS = 40

export function limpiarGuardadas(v: unknown): Guardada[] {
  const vistas = new Set<string>()
  return lista(v)
    .map((g) => ({ titulo: txt(obj(g).titulo).trim().replace(/\s+/g, ' ').slice(0, 40), texto: txt(obj(g).texto).trim().slice(0, MAX_TEXTO) }))
    .filter((g) => g.titulo && g.texto && !vistas.has(g.titulo.toLowerCase()) && vistas.add(g.titulo.toLowerCase()))
    .slice(0, MAX_GUARDADAS)
}

// Palabras que no sirven para buscar productos en lo que escribió la persona (saludos, preguntas, conectores)
const VACIAS = new Set(('hola buenas buenos dias tardes noches gracias muchas favor quiero queria quisiera tienen tenes hay precio precios ' +
  'cuanto sale salen cuesta cuestan vale valen consulta consultar pregunta saber info informacion para como ' +
  'donde cuando este esta esto estos estas tiene venden vendes envio envios retiro sucursal local ' +
  'algo alguno alguna otro otra todo todos mucho poco bien mal unos unas desde hasta pero porque sobre entre ' +
  'kilo kilos gramos medio paquete paquetes unidad unidades caja cajas').split(' '))

/** Palabras de lo que escribió la persona para buscar en el catálogo (para «Sugerir respuesta»). */
export function palabrasParaBuscar(textos: string[], max = 6): string[] {
  const vistas = new Set<string>()
  const salida: string[] = []
  for (const t of textos.slice().reverse()) {
    for (const p of t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/[^a-z0-9]+/)) {
      if (p.length < 4 || /^\d+$/.test(p) || VACIAS.has(p) || vistas.has(p)) continue
      vistas.add(p)
      salida.push(p)
      if (salida.length >= max) return salida
    }
  }
  return salida
}

// La bandeja: qué se ve (en la dirección de la página, así al volver sigue igual)
export const VISTAS = ['todos', 'sinleer', 'mensajes', 'comentarios', 'archivo'] as const
export type VistaBandeja = (typeof VISTAS)[number]
export type FiltrosBandeja = { ver: VistaBandeja; red: RedMensajes | null; etiqueta: number | null; q: string; c: number | null; mas: number }
export const POR_PAGINA = 50

type Parametros = Record<string, string | string[] | undefined>
const uno = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? ''
const entero = (v: string) => { const n = Number(v); return Number.isInteger(n) && n > 0 ? n : null }

export function leerFiltrosBandeja(p: Parametros): FiltrosBandeja {
  const red = uno(p.red)
  return {
    ver: VISTAS.find((v) => v === uno(p.ver)) ?? 'todos',
    red: red === 'instagram' || red === 'facebook' ? red : null,
    etiqueta: entero(uno(p.etiqueta)),
    q: uno(p.q).trim().slice(0, 80),
    c: entero(uno(p.c)),
    mas: Math.min(entero(uno(p.mas)) ?? 1, 20),
  }
}

/** La dirección de la bandeja con un cambio (lo que queda igual a lo de entrada no se escribe). */
export function hrefBandeja(f: FiltrosBandeja, cambio: Partial<FiltrosBandeja> = {}): string {
  const x = { ...f, ...cambio }
  const u = new URLSearchParams()
  if (x.ver !== 'todos') u.set('ver', x.ver)
  if (x.red) u.set('red', x.red)
  if (x.etiqueta) u.set('etiqueta', String(x.etiqueta))
  if (x.q) u.set('q', x.q)
  if (x.mas > 1) u.set('mas', String(x.mas))
  if (x.c) u.set('c', String(x.c))
  const s = u.toString()
  return `/mensajes${s ? `?${s}` : ''}`
}
