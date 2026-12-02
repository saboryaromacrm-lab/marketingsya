import { revalidatePath } from 'next/cache'
import { esMismoOrigen } from '@/lib/mismo-origen'
import { PESO_MAXIMO_ADORNO } from '@/lib/disenos/adornos-reglas'
import { AdornoInvalido, subirAdorno } from '@/lib/disenos/adornos'
import type { AdornoBiblioteca } from '@/lib/disenos/adornos-reglas'

// Subir adornos a la biblioteca (Creación › Diseños › Adornos): campo «archivo», de 1 a 12 imágenes (PNG, WebP o SVG,
// hasta 5 MB cada una). Ruta y no acción de servidor porque las acciones cortan en 1 MB.
// Devuelve, por archivo, el adorno nuevo o por qué no se pudo.

const MAX_ARCHIVOS = 12
const error = (mensaje: string, status: number) => Response.json({ error: mensaje }, { status })

export async function POST(req: Request) {
  if (!esMismoOrigen(req)) return error('Pedido no permitido.', 403)
  if (Number(req.headers.get('content-length') ?? 0) > MAX_ARCHIVOS * PESO_MAXIMO_ADORNO + 1024 * 1024) return error('Pesan demasiado (hasta 5 MB cada uno).', 413)
  let datos: FormData
  try {
    datos = await req.formData()
  } catch {
    return error('No llegaron los archivos.', 400)
  }
  const archivos = datos.getAll('archivo').filter((x): x is File => x instanceof File && x.size > 0)
  if (!archivos.length) return error('Elegí al menos un archivo.', 400)
  if (archivos.length > MAX_ARCHIVOS) return error(`Hasta ${MAX_ARCHIVOS} por vez.`, 400)
  const resultados: { archivo: string; adorno?: AdornoBiblioteca; error?: string }[] = []
  for (const a of archivos) {
    try {
      if (a.size > PESO_MAXIMO_ADORNO) throw new AdornoInvalido('Pesa más de 5 MB.')
      resultados.push({ archivo: a.name, adorno: await subirAdorno(a.name, Buffer.from(await a.arrayBuffer())) })
    } catch (e) {
      if (!(e instanceof AdornoInvalido)) console.error('[adorno]', e)
      resultados.push({ archivo: a.name, error: e instanceof AdornoInvalido ? e.message : 'No se pudo guardar. Probá de nuevo.' })
    }
  }
  revalidatePath('/creacion/disenos')
  return Response.json({ resultados })
}
