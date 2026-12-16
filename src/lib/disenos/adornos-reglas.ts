// Adornos de la biblioteca (Creación › Diseños, parte 2, paso 4): partes puras, sin base de datos.
// Un diseño guarda, por «lugar» (tipo de placa: portada, producto, cierre… o el formato en promos), hasta 4
// adornos puestos: cuál (con una copia de lo que hace falta para dibujarlo, así una versión exportada nunca
// cambia), dónde (el centro, en fracción de la placa), tamaño, giro, transparencia, capa y color.

import type { BaseDiseno } from './reglas'

export const MAX_POR_LUGAR = 4
export const PESO_MAXIMO_ADORNO = 5 * 1024 * 1024
export const LADO_ADORNO = 1600

export type CapaAdorno = 'detras' | 'adelante'
/** «destacado» sigue al color destacado del diseño; «original» lo deja como viene (los PNG y WebP siempre). */
export type ColorAdorno = 'destacado' | 'oscuro' | 'verde' | 'oliva' | 'naranja' | 'blanco' | 'original'
export const COLORES_ADORNO: { clave: ColorAdorno; nombre: string }[] = [
  { clave: 'destacado', nombre: 'Como el destacado' },
  { clave: 'oscuro', nombre: 'Verde oscuro' },
  { clave: 'verde', nombre: 'Verde' },
  { clave: 'oliva', nombre: 'Verde oliva' },
  { clave: 'naranja', nombre: 'Naranja' },
  { clave: 'blanco', nombre: 'Blanco' },
  { clave: 'original', nombre: 'Original' },
]

export type Colocado = {
  id: number // el adorno de la biblioteca
  nombre: string
  src: string // /piezas/adornos/… (los de la marca) o /media/adornos/… (los subidos)
  prop: number // ancho / alto de la imagen
  pintable: boolean // de un solo color: se puede pintar
  x: number // centro, en fracción del ancho de la placa (puede salirse un poco: queda cortado)
  y: number // centro, en fracción del alto
  ancho: number // en px de la placa (1080 de ancho)
  giro: number // grados
  opacidad: number // 0,1 a 1
  capa: CapaAdorno
  color: ColorAdorno
}
export type Colocados = Record<string, Colocado[]>

/** Los adornos de la biblioteca, como los ve el editor. */
export type AdornoBiblioteca = { id: number; nombre: string; src: string; prop: number; pintable: boolean; origen: 'marca' | 'subido'; oculto: boolean; ancho: number; alto: number }

export const LIMITES = { ancho: { min: 40, max: 1620 }, giro: { min: -180, max: 180 }, opacidad: { min: 0.1, max: 1 }, x: { min: -0.25, max: 1.25 }, y: { min: -0.25, max: 1.25 } }

// Tipos de placa de cada base: un adorno puesto en «portada» aparece en la portada de todas las piezas con ese diseño
export const LUGARES: Record<BaseDiseno, { clave: string; nombre: string }[]> = {
  // «una»: la pieza de una sola imagen (16/12/2026: también lleva adornos y lo hecho a mano)
  nutriofertas: [{ clave: 'portada', nombre: 'Portada' }, { clave: 'producto', nombre: 'Placas de producto' }, { clave: 'cierre', nombre: 'Cierre' }, { clave: 'una', nombre: 'Una sola imagen' }],
  recetas: [
    { clave: 'portada', nombre: 'Portada' }, { clave: 'ingredientes', nombre: 'Ingredientes' }, { clave: 'preparacion', nombre: 'Preparación' },
    { clave: 'porQue', nombre: '¿Por qué te hace bien?' }, { clave: 'cierre', nombre: 'Cierre' },
  ],
  lanzamiento: [
    { clave: 'portada', nombre: 'Portada' }, { clave: 'productos', nombre: 'Productos' }, { clave: 'comoComprar', nombre: 'Cómo comprar' },
    { clave: 'porQue', nombre: '¿Por qué Sabor y Aroma?' }, { clave: 'cierre', nombre: 'Cierre' }, { clave: 'una', nombre: 'Una sola imagen' },
  ],
  hojas: [{ clave: 'portada', nombre: 'Portada' }, { clave: 'uno', nombre: 'Placas de un producto' }, { clave: 'trio', nombre: 'Placas de tres productos' }, { clave: 'cierre', nombre: 'Cierre' }, { clave: 'una', nombre: 'Una sola imagen' }],
  catalogo: [{ clave: 'portada', nombre: 'Portada' }, { clave: 'producto', nombre: 'Placas de productos (y la imagen sola)' }, { clave: 'cierre', nombre: 'Cierre' }],
  promo: [{ clave: 'historia', nombre: 'Historia (1080×1920)' }, { clave: 'feed', nombre: 'Feed' }, { clave: 'uno', nombre: 'Uno por producto' }],
}

export const nombreLugar = (base: BaseDiseno, lugar: string) => LUGARES[base].find((l) => l.clave === lugar)?.nombre ?? lugar

/** El lugar de una placa de carrusel: «producto-2» → «producto» (en Destacados, «uno» o «trio» según la placa). */
export function lugarDePlaca(base: BaseDiseno, clave: string, tipoHojas?: 'uno' | 'trio'): string {
  if (clave.startsWith('producto-')) return base === 'hojas' ? (tipoHojas ?? 'uno') : 'producto'
  // Las placas repetidas («productos-2», «ingredientes-3») llevan los adornos de la primera
  return clave.replace(/^(productos|ingredientes)-\d+$/, '$1')
}

// Solo imágenes nuestras: las de la marca (en /piezas/adornos) y las subidas (ya pasadas a WebP)
const SRC = /^\/(piezas\/adornos\/[a-z0-9-]+\.svg|media\/adornos\/[a-z0-9-]+\.(webp|png))$/
export const srcValido = (s: unknown): s is string => typeof s === 'string' && SRC.test(s)
const COLOR_OK = new Set(COLORES_ADORNO.map((c) => c.clave))

const num = (v: unknown, r: { min: number; max: number }, defecto: number, decimales = 3) => {
  const n = typeof v === 'number' && Number.isFinite(v) ? Math.min(r.max, Math.max(r.min, v)) : defecto
  const f = 10 ** decimales
  return Math.round(n * f) / f
}

/** Un adorno puesto, limpio (o null si no sirve). */
export function limpiarColocado(v: unknown): Colocado | null {
  if (!v || typeof v !== 'object') return null
  const c = v as Record<string, unknown>
  if (!Number.isInteger(c.id) || (c.id as number) <= 0 || !srcValido(c.src)) return null
  const pintable = c.pintable === true
  const color = typeof c.color === 'string' && COLOR_OK.has(c.color as ColorAdorno) ? (c.color as ColorAdorno) : 'original'
  return {
    id: c.id as number,
    nombre: typeof c.nombre === 'string' ? c.nombre.replace(/\s+/g, ' ').trim().slice(0, 60) : '',
    src: c.src,
    prop: num(c.prop, { min: 0.05, max: 20 }, 1, 4),
    pintable,
    x: num(c.x, LIMITES.x, 0.5),
    y: num(c.y, LIMITES.y, 0.5),
    ancho: Math.round(num(c.ancho, LIMITES.ancho, 360, 0)),
    giro: Math.round(num(c.giro, LIMITES.giro, 0, 0)),
    opacidad: num(c.opacidad, LIMITES.opacidad, 1, 2),
    capa: c.capa === 'adelante' ? 'adelante' : 'detras',
    color: pintable ? color : 'original',
  }
}

/** Los adornos de un diseño: solo los lugares de su base, hasta 4 por lugar. */
export function limpiarColocados(base: BaseDiseno, v: unknown): Colocados {
  const o = v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {}
  const out: Colocados = {}
  for (const { clave } of LUGARES[base]) {
    const lista = Array.isArray(o[clave]) ? (o[clave] as unknown[]).map(limpiarColocado).filter((x): x is Colocado => !!x).slice(0, MAX_POR_LUGAR) : []
    if (lista.length) out[clave] = lista
  }
  return out
}

/** Un adorno recién sumado: en el medio, a un tercio del ancho (o menos si es alto), adelante si es chico. */
export function colocadoNuevo(a: Pick<AdornoBiblioteca, 'id' | 'nombre' | 'src' | 'prop' | 'pintable'>, destacado = true): Colocado {
  const ancho = Math.round(Math.min(420, 420 * Math.max(0.5, Math.min(1, a.prop))))
  return { id: a.id, nombre: a.nombre, src: a.src, prop: a.prop, pintable: a.pintable, x: 0.5, y: 0.5, ancho, giro: 0, opacidad: 1, capa: 'detras', color: a.pintable && destacado ? 'destacado' : 'original' }
}

/** Copia un adorno a los otros lugares (donde todavía hay lugar). Devuelve los nuevos y en cuántos entró. */
export function copiarAOtros(base: BaseDiseno, todos: Colocados, desde: string, c: Colocado): { colocados: Colocados; copiados: number; llenos: number } {
  const out: Colocados = { ...todos }
  let copiados = 0
  let llenos = 0
  for (const { clave } of LUGARES[base]) {
    if (clave === desde) continue
    const lista = out[clave] ?? []
    if (lista.length >= MAX_POR_LUGAR) { llenos++; continue }
    out[clave] = [...lista, { ...c }]
    copiados++
  }
  return { colocados: out, copiados, llenos }
}

/** Para el historial de versiones: en qué lugares cambiaron los adornos. */
export function cambiosAdornos(base: BaseDiseno, antes: Colocados | undefined, despues: Colocados | undefined): string | null {
  const a = antes ?? {}, d = despues ?? {}
  const lugares = LUGARES[base].filter((l) => JSON.stringify(a[l.clave] ?? []) !== JSON.stringify(d[l.clave] ?? [])).map((l) => l.nombre.toLowerCase())
  return lugares.length ? `adornos (${lugares.join(', ')})` : null
}

/** Alto en px de un adorno puesto. */
export const altoDe = (c: Pick<Colocado, 'ancho' | 'prop'>) => Math.round(c.ancho / c.prop)

/**
 * El HTML de los adornos de un lugar. Van como cajas con la imagen de fondo (o como máscara, pintadas de un color):
 * así no cuentan como fotos en la prueba de desbordes. El script del ajuste las acomoda en su capa.
 */
export function htmlColocados(lista: Colocado[], color: (c: ColorAdorno) => string | null, lugar: string): string {
  return lista.map((c, i) => {
    const pinta = c.pintable && c.color !== 'original' ? color(c.color) : null
    const url = `url('${c.src}')`
    const dibujo = pinta
      ? `background: ${pinta}; -webkit-mask: ${url} center / 100% 100% no-repeat; mask: ${url} center / 100% 100% no-repeat;`
      : `background: ${url} center / 100% 100% no-repeat;`
    return `<div aria-hidden="true" data-adorno="${lugar}:${i}" data-capa="${c.capa}" data-src="${c.src}" style="position: absolute; left: ${+(c.x * 100).toFixed(2)}%; top: ${+(c.y * 100).toFixed(2)}%; width: ${c.ancho}px; height: ${altoDe(c)}px; transform: translate(-50%, -50%) rotate(${c.giro}deg); opacity: ${c.opacidad}; pointer-events: none; ${dibujo}"></div>`
  }).join('')
}

/** Mete los adornos en el HTML terminado: adentro de la placa (antes del script del ajuste) o, en el flyer, en el cuerpo. */
export function insertarAdornos(html: string, adornos: string): string {
  if (!adornos) return html
  const i = html.indexOf('<script>(async () => {')
  if (i < 0) return html
  // Las placas de carrusel terminan en «…</div>» (la .placa) justo antes del script; el flyer, no
  const cierre = html.lastIndexOf('</div>', i)
  const antes = cierre >= 0 && html.slice(cierre, i).trim() === '</div>' && /class="placa"/.test(html) ? cierre : i
  return html.slice(0, antes) + adornos + html.slice(antes)
}

// ---------------------------------------------------------------------------
// Al subir: ¿es de un solo color? (se mira una muestra chica de píxeles)
// ---------------------------------------------------------------------------

/** Con los píxeles RGBA de una muestra chica: si todo lo que se ve es de un mismo color (se puede pintar). */
export function esDeUnColor(px: Uint8Array | Buffer, tolerancia = 48): boolean {
  let n = 0
  const min = [255, 255, 255], max = [0, 0, 0]
  for (let i = 0; i + 3 < px.length; i += 4) {
    if (px[i + 3] < 60) continue
    n++
    for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], px[i + k]); max[k] = Math.max(max[k], px[i + k]) }
  }
  // Una imagen sin transparencia (una foto, un recuadro lleno) no se pinta: quedaría un rectángulo de color
  const total = px.length / 4
  if (!n || n > total * 0.97) return false
  return max.every((m, k) => m - min[k] <= tolerancia)
}

/** Un SVG sin lo que no hace falta para dibujarlo (igual se pasa a WebP: esto es para que la conversión no lea nada de afuera). */
export function limpiarSvg(texto: string): string {
  return texto
    .replace(/<!DOCTYPE[\s\S]*?(\[[\s\S]*?\])?\s*>/gi, '')
    .replace(/<!ENTITY[\s\S]*?>/gi, '')
    .replace(/<(script|foreignObject|iframe)\b[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<\/?(script|foreignObject|iframe)\b[^>]*>/gi, '')
    // Enlaces: solo a partes del mismo SVG (#…) o a imágenes que vienen adentro (data:image/…)
    .replace(/\s(xlink:)?href\s*=\s*(["'])(?!#|data:image\/)[^"']*\2/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*')/gi, '')
    .replace(/url\(\s*['"]?(?!#)[^)]*\)/gi, 'none')
}

/** Nombre del adorno a partir del nombre del archivo: «hoja-de-olivo_2.png» → «Hoja de olivo 2». */
export function nombreDeArchivo(archivo: string): string {
  const base = archivo.replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60)
  return base ? base[0].toUpperCase() + base.slice(1) : 'Adorno'
}
