import { esMismoOrigen } from '@/lib/mismo-origen'
import { empezarArchivo } from '@/lib/subidas/datos'

// Empezar a subir una foto o un video a una subida propia: { nombre, tamano, tipo } → { id, pedazo }.
// Después van los pedazos (PUT …/archivos/N?desde=…) y al final POST …/archivos/N para que se prepare.
// Son rutas y no acciones de servidor porque las acciones cortan en 1 MB.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!esMismoOrigen(req)) return Response.json({ error: 'Pedido no permitido.' }, { status: 403 })
  const { id } = await params
  let datos: { nombre?: unknown; tamano?: unknown; tipo?: unknown }
  try { datos = await req.json() } catch { return Response.json({ error: 'Pedido inválido.' }, { status: 400 }) }
  const r = await empezarArchivo(Number(id), { nombre: String(datos.nombre ?? ''), tamano: Number(datos.tamano), tipoMime: String(datos.tipo ?? '') })
  return Response.json(r, { status: 'error' in r ? 422 : 200 })
}
