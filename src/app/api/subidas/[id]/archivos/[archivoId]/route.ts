import { and, eq } from 'drizzle-orm'
import { db, esquema } from '@/lib/db'
import { esMismoOrigen } from '@/lib/mismo-origen'
import { PEDAZO } from '@/lib/video/propios/reglas'
import { recibirPedazo, terminarArchivo } from '@/lib/subidas/datos'

type Params = { params: Promise<{ id: string; archivoId: string }> }

/** El archivo tiene que ser de esa subida. */
async function delaSubida(p: Params['params']): Promise<number | null> {
  const { id, archivoId } = await p
  const [a] = await db.select({ id: esquema.subidaArchivos.id }).from(esquema.subidaArchivos).where(and(eq(esquema.subidaArchivos.id, Number(archivoId) || 0), eq(esquema.subidaArchivos.subidaId, Number(id) || 0)))
  return a?.id ?? null
}

// Un pedazo de la subida (cuerpo en crudo). «desde» es lo que ya llegó: si se corta, se sigue desde ahí.
export async function PUT(req: Request, { params }: Params) {
  if (!esMismoOrigen(req)) return Response.json({ error: 'Pedido no permitido.' }, { status: 403 })
  const archivoId = await delaSubida(params)
  if (!archivoId) return Response.json({ error: 'Esa subida ya no está abierta.' }, { status: 404 })
  const desde = Number(new URL(req.url).searchParams.get('desde'))
  if (!Number.isInteger(desde) || desde < 0) return Response.json({ error: 'Falta desde dónde sigue.' }, { status: 400 })
  if (Number(req.headers.get('content-length') ?? 0) > PEDAZO) return Response.json({ error: 'El pedazo es demasiado grande.' }, { status: 413 })
  const r = await recibirPedazo(archivoId, desde, new Uint8Array(await req.arrayBuffer()))
  return Response.json(r, { status: 'error' in r ? 409 : 200 })
}

// Llegó todo: la foto se prepara enseguida y el video va a la cola (se comprime a 1080p).
export async function POST(req: Request, { params }: Params) {
  if (!esMismoOrigen(req)) return Response.json({ error: 'Pedido no permitido.' }, { status: 403 })
  const archivoId = await delaSubida(params)
  if (!archivoId) return Response.json({ error: 'Esa subida ya no está abierta.' }, { status: 404 })
  const r = await terminarArchivo(archivoId)
  return Response.json(r, { status: 'error' in r ? 422 : 200 })
}
