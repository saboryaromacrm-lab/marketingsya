// Editor a mano de los diseños (Creación › Diseños › «Editar a mano», 16/12/2026). Partes puras, sin base de datos:
// sirven al servidor (al dibujar la pieza) y a la pantalla (la vista en vivo, las guías y el imán).
//
// Un diseño guarda, por «lugar» (tipo de placa: portada, uno, trío, cierre… o el formato en promos):
//  - cambios: lo que se le hizo a cada parte de la plantilla (marcada con data-el): moverla, agrandarla, girarla,
//    ocultarla, su transparencia, su capa, su color, su letra, mayúsculas y alineación;
//  - copias: partes de la plantilla duplicadas (las arma el script del ajuste antes de medir los textos);
//  - sumados: lo que se agregó encima (textos y slogans, formas, sellos, fotos, logo y QR).
// Además, `entradas`: el texto de entrada de los títulos que escribe cada pieza (si la pieza no lo cambió, va el del diseño).
// Lo de la plantilla sigue viniendo del catálogo (producto, precio, oferta, link y contacto): esto va encima.
// Los cambios se escriben como CSS al final de la placa (después del cambio de colores) y los sumados como cajas
// dentro de la placa. En la historia «propia» (otra distribución de 1080×1920) los corrimientos verticales van en
// proporción; en la historia con la placa en el medio, la placa ya los lleva.

// Sin importar piezas/html (usa node:crypto): esto también corre en la pantalla
const e = (s: string | number | null | undefined) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------

/** Colores de la marca (los del diseño), blanco, o cualquier otro en hexadecimal («Otro»). */
export type ColorLibre = 'destacado' | 'principal' | 'oscuro' | 'verde' | 'oliva' | 'naranja' | 'blanco' | 'crema' | string
export const COLORES_LIBRE: { clave: ColorLibre; nombre: string }[] = [
  { clave: 'destacado', nombre: 'Como el destacado' },
  { clave: 'principal', nombre: 'Como el principal' },
  { clave: 'oscuro', nombre: 'Verde oscuro' },
  { clave: 'verde', nombre: 'Verde' },
  { clave: 'oliva', nombre: 'Verde oliva' },
  { clave: 'naranja', nombre: 'Naranja' },
  { clave: 'blanco', nombre: 'Blanco' },
  { clave: 'crema', nombre: 'Crema' },
]
/** Los colores ya resueltos con el diseño (los arma `paletaDe` en reglas.ts). */
export type Paleta = Record<'destacado' | 'principal' | 'oscuro' | 'verde' | 'oliva' | 'naranja' | 'blanco' | 'crema', string>

export type LetraLibre = 'titulos' | 'textos' | 'cursiva' | 'anton' | 'roboto' | 'barlow' | 'nunito' | 'fraunces'
/** Las de la marca primero (siguen al diseño); después las otras instaladas. */
export const LETRAS_LIBRE: { clave: LetraLibre; nombre: string; marca?: boolean }[] = [
  { clave: 'titulos', nombre: 'Títulos de la marca', marca: true },
  { clave: 'textos', nombre: 'Textos de la marca', marca: true },
  { clave: 'cursiva', nombre: 'Cursiva de los detalles', marca: true },
  { clave: 'anton', nombre: 'Anton' },
  { clave: 'roboto', nombre: 'Roboto Condensed' },
  { clave: 'barlow', nombre: 'Barlow Condensed' },
  { clave: 'nunito', nombre: 'Nunito' },
  { clave: 'fraunces', nombre: 'Fraunces' },
]
// Las otras letras van con un nombre propio (las de la plantilla se cambian con la letra del diseño; estas no)
const ARCHIVO_LETRA: Partial<Record<LetraLibre, { url: string; pesos: string; ajuste?: string }>> = {
  anton: { url: '/fuentes/anton-latin.woff2', pesos: '100 1000', ajuste: 'size-adjust: 84%;' },
  roboto: { url: '/fuentes/roboto-condensed-latin.woff2', pesos: '100 1000' },
  barlow: { url: '/fuentes/barlow-condensed-800.woff2', pesos: '100 1000' },
  nunito: { url: '/fuentes/nunito-latin.woff2', pesos: '200 1000' },
  fraunces: { url: '/fuentes/fraunces-latin.woff2', pesos: '100 900' },
}
/** La familia CSS de una letra. «textos» es Nunito en las plantillas (la letra de la marca la cambia por Roboto Condensed). */
export function familia(l: LetraLibre): string {
  if (l === 'titulos') return 'Titulos, Impact, sans-serif'
  if (l === 'textos') return 'Nunito, system-ui, sans-serif'
  if (l === 'cursiva') return 'Fraunces, Georgia, serif'
  return `Libre-${l}, sans-serif`
}

export type Alinear = 'left' | 'center' | 'right'

/** Lo que se le hizo a una parte de la plantilla (o a una copia). Lo que falta queda como en la plantilla. */
export type Cambio = {
  dx?: number // corrimiento en px de la placa de 1080 de ancho
  dy?: number
  escala?: number
  giro?: number
  opacidad?: number
  oculto?: boolean
  bloqueado?: boolean // solo para el editor: no se elige en la vista
  z?: number // capa (0 = la de la plantilla)
  color?: ColorLibre
  letra?: LetraLibre
  mayus?: boolean // true: en mayúscula; false: como se escribe
  alinear?: Alinear
}
export type Copia = { id: string; de: string }

export type FormaLibre = 'cinta' | 'circulo' | 'sello' | 'recuadro' | 'flecha' | 'subrayado'
export const FORMAS_LIBRE: { clave: FormaLibre; nombre: string; conTexto: boolean }[] = [
  { clave: 'cinta', nombre: 'Cinta', conTexto: true },
  { clave: 'circulo', nombre: 'Círculo', conTexto: true },
  { clave: 'sello', nombre: 'Sello dentado', conTexto: true },
  { clave: 'recuadro', nombre: 'Recuadro', conTexto: true },
  { clave: 'flecha', nombre: 'Flecha', conTexto: false },
  { clave: 'subrayado', nombre: 'Subrayado', conTexto: false },
]
export const LOGOS_LIBRE = {
  'circular-verde': { nombre: 'Logo redondo verde', prop: 365.5804 / 355.0254 },
  'circular-blanco': { nombre: 'Logo redondo blanco', prop: 365.5804 / 355.0254 },
  'horizontal-verde': { nombre: 'Logo horizontal verde', prop: 568.8092 / 108.5577 },
  'horizontal-blanco': { nombre: 'Logo horizontal blanco', prop: 568.8092 / 108.5577 },
} as const
export type LogoLibre = keyof typeof LOGOS_LIBRE
export type RecorteFoto = 'ninguno' | 'redondeado' | 'redondo' | 'organico'

type SumadoBase = {
  id: string
  nombre?: string
  x: number // centro, en fracción del ancho de la placa
  y: number // centro, en fracción del alto
  ancho: number // px
  giro: number
  opacidad: number
  z: number
  oculto?: boolean
  bloqueado?: boolean
}
export type EstiloTexto = { letra: LetraLibre; tam: number; color: ColorLibre; negrita: boolean; mayus: boolean; alinear: Alinear }
export type SumadoTexto = SumadoBase & EstiloTexto & { tipo: 'texto'; texto: string; fondo: ColorLibre | null }
export type SumadoForma = SumadoBase & EstiloTexto & { tipo: 'forma'; forma: FormaLibre; alto: number; relleno: ColorLibre; borde: boolean; texto: string }
export type SumadoFoto = SumadoBase & { tipo: 'foto'; src: string; prop: number; productoId: number | null; recorte: RecorteFoto; fundir: boolean }
export type SumadoLogo = SumadoBase & { tipo: 'logo'; logo: LogoLibre }
export type SumadoQR = SumadoBase & { tipo: 'qr' }
export type Sumado = SumadoTexto | SumadoForma | SumadoFoto | SumadoLogo | SumadoQR
export type TipoSumado = Sumado['tipo']

export type LugarLibre = { cambios: Record<string, Cambio>; copias: Copia[]; sumados: Sumado[] }
export type Libre = Record<string, LugarLibre>

/** Lo que hace falta de la pieza para dibujar los sumados: el contacto (textos con {tienda}…) y el QR ya armado. */
export type ContextoLibre = { web: string; whatsapp: string; instagram: string; enlace?: string | null; qr?: string }

// ---------------------------------------------------------------------------
// Límites
// ---------------------------------------------------------------------------

export const MAX_SUMADOS = 12
export const MAX_COPIAS = 6
export const MAX_TEXTO = 160
export const TAM_MINIMO = 18 // la letra más chica que se acepta en una pieza (igual que la prueba de desbordes)
export const QR_MINIMO = 170 // más chico no se escanea bien desde el celular
export const LIM = {
  dx: { min: -1600, max: 1600 },
  dy: { min: -2200, max: 2200 },
  escala: { min: 0.2, max: 4 },
  giro: { min: -180, max: 180 },
  opacidad: { min: 0.1, max: 1 },
  z: { min: -50, max: 50 },
  x: { min: -0.25, max: 1.25 },
  y: { min: -0.25, max: 1.25 },
  ancho: { min: 30, max: 2160 },
  alto: { min: 8, max: 2400 },
  tam: { min: TAM_MINIMO, max: 420 },
}

const num = (v: unknown, r: { min: number; max: number }, defecto: number, decimales = 0) => {
  const n = typeof v === 'number' && Number.isFinite(v) ? Math.min(r.max, Math.max(r.min, v)) : defecto
  const f = 10 ** decimales
  return Math.round(n * f) / f
}
const COLOR_MARCA = new Set(COLORES_LIBRE.map((c) => c.clave))
export const esColorLibre = (v: unknown): v is ColorLibre => typeof v === 'string' && (COLOR_MARCA.has(v) || /^#[0-9a-f]{6}$/i.test(v))
const esLetra = (v: unknown): v is LetraLibre => typeof v === 'string' && LETRAS_LIBRE.some((l) => l.clave === v)
const esAlinear = (v: unknown): v is Alinear => v === 'left' || v === 'center' || v === 'right'
const CLAVE_EL = /^[a-z][a-z0-9-]{0,40}$/
const ID = /^[a-z0-9]{1,16}$/
const texto = (v: unknown, max = MAX_TEXTO) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/[ \t]+/g, ' ').trim().slice(0, max) : '')
// Fotos sumadas: solo las nuestras (subidas al diseño o la foto de un producto del catálogo)
const SRC_FOTO = /^\/media\/(disenos\/fotos\/[a-z0-9-]+\.webp|erp\/[A-Za-z0-9/_.-]+\.(webp|jpe?g|png)|propias\/productos\/[A-Za-z0-9/_.-]+\.webp)(\?v=[A-Za-z0-9._-]{1,40})?$/
export const srcFotoValido = (s: unknown): s is string => typeof s === 'string' && !s.includes('..') && SRC_FOTO.test(s)

/** Las partes que no se giran ni se pintan (reglas del manual: el logo no se rota ni se recolorea; el QR tiene que escanear). */
export const esLogo = (clave: string) => /^logo(-|$)/.test(clave)
export const esQR = (clave: string) => /^qr(-|$)/.test(clave)

// ---------------------------------------------------------------------------
// Limpiar (todo lo que llega de la pantalla o de la base pasa por acá)
// ---------------------------------------------------------------------------

export function limpiarCambio(clave: string, v: unknown): Cambio | null {
  if (!v || typeof v !== 'object') return null
  const c = v as Record<string, unknown>
  const out: Cambio = {}
  const fija = esLogo(clave) || esQR(clave)
  const dx = num(c.dx, LIM.dx, 0), dy = num(c.dy, LIM.dy, 0)
  if (dx) out.dx = dx
  if (dy) out.dy = dy
  const escala = num(c.escala, { min: esQR(clave) ? 0.6 : LIM.escala.min, max: LIM.escala.max }, 1, 3)
  if (escala !== 1) out.escala = escala
  const giro = fija ? 0 : num(c.giro, LIM.giro, 0)
  if (giro) out.giro = giro
  const opacidad = num(c.opacidad, LIM.opacidad, 1, 2)
  if (opacidad !== 1) out.opacidad = opacidad
  if (c.oculto === true) out.oculto = true
  if (c.bloqueado === true) out.bloqueado = true
  const z = num(c.z, LIM.z, 0)
  if (z) out.z = z
  if (!fija && esColorLibre(c.color)) out.color = c.color
  if (!fija && esLetra(c.letra)) out.letra = c.letra
  if (!fija && typeof c.mayus === 'boolean') out.mayus = c.mayus
  if (!fija && esAlinear(c.alinear)) out.alinear = c.alinear
  return Object.keys(out).length ? out : null
}

function estiloTexto(c: Record<string, unknown>, def: EstiloTexto): EstiloTexto {
  return {
    letra: esLetra(c.letra) ? c.letra : def.letra,
    tam: num(c.tam, LIM.tam, def.tam),
    color: esColorLibre(c.color) ? c.color : def.color,
    negrita: typeof c.negrita === 'boolean' ? c.negrita : def.negrita,
    mayus: typeof c.mayus === 'boolean' ? c.mayus : def.mayus,
    alinear: esAlinear(c.alinear) ? c.alinear : def.alinear,
  }
}

export function limpiarSumado(v: unknown): Sumado | null {
  if (!v || typeof v !== 'object') return null
  const c = v as Record<string, unknown>
  if (typeof c.id !== 'string' || !ID.test(c.id)) return null
  const base: SumadoBase = {
    id: c.id,
    ...(texto(c.nombre, 40) ? { nombre: texto(c.nombre, 40) } : {}),
    x: num(c.x, LIM.x, 0.5, 4),
    y: num(c.y, LIM.y, 0.5, 4),
    ancho: num(c.ancho, LIM.ancho, 400),
    giro: num(c.giro, LIM.giro, 0),
    opacidad: num(c.opacidad, LIM.opacidad, 1, 2),
    z: num(c.z, LIM.z, 1),
    ...(c.oculto === true ? { oculto: true } : {}),
    ...(c.bloqueado === true ? { bloqueado: true } : {}),
  }
  switch (c.tipo) {
    case 'texto': {
      const t = texto(c.texto)
      if (!t) return null
      return { ...base, ...estiloTexto(c, ESTILO_TEXTO), tipo: 'texto', texto: t, fondo: esColorLibre(c.fondo) ? c.fondo : null }
    }
    case 'forma': {
      const forma = FORMAS_LIBRE.find((f) => f.clave === c.forma)
      if (!forma) return null
      return {
        ...base, ...estiloTexto(c, { ...ESTILO_TEXTO, tam: 44, color: 'blanco', alinear: 'center' }), tipo: 'forma', forma: forma.clave,
        alto: num(c.alto, LIM.alto, 120), relleno: esColorLibre(c.relleno) ? c.relleno : 'destacado', borde: c.borde === true,
        texto: forma.conTexto ? texto(c.texto, 80) : '',
      }
    }
    case 'foto': {
      if (!srcFotoValido(c.src)) return null
      const recorte = (['ninguno', 'redondeado', 'redondo', 'organico'] as const).find((r) => r === c.recorte) ?? 'ninguno'
      return {
        ...base, tipo: 'foto', src: c.src, prop: num(c.prop, { min: 0.1, max: 10 }, 1, 4),
        productoId: Number.isInteger(c.productoId) && (c.productoId as number) > 0 ? (c.productoId as number) : null, recorte, fundir: c.fundir !== false,
      }
    }
    case 'logo': {
      const logo = (Object.keys(LOGOS_LIBRE) as LogoLibre[]).find((k) => k === c.logo) ?? 'circular-verde'
      // El logo no se gira (regla del manual)
      return { ...base, giro: 0, tipo: 'logo', logo }
    }
    case 'qr':
      return { ...base, giro: 0, ancho: Math.max(QR_MINIMO, base.ancho), tipo: 'qr' }
    default:
      return null
  }
}

export const ESTILO_TEXTO: EstiloTexto = { letra: 'titulos', tam: 64, color: 'principal', negrita: true, mayus: false, alinear: 'center' }

function limpiarLugar(v: unknown): LugarLibre | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  const cambios: Record<string, Cambio> = {}
  const copias: Copia[] = []
  const vistos = new Set<string>()
  for (const x of Array.isArray(o.copias) ? o.copias : []) {
    const c = x as Record<string, unknown>
    if (!c || typeof c.id !== 'string' || !/^c[0-9]{1,6}$/.test(c.id) || typeof c.de !== 'string' || !CLAVE_EL.test(c.de) || /^c[0-9]/.test(c.de) || vistos.has(c.id)) continue
    vistos.add(c.id)
    copias.push({ id: c.id, de: c.de })
    if (copias.length >= MAX_COPIAS) break
  }
  const crudos = o.cambios && typeof o.cambios === 'object' && !Array.isArray(o.cambios) ? (o.cambios as Record<string, unknown>) : {}
  for (const [k, x] of Object.entries(crudos)) {
    if (!CLAVE_EL.test(k)) continue
    // El cambio de una copia que ya no está no sirve
    if (/^c[0-9]{1,6}$/.test(k) && !vistos.has(k)) continue
    const de = copias.find((c) => c.id === k)?.de ?? k
    const c = limpiarCambio(de, x)
    if (c) cambios[k] = c
  }
  const ids = new Set<string>()
  const sumados = (Array.isArray(o.sumados) ? o.sumados : []).map(limpiarSumado).filter((s): s is Sumado => {
    if (!s || ids.has(s.id)) return false
    ids.add(s.id)
    return true
  }).slice(0, MAX_SUMADOS)
  if (!Object.keys(cambios).length && !copias.length && !sumados.length) return null
  return { cambios, copias, sumados }
}

/** Lo hecho a mano en un diseño: solo los lugares de su base. Sin nada, devuelve {} (el campo no se guarda). */
export function limpiarLibre(lugares: string[], v: unknown): Libre {
  const o = v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {}
  const out: Libre = {}
  for (const l of lugares) {
    const x = limpiarLugar(o[l])
    if (x) out[l] = x
  }
  return out
}

/** Los textos de entrada: solo las rutas conocidas de la base. */
export function limpiarEntradas(rutas: { ruta: string; max: number }[], v: unknown): Record<string, string> {
  const o = v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {}
  const out: Record<string, string> = {}
  for (const r of rutas) {
    const t = texto(o[r.ruta], r.max)
    if (t) out[r.ruta] = t
  }
  return out
}

// ---------------------------------------------------------------------------
// Dibujar
// ---------------------------------------------------------------------------

export const colorDe = (c: ColorLibre, p: Paleta): string => (c in p ? p[c as keyof Paleta] : c)
const sel = (k: string) => `[data-el="${k}"]`
// En el flyer de promos no hay .placa: la caja es el cuerpo
const AISLAR = '.placa, body { isolation: isolate; }'

/** Marca una parte de la plantilla para el editor a mano (va adentro de la etiqueta que abre). */
export const el = (clave: string) => ` data-el="${clave}"`
const r1 = (n: number) => Math.round(n * 10) / 10

/**
 * El CSS de los cambios de un lugar. `escalaY` es para la historia propia (1920/1350): los corrimientos verticales
 * van en proporción. En las placas espejadas (la foto del otro lado: `.placa[data-espejo]`) los corrimientos a los
 * costados y los giros van al revés.
 */
export function cssCambios(l: LugarLibre, p: Paleta, escalaY = 1): string {
  const reglas: string[] = []
  const letras = new Set<LetraLibre>()
  for (const [k, c] of Object.entries(l.cambios)) {
    const s = sel(k)
    const geo = (espejo: boolean) => {
      const g: string[] = []
      const dx = (c.dx ?? 0) * (espejo ? -1 : 1), dy = r1((c.dy ?? 0) * escalaY)
      if (dx || dy) g.push(`translate: ${dx}px ${dy}px !important;`)
      if (c.escala) g.push(`scale: ${c.escala} !important;`)
      if (c.giro) g.push(`rotate: ${espejo ? -c.giro : c.giro}deg !important;`)
      return g.join(' ')
    }
    const g = geo(false)
    const extra = [
      c.opacidad != null ? `opacity: ${c.opacidad} !important;` : '',
      c.z ? `z-index: ${c.z} !important;` : '',
    ].join(' ').trim()
    if (g || extra) reglas.push(`${s} { ${g} ${extra} }`)
    if (c.dx || c.giro) reglas.push(`.placa[data-espejo] ${s} { ${geo(true)} }`)
    if (c.oculto) reglas.push(`${s}, ${s} * { visibility: hidden !important; }`)
    const todo: string[] = []
    if (c.color) todo.push(`color: ${colorDe(c.color, p)} !important;`)
    if (c.letra) { todo.push(`font-family: ${familia(c.letra)} !important;`); letras.add(c.letra) }
    if (c.letra === 'cursiva') todo.push('font-style: italic !important;')
    else if (c.letra) todo.push('font-style: normal !important;')
    if (c.mayus != null) todo.push(`text-transform: ${c.mayus ? 'uppercase' : 'none'} !important;`)
    if (todo.length) reglas.push(`${s}, ${s} * { ${todo.join(' ')} }`)
  }
  if (!reglas.length) return ''
  // La placa es su propio contexto de capas: así lo que se manda al fondo queda arriba del fondo de la placa
  return `${caras(letras)}${AISLAR}\n${reglas.join('\n')}`
}

/** Las caras (@font-face) de las letras «otras» que se usan. */
function caras(letras: Iterable<LetraLibre>): string {
  let s = ''
  for (const l of new Set(letras)) {
    const a = ARCHIVO_LETRA[l]
    if (a) s += `@font-face { font-family: Libre-${l}; src: url('${a.url}') format('woff2'); font-weight: ${a.pesos}; font-style: normal; ${a.ajuste ?? ''} }\n`
  }
  return s
}

/** Reemplaza {tienda}, {whatsapp}, {instagram} y {link} por los de la pieza (ya escapado). «/» corta el renglón. */
export function textoConVariables(t: string, ctx: ContextoLibre | undefined): string {
  const k = ctx ?? { web: 'tiendaonline.saboryaroma.com', whatsapp: '', instagram: '' }
  const v: Record<string, string> = { tienda: k.web, whatsapp: k.whatsapp, instagram: k.instagram, link: k.enlace || k.web }
  return t.split('/').map((r) => e(r.trim()).replace(/\{(tienda|whatsapp|instagram|link)\}/g, (_, n: string) => e(v[n] ?? ''))).join('<br>')
}

const estiloLetra = (s: EstiloTexto, p: Paleta) =>
  `font-family: ${familia(s.letra)}; font-style: ${s.letra === 'cursiva' ? 'italic' : 'normal'}; font-weight: ${s.negrita ? (s.letra === 'titulos' || s.letra === 'anton' ? 400 : 900) : 500}; font-size: ${s.tam}px; line-height: 1.05; color: ${colorDe(s.color, p)}; text-align: ${s.alinear};${s.mayus ? ' text-transform: uppercase;' : ''}`

/** Alto en px de un sumado (los textos se acomodan solos: su alto lo da el texto). */
export function altoSumado(s: Sumado): number | null {
  switch (s.tipo) {
    case 'texto': return null
    case 'forma': return s.forma === 'sello' || s.forma === 'circulo' ? s.alto : s.alto
    case 'foto': return Math.round(s.ancho / s.prop)
    case 'logo': return Math.round(s.ancho / LOGOS_LIBRE[s.logo].prop)
    case 'qr': return s.ancho
  }
}

const FORMA_ORGANICA = '62% 38% 54% 46% / 48% 58% 42% 52%'

/** El dibujo de una forma (SVG que se estira a la caja). */
function svgForma(s: SumadoForma, p: Paleta): string {
  const c = colorDe(s.relleno, p)
  const lleno = s.borde ? `fill="none" stroke="${c}" stroke-width="8" vector-effect="non-scaling-stroke"` : `fill="${c}"`
  const caja = (vb: string, cuerpo: string) => `<svg aria-hidden="true" viewBox="${vb}" preserveAspectRatio="none" style="position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible;">${cuerpo}</svg>`
  switch (s.forma) {
    case 'cinta': return caja('0 0 100 30', `<polygon points="0,0 100,0 94,15 100,30 0,30 6,15" ${lleno}/>`)
    case 'circulo': return caja('0 0 100 100', `<ellipse cx="50" cy="50" rx="49" ry="49" ${lleno}/>`)
    case 'recuadro': return caja('0 0 100 100', `<rect x="1" y="1" width="98" height="98" rx="10" ry="10" ${lleno}/>`)
    case 'sello': {
      const puntas = 22
      const pts = Array.from({ length: puntas * 2 }, (_, i) => {
        const a = (Math.PI * i) / puntas - Math.PI / 2
        const r = i % 2 ? 44 : 50
        return `${r1(50 + r * Math.cos(a))},${r1(50 + r * Math.sin(a))}`
      }).join(' ')
      return caja('0 0 100 100', `<polygon points="${pts}" ${lleno}/>`)
    }
    case 'flecha': return caja('0 0 120 50', `<path d="M4 34 C 30 10, 62 44, 100 20" fill="none" stroke="${c}" stroke-width="6" stroke-linecap="round" vector-effect="non-scaling-stroke"/><path d="M84 10 L104 18 L92 36" fill="none" stroke="${c}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`)
    case 'subrayado': return caja('0 0 120 24', `<path d="M3 15 C 25 4, 45 22, 65 12 S 100 4, 117 13" fill="none" stroke="${c}" stroke-width="7" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`)
  }
}

/** El HTML de un sumado (una caja con posición propia, adentro de la placa). */
export function htmlSumado(s: Sumado, p: Paleta, ctx?: ContextoLibre, espejo = false): string {
  const alto = altoSumado(s)
  const x = espejo ? 1 - s.x : s.x
  const giro = espejo ? -s.giro : s.giro
  const caja = `position: absolute; left: ${r1(x * 100)}%; top: ${r1(s.y * 100)}%; width: ${s.ancho}px;${alto != null ? ` height: ${alto}px;` : ''} transform: translate(-50%, -50%)${giro ? ` rotate(${giro}deg)` : ''}; opacity: ${s.opacidad}; z-index: ${s.z};${s.oculto ? ' visibility: hidden;' : ''}`
  const abre = (extra = '') => `<div data-el="${s.id}" data-sumado="${s.tipo}" style="${caja}${extra}">`
  switch (s.tipo) {
    case 'texto': {
      const fondo = s.fondo ? ` background: ${colorDe(s.fondo, p)}; padding: ${Math.round(s.tam * 0.28)}px ${Math.round(s.tam * 0.55)}px; border-radius: ${Math.round(s.tam * 0.5)}px;` : ''
      return `${abre()}<div style="${estiloLetra(s, p)}${fondo} overflow-wrap: anywhere;">${textoConVariables(s.texto, ctx)}</div></div>`
    }
    case 'forma': {
      const conTexto = s.texto && FORMAS_LIBRE.find((f) => f.clave === s.forma)?.conTexto
      const relleno = Math.round(Math.min(s.ancho, s.alto) * (s.forma === 'sello' || s.forma === 'circulo' ? 0.16 : 0.08))
      const letra = conTexto ? `<div style="position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; padding: 0 ${relleno + (s.forma === 'cinta' ? Math.round(s.ancho * 0.06) : 0)}px; ${estiloLetra(s, p)}"><div style="width: 100%;">${textoConVariables(s.texto, ctx)}</div></div>` : ''
      return `${abre()}${svgForma(s, p)}${letra}</div>`
    }
    case 'foto': {
      const radio = s.recorte === 'redondo' ? '50%' : s.recorte === 'organico' ? FORMA_ORGANICA : s.recorte === 'redondeado' ? '36px' : '0'
      const recorta = s.recorte !== 'ninguno'
      return `${abre(` border-radius: ${radio};${recorta ? ' overflow: hidden; background: #fff;' : ''}`)}<img src="${e(s.src)}" alt="" style="display: block; width: 100%; height: 100%; object-fit: ${recorta ? 'cover' : 'contain'};${s.fundir && !recorta ? ' mix-blend-mode: multiply;' : ''}"></div>`
    }
    case 'logo':
      return `${abre()}<img src="/marca/${s.logo}.svg" alt="Sabor y Aroma" style="display: block; width: 100%; height: 100%;"></div>`
    case 'qr':
      return ctx?.qr
        ? `${abre(' background: #fff; padding: 3%; border-radius: 6%;')}<img src="${ctx.qr}" alt="Código QR" style="display: block; width: 100%; height: 100%;"></div>`
        : `${abre(' background: #fff; border: 4px dashed #3e564c; border-radius: 6%; display: grid; place-items: center; font: 800 28px Nunito, sans-serif; color: #3e564c;')}QR</div>`
  }
}

/** Datos para el script del ajuste: partes duplicadas y alineación (lo que no se puede con CSS solo). */
export function datosAjuste(l: LugarLibre): { copias: Copia[]; alinear: Record<string, Alinear>; mover: string[] } | null {
  const alinear = Object.fromEntries(Object.entries(l.cambios).filter(([, c]) => c.alinear).map(([k, c]) => [k, c.alinear!]))
  const mover = Object.entries(l.cambios).filter(([, c]) => c.dx || c.dy || c.escala || c.giro).map(([k]) => k)
  if (!l.copias.length && !Object.keys(alinear).length && !mover.length) return null
  return { copias: l.copias, alinear, mover }
}

/** Las letras que usan los sumados (para sus @font-face). */
/** Si algún tipo de placa del diseño lleva un QR sumado (así el QR se arma solo cuando hace falta). */
export const usaQR = (l: Libre | undefined) => !!l && Object.values(l).some((x) => x.sumados.some((s) => s.tipo === 'qr'))
export const letrasSumados = (l: LugarLibre) => l.sumados.flatMap((s) => (s.tipo === 'texto' || (s.tipo === 'forma' && s.texto) ? [s.letra] : []))

/**
 * Todo lo de un lugar, para meter en la placa terminada: el CSS (va en el <head>), los datos del ajuste y los
 * sumados (van adentro de la placa, al final). Vacío si no hay nada. `espejo`: la placa va con la foto del otro lado.
 */
export function partesLibre(l: LugarLibre | undefined, p: Paleta, opciones: { ctx?: ContextoLibre; escalaY?: number; espejo?: boolean } = {}) {
  if (!l) return null
  const css = `${caras(letrasSumados(l))}${cssCambios(l, p, opciones.escalaY ?? 1) || (l.sumados.length ? AISLAR : '')}`
  const datos = datosAjuste(l)
  const sumados = l.sumados.map((s) => htmlSumado(s, p, opciones.ctx, opciones.espejo)).join('')
  return { css, datos, sumados }
}

/** Mete las partes en el HTML terminado de la placa (el CSS en el head, los datos y los sumados al final de la placa). */
export function insertarLibre(html: string, partes: ReturnType<typeof partesLibre>): string {
  if (!partes) return html
  let r = html
  const datos = partes.datos ? `<script type="application/json" id="libre-datos">${JSON.stringify(partes.datos).replace(/</g, '\\u003c')}</script>` : ''
  if (partes.css || datos) r = r.replace('</head>', `<style id="libre-css">${partes.css}</style>${datos}</head>`)
  if (partes.sumados) {
    const i = r.indexOf('<script>(async () => {')
    if (i >= 0) {
      const cierre = r.lastIndexOf('</div>', i)
      const antes = cierre >= 0 && r.slice(cierre, i).trim() === '</div>' && /class="placa"/.test(r) ? cierre : i
      r = r.slice(0, antes) + `<div id="libre-sumados" style="display: contents;">${partes.sumados}</div>` + r.slice(antes)
    }
  }
  return r
}

// ---------------------------------------------------------------------------
// Para el historial de versiones
// ---------------------------------------------------------------------------

const NOMBRES_TIPO: Record<TipoSumado, string> = { texto: 'texto', forma: 'forma', foto: 'foto', logo: 'logo', qr: 'QR' }

/** «Portada (movió 2, ocultó 1, sumó texto)» para cada lugar que cambió. */
export function cambiosLibre(lugares: { clave: string; nombre: string }[], antes: Libre | undefined, despues: Libre | undefined): string | null {
  const a = antes ?? {}, d = despues ?? {}
  const partes: string[] = []
  for (const { clave, nombre } of lugares) {
    const x = a[clave] ?? { cambios: {}, copias: [], sumados: [] }
    const y = d[clave] ?? { cambios: {}, copias: [], sumados: [] }
    if (JSON.stringify(x) === JSON.stringify(y)) continue
    const que: string[] = []
    const claves = new Set([...Object.keys(x.cambios), ...Object.keys(y.cambios)])
    let movio = 0, oculto = 0, estilo = 0, volvio = 0
    for (const k of claves) {
      const c0 = x.cambios[k] ?? {}, c1 = y.cambios[k]
      if (!c1) { volvio++; continue }
      if (['dx', 'dy', 'escala', 'giro', 'z'].some((p) => c0[p as keyof Cambio] !== c1[p as keyof Cambio])) movio++
      if (!c0.oculto && c1.oculto) oculto++
      if (['color', 'letra', 'mayus', 'alinear', 'opacidad'].some((p) => c0[p as keyof Cambio] !== c1[p as keyof Cambio])) estilo++
    }
    if (movio) que.push(`movió ${movio}`)
    if (oculto) que.push(`ocultó ${oculto}`)
    if (estilo) que.push(`cambió el estilo de ${estilo}`)
    if (volvio) que.push(`volvió ${volvio} a como venía`)
    const copias = y.copias.length - x.copias.length
    if (copias > 0) que.push(`duplicó ${copias}`)
    const nuevos = y.sumados.filter((s) => !x.sumados.some((t) => t.id === s.id))
    const sacados = x.sumados.filter((s) => !y.sumados.some((t) => t.id === s.id))
    if (nuevos.length) que.push(`sumó ${[...new Set(nuevos.map((s) => NOMBRES_TIPO[s.tipo]))].join(' y ')}`)
    if (sacados.length) que.push(`sacó ${sacados.length}`)
    const tocados = y.sumados.filter((s) => { const t = x.sumados.find((u) => u.id === s.id); return t && JSON.stringify(t) !== JSON.stringify(s) }).length
    if (tocados) que.push(`acomodó ${tocados} sumado${tocados === 1 ? '' : 's'}`)
    partes.push(`${nombre}${que.length ? ` (${que.join(', ')})` : ''}`)
  }
  return partes.length ? `edición a mano: ${partes.join(', ')}` : null
}

// ---------------------------------------------------------------------------
// Nombres de las partes (los ve Lucas en la lista de capas)
// ---------------------------------------------------------------------------

const NOMBRES_EL: Record<string, string> = {
  titulo: 'Título', kicker: 'Arriba del título', bajada: 'Bajada', subtitulo: 'Subtítulo', frase: 'Frase', numero: 'Número',
  boton: 'Botón', foto: 'Foto', nombre: 'Nombre', linea: 'Línea chica', precio: 'Precio', sello: 'Sello', logo: 'Logo',
  contacto: 'Contacto', tienda: 'Tienda', qr: 'QR', 'qr-titulo': 'Título del QR', 'qr-texto': 'Texto del QR', whatsapp: 'WhatsApp e Instagram',
  pie: 'Pie', producto: 'Producto', paso: 'Paso', ingrediente: 'Ingrediente', item: 'Ítem', etiqueta: 'Etiqueta', cartel: 'Cartel',
  fecha: 'Fecha', fila: 'Fila', cabeza: 'Encabezado', marca: 'Marca', categorias: 'Categorías', tarjeta: 'Tarjeta', destacado: 'Destacado',
  texto: 'Texto', pastilla: 'Pastilla', flecha: 'Flecha', cantidad: 'Cantidad', rotulo: 'Rótulo', oferta: 'Oferta', medio: 'Medio de pago',
  enlace: 'Link', mayoristas: 'Mayoristas', online: 'Comprá online', distribuidores: 'Somos distribuidores', publico: 'Público',
  grupo: 'Grupo', plato: 'Plato', productos: 'Productos', lista: 'Lista', tiempo: 'Tiempo', porciones: 'Porciones', cinta: 'Cinta',
  manchas: 'Manchas', dibujo: 'Dibujo', ramas: 'Ramas de hojas', ramita: 'Ramita', ondas: 'Ondas', pincel: 'Trazo de pincel', fondo: 'Fondo',
  subrayado: 'Subrayado', hoja: 'Hoja', instagram: 'Instagram', 'tienda-grande': 'Tienda', 'logo-marca': 'Logo de la marca', 'logo-pie': 'Logo del pie',
 'frase-1': 'Frase · renglón 1', 'frase-2': 'Frase · renglón del medio', 'frase-3': 'Frase · renglón 3',
}
const NOMBRES_SUMADO: Record<TipoSumado, string> = { texto: 'Texto', forma: 'Forma', foto: 'Foto', logo: 'Logo', qr: 'QR' }

/** «foto-2» → «Foto 2», «qr-texto» → «Texto del QR». */
export function nombreParte(clave: string): string {
  if (NOMBRES_EL[clave]) return NOMBRES_EL[clave]
  const m = /^(.*?)-(\d+)$/.exec(clave)
  if (m && NOMBRES_EL[m[1]]) return `${NOMBRES_EL[m[1]]} ${m[2]}`
  const base = clave.split('-')[0]
  return NOMBRES_EL[base] ? `${NOMBRES_EL[base]} · ${clave.slice(base.length + 1).replace(/-/g, ' ')}` : clave.replace(/-/g, ' ')
}
export function nombreSumado(s: Sumado): string {
  if (s.nombre) return s.nombre
  if (s.tipo === 'texto') return s.texto.replace(/\//g, ' ').slice(0, 28) || 'Texto'
  if (s.tipo === 'forma') return `${FORMAS_LIBRE.find((f) => f.clave === s.forma)?.nombre ?? 'Forma'}${s.texto ? ` «${s.texto.slice(0, 18)}»` : ''}`
  if (s.tipo === 'logo') return LOGOS_LIBRE[s.logo].nombre
  return NOMBRES_SUMADO[s.tipo]
}

// ---------------------------------------------------------------------------
// Geometría de la pantalla: imán, alinear y repartir (en px de la placa)
// ---------------------------------------------------------------------------

export type Rect = { x: number; y: number; w: number; h: number }
export type Guia = { eje: 'x' | 'y'; pos: number; de: number; a: number }

/**
 * Imán: corre la caja que se mueve para que su borde o su centro coincida con los de la placa o de otra parte
 * (si queda a menos de `umbral` px). Devuelve el corrimiento extra y las guías a dibujar.
 */
export function imantar(mov: Rect, otras: Rect[], placa: { w: number; h: number }, umbral = 8): { dx: number; dy: number; guias: Guia[] } {
  const xs = (r: Rect) => [r.x, r.x + r.w / 2, r.x + r.w]
  const ys = (r: Rect) => [r.y, r.y + r.h / 2, r.y + r.h]
  const blancos: { r: Rect; x: number[]; y: number[] }[] = [
    { r: { x: 0, y: 0, w: placa.w, h: placa.h }, x: [0, placa.w / 2, placa.w], y: [0, placa.h / 2, placa.h] },
    ...otras.map((r) => ({ r, x: xs(r), y: ys(r) })),
  ]
  const mejor = (propios: number[], eje: 'x' | 'y') => {
    let d = Infinity, pos = 0
    for (const b of blancos) for (const v of b[eje]) for (const m of propios) {
      const dd = v - m
      if (Math.abs(dd) < Math.abs(d) && Math.abs(dd) <= umbral) { d = dd; pos = v }
    }
    return Number.isFinite(d) ? { d, pos } : null
  }
  const bx = mejor(xs(mov), 'x'), by = mejor(ys(mov), 'y')
  const dx = bx?.d ?? 0, dy = by?.d ?? 0
  const m2 = { x: mov.x + dx, y: mov.y + dy, w: mov.w, h: mov.h }
  const guias: Guia[] = []
  // La guía va de punta a punta de lo que se alinea (la placa entera si es con la placa)
  const cerca = (a: number, b: number) => Math.abs(a - b) < 0.5
  if (bx) {
    const con = blancos.filter((b) => b.x.some((v) => cerca(v, bx.pos)))
    const ys0 = [m2.y, m2.y + m2.h, ...con.flatMap((b) => [b.r.y, b.r.y + b.r.h])]
    guias.push({ eje: 'x', pos: bx.pos, de: Math.min(...ys0), a: Math.max(...ys0) })
  }
  if (by) {
    const con = blancos.filter((b) => b.y.some((v) => cerca(v, by.pos)))
    const xs0 = [m2.x, m2.x + m2.w, ...con.flatMap((b) => [b.r.x, b.r.x + b.r.w])]
    guias.push({ eje: 'y', pos: by.pos, de: Math.min(...xs0), a: Math.max(...xs0) })
  }
  return { dx: r1(dx), dy: r1(dy), guias }
}

export type ModoAlinear = 'izquierda' | 'centro' | 'derecha' | 'arriba' | 'medio' | 'abajo'

/**
 * Alinear varias partes entre ellas (o, con una sola, con la placa). Devuelve cuánto se corre cada una.
 */
export function alinear(cajas: Rect[], modo: ModoAlinear, placa: { w: number; h: number }): { dx: number; dy: number }[] {
  if (!cajas.length) return []
  const ref = cajas.length === 1 ? { x: 0, y: 0, w: placa.w, h: placa.h } : {
    x: Math.min(...cajas.map((c) => c.x)), y: Math.min(...cajas.map((c) => c.y)),
    w: Math.max(...cajas.map((c) => c.x + c.w)) - Math.min(...cajas.map((c) => c.x)),
    h: Math.max(...cajas.map((c) => c.y + c.h)) - Math.min(...cajas.map((c) => c.y)),
  }
  return cajas.map((c) => {
    switch (modo) {
      case 'izquierda': return { dx: r1(ref.x - c.x), dy: 0 }
      case 'centro': return { dx: r1(ref.x + ref.w / 2 - (c.x + c.w / 2)), dy: 0 }
      case 'derecha': return { dx: r1(ref.x + ref.w - (c.x + c.w)), dy: 0 }
      case 'arriba': return { dx: 0, dy: r1(ref.y - c.y) }
      case 'medio': return { dx: 0, dy: r1(ref.y + ref.h / 2 - (c.y + c.h / 2)) }
      case 'abajo': return { dx: 0, dy: r1(ref.y + ref.h - (c.y + c.h)) }
    }
  })
}

/** Repartir (3 o más): el mismo espacio entre una y otra, sin mover la primera ni la última. */
export function repartir(cajas: Rect[], eje: 'x' | 'y'): { dx: number; dy: number }[] {
  const out = cajas.map(() => ({ dx: 0, dy: 0 }))
  if (cajas.length < 3) return out
  const pos = (c: Rect) => (eje === 'x' ? c.x : c.y)
  const lado = (c: Rect) => (eje === 'x' ? c.w : c.h)
  const orden = cajas.map((c, i) => ({ c, i })).sort((a, b) => pos(a.c) - pos(b.c))
  const primero = orden[0].c, ultimo = orden[orden.length - 1].c
  const total = pos(ultimo) + lado(ultimo) - pos(primero)
  const ocupado = orden.reduce((s, o) => s + lado(o.c), 0)
  const hueco = (total - ocupado) / (orden.length - 1)
  let p = pos(primero) + lado(primero) + hueco
  for (const o of orden.slice(1, -1)) {
    const d = r1(p - pos(o.c))
    out[o.i] = eje === 'x' ? { dx: d, dy: 0 } : { dx: 0, dy: d }
    p += lado(o.c) + hueco
  }
  return out
}

/** Capas: el orden de abajo hacia arriba (z, y si empatan, el orden en la placa) y las z nuevas al mover una. */
export type Capa = { clave: string; z: number; orden: number }
export function ordenCapas(capas: Capa[]): Capa[] {
  return [...capas].sort((a, b) => a.z - b.z || a.orden - b.orden)
}
export function moverCapa(capas: Capa[], clave: string, accion: 'frente' | 'fondo' | 'subir' | 'bajar'): Record<string, number> {
  const orden = ordenCapas(capas)
  const i = orden.findIndex((c) => c.clave === clave)
  if (i < 0) return {}
  const zs = orden.map((c) => c.z)
  if (accion === 'frente') return { [clave]: Math.min(LIM.z.max, Math.max(...zs) + 1) }
  if (accion === 'fondo') return { [clave]: Math.max(LIM.z.min, Math.min(...zs) - 1) }
  const j = accion === 'subir' ? i + 1 : i - 1
  if (j < 0 || j >= orden.length) return {}
  // Con z distintas alcanza con cambiarlas; si empatan, se numeran todas de nuevo (1, 2, 3…) en el orden nuevo
  const vecina = orden[j]
  const propia = orden[i]
  if (vecina.z !== propia.z) return { [clave]: vecina.z, [vecina.clave]: propia.z }
  const nuevo = [...orden]
  nuevo[i] = vecina
  nuevo[j] = propia
  const out: Record<string, number> = {}
  nuevo.forEach((c, k) => { if (c.z !== k + 1) out[c.clave] = k + 1 })
  return out
}

// ---------------------------------------------------------------------------
// Limpieza de las fotos subidas al editor (cada hora)
// ---------------------------------------------------------------------------

export const DIAS_FOTO_SIN_USAR = 7
const NOMBRE_FOTO = /\/media\/disenos\/fotos\/([a-z0-9-]+\.webp)/g

/** Los archivos de fotos subidas que nombra un texto (los ajustes guardados de las versiones). */
export function fotosUsadas(texto: string): Set<string> {
  return new Set([...texto.matchAll(NOMBRE_FOTO)].map((m) => m[1]))
}

/**
 * Qué fotos subidas se borran: las que no usa ninguna versión de ningún diseño (aunque sea vieja, así lo exportado
 * no pierde su foto) y que se subieron hace más de 7 días (lo sin guardar del editor tiene ese tiempo).
 */
export function fotosParaBorrar(archivos: { nombre: string; modificado: number }[], usadas: Set<string>, ahora: number): string[] {
  const limite = ahora - DIAS_FOTO_SIN_USAR * 24 * 3600_000
  return archivos.filter((a) => /^[a-z0-9-]+\.webp$/.test(a.nombre) && !usadas.has(a.nombre) && a.modificado < limite).map((a) => a.nombre)
}
