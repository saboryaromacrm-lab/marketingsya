// Diseños nuevos con IA (Creación › Diseños, parte 2, paso 3): la IA mira una captura y escribe una distribución
// nueva para el contenido de «Destacados» (portada, producto «uno», «trío» y cierre con QR). Acá va lo puro:
// - limpiar lo que escribe la IA (solo etiquetas, atributos y estilos permitidos; colores de la marca; nuestras letras;
//   sin textos sueltos: todo texto sale de los lugares {{…}}, así nunca se copia el texto ni el logo de la captura);
// - llenar los lugares con el contenido de la pieza y armar la placa (1080×1350).
// El HTML resultante se sirve además con una política de seguridad que no deja correr scripts (ver respuestaHtml).

import { COLORES, FONDOS } from './reglas'

export type TextoIA = { clave: string; nombre: string; defecto: string; max: number }
export type TipoPlacaIA = 'portada' | 'uno' | 'trio' | 'cierre'
export const TIPOS_PLACA_IA: TipoPlacaIA[] = ['portada', 'uno', 'trio', 'cierre']

export type PlantillaIA = {
  /** Fondo de la placa (valor de `background`, con colores de la marca). */
  fondo: string
  /** Estilos compartidos por las cuatro placas (solo clases). */
  css: string
  placas: Record<TipoPlacaIA, string>
  /** Textos fijos propios del diseño (se editan como los de cualquier diseño). */
  textos: TextoIA[]
}

export const MAX_TEXTOS_IA = 8
const MAX_HTML = 12_000
const MAX_CSS = 8_000

// ---------------------------------------------------------------------------
// Lugares
// ---------------------------------------------------------------------------
// Qué lugares lleva cada placa (los de texto se achican solos; los de la foto, el precio y el QR son nuestros)
export const LUGARES: Record<TipoPlacaIA, string[]> = {
  portada: ['numero', 'titulo1', 'titulo2', 'titulo3', 'foto'],
  uno: ['frase1', 'frase2', 'frase3', 'foto', 'nombre', 'linea', 'precio'],
  trio: ['titulo1', 'titulo2', 'linea', '#productos', '/productos', 'foto', 'nombre', 'precio'],
  cierre: ['qr', 'titulo1', 'titulo2', 'bajada'],
}
const COMUNES = ['web', 'whatsapp', 'instagram', 'pie', 'pie-blanco', 'logo', 'logo-blanco']
// Los que tiene que tener sí o sí cada placa (sin ellos no se acepta el diseño)
export const OBLIGATORIOS: Record<TipoPlacaIA, string[]> = {
  portada: ['titulo1'],
  uno: ['foto', 'nombre', 'precio'],
  trio: ['#productos', 'foto', 'nombre', 'precio', '/productos'],
  cierre: ['qr', 'web', 'whatsapp'],
}

const esTextoFijo = (x: string) => /^t:[a-z][a-zA-Z0-9]{0,23}$/.test(x)
const lugarValido = (tipo: TipoPlacaIA, x: string) => LUGARES[tipo].includes(x) || COMUNES.includes(x) || esTextoFijo(x)

// Lugares de texto: cuánto se puede achicar y en cuántos renglones (si la IA no lo puso)
const AJUSTE_LUGAR: Record<string, { min: number; lineas: number; una: boolean }> = {
  titulo1: { min: 44, lineas: 1, una: true }, titulo2: { min: 44, lineas: 1, una: true }, titulo3: { min: 44, lineas: 1, una: true },
  frase1: { min: 44, lineas: 1, una: true }, frase2: { min: 44, lineas: 1, una: true }, frase3: { min: 44, lineas: 1, una: true },
  nombre: { min: 24, lineas: 2, una: false },
  linea: { min: 20, lineas: 1, una: true }, bajada: { min: 20, lineas: 1, una: true },
  web: { min: 20, lineas: 1, una: true }, whatsapp: { min: 20, lineas: 1, una: true }, instagram: { min: 20, lineas: 1, una: true },
}
const AJUSTE_TEXTO_FIJO = { min: 22, lineas: 2, una: false }

// ---------------------------------------------------------------------------
// Colores: cualquier color se lleva al más parecido de la marca (o de sus fondos claros)
// ---------------------------------------------------------------------------
// (se arma la primera vez que se usa: reglas.ts también importa este archivo)
let permitidos: { lista: string[]; rgb: (readonly [string, [number, number, number]])[] } | null = null
function tablaPermitidos() {
  if (permitidos) return permitidos
  const lista = [...new Set([...Object.values(COLORES), '#ffffff', '#3e564c', ...Object.values(FONDOS).flatMap((g) => Object.values(g).flatMap((f) => f.colores))].map((c) => c.toLowerCase()))]
  return (permitidos = { lista, rgb: lista.map((c) => [c, rgbDe(c)] as const) })
}
export const coloresPermitidos = () => tablaPermitidos().lista
const NOMBRADOS: Record<string, string> = {
  black: '#000000', white: '#ffffff', red: '#ff0000', green: '#008000', blue: '#0000ff', yellow: '#ffff00', orange: '#ffa500',
  purple: '#800080', pink: '#ffc0cb', brown: '#a52a2a', gray: '#808080', grey: '#808080', gold: '#ffd700', beige: '#f5f5dc',
  ivory: '#fffff0', tan: '#d2b48c', navy: '#000080', teal: '#008080', olive: '#808000', maroon: '#800000', cream: '#fffdd0',
  silver: '#c0c0c0', lime: '#00ff00', aqua: '#00ffff', cyan: '#00ffff', magenta: '#ff00ff', fuchsia: '#ff00ff', violet: '#ee82ee',
  coral: '#ff7f50', salmon: '#fa8072', khaki: '#f0e68c', crimson: '#dc143c', chocolate: '#d2691e', wheat: '#f5deb3',
  linen: '#faf0e6', snow: '#fffafa', whitesmoke: '#f5f5f5', darkgreen: '#006400', forestgreen: '#228b22', seagreen: '#2e8b57',
}
const rgbDe = (hex: string): [number, number, number] => {
  const h = hex.replace('#', '')
  const x = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6)
  return [parseInt(x.slice(0, 2), 16), parseInt(x.slice(2, 4), 16), parseInt(x.slice(4, 6), 16)]
}

/** El color permitido más parecido (distancia con peso de cómo ve el ojo). */
export function colorPermitido(r: number, g: number, b: number): string {
  const t = tablaPermitidos()
  let mejor = t.lista[0], d = Infinity
  for (const [c, [r2, g2, b2]] of t.rgb) {
    const rm = (r + r2) / 2
    const x = (2 + rm / 256) * (r - r2) ** 2 + 4 * (g - g2) ** 2 + (2 + (255 - rm) / 256) * (b - b2) ** 2
    if (x < d) { d = x; mejor = c }
  }
  return mejor
}
const conAlfa = (hex: string, a: number) => {
  if (a >= 1) return hex
  const [r, g, b] = rgbDe(hex)
  return `rgba(${r}, ${g}, ${b}, ${Math.round(Math.max(0, a) * 100) / 100})`
}
function hslARgb(h: number, s: number, l: number): [number, number, number] {
  s /= 100; l /= 100
  const k = (n: number) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)]
}
const NOMBRADOS_RE = new RegExp(`(^|[\\s:,(])(${Object.keys(NOMBRADOS).join('|')})(?![\\w-])`, 'gi')

/** Cambia todos los colores de un texto CSS por los permitidos (conserva la transparencia). */
export function colorearConMarca(css: string): string {
  return css
    .replace(/#([0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/gi, (_, h: string) => {
      const largo = h.length === 4 || h.length === 8
      const alfa = largo ? parseInt(h.length === 4 ? h[3] + h[3] : h.slice(6), 16) / 255 : 1
      const [r, g, b] = rgbDe(h.length === 4 ? h.slice(0, 3) : h.slice(0, 6))
      return conAlfa(colorPermitido(r, g, b), alfa)
    })
    .replace(/rgba?\(\s*([\d.]+)%?[\s,]+([\d.]+)%?[\s,]+([\d.]+)%?(?:[\s,/]+([\d.]+%?))?\s*\)/gi, (_, r, g, b, a) => {
      const alfa = a == null ? 1 : a.endsWith('%') ? parseFloat(a) / 100 : parseFloat(a)
      return conAlfa(colorPermitido(+r, +g, +b), alfa)
    })
    .replace(/hsla?\(\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%(?:[\s,/]+([\d.]+%?))?\s*\)/gi, (_, h, s, l, a) => {
      const alfa = a == null ? 1 : a.endsWith('%') ? parseFloat(a) / 100 : parseFloat(a)
      return conAlfa(colorPermitido(...hslARgb(+h, +s, +l)), alfa)
    })
    .replace(NOMBRADOS_RE, (_, antes: string, n: string) => `${antes}${colorPermitido(...rgbDe(NOMBRADOS[n.toLowerCase()]))}`)
}

// ---------------------------------------------------------------------------
// CSS
// ---------------------------------------------------------------------------
const FAMILIAS: Record<string, string> = { titulos: 'Titulos', fraunces: 'Fraunces', nunito: 'Nunito', 'barlow condensed': '"Barlow Condensed"' }
const RECURSOS = ['/piezas/papel.svg', '/piezas/pincel-verde.svg', '/piezas/pincel-lima.svg']

function familia(valor: string): string {
  const fs = valor.split(',').map((x) => x.trim().replace(/^["']|["']$/g, '').toLowerCase())
  const buenas = fs.map((f) => FAMILIAS[f]).filter(Boolean)
  return buenas.length ? `${buenas.join(', ')}, sans-serif` : 'Nunito, sans-serif'
}

/** Una lista de declaraciones (`a: b; c: d`): solo lo que no es peligroso, con colores de la marca y nuestras letras. */
export function limpiarDeclaraciones(estilo: string): string {
  const out: string[] = []
  for (const parte of estilo.replace(/\/\*[\s\S]*?\*\//g, '').split(';')) {
    const i = parte.indexOf(':')
    if (i < 1) continue
    const prop = parte.slice(0, i).trim().toLowerCase()
    let valor = parte.slice(i + 1).trim()
    if (!/^(--precio|-?[a-z][a-z-]*)$/.test(prop) || !valor) continue
    if (prop.startsWith('--') && prop !== '--precio') continue
    if (/expression|javascript:|behavior|binding|@import|<|\\/i.test(valor) || /^(behavior|-moz-binding|content)$/.test(prop)) continue
    // Imágenes: solo las nuestras (papel, pincel)
    if (/url\(/i.test(valor)) {
      const urls = [...valor.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/gi)].map((m) => m[1])
      if (!urls.every((u) => RECURSOS.includes(u))) continue
    }
    if (prop === 'position' && /fixed|sticky/i.test(valor)) valor = 'absolute'
    if (prop === 'font-family') valor = familia(valor)
    // «font» abreviado: la familia que traiga se cambia por una nuestra
    if (prop === 'font') valor = valor.replace(/(\d[\d.]*(?:px|em|rem|%)(?:\s*\/\s*[\d.]+(?:px|em|%)?)?)\s+(.+)$/i, (_, tam: string, fam: string) => `${tam} ${familia(fam)}`)
    // Títulos grandes: crecen con la perilla «Tamaño de títulos»
    if (prop === 'font-size' || prop === 'font') valor = valor.replace(/(^|[\s/])(\d{2,3})px/g, (m, a: string, n: string) => (Number(n) >= 56 ? `${a}calc(${n}px * var(--et, 1))` : m))
    out.push(`${prop}: ${colorearConMarca(valor)}`)
  }
  return out.join('; ')
}

/** La hoja de estilos de la IA: reglas con clases o etiquetas, sin @reglas (ni fuentes, ni importar, ni medios). */
export function limpiarCss(css: string): string {
  const sin = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<\/?\s*style/gi, '').slice(0, MAX_CSS)
  const reglas: string[] = []
  let k = 0
  while (k < sin.length) {
    const ab = sin.indexOf('{', k)
    if (ab < 0) break
    const selector = sin.slice(k, ab).trim()
    // Bloques anidados (@media, @keyframes…): se saltean enteros
    let prof = 1, j = ab + 1
    while (j < sin.length && prof > 0) { if (sin[j] === '{') prof++; else if (sin[j] === '}') prof--; j++ }
    const cuerpo = sin.slice(ab + 1, j - 1)
    k = j
    if (!selector || selector.includes('@') || cuerpo.includes('{')) continue
    // Selectores simples: clases, etiquetas, combinadores y pseudoclases comunes
    if (!/^[a-zA-Z0-9_\-.#,\s>+~:()*[\]="']+$/.test(selector) || /url|expression/i.test(selector)) continue
    const decl = limpiarDeclaraciones(cuerpo)
    if (decl) reglas.push(`${selector.replace(/\s+/g, ' ')} { ${decl}; }`)
  }
  return reglas.join('\n')
}

// ---------------------------------------------------------------------------
// HTML
// ---------------------------------------------------------------------------
const ETIQUETAS = new Set(['div', 'span', 'p', 'h1', 'h2', 'h3', 'b', 'strong', 'i', 'em', 'small', 's', 'br', 'svg', 'g', 'path', 'circle', 'ellipse', 'rect', 'line', 'polyline', 'polygon'])
const VACIAS = new Set(['br'])
const ATRIBUTOS_SVG = new Set(['viewbox', 'width', 'height', 'd', 'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'points', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray', 'transform', 'opacity', 'fill-opacity', 'stroke-opacity', 'preserveaspectratio', 'aria-hidden'])
const PELIGROSAS = /<(script|style|iframe|object|embed|template|noscript|textarea|title|math|select|button|form|video|audio|canvas|svg:script|foreignobject)\b[\s\S]*?<\/\1\s*>/gi

type Token = { tipo: 'abre'; etiqueta: string; attrs: [string, string][]; sola: boolean } | { tipo: 'cierra'; etiqueta: string } | { tipo: 'texto'; texto: string }

function tokenizar(html: string): Token[] {
  const t: Token[] = []
  const re = /<!--[\s\S]*?-->|<\/\s*([a-zA-Z][a-zA-Z0-9-]*)\s*>|<([a-zA-Z][a-zA-Z0-9-]*)((?:\s+[^\s"'>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*(\/?)>|([^<]+)|(<)/g
  for (const m of html.matchAll(re)) {
    if (m[1]) t.push({ tipo: 'cierra', etiqueta: m[1].toLowerCase() })
    else if (m[2]) {
      const attrs: [string, string][] = []
      for (const a of (m[3] ?? '').matchAll(/([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)) attrs.push([a[1].toLowerCase(), a[2] ?? a[3] ?? a[4] ?? ''])
      t.push({ tipo: 'abre', etiqueta: m[2].toLowerCase(), attrs, sola: m[4] === '/' })
    } else if (m[5]) t.push({ tipo: 'texto', texto: m[5] })
  }
  return t
}

const escAttr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const escTexto = (s: string) => s.replace(/&(?!(amp|lt|gt|quot|nbsp|#\d+);)/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

export type ResultadoPlaca = { html: string; lugares: string[]; faltan: string[] }

/**
 * Limpia el HTML de una placa: solo etiquetas y atributos permitidos, estilos limpios y, de texto, solo los lugares {{…}}
 * (lo demás que tenga letras o números se saca). A cada caja con un lugar de texto le agrega el ajuste (se achica sola) y,
 * en las placas con foto, que no tape el producto.
 */
export function limpiarPlaca(tipo: TipoPlacaIA, html: string): ResultadoPlaca {
  const tokens = tokenizar(String(html ?? '').slice(0, MAX_HTML).replace(PELIGROSAS, ''))
  const lugares: string[] = []
  // Pila de las etiquetas abiertas (índice en «salida») para agregarles el ajuste
  const salida: (string | { abre: string; attrs: [string, string][]; lugar?: string })[] = []
  const pila: { etiqueta: string; i: number }[] = []
  let dentroSvg = 0
  for (const tk of tokens) {
    if (tk.tipo === 'abre') {
      if (!ETIQUETAS.has(tk.etiqueta)) continue
      const enSvg = dentroSvg > 0 || tk.etiqueta === 'svg'
      const attrs: [string, string][] = []
      for (const [n, v] of tk.attrs) {
        if (/^on/.test(n) || /javascript:|expression|url\s*\(|<|&#/i.test(v)) continue
        if (n === 'class') { const c = v.replace(/[^a-zA-Z0-9_\- ]/g, '').trim(); if (c) attrs.push(['class', c]); continue }
        if (n === 'style') { const s = limpiarDeclaraciones(v); if (s) attrs.push(['style', s]); continue }
        if (n === 'data-ajustar' || n === 'data-lineas' || n === 'data-evitar-min') { if (/^\d{1,3}$/.test(v)) attrs.push([n, v]); continue }
        if (n === 'data-soltar') { if (/^\d:\d{1,3}$/.test(v)) attrs.push([n, v]); continue }
        if (n === 'data-caja') { attrs.push([n, '']); continue }
        if (enSvg && ATRIBUTOS_SVG.has(n)) attrs.push([n === 'viewbox' ? 'viewBox' : n === 'preserveaspectratio' ? 'preserveAspectRatio' : n, colorearConMarca(v)])
      }
      if (tk.etiqueta === 'svg' && !attrs.some(([n]) => n === 'aria-hidden')) attrs.push(['aria-hidden', 'true'])
      salida.push({ abre: tk.etiqueta, attrs })
      if (!VACIAS.has(tk.etiqueta) && !tk.sola) { pila.push({ etiqueta: tk.etiqueta, i: salida.length - 1 }); if (tk.etiqueta === 'svg') dentroSvg++ }
      else if (!VACIAS.has(tk.etiqueta)) salida.push(`</${tk.etiqueta}>`)
    } else if (tk.tipo === 'cierra') {
      // Se cierra la última abierta con ese nombre (y las que quedaron abiertas adentro)
      const k = pila.map((p) => p.etiqueta).lastIndexOf(tk.etiqueta)
      if (k < 0) continue
      while (pila.length > k) { const p = pila.pop()!; if (p.etiqueta === 'svg') dentroSvg--; salida.push(`</${p.etiqueta}>`) }
    } else {
      // Texto: solo los lugares conocidos; lo que tenga letras o números (texto de la captura) se saca
      const limpio = tk.texto.replace(/\{\{\s*([^{}]{1,40}?)\s*\}\}|[^{]+|\{/g, (m, lugar?: string) => {
        if (lugar != null) {
          if (!lugarValido(tipo, lugar)) return ''
          lugares.push(lugar)
          // El lugar de texto marca a su caja para agregarle el ajuste
          const caja = pila[pila.length - 1]
          if (caja && typeof salida[caja.i] === 'object' && (AJUSTE_LUGAR[lugar] || esTextoFijo(lugar))) (salida[caja.i] as { lugar?: string }).lugar ??= lugar
          return `{{${lugar}}}`
        }
        return dentroSvg ? '' : escTexto(m.replace(/&[a-z]+;|&#\d+;/gi, ' ').replace(/[\p{L}\p{N}]/gu, ''))
      })
      if (limpio.trim() || /^\s+$/.test(tk.texto)) salida.push(limpio)
    }
  }
  while (pila.length) salida.push(`</${pila.pop()!.etiqueta}>`)

  const html2 = salida.map((x) => {
    if (typeof x === 'string') return x
    const attrs = [...x.attrs]
    const aj = x.lugar ? (esTextoFijo(x.lugar) ? AJUSTE_TEXTO_FIJO : AJUSTE_LUGAR[x.lugar]) : undefined
    if (aj && !attrs.some(([n]) => n === 'data-ajustar')) {
      attrs.push(['data-ajustar', String(aj.min)])
      if (aj.lineas > 1 && !attrs.some(([n]) => n === 'data-lineas')) attrs.push(['data-lineas', String(aj.lineas)])
      if (aj.una) {
        const c = attrs.find(([n]) => n === 'class')
        if (c) c[1] = `${c[1]} una`; else attrs.push(['class', 'una'])
      }
    }
    // En las placas con foto, los títulos, frases y el nombre no tapan el producto
    if (x.lugar && /^(titulo|frase|nombre)/.test(x.lugar) && (tipo === 'uno' || tipo === 'portada')) {
      // Siempre en el mismo orden: limpiar dos veces da lo mismo (lo guardado se vuelve a limpiar al leerlo)
      const k = attrs.findIndex(([n]) => n === 'data-evitar-min')
      const min = k >= 0 ? attrs.splice(k, 1)[0][1] : x.lugar === 'nombre' ? '22' : '40'
      attrs.push(['data-evitar', '#foto-0'], ['data-evitar-min', min])
    }
    return `<${x.abre}${attrs.map(([n, v]) => (v === '' && n === 'data-caja' ? ` ${n}` : ` ${n}="${escAttr(v)}"`)).join('')}>`
  }).join('')
  const faltan = OBLIGATORIOS[tipo].filter((o) => !lugares.includes(o))
  return { html: html2, lugares, faltan }
}

/** Limpia la plantilla entera; null si le falta algo indispensable (por ejemplo, la foto o el precio). */
export function limpiarPlantilla(v: unknown): { plantilla: PlantillaIA; problemas: string[] } | { plantilla: null; problemas: string[] } {
  const o = v && typeof v === 'object' ? (v as Record<string, unknown>) : {}
  const pl = o.placas && typeof o.placas === 'object' ? (o.placas as Record<string, unknown>) : o
  const problemas: string[] = []
  const placas = {} as Record<TipoPlacaIA, string>
  for (const tipo of TIPOS_PLACA_IA) {
    const r = limpiarPlaca(tipo, typeof pl[tipo] === 'string' ? (pl[tipo] as string) : '')
    if (r.faltan.length) problemas.push(`${NOMBRE_PLACA_IA[tipo]}: faltan ${r.faltan.map((x) => `{{${x}}}`).join(', ')}`)
    placas[tipo] = r.html
  }
  const textos: TextoIA[] = []
  for (const t of Array.isArray(o.textos) ? o.textos.slice(0, MAX_TEXTOS_IA) : []) {
    const x = t && typeof t === 'object' ? (t as Record<string, unknown>) : {}
    const clave = typeof x.clave === 'string' ? x.clave.trim() : ''
    const defecto = typeof x.defecto === 'string' ? x.defecto.replace(/\s+/g, ' ').trim().slice(0, 60) : ''
    if (!/^[a-z][a-zA-Z0-9]{0,23}$/.test(clave) || !defecto || textos.some((y) => y.clave === clave)) continue
    const nombre = typeof x.nombre === 'string' && x.nombre.trim() ? x.nombre.trim().slice(0, 60) : clave
    textos.push({ clave, nombre, defecto, max: Math.max(defecto.length, Math.min(60, Number(x.max) || 40)) })
  }
  // Un {{t:x}} sin su texto definido no muestra nada: se avisa
  for (const tipo of TIPOS_PLACA_IA) {
    for (const m of placas[tipo].matchAll(/\{\{t:([a-zA-Z0-9]+)\}\}/g)) if (!textos.some((t) => t.clave === m[1])) problemas.push(`${NOMBRE_PLACA_IA[tipo]}: el texto «${m[1]}» no está definido`)
  }
  const fondo = typeof o.fondo === 'string' ? limpiarDeclaraciones(`background: ${o.fondo}`).replace(/^background:\s*/, '') : ''
  const plantilla: PlantillaIA = { fondo: fondo || '#fffdf7', css: limpiarCss(typeof o.css === 'string' ? o.css : ''), placas, textos }
  const graves = problemas.filter((p) => /faltan/.test(p))
  return graves.length ? { plantilla: null, problemas } : { plantilla, problemas }
}

export const NOMBRE_PLACA_IA: Record<TipoPlacaIA, string> = { portada: 'Portada', uno: 'Un producto', trio: 'Tres productos', cierre: 'Cierre' }

/** Lo guardado en la base (ya limpio): se vuelve a limpiar igual, por las dudas, y si no sirve, null. */
export function leerPlantilla(v: unknown): PlantillaIA | null {
  if (!v || typeof v !== 'object') return null
  return limpiarPlantilla(v).plantilla
}

// ---------------------------------------------------------------------------
// Llenar los lugares
// ---------------------------------------------------------------------------
export type ContenidoIA = {
  textos: Record<string, string> // títulos, frases, nombre, línea…
  fotos: string[] // HTML de cada foto (nuestro)
  precios: string[] // HTML de cada precio (nuestro)
  nombres: string[] // nombres del trío
  qr: string
  pie: string
  pieBlanco: string
  web: string
  whatsapp: string
  instagram: string
  textoFijo: (clave: string) => string
}

const esc = (s: string) => escTexto(s).replace(/"/g, '&quot;')

/** Llena los lugares de una placa ya limpia. El trío repite su bloque {{#productos}}…{{/productos}} por producto. */
// ---------------------------------------------------------------------------
// Partes para el editor a mano: la caja que tiene cada lugar de texto lleva su nombre (data-el)
// ---------------------------------------------------------------------------

const SIN_CIERRE = new Set(['br', 'img', 'hr', 'wbr'])
/** Lugares que dibujamos nosotros (se marcan en lo que se genera, no en su caja). */
const PROPIOS = new Set(['foto', 'precio', 'qr', 'pie', 'pie-blanco', 'logo', 'logo-blanco'])

/** «titulo1» → «titulo-1», «t:qr» → «texto-qr», «nombre» (en la lista) → «nombre-§» (§ = número de producto). */
function claveLugar(l: string, enLista: boolean): string {
  if (l.startsWith('t:')) return `texto-${l.slice(2).replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`.slice(0, 40)
  const m = /^([a-z]+)(\d)$/i.exec(l)
  const base = (m ? `${m[1]}-${m[2]}` : l).toLowerCase().replace(/[^a-z0-9-]/g, '')
  return enLista ? `${base}-§` : base
}

/**
 * Le pone `data-el` a la etiqueta que contiene cada lugar de texto (la más cercana hacia atrás, salteando las que ya
 * se cerraron). Si la caja tiene varios lugares, toma el nombre del primero. Puro e idempotente.
 */
export function marcarLugaresIA(html: string): string {
  const inicioLista = html.indexOf('{{#productos}}')
  const finLista = html.indexOf('{{/productos}}')
  const marcas = new Map<number, { clave: string; fijo: string | null }>()
  const etiquetas = [...html.matchAll(/<(\/?)([a-z][a-z0-9]*)\b[^>]*?(\/?)>/gi)]
  for (const m of html.matchAll(/\{\{([^{}#/]+)\}\}/g)) {
    const l = m[1]
    if (PROPIOS.has(l)) continue
    const pos = m.index ?? 0
    let prof = 0
    let padre: RegExpMatchArray | null = null
    for (let i = etiquetas.length - 1; i >= 0; i--) {
      const t = etiquetas[i]
      if ((t.index ?? 0) >= pos) continue
      const nombre = t[2].toLowerCase()
      if (t[1]) { prof++; continue }
      if (t[3] || SIN_CIERRE.has(nombre)) continue
      if (prof > 0) { prof--; continue }
      padre = t
      break
    }
    if (!padre || /\sdata-el=/.test(padre[0])) continue
    const idx = padre.index ?? 0
    if (marcas.has(idx)) continue
    const enLista = inicioLista >= 0 && idx > inicioLista && idx < finLista
    const clave = l === 'web' ? 'tienda' : l === 'whatsapp' ? 'whatsapp' : l === 'instagram' ? 'instagram' : claveLugar(l, enLista)
    marcas.set(idx, { clave, fijo: l.startsWith('t:') ? l.slice(2) : null })
  }
  if (!marcas.size) return html
  let out = ''
  let desde = 0
  for (const [idx, { clave, fijo }] of [...marcas].sort((a, b) => a[0] - b[0])) {
    const t = /^<[a-z][a-z0-9]*/i.exec(html.slice(idx))![0]
    out += html.slice(desde, idx + t.length) + ` data-el="${clave}"${fijo ? ` data-texto-fijo="${escAttr(fijo)}"` : ''}`
    desde = idx + t.length
  }
  return out + html.slice(desde)
}

export function llenarPlaca(html0: string, c: ContenidoIA): string {
  const html = marcarLugaresIA(html0)
  const llenarUno = (h: string, i: number) =>
    h.replace(/§/g, String(i + 1)).replace(/\{\{([^{}]+)\}\}/g, (_, l: string) => {
      if (l === 'foto') return c.fotos[i] ?? ''
      if (l === 'precio') return c.precios[i] ?? ''
      if (l === 'nombre') return esc(c.nombres[i] ?? c.textos.nombre ?? '')
      return `{{${l}}}`
    })
  const conProductos = html.replace(/\{\{#productos\}\}([\s\S]*?)\{\{\/productos\}\}/g, (_, bloque: string) => c.nombres.map((__, i) => llenarUno(bloque, i)).join(''))
  return llenarUno(conProductos, 0).replace(/\{\{([^{}]+)\}\}/g, (_, l: string) => {
    if (l === 'qr') return c.qr
    if (l === 'pie') return c.pie
    if (l === 'pie-blanco') return c.pieBlanco
    if (l === 'logo') return '<img class="logo-ia" data-el="logo" src="/marca/circular-verde.svg" alt="Sabor y Aroma">'
    if (l === 'logo-blanco') return '<img class="logo-ia" data-el="logo" src="/marca/circular-blanco.svg" alt="Sabor y Aroma">'
    if (l === 'web') return esc(c.web)
    if (l === 'whatsapp') return `WhatsApp ${esc(c.whatsapp)}`
    if (l === 'instagram') return esc(c.instagram)
    if (l.startsWith('t:')) return esc(c.textoFijo(l.slice(2)))
    return esc(c.textos[l] ?? '')
  })
}
