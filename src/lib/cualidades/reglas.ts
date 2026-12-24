// Cualidades del producto (22/12/2026, pedido de Lucas; aprobó el borrador): la IA busca en internet (primero en la web
// y las redes oficiales de la marca) y en la foto del envase los sellos («Sin TACC», «Sin sal agregada») y los usos
// («Ideal para el desayuno») de cada producto. Lucas elige hasta 3 pastillas y un uso para la línea chica.
// Reglas puras (con pruebas en __tests__/cualidades.test.ts): limpiar lo que devuelve la IA, sacar las promesas de salud,
// decir de dónde salió cada cosa y cuánta confianza da, y sumar lo que ya dice el ERP.

export type FuenteCualidad = { url: string; titulo: string }
export type TipoCualidad = 'sello' | 'uso'
export type Cualidad = {
  texto: string
  tipo: TipoCualidad
  fuentes: FuenteCualidad[]
  envase?: boolean // se lee en la foto del envase
  envases?: number // en la búsqueda de la marca: en cuántos de los envases se lee (2 o más)
  erp?: boolean // sale del nombre o las etiquetas del ERP
  mano?: boolean // la escribió Lucas
}
export type CualidadesProducto = {
  estado: 'buscando' | 'listo' | 'error'
  pedidoEn: string
  buscadoEn?: string | null
  error?: string | null
  items: Cualidad[]
  descartadas?: number // promesas de salud que la IA encontró y no se muestran
  costo?: number
}
export type FuentesMarca = {
  estado: 'buscando' | 'listo' | 'error'
  nombreEnvase?: string | null // CARILO en el ERP → «Molinos del Bosque» en el envase
  fabricante?: string | null
  web?: string | null
  instagram?: string | null
  facebook?: string | null
  confirmadas: boolean
  buscadoEn?: string | null
  error?: string | null
}

export const MAX_PASTILLAS = 3
export const MAX_SELLO = 26
export const MAX_USO = 50
const MAX_SELLOS_IA = 8
const MAX_USOS_IA = 5
const MAX_FUENTES = 4

export const sinTildes = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

// Lo que no puede salir nunca en una pieza: promesas de salud o de efecto en el cuerpo (regla de la marca: «nunca decir»)
const PROMESAS = [
  /colesterol/, /\bcur(a|ar|ativ)/, /previen|prevenir|prevencion/, /adelgaz/, /quema(r)? grasa/, /(bajar|perder) (de )?peso/, /peso ideal/,
  /diabet/, /glucemi/, /presion arterial/, /hipertens/, /cancer/, /inmun/, /defensas/, /desintox|detox|depura/, /medicin/,
  /tratamiento/, /enfermedad/, /\bsanar\b/, /antiinflamator/, /transito intestinal/, /digesti/, /metabolismo/, /rejuvenec/,
  /antiedad|anti edad/, /limpia el organismo/, /antioxidante/, /celulitis/, /ansiedad/, /estres/, /dormir|insomnio/,
]
/** ¿Promete algo de salud? (también las palabras prohibidas de Configuración › Asesor IA, si se pasan). */
export const esPromesaSalud = (t: string, prohibidas: string[] = []) => {
  const s = sinTildes(t)
  return PROMESAS.some((re) => re.test(s)) || prohibidas.some((p) => { const x = sinTildes(p).trim(); return x.length > 2 && s.includes(x) })
}

/** Texto prolijo: sin espacios de más ni punto final, con mayúscula al principio (si vino todo en mayúscula, en oración). */
export function limpiarTexto(t: unknown, max: number): string | null {
  if (typeof t !== 'string') return null
  let s = t.replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().replace(/[.;,:]+$/, '').replace(/^["«“']+|["»”']+$/g, '').trim()
  if (!s) return null
  if (s === s.toUpperCase() && /[A-ZÁÉÍÓÚÑ]{4}/.test(s)) s = s.toLowerCase().replace(/\btacc\b/g, 'TACC')
  s = s.charAt(0).toUpperCase() + s.slice(1)
  return s.length <= max ? s : null
}

// Los que dicen lo mismo cuentan como uno («Libre de gluten» y «Apto celíacos» = «Sin TACC»)
const SINONIMOS: [RegExp, string][] = [
  [/^(sin t\.?a\.?c\.?c\.?|libre de gluten|sin gluten|apto (para )?celiacos?|gluten free)$/, 'sin tacc'],
  [/^(sin sal|sin sal agregada|sin agregado de sal)$/, 'sin sal'],
  [/^(sin azucar|sin azucar agregada|sin azucares agregados|sin agregado de azucar)$/, 'sin azucar'],
  [/^(vegano|vegana|apto vegano|apto veganos|100% vegetal)$/, 'vegano'],
  [/^(organico|organica|certificado organico)$/, 'organico'],
  [/^(sin lactosa|libre de lactosa)$/, 'sin lactosa'],
]
export function claveDe(t: string): string {
  const s = sinTildes(t).replace(/\./g, '').replace(/[^a-z0-9% ]/g, ' ').replace(/\s+/g, ' ').trim()
  return SINONIMOS.find(([re]) => re.test(s))?.[1] ?? s
}

/** Dominio de una dirección, sin «www.» (null si no es una dirección web). */
export function dominio(url: string | null | undefined): string | null {
  if (!url) return null
  try {
    const u = new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.hostname.toLowerCase().replace(/^www\./, '') : null
  } catch { return null }
}

/** Cuenta de una red («instagram.com/molinosdelbosque» o «@molinosdelbosque» → «molinosdelbosque»). */
function cuentaDe(url: string | null | undefined, red: 'instagram' | 'facebook'): string | null {
  if (!url) return null
  const t = url.trim()
  if (t.startsWith('@')) return t.slice(1).toLowerCase() || null
  const d = dominio(t)
  if (!d || !(d === `${red}.com` || d.endsWith(`.${red}.com`))) return null
  try {
    const parte = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`).pathname.split('/').filter(Boolean)[0]
    return parte ? parte.toLowerCase() : null
  } catch { return null }
}

/** Dirección prolija de la web o de una red de la marca (o null si no sirve). */
export function limpiarUrlMarca(url: unknown, red?: 'instagram' | 'facebook'): string | null {
  if (typeof url !== 'string' || !url.trim() || url.length > 300) return null
  if (red) {
    const c = cuentaDe(url, red)
    return c && /^[a-z0-9._-]{2,80}$/.test(c) ? `https://www.${red}.com/${c}` : null
  }
  const d = dominio(url.trim())
  if (!d || !d.includes('.') || /(instagram|facebook|mercadolibre|google)\./.test(d)) return null
  return `https://${d}`
}

/** ¿La fuente es de la marca? (su web, o su Instagram o Facebook). Lo decidimos nosotros, no la IA. */
export function esOficial(url: string, m: Pick<FuentesMarca, 'web' | 'instagram' | 'facebook'> | null | undefined): boolean {
  if (!m) return false
  const d = dominio(url)
  const web = dominio(m.web)
  if (d && web && (d === web || d.endsWith(`.${web}`))) return true
  for (const red of ['instagram', 'facebook'] as const) {
    const cuenta = cuentaDe(m[red], red)
    if (cuenta && cuentaDe(url, red) === cuenta) return true
  }
  return false
}

export type Confianza = { texto: string; nivel: 'oficial' | 'varios' | 'uno' | 'erp' | 'mano' | 'ninguna' }

/** De dónde salió y cuánto creerle: «del envase», «de la web oficial», «en 3 sitios», «1 solo sitio: revisá el envase». */
export function confianzaDe(c: Cualidad, m?: FuentesMarca | null): Confianza {
  if (c.mano) return { texto: 'escrita por vos', nivel: 'mano' }
  if (c.envase) return { texto: (c.envases ?? 0) > 1 ? `en ${c.envases} envases` : 'del envase', nivel: 'oficial' }
  const oficiales = c.fuentes.filter((f) => esOficial(f.url, m))
  if (oficiales.length) return { texto: /instagram|facebook/.test(dominio(oficiales[0].url) ?? '') ? 'de las redes oficiales' : 'de la web oficial', nivel: 'oficial' }
  if (c.erp) return { texto: 'del ERP', nivel: 'erp' }
  const n = new Set(c.fuentes.map((f) => dominio(f.url)).filter(Boolean)).size
  if (n >= 2) return { texto: `en ${n} sitios`, nivel: 'varios' }
  if (n === 1) return { texto: '1 solo sitio: revisá el envase', nivel: 'uno' }
  return { texto: 'sin fuente: revisá el envase', nivel: 'ninguna' }
}

const PESO: Record<Confianza['nivel'], number> = { mano: 0, oficial: 1, erp: 2, varios: 3, uno: 4, ninguna: 5 }

// Lo que ya dice el ERP (el nombre o las etiquetas que carga Lucas): es lo más seguro
const DEL_ERP: [RegExp, string][] = [
  [/\bsin t\.?a\.?c\.?c\b|libre de gluten|sin gluten|apto celiac/, 'Sin TACC'],
  [/\bsin sal\b/, 'Sin sal agregada'],
  [/\bsin azucar/, 'Sin azúcar agregada'],
  [/\bintegral(es)?\b/, 'Integral'],
  [/\blight\b/, 'Light'],
  [/\bvegan[oa]s?\b/, 'Vegano'],
  [/\borganic[oa]s?\b/, 'Orgánico'],
  [/\bsin lactosa\b/, 'Sin lactosa'],
  [/\bketo\b/, 'Keto'],
]
export function cualidadesDelErp(p: { nombre: string; etiquetas?: string[] | null }): Cualidad[] {
  const t = sinTildes([p.nombre, ...(p.etiquetas ?? [])].join(' · '))
  return DEL_ERP.filter(([re]) => re.test(t)).map(([, texto]) => ({ texto, tipo: 'sello' as const, fuentes: [], erp: true }))
}

/** Junta las listas sin repetir (los sinónimos cuentan como uno) y ordena: primero lo más seguro. */
export function unirCualidades(...listas: Cualidad[][]): Cualidad[] {
  const porClave = new Map<string, Cualidad>()
  for (const c of listas.flat()) {
    const k = `${c.tipo}:${claveDe(c.texto)}`
    const ya = porClave.get(k)
    if (!ya) { porClave.set(k, { ...c, fuentes: [...c.fuentes] }); continue }
    const urls = new Set(ya.fuentes.map((f) => f.url))
    ya.fuentes.push(...c.fuentes.filter((f) => !urls.has(f.url)))
    ya.fuentes = ya.fuentes.slice(0, MAX_FUENTES)
    // El texto del ERP o de Lucas gana sobre el de la IA
    if ((c.erp || c.mano) && !(ya.erp || ya.mano)) ya.texto = c.texto
    if (c.envase) ya.envase = true
    if ((c.envases ?? 0) > (ya.envases ?? 0)) ya.envases = c.envases
    if (c.erp) ya.erp = true
    if (c.mano) ya.mano = true
  }
  const todas = [...porClave.values()]
  const orden = (c: Cualidad) => (c.tipo === 'sello' ? 0 : 10) + PESO[confianzaDe(c).nivel]
  return todas.map((c, i) => ({ c, i })).sort((a, b) => orden(a.c) - orden(b.c) || a.i - b.i).map((x) => x.c)
}

type ItemIA = { texto?: unknown; tipo?: unknown; fuentes?: unknown; envase?: unknown; envases?: unknown }

/**
 * Lo que devuelve la IA, limpio: solo sellos y usos cortos, sin promesas de salud, con fuentes que estén entre los
 * resultados que de verdad trajo la búsqueda (una dirección inventada se descarta) y «del envase» solo si se mandó la foto.
 */
export function limpiarRespuestaIA(json: unknown, o: { urlsVistas: Set<string>; conFoto: boolean; prohibidas?: string[]; fotos?: number }): { items: Cualidad[]; descartadas: number } {
  const lista = Array.isArray((json as { cualidades?: unknown })?.cualidades) ? ((json as { cualidades: ItemIA[] }).cualidades) : []
  const vistas = new Set([...o.urlsVistas].map((u) => u.replace(/\/+$/, '')))
  const dominiosVistos = new Set([...o.urlsVistas].map(dominio).filter(Boolean))
  let descartadas = 0
  const items: Cualidad[] = []
  for (const x of lista.slice(0, 30)) {
    const tipo: TipoCualidad | null = x?.tipo === 'sello' || x?.tipo === 'uso' ? x.tipo : null
    if (!tipo) continue
    const texto = limpiarTexto(x.texto, tipo === 'sello' ? MAX_SELLO : MAX_USO)
    if (!texto) continue
    if (esPromesaSalud(texto, o.prohibidas)) { descartadas++; continue }
    const fuentes: FuenteCualidad[] = []
    for (const f of Array.isArray(x.fuentes) ? x.fuentes : []) {
      const url = typeof (f as { url?: unknown })?.url === 'string' ? (f as { url: string }).url.trim() : ''
      const d = dominio(url)
      if (!d || !(vistas.has(url.replace(/\/+$/, '')) || dominiosVistos.has(d))) continue
      if (fuentes.some((y) => y.url === url)) continue
      const titulo = limpiarTexto((f as { titulo?: unknown }).titulo, 120) ?? d
      fuentes.push({ url: url.slice(0, 400), titulo })
    }
    // En la búsqueda de la marca llegan varias fotos: «envases» dice en cuántas se lee (nunca más que las que se mandaron)
    const fotos = o.conFoto ? Math.max(1, o.fotos ?? 1) : 0
    const envases = typeof x.envases === 'number' && Number.isFinite(x.envases) ? Math.min(fotos, Math.max(0, Math.round(x.envases))) : 0
    const envase = o.conFoto && (x.envase === true || envases > 0)
    if (!fuentes.length && !envase) continue // sin respaldo no se muestra
    items.push({ texto, tipo, fuentes: fuentes.slice(0, MAX_FUENTES), ...(envase ? { envase: true } : {}), ...(envases > 1 ? { envases } : {}) })
  }
  const unidas = unirCualidades(items)
  return {
    items: [...unidas.filter((c) => c.tipo === 'sello').slice(0, MAX_SELLOS_IA), ...unidas.filter((c) => c.tipo === 'uso').slice(0, MAX_USOS_IA)],
    descartadas,
  }
}

/** Lo guardado en la base, revisado al leerlo (nunca se confía en lo que hay en un jsonb). */
export function limpiarCualidades(x: unknown): CualidadesProducto | null {
  if (!x || typeof x !== 'object') return null
  const v = x as Partial<CualidadesProducto>
  const estado = v.estado === 'buscando' || v.estado === 'listo' || v.estado === 'error' ? v.estado : 'listo'
  const items: Cualidad[] = []
  for (const c of Array.isArray(v.items) ? v.items : []) {
    const tipo = c?.tipo === 'uso' ? 'uso' : c?.tipo === 'sello' ? 'sello' : null
    const texto = tipo ? limpiarTexto(c.texto, tipo === 'sello' ? MAX_SELLO : MAX_USO) : null
    if (!tipo || !texto || esPromesaSalud(texto)) continue
    const fuentes = (Array.isArray(c.fuentes) ? c.fuentes : []).filter((f) => typeof f?.url === 'string' && dominio(f.url)).map((f) => ({ url: f.url, titulo: typeof f.titulo === 'string' ? f.titulo : dominio(f.url)! })).slice(0, MAX_FUENTES)
    const envases = c.envase && typeof c.envases === 'number' && c.envases > 1 ? Math.min(10, Math.round(c.envases)) : 0
    items.push({ texto, tipo, fuentes, ...(c.envase ? { envase: true } : {}), ...(envases ? { envases } : {}), ...(c.erp ? { erp: true } : {}), ...(c.mano ? { mano: true } : {}) })
  }
  return {
    estado,
    pedidoEn: typeof v.pedidoEn === 'string' ? v.pedidoEn : new Date(0).toISOString(),
    buscadoEn: typeof v.buscadoEn === 'string' ? v.buscadoEn : null,
    error: typeof v.error === 'string' ? v.error : null,
    items,
    descartadas: typeof v.descartadas === 'number' ? v.descartadas : 0,
    costo: typeof v.costo === 'number' ? v.costo : 0,
  }
}

/** Las pastillas que elige Lucas: hasta 3, cortas, sin repetir y sin promesas de salud. */
export function limpiarPastillas(x: unknown): string[] {
  const vistas = new Set<string>()
  const out: string[] = []
  for (const t of Array.isArray(x) ? x : []) {
    const s = limpiarTexto(t, MAX_SELLO)
    if (!s || esPromesaSalud(s)) continue
    const k = claveDe(s)
    if (vistas.has(k)) continue
    vistas.add(k)
    out.push(s)
    if (out.length === MAX_PASTILLAS) break
  }
  return out
}

/** El uso que reemplaza la línea chica (null = la de siempre). */
export function limpiarUso(x: unknown): string | null {
  const s = limpiarTexto(x, MAX_USO)
  return s && !esPromesaSalud(s) ? s : null
}

/** Fuentes de la marca guardadas, revisadas al leerlas. */
export function limpiarFuentesMarca(x: unknown): FuentesMarca | null {
  if (!x || typeof x !== 'object') return null
  const v = x as Partial<FuentesMarca>
  return {
    estado: v.estado === 'buscando' || v.estado === 'error' ? v.estado : 'listo',
    nombreEnvase: limpiarTexto(v.nombreEnvase, 60),
    fabricante: limpiarTexto(v.fabricante, 80),
    web: limpiarUrlMarca(v.web),
    instagram: limpiarUrlMarca(v.instagram, 'instagram'),
    facebook: limpiarUrlMarca(v.facebook, 'facebook'),
    confirmadas: v.confirmadas === true,
    buscadoEn: typeof v.buscadoEn === 'string' ? v.buscadoEn : null,
    error: typeof v.error === 'string' ? v.error : null,
  }
}

/** Una búsqueda que quedó «buscando» más de 10 minutos se colgó (se reinició el servidor): se puede pedir de nuevo. */
export const colgada = (pedidoEn: string | null | undefined, ahora = Date.now()) => !!pedidoEn && ahora - Date.parse(pedidoEn) > 10 * 60_000

// ---------------------------------------------------------------------------
// Cualidades de la marca (24/12/2026, pedido de Lucas): lo que se elige en la marca lo llevan todos sus productos, salvo los
// que se cambiaron a mano. Cada producto tiene hasta 3 pastillas en total.

export type Eleccion = { pastillas: string[]; uso: string | null }

/** ¿La marca tiene algo elegido? (si no, cada producto muestra su lista para elegir). */
export const marcaEligio = (m: Eleccion | null | undefined): boolean => !!m && (m.pastillas.length > 0 || m.uso != null)

/** Lo que lleva el producto en las piezas: lo de su marca si no se cambió en el producto (y tiene marca), si no lo suyo. */
export function efectivas(p: Eleccion & { propias: boolean }, m: Eleccion | null | undefined): Eleccion & { comoMarca: boolean } {
  if (m && !p.propias) return { pastillas: limpiarPastillas(m.pastillas), uso: limpiarUso(m.uso), comoMarca: true }
  return { pastillas: limpiarPastillas(p.pastillas), uso: limpiarUso(p.uso), comoMarca: false }
}

/** Pastillas y uso de una fila de la base (producto con los campos de su marca, de un leftJoin). */
export function eleccionDe(p: Eleccion & { propias: boolean; marcaId: number | null; marcaPastillas: string[] | null; marcaUso: string | null }): Eleccion {
  const { pastillas, uso } = efectivas(p, p.marcaId != null && p.marcaPastillas ? { pastillas: p.marcaPastillas, uso: p.marcaUso } : null)
  return { pastillas, uso }
}

/**
 * Lo que se puede elegir: solo lo que está en las listas (las del producto y las de su marca). Lo demás se descarta, así
 * nunca llega a una pieza algo que no pasó por las reglas.
 */
export function eleccionValida(pastillas: unknown, uso: unknown, listas: Cualidad[][]): Eleccion {
  const todas = listas.flat()
  const sellos = new Set(todas.filter((x) => x.tipo === 'sello').map((x) => claveDe(x.texto)))
  const usos = new Set(todas.filter((x) => x.tipo === 'uso').map((x) => claveDe(x.texto)))
  const u = limpiarUso(uso)
  const pedidas = (Array.isArray(pastillas) ? pastillas : []).filter((t) => typeof t === 'string' && sellos.has(claveDe(t)))
  return { pastillas: limpiarPastillas(pedidas), uso: u && usos.has(claveDe(u)) ? u : null }
}

/** Los productos de la marca que van a la búsqueda: primero los de la pieza (sus envases se miran), después los demás. */
export function muestraMarca<T extends { id: number; foto: boolean }>(deLaPieza: number[], todos: T[], o = { fotos: 3, nombres: 25 }): { fotos: T[]; nombres: T[] } {
  const enPieza = new Set(deLaPieza)
  const orden = [...todos.filter((x) => enPieza.has(x.id)), ...todos.filter((x) => !enPieza.has(x.id))]
  return { fotos: orden.filter((x) => x.foto).slice(0, o.fotos), nombres: orden.slice(0, o.nombres) }
}
