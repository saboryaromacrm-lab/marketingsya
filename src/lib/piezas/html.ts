// Utilidades para armar el HTML de las placas.

import { createHash } from 'node:crypto'

export function escaparHtml(s: string | number | null | undefined): string {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}

// Paleta de los carruseles aprobados (solo para las piezas, nunca para la interfaz)
export const PALETA = { verde: '#0b3b2e', verde2: '#137a52', oliva: '#6E9A35', naranja: '#ff8f00' }

export function respuestaHtml(html: string) {
  const cabeceras: Record<string, string> = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }
  // Las placas de los diseños de la IA: solo el script del ajuste (por su huella), nada de afuera
  if (html.includes('<meta name="pieza-ia"')) cabeceras['content-security-policy'] = CSP_IA()
  return new Response(html, { headers: cabeceras })
}

let csp: string | null = null
function CSP_IA() {
  if (csp) return csp
  const cuerpo = AJUSTE.replace(/^<script>/, '').replace(/<\/script>$/, '')
  const huella = createHash('sha256').update(cuerpo).digest('base64')
  return (csp = `default-src 'none'; script-src 'sha256-${huella}'; style-src 'unsafe-inline'; img-src 'self' data:; font-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'`)
}

/** Achica los textos que no entran y avisa al motor que la placa está lista (data-listo). */
export const AJUSTE = `<script>(async () => {
  // Editor a mano del diseño (libre-datos): partes de la plantilla duplicadas (cada copia va justo después de la
  // original, con su propia marca) y alineación del texto adentro de su caja (en las cajas flexibles, sus hijos)
  const libre = document.getElementById('libre-datos')
  if (libre) {
    let d = null
    try { d = JSON.parse(libre.textContent) } catch (err) { d = null }
    for (const c of (d && d.copias) || []) {
      const o = document.querySelector('[data-el="' + c.de + '"]')
      if (!o) continue
      const k = o.cloneNode(true)
      k.dataset.el = c.id
      k.dataset.copiaDe = c.de
      for (const x of [k, ...k.querySelectorAll('[id]')]) x.removeAttribute('id')
      o.after(k)
    }
    for (const [clave, a] of Object.entries((d && d.alinear) || {})) {
      const lado = { left: 'flex-start', center: 'center', right: 'flex-end' }[a]
      for (const el of document.querySelectorAll('[data-el="' + clave + '"]')) {
        for (const x of [el, ...el.querySelectorAll('*')]) {
          const cs = getComputedStyle(x)
          x.style.textAlign = a
          if (/flex/.test(cs.display)) {
            if (cs.flexDirection.startsWith('column')) x.style.alignItems = lado
            else x.style.justifyContent = lado
          }
        }
      }
    }
    // Lo que se mueve, agranda o gira y es de renglón (un <span>) pasa a caja: si no, el corrimiento no se aplica
    for (const clave of (d && d.mover) || []) {
      for (const el of document.querySelectorAll('[data-el="' + clave + '"]')) if (getComputedStyle(el).display === 'inline') el.style.display = 'inline-block'
    }
  }
  await document.fonts.ready
  await Promise.all([...document.images].map((i) => (i.complete ? null : i.decode().catch(() => null))))
  // Letra de la marca (15/12/2026): la cursiva es para detalles chicos. Lo que va en cursiva y es más grande que el
  // tope (meta cursiva-max) pasa a derecha, con su color (salvo lo marcado con data-cursiva, que es detalle igual)
  const tope = Number(document.querySelector('meta[name="cursiva-max"]')?.content || 0)
  if (tope) {
    const propio = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
    const grandes = [...document.querySelectorAll('body *')].filter((el) => propio(el) && !el.closest('[data-cursiva]') && getComputedStyle(el).fontStyle !== 'normal' && parseFloat(getComputedStyle(el).fontSize) > tope)
    for (const el of grandes) el.style.fontStyle = 'normal'
    if (grandes.length) { document.body.offsetHeight; await document.fonts.ready }
  }
  // Adornos de la biblioteca (data-adorno): se espera su imagen y se acomodan en su capa.
  // «Detrás»: sobre el fondo, antes de lo primero que tiene foto, texto, logo o QR. «Adelante»: encima de la
  // foto, y los textos, el logo y el QR se suben por encima (los textos quedan siempre arriba de todo).
  const adornos = [...document.querySelectorAll('[data-adorno]')]
  await Promise.all(adornos.map((a) => { const i = new Image(); i.src = a.dataset.src; return i.decode().catch(() => null) }))
  if (adornos.length) {
    const cont = adornos[0].parentElement
    const esAdorno = (el) => !!el.closest('[data-adorno]')
    const decorado = (i) => /\\/piezas\\//.test(i.getAttribute('src') || '')
    const conTexto = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
    const lleva = (el) => (el.tagName === 'IMG' && !decorado(el)) || conTexto(el)
    const contenido = (el) => lleva(el) || [...el.querySelectorAll('*')].some(lleva)
    const primero = [...cont.children].find((h) => !esAdorno(h) && !/^(SCRIPT|STYLE)$/.test(h.tagName) && contenido(h))
    for (const a of adornos) if (a.dataset.capa !== 'adelante' && primero) cont.insertBefore(a, primero)
    // Lo que va en el flujo (sin posición) se pinta siempre debajo de lo posicionado: se le da posición para que
    // quede arriba del adorno de atrás (solo si no cambia dónde quedan las cajas que tiene adentro)
    const seguro = (el) => [...el.querySelectorAll('*')].every((d) => { const p = getComputedStyle(d).position; return (p !== 'absolute' && p !== 'fixed') || (d.offsetParent && el.contains(d.offsetParent)) })
    if (primero && adornos.some((a) => a.dataset.capa !== 'adelante')) {
      for (let h = primero; h; h = h.nextElementSibling) if (!esAdorno(h) && !/^(SCRIPT|STYLE)$/.test(h.tagName) && getComputedStyle(h).position === 'static' && seguro(h)) h.style.position = 'relative'
    }
    if (adornos.some((a) => a.dataset.capa === 'adelante')) {
      for (const a of adornos) if (a.dataset.capa === 'adelante') a.style.zIndex = '50'
      const esFoto = (el) => el.tagName === 'IMG' && (el.getAttribute('src') || '').includes('/media/')
      const contexto = (el) => { const c = getComputedStyle(el); return (c.position !== 'static' && c.zIndex !== 'auto') || parseFloat(c.opacity) < 1 || c.transform !== 'none' || c.filter !== 'none' || c.mixBlendMode !== 'normal' || c.isolation === 'isolate' }
      const subir = new Set()
      for (const el of cont.querySelectorAll('*')) {
        if (esAdorno(el) || !lleva(el) || esFoto(el)) continue
        let t = el
        for (let p = el.parentElement; p && p !== cont; p = p.parentElement) if (contexto(p)) t = p
        subir.add(t)
      }
      for (const t of subir) {
        const c = getComputedStyle(t)
        if (c.position === 'static' && !/flex|grid/.test(getComputedStyle(t.parentElement).display) && seguro(t)) t.style.position = 'relative'
        t.style.zIndex = '60'
      }
    }
  }
  const tam = (el) => parseFloat(getComputedStyle(el).fontSize)
  const achicar = (el, entra, min) => { let f = tam(el); while (!entra() && f > min) { f -= 1; el.style.fontSize = f + 'px' } }
  for (const el of document.querySelectorAll('[data-ajustar]')) {
    let lineas = Number(el.dataset.lineas || 1)
    const min = Number(el.dataset.ajustar)
    // Ancho: nada se sale de su caja. Alto: no más renglones de los permitidos
    // (se cuentan por el alto de renglón, no por el dibujo de la letra, que sobresale un poco).
    const entra = () => {
      const cs = getComputedStyle(el)
      const caja = el.parentElement
      return el.scrollWidth <= el.clientWidth + 1 && (lineas === 1 || el.offsetHeight <= lineas * parseFloat(cs.lineHeight) + 2) &&
        (!('caja' in el.dataset) || caja.scrollHeight <= caja.clientHeight + 1)
    }
    const original = tam(el)
    achicar(el, entra, min)
    // data-soltar="N:M": si ni con la letra mínima entra en sus renglones, puede ocupar hasta N renglones
    // (vuelve al tamaño original y se achica de nuevo, hasta M px)
    if (!entra() && el.dataset.soltar) {
      const [n, m] = el.dataset.soltar.split(':').map(Number)
      lineas = n
      el.style.whiteSpace = 'normal'
      el.style.fontSize = original + 'px'
      achicar(el, entra, m || min)
    }
    // Si ni con la letra mínima entra, se corta prolijo en los renglones permitidos
    if (!entra() && lineas > 1) { el.style.overflowWrap = 'anywhere'; el.style.maxHeight = (lineas * parseFloat(getComputedStyle(el).lineHeight)) + 'px'; el.style.overflow = 'hidden' }
  }
  // data-evitar="#foto": el texto se achica hasta no quedar encima del producto de esa foto
  // (los píxeles que no son blancos, como mide la prueba de desbordes)
  const productos = new Map()
  const producto = (img) => {
    if (productos.has(img)) return productos.get(img)
    let r = null
    try {
      const L = 64, c = document.createElement('canvas'); c.width = L; c.height = L
      const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, L, L)
      const px = x.getImageData(0, 0, L, L).data
      let a = L, b = L, d = -1, e = -1
      for (let y = 0; y < L; y++) for (let k = 0; k < L; k++) { const i = (y * L + k) * 4; if (px[i + 3] > 40 && Math.min(px[i], px[i + 1], px[i + 2]) < 225) { a = Math.min(a, k); d = Math.max(d, k); b = Math.min(b, y); e = Math.max(e, y) } }
      const q = img.getBoundingClientRect()
      if (d >= 0) r = { left: q.left + (a / L) * q.width, right: q.left + ((d + 1) / L) * q.width, top: q.top + (b / L) * q.height, bottom: q.top + ((e + 1) / L) * q.height }
    } catch (err) { r = null }
    productos.set(img, r)
    return r
  }
  for (const el of document.querySelectorAll('[data-evitar]')) {
    const img = document.querySelector(el.dataset.evitar)
    const p = img && img.naturalWidth ? producto(img) : null
    if (!p) continue
    // Se mira el medio del renglón (el interlineado apretado no cuenta), con 12 px de aire a los costados
    const libre = () => { const r = el.getBoundingClientRect(); const t = r.top + r.height * 0.2, b = r.bottom - r.height * 0.2; return b <= p.top || t >= p.bottom || r.right <= p.left - 12 || r.left >= p.right + 12 }
    achicar(el, libre, Number(el.dataset.evitarMin || el.dataset.ajustar || 20))
  }
  document.documentElement.dataset.listo = '1'
})()</script>`

// data-ajustar="N": si el texto no entra, se achica de a 1 px hasta N px. Con data-lineas, hasta esa cantidad de renglones;
// con data-caja, tampoco se puede pasar de su caja. Con data-soltar="N:M", si no entra puede pasar a N renglones (hasta M px).
// Con data-evitar="#id" se achica hasta no tapar el producto de esa foto (hasta data-evitar-min px).
export const ajustar = (min: number, lineas = 1, caja = false, soltar?: [number, number]) =>
  `data-ajustar="${min}"${lineas > 1 ? ` data-lineas="${lineas}"` : ''}${caja ? ' data-caja' : ''}${soltar ? ` data-soltar="${soltar[0]}:${soltar[1]}"` : ''}`
