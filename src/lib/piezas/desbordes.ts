// Prueba automática de desbordes (Creación › Diseños, parte 2): mide una placa ya armada y dice qué se ve mal.
//
// Dos partes:
// - MEDIR: código que corre adentro de la página de la placa (en Chromium del servidor o en un iframe de la
//   pantalla). Junta la geometría: cada renglón de texto, su letra, si lo corta una caja, y dónde está el
//   producto dentro de cada foto (los píxeles que no son blancos). Va como texto JS para que sea el mismo en
//   los dos lados (una función compilada no se puede mandar entera al navegador).
// - analizar(): reglas puras sobre esa medición (con pruebas).

export type Caja = { x: number; y: number; w: number; h: number }
export type TextoMedido = { el: number; texto: string; lineas: Caja[]; fuente: number; cortado: boolean; conFondo: boolean }
export type FotoMedida = { caja: Caja; producto: Caja | null; rota: boolean; esProducto: boolean }
/** Un adorno de la biblioteca: la parte que se ve (sin lo transparente de la imagen) y su capa. */
export type AdornoMedido = { caja: Caja; capa: 'detras' | 'adelante' }
export type Medicion = { ancho: number; alto: number; textos: TextoMedido[]; fotos: FotoMedida[]; todo: string; adornos?: AdornoMedido[] }

export type TipoProblema = 'cortado' | 'afuera' | 'encima' | 'sobre-foto' | 'chica' | 'foto-rota' | 'adorno-tapa' | 'sin-tienda' | 'sin-whatsapp'
export type Problema = { tipo: TipoProblema; mensaje: string; caja: Caja | null }

/** Letra más chica que se acepta, en píxeles de la placa de 1080 (en los diseños aprobados, «c/u» y el contacto van en 20–24). */
export const LETRA_MINIMA = 18

/**
 * Código que corre en la página: la función `medir(doc)`, que devuelve una promesa con la Medicion.
 * En Chromium: `page.evaluate(MEDIR_EN_PAGINA)`; en la pantalla: `medirDocumento(iframe.contentDocument)`.
 */
export const MEDIR = String.raw`
async function medir(doc) {
  const win = doc.defaultView
  const meta = doc.querySelector('meta[name="pieza-tamano"]')
  const [ancho, alto] = (meta ? meta.content : '1080x1350').split('x').map(Number)
  const imgs = [...doc.images]
  await Promise.all(imgs.map((i) => (i.complete ? null : i.decode().catch(() => null))))
  await doc.fonts.ready
  // Coordenadas de la página (la placa empieza arriba a la izquierda, sin desplazamiento)
  const caja = (r) => ({ x: Math.round(r.left + win.scrollX), y: Math.round(r.top + win.scrollY), w: Math.round(r.width), h: Math.round(r.height) })

  // Opacidad acumulada: lo transparente no se mide
  const visible = (el) => {
    let op = 1
    for (let a = el; a && a !== doc.documentElement; a = a.parentElement) {
      const cs = win.getComputedStyle(a)
      if (cs.display === 'none' || cs.visibility === 'hidden') return false
      op *= parseFloat(cs.opacity || '1')
    }
    return op > 0.15
  }
  // Las cajas que recortan lo que tienen adentro (overflow distinto de visible), sin contar la placa entera
  const recortes = (el) => {
    const r = []
    for (let a = el; a && a !== doc.body; a = a.parentElement) {
      const cs = win.getComputedStyle(a)
      if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') {
        const b = a.getBoundingClientRect()
        if (b.width < ancho - 2 || b.height < alto - 2) r.push(b)
      }
    }
    return r
  }

  const ids = new Map()
  const textos = []
  const andar = doc.createTreeWalker(doc.body, win.NodeFilter.SHOW_TEXT)
  for (let n = andar.nextNode(); n; n = andar.nextNode()) {
    const t = n.textContent.replace(/\s+/g, ' ').trim()
    const el = n.parentElement
    if (!t || !el || /^(SCRIPT|STYLE|NOSCRIPT)$/.test(el.tagName) || !visible(el)) continue
    const rango = doc.createRange()
    rango.selectNodeContents(n)
    const lineas = [...rango.getClientRects()].filter((r) => r.width > 1 && r.height > 1)
    if (!lineas.length) continue
    if (!ids.has(el)) ids.set(el, ids.size)
    // La letra que se ve: el tamaño por la escala de la caja (las historias achican la placa del medio)
    const cs = win.getComputedStyle(el)
    const escala = el.offsetWidth > 0 ? el.getBoundingClientRect().width / el.offsetWidth : 1
    const fuente = Math.round(parseFloat(cs.fontSize) * (escala || 1) * 10) / 10
    // La caja del renglón es más alta que el renglón cuando el interlineado es apretado (0,9): arriba y abajo
    // se tolera un cuarto de la letra; a los costados, lo que sobresale una cursiva
    const fs = parseFloat(cs.fontSize) * (escala || 1)
    const tv = 0.25 * fs + 3, th = Math.max(3, 0.06 * fs)
    const cajas = recortes(el)
    const cortado = cajas.some((b) => lineas.some((r) => r.left < b.left - th || r.right > b.right + th || r.top < b.top - tv || r.bottom > b.bottom + tv))
    // Lo que se ve de cada renglón: recortado por sus cajas (lo cortado no tapa nada)
    const vistas = lineas.map((r) => {
      let l = r.left, t = r.top, d = r.right, a = r.bottom
      for (const b of cajas) { l = Math.max(l, b.left); t = Math.max(t, b.top); d = Math.min(d, b.right); a = Math.min(a, b.bottom) }
      return { left: l, top: t, width: d - l, height: a - t }
    }).filter((r) => r.width > 1 && r.height > 1)
    if (!vistas.length) continue
    // Texto con su propio fondo (etiqueta, pastilla, cartel): se lee aunque vaya encima de la foto
    let conFondo = false
    for (let a = el, k = 0; a && a !== doc.body && k < 4; a = a.parentElement, k++) {
      const c = win.getComputedStyle(a)
      const b = a.getBoundingClientRect()
      if (b.width >= ancho - 2 && b.height >= alto - 2) break
      if (c.backgroundImage !== 'none' || (c.backgroundColor !== 'transparent' && !/rgba\([^)]*,\s*0\)$/.test(c.backgroundColor))) { conFondo = true; break }
    }
    textos.push({ el: ids.get(el), texto: t, lineas: vistas.map(caja), fuente, cortado, conFondo })
  }

  // Fotos: dónde está el producto adentro (los píxeles que no son blancos ni transparentes)
  const lienzo = doc.createElement('canvas')
  const L = 64
  lienzo.width = L; lienzo.height = L
  const ctx = lienzo.getContext('2d', { willReadFrequently: true })
  const fotos = []
  for (const img of imgs) {
    if (!visible(img)) continue
    const b = img.getBoundingClientRect()
    if (b.width < 4 || b.height < 4) continue
    const src = img.currentSrc || img.src || ''
    // Las fotos sumadas a mano en el diseño (editor a mano) son adorno, no el producto
    const esProducto = src.includes('/media/') && !img.closest('[data-sumado]')
    const rota = img.complete && img.naturalWidth === 0
    let producto = null
    if (esProducto && !rota && img.naturalWidth) {
      // Lo que se dibuja de verdad con object-fit: contain (o cover) dentro de la caja
      const cs = win.getComputedStyle(img)
      const rel = img.naturalWidth / img.naturalHeight, relCaja = b.width / b.height
      let w = b.width, h = b.height
      if (cs.objectFit === 'contain') { if (rel > relCaja) h = w / rel; else w = h * rel }
      const x0 = b.left + (b.width - w) / 2, y0 = b.top + (b.height - h) / 2
      try {
        ctx.clearRect(0, 0, L, L)
        ctx.drawImage(img, 0, 0, L, L)
        const px = ctx.getImageData(0, 0, L, L).data
        let minX = L, minY = L, maxX = -1, maxY = -1
        for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
          const i = (y * L + x) * 4
          if (px[i + 3] > 40 && Math.min(px[i], px[i + 1], px[i + 2]) < 225) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y) }
        }
        if (maxX >= 0) {
          // Recortado por las cajas que lo contienen (la tarjeta del flyer corta la foto: lo cortado no tapa nada)
          let l = x0 + (minX / L) * w, t = y0 + (minY / L) * h, d = x0 + ((maxX + 1) / L) * w, a = y0 + ((maxY + 1) / L) * h
          for (const r of recortes(img)) { l = Math.max(l, r.left); t = Math.max(t, r.top); d = Math.min(d, r.right); a = Math.min(a, r.bottom) }
          if (d - l > 1 && a - t > 1) producto = caja({ left: l, top: t, width: d - l, height: a - t })
        }
      } catch (e) { producto = null }
    }
    fotos.push({ caja: caja(b), producto, rota, esProducto })
  }

  // Adornos de la biblioteca: la parte de la imagen que no es transparente (sobre la caja ya girada)
  const adornos = []
  for (const el of doc.querySelectorAll('[data-adorno]')) {
    if (!visible(el)) continue
    const b = el.getBoundingClientRect()
    let fx = 0, fy = 0, fw = 1, fh = 1
    try {
      const im = new win.Image()
      im.src = el.dataset.src
      await im.decode()
      ctx.clearRect(0, 0, L, L)
      ctx.drawImage(im, 0, 0, L, L)
      const px = ctx.getImageData(0, 0, L, L).data
      let minX = L, minY = L, maxX = -1, maxY = -1
      for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) if (px[(y * L + x) * 4 + 3] > 40) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y) }
      if (maxX < 0) continue
      // Sin giro es exacto; girado, la misma proporción de la caja que lo encierra (se aproxima)
      fx = minX / L; fy = minY / L; fw = (maxX + 1 - minX) / L; fh = (maxY + 1 - minY) / L
    } catch (e) { /* si no carga, cuenta la caja entera */ }
    adornos.push({ caja: caja({ left: b.left + fx * b.width, top: b.top + fy * b.height, width: fw * b.width, height: fh * b.height }), capa: el.dataset.capa === 'adelante' ? 'adelante' : 'detras' })
  }
  return { ancho, alto, textos, fotos, todo: doc.body.innerText || '', adornos }
}`

/** Expresión para `page.evaluate` de Playwright: mide la página abierta. */
export const MEDIR_EN_PAGINA = `(${MEDIR.trim()})(document)`

/** En la pantalla: mide el documento de un iframe del mismo origen (la vista previa de una placa). */
export function medirDocumento(doc: Document): Promise<Medicion> {
  return new Function('doc', `return (${MEDIR.trim()})(doc)`)(doc) as Promise<Medicion>
}

// ---------------------------------------------------------------------------
// Reglas
// ---------------------------------------------------------------------------

const area = (c: Caja) => Math.max(0, c.w) * Math.max(0, c.h)
function cruce(a: Caja, b: Caja): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)
  return w > 0 && h > 0 ? w * h : 0
}
const nucleo = (c: Caja): Caja => ({ x: c.x, y: c.y + c.h * 0.2, w: c.w, h: c.h * 0.6 })
function union(cs: Caja[]): Caja {
  const x = Math.min(...cs.map((c) => c.x)), y = Math.min(...cs.map((c) => c.y))
  return { x, y, w: Math.max(...cs.map((c) => c.x + c.w)) - x, h: Math.max(...cs.map((c) => c.y + c.h)) - y }
}
/** «Pasta de maní protein…»: el texto para mostrar en el aviso. */
export const recorte = (t: string, max = 32) => (t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t)
// Se compara sin espacios ni mayúsculas: la tienda puede ir partida en dos renglones o en mayúscula
const plano = (t: string) => t.toLowerCase().replace(/\s+/g, '')
const soloDigitos = (t: string) => t.replace(/\D/g, '')

export type OpcionesRevision = { letraMinima?: number }

/** Los problemas de una placa. Cada texto aparece una sola vez por tipo de problema. */
export function analizar(m: Medicion, o: OpcionesRevision = {}): Problema[] {
  const min = o.letraMinima ?? LETRA_MINIMA
  const out: Problema[] = []
  // Un texto puede tener varios pedazos (renglones, nodos): se agrupan por su caja de texto
  const porEl = new Map<number, { texto: string; lineas: Caja[]; fuente: number; cortado: boolean; conFondo: boolean }>()
  for (const t of m.textos) {
    const g = porEl.get(t.el)
    if (g) { g.texto = `${g.texto} ${t.texto}`; g.lineas.push(...t.lineas); g.fuente = Math.min(g.fuente, t.fuente); g.cortado ||= t.cortado }
    else porEl.set(t.el, { texto: t.texto, lineas: [...t.lineas], fuente: t.fuente, cortado: t.cortado, conFondo: t.conFondo })
  }
  const grupos = [...porEl.entries()]

  for (const [, g] of grupos) {
    const c = union(g.lineas)
    const nombre = `«${recorte(g.texto)}»`
    const fuera = g.lineas.some((l) => l.x < -2 || l.y < -2 || l.x + l.w > m.ancho + 2 || l.y + l.h > m.alto + 2)
    if (fuera) out.push({ tipo: 'afuera', mensaje: `${nombre} se sale de la placa`, caja: c })
    else if (g.cortado) out.push({ tipo: 'cortado', mensaje: `${nombre} no entra y queda cortado`, caja: c })
    if (g.fuente < min) out.push({ tipo: 'chica', mensaje: `${nombre} tiene la letra muy chica para el celular (${Math.round(g.fuente)} px)`, caja: c })
  }

  // Textos encimados: renglones de cajas distintas que se tapan más de un cuarto. Se compara el núcleo del
  // renglón (sin el 20 % de arriba y de abajo, donde casi nunca hay letra): con interlineado apretado las cajas
  // se pisan aunque las letras no
  const vistos = new Set<string>()
  for (let i = 0; i < grupos.length; i++) for (let j = i + 1; j < grupos.length; j++) {
    const [, a] = grupos[i], [, b] = grupos[j]
    const tapa = a.lineas.some((la) => b.lineas.some((lb) => { const x = nucleo(la), y = nucleo(lb); return cruce(x, y) > 0.25 * Math.min(area(x), area(y)) }))
    const clave = `${grupos[i][0]}-${grupos[j][0]}`
    if (tapa && !vistos.has(clave)) {
      vistos.add(clave)
      out.push({ tipo: 'encima', mensaje: `«${recorte(a.texto, 24)}» queda encima de «${recorte(b.texto, 24)}»`, caja: union([...a.lineas, ...b.lineas]) })
    }
  }

  // Texto sobre el producto de la foto (más de un tercio del renglón tapando lo que no es fondo blanco)
  const productos = m.fotos.filter((f) => f.esProducto && f.producto).map((f) => f.producto!)
  for (const [, g] of grupos) {
    if (g.conFondo) continue
    const tapa = g.lineas.find((l) => productos.some((p) => cruce(nucleo(l), p) > area(nucleo(l)) / 3))
    if (tapa) out.push({ tipo: 'sobre-foto', mensaje: `«${recorte(g.texto)}» queda encima del producto`, caja: union(g.lineas) })
  }

  // Un adorno puesto «adelante» que tapa más de un cuarto del producto (los textos van siempre arriba)
  for (const a of m.adornos ?? []) {
    if (a.capa !== 'adelante') continue
    const p = productos.find((x) => cruce(a.caja, x) > area(x) / 4)
    if (p) out.push({ tipo: 'adorno-tapa', mensaje: 'Un adorno puesto adelante tapa el producto', caja: a.caja })
  }

  for (const f of m.fotos) if (f.rota) out.push({ tipo: 'foto-rota', mensaje: f.esProducto ? 'Una foto de producto no carga' : 'Una imagen no carga', caja: f.caja })
  return out
}

/** En toda la pieza (todas las placas juntas): la tienda y el WhatsApp tienen que aparecer en alguna. */
export function revisarContactoPieza(medidas: Medicion[], contacto: { web?: string | null; whatsapp?: string | null }): Problema[] {
  if (!medidas.length) return []
  const out: Problema[] = []
  const web = plano(contacto.web ?? '')
  if (web && !medidas.some((m) => plano(m.todo).includes(web))) out.push({ tipo: 'sin-tienda', mensaje: 'La dirección de la tienda no aparece en ninguna placa', caja: null })
  const w = soloDigitos(contacto.whatsapp ?? '')
  if (w && !medidas.some((m) => soloDigitos(m.todo).includes(w))) out.push({ tipo: 'sin-whatsapp', mensaje: 'El WhatsApp no aparece en ninguna placa', caja: null })
  return out
}

/** Texto corto para la lista: «Placa 3: «Pasta de maní…» no entra y queda cortado». */
export const lineaAviso = (placa: string, p: Problema) => `${placa}: ${p.mensaje}`

// ---------------------------------------------------------------------------
// Resultado guardado de la revisión de un diseño (en disenos_versiones.revision y .revision_largos)
// ---------------------------------------------------------------------------

export type FormatoRevisado = 'feed' | 'historia' | 'uno'
export type PlacaRevisada = { nombre: string; ruta: string; formato: FormatoRevisado; problemas: Problema[] }
export type RevisionDiseno = {
  estado: 'en_cola' | 'corriendo' | 'ok' | 'error'
  pedido: string
  terminado?: string
  error?: string
  /** Placas medidas y cuántas hay en total (para el avance) */
  hechas: number
  total: number
  /** Solo las placas con algún problema */
  placas: PlacaRevisada[]
  /** Los de toda la pieza (tienda y WhatsApp) */
  generales: Problema[]
  productos: number[]
}

/** Lo que vale de una revisión guardada (si la columna trae otra cosa, como si no hubiera). */
export function leerRevision(v: unknown): RevisionDiseno | null {
  if (!v || typeof v !== 'object') return null
  const r = v as Partial<RevisionDiseno>
  if (!r.estado || !['en_cola', 'corriendo', 'ok', 'error'].includes(r.estado) || typeof r.pedido !== 'string') return null
  return {
    estado: r.estado, pedido: r.pedido, terminado: r.terminado, error: r.error,
    hechas: Number(r.hechas) || 0, total: Number(r.total) || 0,
    placas: Array.isArray(r.placas) ? r.placas : [], generales: Array.isArray(r.generales) ? r.generales : [],
    productos: Array.isArray(r.productos) ? r.productos : [],
  }
}

/** Cuántos problemas hay en total. */
export const cantidadProblemas = (r: Pick<RevisionDiseno, 'placas' | 'generales'>) => r.generales.length + r.placas.reduce((n, p) => n + p.problemas.length, 0)

/**
 * Suma una placa medida al resultado: si la misma placa (por nombre) ya tiene el mismo aviso con otros
 * productos, no se repite (con los 20 nombres largos, la misma placa sale varias veces).
 */
export function sumarPlaca(placas: PlacaRevisada[], nueva: PlacaRevisada): PlacaRevisada[] {
  if (!nueva.problemas.length) return placas
  const previa = placas.find((p) => p.nombre === nueva.nombre)
  if (!previa) return [...placas, nueva]
  const vistos = new Set(previa.problemas.map((p) => p.mensaje))
  const nuevos = nueva.problemas.filter((p) => !vistos.has(p.mensaje))
  if (!nuevos.length) return placas
  // Los avisos nuevos se muestran en su placa con sus productos: van como otra entrada con la misma etiqueta
  return [...placas, { ...nueva, problemas: nuevos }]
}
