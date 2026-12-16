import { esMismoOrigen } from '@/lib/mismo-origen'
import { FotoInvalida, PESO_MAXIMO_FOTO, subirFotoLibre } from '@/lib/disenos/fotos-libre'

// Subir una foto para sumar a un diseño (Creación › Diseños › Editar a mano): campo «archivo», JPG, PNG o WebP hasta
// 10 MB. Ruta y no acción de servidor porque las acciones cortan en 1 MB. Devuelve { src, prop } o { error }.

const error = (mensaje: string, status: number) => Response.json({ error: mensaje }, { status })

export async function POST(req: Request) {
  if (!esMismoOrigen(req)) return error('Pedido no permitido.', 403)
  if (Number(req.headers.get('content-length') ?? 0) > PESO_MAXIMO_FOTO + 1024 * 1024) return error('Pesa más de 10 MB.', 413)
  let datos: FormData
  try {
    datos = await req.formData()
  } catch {
    return error('No llegó la foto.', 400)
  }
  const a = datos.get('archivo')
  if (!(a instanceof File) || !a.size) return error('Elegí una foto.', 400)
  try {
    return Response.json(await subirFotoLibre(Buffer.from(await a.arrayBuffer())))
  } catch (e) {
    if (!(e instanceof FotoInvalida)) console.error('[foto de diseño]', e)
    return error(e instanceof FotoInvalida ? e.message : 'No se pudo guardar. Probá de nuevo.', 400)
  }
}
