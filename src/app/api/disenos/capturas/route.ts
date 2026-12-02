import { revalidatePath } from 'next/cache'
import { esMismoOrigen } from '@/lib/mismo-origen'
import { MAX_CAPTURAS, PESO_MAXIMO_CAPTURA } from '@/lib/disenos/captura-reglas'
import { pedirCaptura } from '@/lib/disenos/captura'

// Importar captura (Creación › Diseños): campos «modo» (ajustar | nuevo), «diseno» (el que se ajusta), «pedido» (opcional)
// y «captura» (de 1 a 3 imágenes). Es una ruta y no una acción de servidor porque las acciones cortan en 1 MB.

const error = (mensaje: string, status: number) => Response.json({ error: mensaje }, { status })

export async function POST(req: Request) {
  if (!esMismoOrigen(req)) return error('Pedido no permitido.', 403)
  if (Number(req.headers.get('content-length') ?? 0) > MAX_CAPTURAS * PESO_MAXIMO_CAPTURA + 1024 * 1024) return error('Las capturas pesan demasiado (hasta 10 MB cada una).', 413)
  let datos: FormData
  try {
    datos = await req.formData()
  } catch {
    return error('No llegaron las capturas.', 400)
  }
  const modo = datos.get('modo') === 'ajustar' ? 'ajustar' : 'nuevo'
  const archivos = datos.getAll('captura').filter((x): x is File => x instanceof File && x.size > 0)
  if (!archivos.length) return error('Elegí al menos una captura.', 400)
  if (archivos.length > MAX_CAPTURAS) return error(`Hasta ${MAX_CAPTURAS} capturas por vez.`, 400)
  if (archivos.some((a) => a.size > PESO_MAXIMO_CAPTURA)) return error('Cada captura puede pesar hasta 10 MB.', 413)
  try {
    const r = await pedirCaptura({
      modo,
      disenoOrigen: Number(datos.get('diseno')) || null,
      pedido: String(datos.get('pedido') ?? ''),
      imagenes: await Promise.all(archivos.map(async (a) => Buffer.from(await a.arrayBuffer()))),
    })
    if ('error' in r) return error(r.error, 422)
    revalidatePath('/creacion/disenos/importar')
    return Response.json(r)
  } catch (e) {
    console.error('[captura]', e)
    return error('No se pudieron guardar las capturas. Probá de nuevo.', 500)
  }
}
