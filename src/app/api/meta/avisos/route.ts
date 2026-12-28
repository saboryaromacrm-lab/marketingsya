import { anotarAviso, conexionMensajes, idsCuenta, leerSecreto, pedirCompletar, registrarEventos } from '@/lib/mensajes/datos'
import { firmaValida } from '@/lib/mensajes/firma'
import { leerAviso } from '@/lib/mensajes/reglas'

// Avisos de Meta (webhooks): mensajes directos de Instagram y Messenger y comentarios de los posteos.
// Pública (Meta no tiene sesión): solo se acepta lo firmado con el secreto de la app, y solo de nuestra página o Instagram.

// Meta comprueba la dirección al configurar los avisos: devuelve el desafío si el token de verificación es el nuestro
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams
  const { verificacion } = await conexionMensajes()
  if (p.get('hub.mode') !== 'subscribe' || !verificacion || p.get('hub.verify_token') !== verificacion) return new Response('No', { status: 403 })
  return new Response(p.get('hub.challenge') ?? '', { headers: { 'content-type': 'text/plain; charset=utf-8' } })
}

const MAX_AVISO = 1_000_000

/** El cuerpo, cortando apenas pasa el tope (es pública: nadie tiene que poder llenar la memoria con un pedido enorme). */
async function cuerpoConTope(req: Request): Promise<string | null> {
  if (Number(req.headers.get('content-length') ?? 0) > MAX_AVISO) return null
  const lector = req.body?.getReader()
  const partes: Uint8Array[] = []
  for (let total = 0; lector;) {
    const { done, value } = await lector.read()
    if (done) break
    total += value.length
    if (total > MAX_AVISO) {
      await lector.cancel()
      return null
    }
    partes.push(value)
  }
  return Buffer.concat(partes).toString('utf8')
}

// Se guarda enseguida (Meta espera una respuesta rápida y reintenta si falla); los archivos y perfiles se completan en la cola
export async function POST(req: Request) {
  const cuerpo = await cuerpoConTope(req)
  if (cuerpo === null) return new Response('Muy grande', { status: 413 })
  const secreto = await leerSecreto()
  if (!secreto || !firmaValida(cuerpo, req.headers.get('x-hub-signature-256'), secreto)) return new Response('Firma inválida', { status: 403 })
  let datos: unknown
  try { datos = JSON.parse(cuerpo) } catch { return new Response('No es JSON', { status: 400 }) }
  await anotarAviso()
  const ids = await idsCuenta()
  const eventos = ids ? leerAviso(datos, ids) : []
  if (eventos.length) {
    await registrarEventos(eventos)
    await pedirCompletar()
  }
  return new Response('ok')
}
