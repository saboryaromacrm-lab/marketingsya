import { esMismoOrigen } from '@/lib/mismo-origen'
import { enviarFoto, textoDeError } from '@/lib/mensajes/enviar'

// Mandar una foto por mensaje directo (campo «foto»). Es una ruta y no una acción porque las acciones cortan en 1 MB.
const MAXIMO = 8 * 1024 * 1024 // Instagram acepta hasta 8 MB

const error = (mensaje: string, status: number) => Response.json({ error: mensaje }, { status })

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!esMismoOrigen(req)) return error('Pedido no permitido.', 403)
  const id = Number((await params).id)
  if (!Number.isInteger(id) || id <= 0) return error('Charla inválida.', 400)
  if (Number(req.headers.get('content-length') ?? 0) > MAXIMO + 1024 * 1024) return error('La foto pesa más de 8 MB.', 413)
  let archivo: FormDataEntryValue | null
  try { archivo = (await req.formData()).get('foto') } catch { return error('No llegó ninguna foto.', 400) }
  if (!(archivo instanceof File)) return error('No llegó ninguna foto.', 400)
  if (archivo.size > MAXIMO) return error('La foto pesa más de 8 MB.', 413)
  try {
    await enviarFoto(id, Buffer.from(await archivo.arrayBuffer()))
    return Response.json({ ok: true })
  } catch (e) {
    return error(textoDeError(e), 422)
  }
}
