// «Catálogo de marca» (15/12/2026, pedido de Lucas: «Somos distribuidores de CACHAFAZ, con todos los productos de esa
// marca bien acomodados, como un catálogo, sin precio, solo con los nombres»). Reglas puras, con pruebas en
// `__tests__/catalogo.test.ts`. Solo importa tipos de `tipos.ts` (tipos.ts importa de acá).
//
// - Los productos se agrupan por categoría (en el orden en que aparecen) y cada categoría lleva sus placas,
//   de a 6 como mucho y parejas (7 → 4 y 3), con su título («(sigue)» en las siguientes).
// - Hasta 8 placas de productos (Instagram por la API acepta 10 imágenes: con portada y cierre, 10). Si no entran,
//   las categorías más chicas se juntan en «Y mucho más» al final.
// - Hasta 6 productos, de entrada sale una sola imagen (se puede cambiar a mano).

import type { Id } from './tipos'

export const CATALOGO = { porPlaca: 6, placas: 8, productos: 48, una: 6 } as const
/** Las categorías chicas que no entran van juntas en esta. */
export const MAS = '__mas'
export const TITULO_MAS = 'Y mucho más'
/** Los productos sin categoría en el ERP. */
export const SIN_CATEGORIA = 'Otros'

export type ModeloPortada = 'distribuidores' | 'encontra'
export const MODELOS: Record<ModeloPortada, { nombre: string; kicker: string; titulo: string }> = {
  distribuidores: { nombre: 'Somos distribuidores de', kicker: 'Somos distribuidores de', titulo: 'Toda la línea / {marca}' },
  encontra: { nombre: 'Encontrá toda la línea', kicker: 'Encontrá toda la línea', titulo: 'en / Sabor y Aroma' },
}
export const esModelo = (x: unknown): x is ModeloPortada => x === 'distribuidores' || x === 'encontra'

export type ProductoCatalogo = { id: Id; nombre: string | null; categoria: string }

/** «CACHAFAZ» → «Cachafaz», «LA SERENISIMA» → «La Serenisima», «3 CORAZONES» → «3 Corazones» (siglas cortas quedan). */
export function nombreDeMarca(nombre: string | null | undefined): string {
  const t = String(nombre ?? '').replace(/\s+/g, ' ').trim()
  if (!t) return 'la marca'
  if (t !== t.toUpperCase()) return t
  return t.split(' ').map((w, i) => {
    if (w.length <= 3 && i > 0 && /^[A-ZÁÉÍÓÚÑ]+$/.test(w) && !['DE', 'DEL', 'LA', 'LAS', 'LOS', 'EL', 'Y'].includes(w)) return w
    const m = w.toLowerCase()
    return i > 0 && ['de', 'del', 'la', 'las', 'los', 'el', 'y'].includes(m) ? m : m.charAt(0).toUpperCase() + m.slice(1)
  }).join(' ')
}

/** El título de la categoría que sale en la placa (el que escribió Lucas, o el nombre de la categoría). */
export function tituloCategoria(categoria: string, titulos: { categoria: string; titulo: string }[]): string {
  const propio = titulos.find((t) => t.categoria === categoria)?.titulo?.trim()
  if (propio) return propio
  return categoria === MAS ? TITULO_MAS : categoria
}

/** Partir n en tandas de hasta «porPlaca», parejas (7 de a 6 → 4 y 3). */
export function partirParejo(n: number, porPlaca: number): number[] {
  if (n <= 0) return []
  const placas = Math.ceil(n / porPlaca)
  const base = Math.floor(n / placas)
  return Array.from({ length: placas }, (_, i) => base + (i < n % placas ? 1 : 0))
}

export type GrupoCatalogo = { categoria: string; ids: number[] }
const placasDeGrupos = (gs: GrupoCatalogo[]) => gs.reduce((s, g) => s + Math.ceil(g.ids.length / CATALOGO.porPlaca), 0)

/**
 * Los productos agrupados por categoría, en el orden en que aparecen. Si hacen falta más de 8 placas, la categoría
 * más chica (la última, si empatan) pasa a «Y mucho más», y así hasta entrar (la más grande nunca se junta: si aun así
 * no entran, los de más quedan afuera; `entranEnCatalogo` dice cuántos entran).
 */
export function gruposCatalogo(items: { id: Id; categoria: string }[]): GrupoCatalogo[] {
  const orden: string[] = []
  const mapa = new Map<string, number[]>()
  for (const it of items) {
    if (it.id == null) continue
    const c = it.categoria?.trim() || SIN_CATEGORIA
    if (!mapa.has(c)) { mapa.set(c, []); orden.push(c) }
    const ids = mapa.get(c)!
    if (!ids.includes(it.id)) ids.push(it.id)
  }
  let grupos = orden.map((c) => ({ categoria: c, ids: mapa.get(c)! }))
  while (placasDeGrupos(grupos) > CATALOGO.placas) {
    // La categoría más grande nunca se junta (si no, todo terminaría en «Y mucho más»)
    const propias = grupos.filter((g) => g.categoria !== MAS)
    const mayor = propias.reduce<GrupoCatalogo | null>((a, b) => (!a || b.ids.length > a.ids.length ? b : a), null)
    const candidatos = propias.filter((g) => g !== mayor)
    if (!candidatos.length) break
    const chico = candidatos.reduce((a, b) => (b.ids.length <= a.ids.length ? b : a))
    grupos = grupos.filter((g) => g !== chico)
    const mas = grupos.find((g) => g.categoria === MAS)
    if (mas) mas.ids.push(...chico.ids)
    else grupos.push({ categoria: MAS, ids: [...chico.ids] })
  }
  return grupos
}

export type PlacaCatalogo = { categoria: string; titulo: string; ids: number[]; parte: number; partes: number }

/** Las placas de productos, en orden: cada categoría con sus tandas parejas de hasta 6 (como mucho 8 placas). */
export function placasCatalogo(productos: { id: Id; categoria: string }[], titulos: { categoria: string; titulo: string }[]): PlacaCatalogo[] {
  const r: PlacaCatalogo[] = []
  for (const g of gruposCatalogo(productos)) {
    const partes = partirParejo(g.ids.length, CATALOGO.porPlaca)
    let desde = 0
    partes.forEach((n, i) => {
      r.push({ categoria: g.categoria, titulo: tituloCategoria(g.categoria, titulos), ids: g.ids.slice(desde, desde + n), parte: i + 1, partes: partes.length })
      desde += n
    })
  }
  return r.slice(0, CATALOGO.placas)
}

/** Las categorías para los chips de la portada (sin «Y mucho más»; si hay, el último chip lo dice). */
export function chipsPortada(productos: { id: Id; categoria: string }[], titulos: { categoria: string; titulo: string }[]): string[] {
  const grupos = gruposCatalogo(productos)
  const chips = grupos.filter((g) => g.categoria !== MAS).map((g) => tituloCategoria(g.categoria, titulos))
  return grupos.some((g) => g.categoria === MAS) ? [...chips, 'y mucho más'] : chips
}

/** Columnas y filas de la grilla según cuántos productos van: 1–2 en fila, 3 en fila, 4 en 2×2, 5–6 en 3×2. */
export function grillaCatalogo(n: number): [number, number] {
  if (n <= 3) return [Math.max(1, n), 1]
  if (n === 4) return [2, 2]
  return [3, Math.ceil(n / 3)]
}

/**
 * Los productos que entran en el catálogo, de los que se pueden usar: los de más stock primero hasta el tope
 * (sin stock al final), y después agrupados por categoría (las de más productos primero) y por nombre.
 * Devuelve los elegidos y cuántos quedaron afuera.
 */
export function elegirParaCatalogo<T extends { id: number; nombre: string; categoria: string | null; stock: number }>(productos: T[], tope: number = CATALOGO.productos): { elegidos: T[]; afuera: number } {
  const porStock = [...productos].sort((a, b) => b.stock - a.stock || a.nombre.localeCompare(b.nombre, 'es'))
  // Hasta el tope y que entren en las 8 placas (una categoría enorme llena las placas antes de llegar a 48)
  let n = Math.min(tope, porStock.length)
  let elegidos = ordenarCatalogo(porStock.slice(0, n))
  while (n > 1 && entranEnCatalogo(elegidos) < elegidos.length) elegidos = ordenarCatalogo(porStock.slice(0, --n))
  return { elegidos, afuera: Math.max(0, productos.length - elegidos.length) }
}

/** Cuántos de estos productos salen en las placas (los que no entran en las 8 quedan afuera). */
export function entranEnCatalogo(productos: { id: Id; categoria: string | null }[]): number {
  return placasCatalogo(productos.map((p) => ({ id: p.id, categoria: p.categoria ?? '' })), []).reduce((s, p) => s + p.ids.length, 0)
}

/** Orden de las placas: las categorías con más productos primero (las sin categoría al final) y por nombre adentro. */
export function ordenarCatalogo<T extends { nombre: string; categoria: string | null }>(productos: T[]): T[] {
  const cuenta = new Map<string, number>()
  const cat = (p: T) => p.categoria?.trim() || SIN_CATEGORIA
  for (const p of productos) cuenta.set(cat(p), (cuenta.get(cat(p)) ?? 0) + 1)
  return [...productos].sort((a, b) => {
    const ca = cat(a), cb = cat(b)
    if (ca !== cb) {
      if (ca === SIN_CATEGORIA) return 1
      if (cb === SIN_CATEGORIA) return -1
      return (cuenta.get(cb)! - cuenta.get(ca)!) || ca.localeCompare(cb, 'es')
    }
    return a.nombre.localeCompare(b.nombre, 'es')
  })
}
