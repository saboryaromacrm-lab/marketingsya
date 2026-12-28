import 'server-only'
import { createHmac } from 'node:crypto'
import type { RedMensajes } from '@/lib/db/esquema'
import { leerConfig } from '@/lib/configuracion'
import { clienteMeta, leerToken, tokenDePagina, type CuentasMeta } from './conexion'
import { ErrorMeta } from './errores'
import { graph, type Graph } from './graph'

// Mensajes directos y comentarios en la API de Meta. Los mensajes (Instagram y Messenger) y lo de la página de Facebook van
// con el token de la página; los comentarios de Instagram, con el del usuario del sistema (como las publicaciones).

/** Los permisos que suman los mensajes (aparte de los de publicar: sin estos, publicar sigue andando). */
export const PERMISOS_MENSAJES = ['pages_messaging', 'pages_manage_metadata', 'instagram_manage_messages', 'instagram_manage_comments', 'pages_read_user_content', 'pages_manage_engagement'] as const

// El token de la página no vence (sale del usuario del sistema): se guarda unos minutos para no pedirlo en cada mensaje
let tokenPagina: { pagina: string; token: string; hasta: number } | null = null

export type ClienteMensajes = { g: Graph; pg: Graph; cuentas: CuentasMeta }

export async function clienteMensajes(): Promise<ClienteMensajes> {
  const { g, cuentas } = await clienteMeta()
  const config = await leerConfig()
  if (!tokenPagina || tokenPagina.pagina !== cuentas.paginaId || tokenPagina.hasta < Date.now()) {
    tokenPagina = { pagina: cuentas.paginaId, token: await tokenDePagina(g, cuentas.paginaId), hasta: Date.now() + 10 * 60_000 }
  }
  return { g, pg: graph(tokenPagina.token, config.meta.versionApi), cuentas }
}

/** Que Meta mande los avisos de la página (mensajes, ecos y comentarios). Los de Instagram salen de la misma suscripción. */
export async function suscribirPagina(c: ClienteMensajes) {
  await c.pg.post(`${c.cuentas.paginaId}/subscribed_apps`, { subscribed_fields: 'messages,message_echoes,feed' })
}

/**
 * Comprueba el secreto de la app: con `appsecret_proof` (HMAC del token con el secreto) Meta rechaza el pedido si el secreto
 * no es el de la app del token. Gratis y sin cambiar nada.
 */
export async function probarSecreto(secreto: string): Promise<void> {
  const [token, config] = await Promise.all([leerToken(), leerConfig()])
  if (!token) throw new ErrorMeta({ mensaje: 'Primero cargá el token de Meta.', reintentable: false })
  const prueba = createHmac('sha256', secreto).update(token).digest('hex')
  try {
    await graph(token, config.meta.versionApi).get('me', { fields: 'id', appsecret_proof: prueba })
  } catch (e) {
    if (e instanceof ErrorMeta && /appsecret_proof/i.test(e.message)) {
      throw new ErrorMeta({ mensaje: 'Ese no es el secreto de la app del token. Copialo de nuevo de Meta: Configuración de la app › Básica › Clave secreta.', reintentable: false })
    }
    throw e
  }
}

export type Perfil = { nombre: string; usuario: string | null; foto: string | null }

/** Nombre, usuario y foto de una persona que escribió (Meta solo los da de quien mandó un mensaje). */
export async function perfil(c: ClienteMensajes, red: RedMensajes, id: string): Promise<Perfil> {
  if (red === 'instagram') {
    const r = await c.pg.get<{ name?: string; username?: string; profile_pic?: string }>(id, { fields: 'name,username,profile_pic' })
    return { nombre: r.name || r.username || '', usuario: r.username ?? null, foto: r.profile_pic ?? null }
  }
  const r = await c.pg.get<{ first_name?: string; last_name?: string; profile_pic?: string }>(id, { fields: 'first_name,last_name,profile_pic' })
  return { nombre: [r.first_name, r.last_name].filter(Boolean).join(' '), usuario: null, foto: r.profile_pic ?? null }
}

export type InfoPosteo = { enlace: string | null; imagen: string | null; texto: string | null }

/** El posteo de un comentario: link, imagen (para la miniatura) y texto. */
export async function infoPosteo(c: ClienteMensajes, red: RedMensajes, id: string): Promise<InfoPosteo> {
  if (red === 'instagram') {
    const r = await c.g.get<{ permalink?: string; media_url?: string; thumbnail_url?: string; caption?: string; media_type?: string }>(id, { fields: 'permalink,media_url,thumbnail_url,caption,media_type' })
    return { enlace: r.permalink ?? null, imagen: (r.media_type === 'VIDEO' ? r.thumbnail_url : r.media_url) ?? r.thumbnail_url ?? null, texto: r.caption ?? null }
  }
  const r = await c.pg.get<{ permalink_url?: string; full_picture?: string; message?: string }>(id, { fields: 'permalink_url,full_picture,message' })
  return { enlace: r.permalink_url ?? null, imagen: r.full_picture ?? null, texto: r.message ?? null }
}

type Pagina<T> = { data?: T[]; paging?: { next?: string; cursors?: { after?: string } } }

/** Recorre una lista de Meta página por página (hasta `tope` elementos), con el cursor `after`. */
export async function* recorrer<T>(g: Graph, ruta: string, parametros: Record<string, string | number>, tope: number): AsyncGenerator<T> {
  let despues: string | undefined
  let vistos = 0
  do {
    const r = await g.get<Pagina<T>>(ruta, { ...parametros, ...(despues ? { after: despues } : {}) })
    for (const x of r.data ?? []) {
      yield x
      if (++vistos >= tope) return
    }
    despues = r.paging?.next ? r.paging.cursors?.after : undefined
  } while (despues)
}

export type Conversacion = { id: string; updated_time?: string; participants?: { data?: { id: string; username?: string; name?: string }[] } }

/** Las conversaciones de Instagram o Messenger (sin `platform`, Meta da las de Messenger), de la más nueva a la más vieja. */
export const conversaciones = (c: ClienteMensajes, red: RedMensajes) =>
  recorrer<Conversacion>(c.pg, `${c.cuentas.paginaId}/conversations`, { ...(red === 'instagram' ? { platform: 'instagram' } : {}), fields: 'id,updated_time,participants', limit: 50 }, 2000)

/** Los mensajes de una conversación, del más nuevo al más viejo. */
export const mensajesDe = (c: ClienteMensajes, conversacion: string) =>
  recorrer<Record<string, unknown>>(c.pg, `${conversacion}/messages`, { fields: 'id,created_time,from,message,attachments,story,shares', limit: 50 }, 500)

/** Los posteos recientes (Instagram o la página), para importar sus comentarios. */
export function posteosRecientes(c: ClienteMensajes, red: RedMensajes, desde: Date): AsyncGenerator<{ id: string; timestamp?: string; created_time?: string }> {
  const unix = Math.floor(desde.getTime() / 1000)
  if (red === 'instagram') return recorrer(c.g, `${c.cuentas.instagramId}/media`, { fields: 'id,timestamp', since: unix, limit: 50 }, 100)
  return recorrer(c.pg, `${c.cuentas.paginaId}/posts`, { fields: 'id,created_time', since: unix, limit: 50 }, 100)
}

type ComentarioApi = Record<string, unknown> & { replies?: { data?: unknown[] }; comments?: { data?: unknown[] } }

/** Los comentarios de un posteo, cada uno con sus respuestas. */
export async function* comentariosDe(c: ClienteMensajes, red: RedMensajes, posteo: string): AsyncGenerator<{ arriba: ComentarioApi; respuestas: unknown[] }> {
  const lista = red === 'instagram'
    ? recorrer<ComentarioApi>(c.g, `${posteo}/comments`, { fields: 'id,text,timestamp,username,from,hidden,replies{id,text,timestamp,username,from,hidden}', limit: 50 }, 300)
    : recorrer<ComentarioApi>(c.pg, `${posteo}/comments`, { fields: 'id,message,created_time,from,is_hidden,comments{id,message,created_time,from,is_hidden}', filter: 'toplevel', limit: 50 }, 300)
  for await (const arriba of lista) yield { arriba, respuestas: (red === 'instagram' ? arriba.replies : arriba.comments)?.data ?? [] }
}

export type MensajeSaliente =
  | { text: string }
  | { attachment: { type: 'image'; payload: { url: string; is_reusable: false } } }
  | { attachment: { type: 'template'; payload: { template_type: 'generic'; elements: { title: string; subtitle?: string; image_url?: string; default_action?: { type: 'web_url'; url: string }; buttons: { type: 'web_url'; url: string; title: string }[] }[] } } }

/** Manda un mensaje directo (o la respuesta privada a un comentario). Devuelve el id del mensaje y de la persona. */
export async function enviarMensaje(c: ClienteMensajes, destino: { id: string } | { comment_id: string }, mensaje: MensajeSaliente) {
  const r = await c.pg.post<{ message_id?: string; recipient_id?: string }>(`${c.cuentas.paginaId}/messages`, {
    recipient: JSON.stringify(destino),
    message: JSON.stringify(mensaje),
    ...('id' in destino ? { messaging_type: 'RESPONSE' } : {}),
  }, { final: true })
  return { mid: r.message_id ?? null, persona: r.recipient_id ?? null }
}

/** Responde un comentario en público. Devuelve el id de la respuesta. */
export async function responderComentario(c: ClienteMensajes, red: RedMensajes, comentario: string, texto: string): Promise<string | null> {
  const r = red === 'instagram'
    ? await c.g.post<{ id?: string }>(`${comentario}/replies`, { message: texto }, { final: true })
    : await c.pg.post<{ id?: string }>(`${comentario}/comments`, { message: texto }, { final: true })
  return r.id ?? null
}

export async function ocultarComentario(c: ClienteMensajes, red: RedMensajes, comentario: string, ocultar: boolean) {
  if (red === 'instagram') await c.g.post(comentario, { hide: ocultar })
  else await c.pg.post(comentario, { is_hidden: ocultar })
}

export async function borrarComentario(c: ClienteMensajes, red: RedMensajes, comentario: string) {
  await (red === 'instagram' ? c.g : c.pg).borrar(comentario)
}
