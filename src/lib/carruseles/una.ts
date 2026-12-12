// «Una sola imagen» (12/12/2026, pedido de Lucas: «quiero publicar un producto con su oferta, sin carrusel»).
// Reglas puras: el título automático y si el producto tiene oferta. Las usan la plantilla, el editor y el texto del posteo.
import type { EstiloCarrusel } from '@/lib/db/esquema'
import { fraseGrande } from './textos'
import type { DatosCarrusel, DatosHojas, DatosLanzamiento, DatosNutriofertas, ProductoNutri } from './tipos'

/** El título de entrada de Lanzamiento (si Lucas o «Fecha especial» lo cambiaron, la imagen usa el suyo). */
export const TITULO_LANZAMIENTO = '¡Lanzamos / nuestra / tienda online!'
export const TITULO_OFERTA_HOJAS = 'La / oferta / de la semana'

/** Si el producto lleva oferta: descuento, precio especial o pack / 3×2 / 2.ª unidad. */
export const conOferta = (it: Pick<ProductoNutri, 'descuento' | 'precioFijo' | 'oferta'> | null | undefined) =>
  !!it && (!!it.oferta || it.precioFijo != null || (it.descuento ?? 0) > 0)

/** Si la imagen muestra precio: Hojas según «Con precio», Lanzamiento según la casilla de la imagen, NutriOfertas siempre. */
export function muestraPrecio(estilo: EstiloCarrusel, d: DatosCarrusel): boolean {
  if (estilo === 'hojas') return (d as DatosHojas).conPrecio
  if (estilo === 'lanzamiento') return (d as DatosLanzamiento).una.conPrecio
  return estilo === 'nutriofertas'
}

/**
 * El título automático de la imagen (los renglones van separados por «/»):
 * - Hojas: la frase de la placa; si no, con oferta «La / oferta / de la semana» y sin oferta la frase grande de la categoría.
 * - NutriOfertas con «Ahorrá y festejá»: el título de arriba del diseño; con otro diseño, «NutriOferta / de la semana».
 * - Lanzamiento: el título de la portada si se cambió (Fecha especial); si no, «¡Llegó a / la tienda!» (o «en oferta» con precio y oferta).
 */
export function tituloUnaAuto(estilo: EstiloCarrusel, forma: string | null | undefined, d: DatosCarrusel, p: { fraseGrande?: string | null; categoria?: string | null } | undefined, kicker = 'NutriOferta'): string {
  if (estilo === 'hojas') {
    const h = d as DatosHojas
    const it = h.placas[0]?.productos[0]
    if (h.placas[0]?.frase) return h.placas[0].frase
    if (h.conPrecio && conOferta(it)) return TITULO_OFERTA_HOJAS
    return p?.fraseGrande || fraseGrande(p?.categoria)
  }
  if (estilo === 'nutriofertas') return forma === 'fiesta' ? (d as DatosNutriofertas).portada.titulo : `${kicker} / de la semana`
  const l = d as DatosLanzamiento
  if (l.portada.titulo && l.portada.titulo !== TITULO_LANZAMIENTO) return l.portada.titulo
  return l.una.conPrecio && conOferta(l.una.producto) ? '¡Llegó / en oferta!' : '¡Llegó a / la tienda!'
}

/** El título que sale: el que escribió Lucas o el automático. */
export function tituloUna(estilo: EstiloCarrusel, forma: string | null | undefined, d: DatosCarrusel, p: { fraseGrande?: string | null; categoria?: string | null } | undefined, kicker?: string): string {
  const propio = (d as { una?: { titulo?: string | null } }).una?.titulo
  return propio?.trim() ? propio : tituloUnaAuto(estilo, forma, d, p, kicker)
}

/** La etiqueta washi de Lanzamiento: «Nuevo», o lo de arriba del título si se cambió («¡Se viene!»). */
export const etiquetaLanzamiento = (d: DatosLanzamiento) => (!d.portada.kicker || d.portada.kicker === '¡Novedad!' ? 'Nuevo' : d.portada.kicker)
