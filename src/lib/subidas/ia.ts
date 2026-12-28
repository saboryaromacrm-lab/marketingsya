import 'server-only'
import sharp from 'sharp'
import { eq, inArray } from 'drizzle-orm'
import { db, esquema } from '@/lib/db'
import { leerConfig } from '@/lib/configuracion'
import { rutaSegura } from '@/lib/media'
import { ErrorIA, llamarClaude } from '@/lib/ia/claude'
import { sistemaMarca } from '@/lib/ia/contexto'
import { archivosDeSubida } from './datos'
import { cuentaArchivos, TIPOS } from './reglas'

// «Escribir con IA»: el texto del posteo de una subida propia, mirando las fotos (hasta 4, achicadas: sale barato).
// De los videos va su miniatura. Con la voz de la marca y las reglas de siempre (sin promesas medicinales ni precios inventados).

const { subidas, productos } = esquema
const MAX_IMAGENES = 4

export async function escribirTextoSubida(id: number, actual: string): Promise<string> {
  const [s] = await db.select().from(subidas).where(eq(subidas.id, id))
  if (!s) throw new ErrorIA('Esa subida ya no existe.')
  const archivos = (await archivosDeSubida(id)).filter((a) => a.estado === 'lista')
  const elegidos = archivos.slice(0, MAX_IMAGENES)
  const imagenes = (await Promise.all(elegidos.map(async (a) => {
    const ruta = rutaSegura((a.clase === 'foto' ? a.archivo : a.miniatura) ?? '')
    if (!ruta) return null
    const datos = await sharp(ruta).resize(512, 512, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 75 }).toBuffer().catch(() => null)
    return datos ? { type: 'image' as const, source: { type: 'base64' as const, media_type: 'image/jpeg' as const, data: datos.toString('base64') } } : null
  }))).filter((x) => !!x)
  if (!imagenes.length) throw new ErrorIA('Todavía no hay fotos listas para mirar.')
  const c = await leerConfig()
  const nombres = s.productos.length ? (await db.select({ nombre: productos.nombreSugerido }).from(productos).where(inArray(productos.id, s.productos.slice(0, 20)))).map((x) => x.nombre) : []
  const clases = archivos.map((a) => a.clase)
  const pedido = `Estas son ${elegidos.length < archivos.length ? `las primeras ${elegidos.length} de ` : ''}${cuentaArchivos(clases)} que Lucas va a publicar como ${TIPOS[s.tipo].nombre.toLowerCase()} en Instagram y Facebook${s.titulo ? ` (nombre interno: «${s.titulo.slice(0, 80)}»)` : ''}. De los videos ves un solo cuadro.
${nombres.length ? `Productos del catálogo que aparecen: ${nombres.join(', ')}.\n` : ''}Escribí el texto del posteo mirando lo que se ve: un gancho en la primera línea, 2 o 3 renglones cortos sobre lo que muestran (sin inventar productos, precios ni promociones que no se vean o no estén en la lista), la tienda (${c.contacto.web}, sin mínimo de compra), el WhatsApp (${c.contacto.whatsapp}) y al final los hashtags fijos más 1 o 2 del tema. Máximo 600 letras.
${actual.trim() ? `Lucas ya escribió esto (tomalo como base, no lo copies): «${actual.trim().slice(0, 1500)}»\n` : ''}Respondé solo con el texto del posteo, sin comillas ni explicaciones.`
  const { texto } = await llamarClaude({
    tipo: 'textoFotos',
    system: sistemaMarca(c),
    mensajes: [{ role: 'user', content: [...imagenes, { type: 'text', text: pedido }] }],
    maxTokens: 4000,
  })
  return texto.slice(0, 2200)
}
