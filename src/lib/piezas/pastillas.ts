// Pastillas de cualidades (22/12/2026, borrador aprobado): «SIN TACC», «SIN SAL AGREGADA»… las elige Lucas en el editor
// (hasta 3 por producto) y van cerca del nombre. Verde oscuro de la marca con letra blanca, en mayúscula; el diseño
// elegido cambia el color al final (aplicarTema), como todo lo demás.

import { escaparHtml as e } from './html'
import { el } from '@/lib/disenos/libre-reglas'

const OSCURO = '#0b3b2e'

export type OpcionesPastillas = {
  tam?: number // letra en px de 1080 (28 en las placas de un producto)
  max?: number // cuántas como mucho (en los grupos, una)
  ancho?: number // ancho disponible, para saber si pasan a dos renglones
  alinear?: 'left' | 'center' | 'right'
  fondo?: string
  color?: string
  estilo?: string // lugar (position, top…) o márgenes
  clave?: string // parte para el editor a mano
}

const anchoPastilla = (t: string, tam: number) => t.length * tam * 0.58 + tam * 1.45

/** Cuántos renglones ocupan (para correr lo de alrededor y achicar la foto). */
export function renglonesPastillas(lista: string[], o: OpcionesPastillas = {}): number {
  const tam = o.tam ?? 28
  const ancho = o.ancho ?? 940
  const gap = Math.round(tam * 0.43)
  let renglones = 0
  let usado = Infinity
  for (const t of lista.slice(0, o.max ?? 3)) {
    const w = anchoPastilla(t, tam)
    if (usado + gap + w > ancho) { renglones++; usado = w } else usado += gap + w
  }
  return renglones
}

/** Alto aproximado en px (0 si no hay ninguna). */
export function altoPastillas(lista: string[], o: OpcionesPastillas = {}): number {
  const n = renglonesPastillas(lista, o)
  const tam = o.tam ?? 28
  return n ? n * (tam * 1.2 + tam * 0.6) + (n - 1) * Math.round(tam * 0.43) : 0
}

export function pastillasHtml(lista: string[] | null | undefined, o: OpcionesPastillas = {}): string {
  const items = (lista ?? []).slice(0, o.max ?? 3)
  if (!items.length) return ''
  const tam = o.tam ?? 28
  const gap = Math.round(tam * 0.43)
  const justificar = o.alinear === 'center' ? 'center' : o.alinear === 'right' ? 'flex-end' : 'flex-start'
  return `<div${el(o.clave ?? 'pastillas')} data-pastillas style="display: flex; flex-wrap: wrap; gap: ${gap}px; justify-content: ${justificar};${o.ancho ? ` max-width: ${o.ancho}px;` : ''} ${o.estilo ?? ''}">${items.map((t) => `<span style="display: inline-block; white-space: nowrap; padding: ${Math.round(tam * 0.3)}px ${Math.round(tam * 0.72)}px; border-radius: 999px; background: ${o.fondo ?? OSCURO}; color: ${o.color ?? '#fff'}; font-size: ${tam}px; font-weight: 800; line-height: 1.2; letter-spacing: 1px; text-transform: uppercase;">${e(t)}</span>`).join('')}</div>`
}
