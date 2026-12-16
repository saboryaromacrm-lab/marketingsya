import { respuestaHtml } from '@/lib/piezas/html'
import { leerBorrador, leerBorradorLibre } from '@/lib/disenos/borradores'
import { esFormatoVideo } from '@/lib/video/tipos'
import { htmlMuestra, productosPedidos, temaDeDiseno, videoMuestra } from '@/lib/disenos/muestra'
import { formaDe, formaSinVideo } from '@/lib/disenos/reglas'

// Vista previa de un diseño con productos de prueba (Creación › Diseños):
//   /render/diseno/4?placa=2               una placa (&historia=1: su versión 1080×1920, en carruseles)
//   /render/diseno/4?video=reel&vista=1    el video animado
//   &v=3            una versión (si no, la actual)
//   &productos=1,2  los productos de prueba (si no, los elegidos solos)
//   &a=<ajustes>    ajustes sin guardar (JSON en base64url), para ver en vivo lo que se está cambiando
//   &pl=<clave>     la distribución que propuso un retoque de la IA, todavía sin guardar (ver disenos/borradores.ts)
//   &lb=<clave>     lo editado a mano (libre y textos de entrada), todavía sin guardar (ver disenos/borradores.ts)
// La abre Chromium (con firma) para la miniatura, y Lucas (con su sesión) en la pantalla del diseño.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id)
  const q = new URL(req.url).searchParams
  let ajustes: unknown
  if (q.get('a')) {
    try {
      ajustes = JSON.parse(Buffer.from(q.get('a')!, 'base64url').toString('utf8'))
    } catch {
      return new Response('Ajustes inválidos', { status: 400 })
    }
  }
  const v = Number(q.get('v')) || null
  const lb = leerBorradorLibre(q.get('lb'))
  const d = Number.isInteger(id) && id > 0 ? await temaDeDiseno(id, v, ajustes, leerBorrador(q.get('pl')), lb) : null
  if (!d) return new Response('No existe ese diseño', { status: 404 })
  const ids = await productosPedidos(q.get('productos'), d.base)
  const video = q.get('video')
  if (video) {
    if (!esFormatoVideo(video) || d.base === 'hojas' || d.base === 'catalogo' || formaSinVideo(formaDe(d.tema))) return new Response('No existe ese video', { status: 404 })
    const r = await videoMuestra(d.base, d.variante, d.tema, ids, video, q.get('vista') === '1')
    return respuestaHtml(r.html)
  }
  const html = await htmlMuestra(d.base, d.variante, d.tema, ids, Number(q.get('placa') ?? 1) || 1, q.get('historia') === '1')
  if (!html) return new Response('No existe esa placa', { status: 404 })
  return respuestaHtml(html)
}
