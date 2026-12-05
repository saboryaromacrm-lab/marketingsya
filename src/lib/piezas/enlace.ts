// El link directo de la oferta en las piezas (05/12/2026, pedido de Lucas): al lado del QR del cierre,
// en la franja de las historias, en el pie del flyer y en el cierre de los videos.
// «tiendaonline.saboryaroma.com/l/ab3k9x» se dibuja en dos renglones: la tienda chica y el camino grande.
import { ajustar as aj, escaparHtml as e } from './html'

/** «tiendaonline.saboryaroma.com/l/ab3k9x» → ['tiendaonline.saboryaroma.com', '/l/ab3k9x']. */
export function partirEnlace(enlace: string): [string, string] {
  const i = enlace.indexOf('/')
  return i < 0 ? [enlace, ''] : [enlace.slice(0, i), enlace.slice(i)]
}

/** El bloque que reemplaza al texto junto al QR cuando la pieza tiene link: rótulo, tienda y camino resaltado. */
export function bloqueEnlace(enlace: string, o: { color: string; gris: string; tam?: number; rotulo?: string }): string {
  const tam = o.tam ?? 60
  const [tienda, camino] = partirEnlace(enlace)
  return `<div style="display: flex; flex-direction: column; gap: 4px; min-width: 0;">
    <div class="una" ${aj(18)} style="font-size: ${Math.round(tam * 0.42)}px; font-weight: 900; letter-spacing: 1.5px; text-transform: uppercase; color: ${o.gris};">${e(o.rotulo ?? 'La oferta, directo')}</div>
    <div class="una" ${aj(18)} style="font-size: ${Math.round(tam * 0.47)}px; font-weight: 800; color: ${o.gris};">${e(tienda)}</div>
    ${camino ? `<div class="una" ${aj(22)} style="font-size: ${tam}px; font-weight: 900; line-height: 1; letter-spacing: 0.5px; color: ${o.color};">${e(camino)}</div>` : ''}
  </div>`
}

/** En un renglón: la tienda normal y el camino en negrita («tiendaonline.saboryaroma.com<b>/l/ab3k9x</b>»). */
export function enlaceResaltado(enlace: string): string {
  const [tienda, camino] = partirEnlace(enlace)
  return `${e(tienda)}${camino ? `<b>${e(camino)}</b>` : ''}`
}
