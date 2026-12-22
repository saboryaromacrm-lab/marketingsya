// Estilo «Hojas y letra grande» (Creación › Diseños, parte 3): fondo verde claro con ramas de hojas,
// títulos enormes en letra angosta y el producto grande. Placas de 1080×1350 y su historia de 1080×1920
// (las de producto tienen historia propia, con cartel; la portada y el cierre usan la envoltura de siempre).
// Colores de los diseños aprobados: el diseño elegido los cambia al final (aplicarTema).

import { AJUSTE, ajustar as aj, escaparHtml as e } from '@/lib/piezas/html'
import { partirWeb } from '@/lib/configuracion-tipos'
import { bloqueEnlace } from '@/lib/piezas/enlace'
import { cssTitulos, type Tema } from '@/lib/disenos/reglas'
import { el } from '@/lib/disenos/libre-reglas'
import { comienzoComun, fraseGrande, lineaPieza, lineaTrio, nombreCorto, renglones, sinComienzo, tituloTrio } from './textos'
import type { DatosHojas, Id, PlacaHojas, ProductoNutri } from './tipos'
import type { ContextoPlaca, PrecioPieza, ProductoPieza } from './plantillas'
import { renglonDetalle } from './mecanica'
import { altoPastillas, pastillasHtml } from '@/lib/piezas/pastillas'

// Colores de la marca y los dos del fondo (el fondo y las hojas: los cambia la perilla «Fondo»)
export const V = { oscuro: '#0b3b2e', verde: '#137a52', oliva: '#6E9A35', naranja: '#ff8f00', gris: '#3e564c' }
export const FONDO_HOJAS = { fondo: '#DBE8C9', hojas: '#CFE1B9' }
export const TIT = 'font-family: Titulos, Impact, sans-serif; font-weight: 800; line-height: 0.9; letter-spacing: 0.005em;'

export function azar(semilla: number) {
  let a = semilla >>> 0 || 1
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const cabeza = (alto: number, tema: Tema, fondo = FONDO_HOJAS.fondo) => `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="pieza-tamano" content="1080x${alto}"><title>Placa</title><style>
${cssTitulos(tema)}
@font-face { font-family: Nunito; src: url('/fuentes/nunito-latin.woff2') format('woff2'); font-weight: 200 1000; font-style: normal; }
@font-face { font-family: Fraunces; src: url('/fuentes/fraunces-latin-italica.woff2') format('woff2'); font-weight: 100 900; font-style: italic; }
* { box-sizing: border-box; } body { margin: 0; width: 1080px; height: ${alto}px; overflow: hidden; }
.placa { width: 1080px; height: ${alto}px; position: relative; overflow: hidden; font-family: Nunito, system-ui, sans-serif; color: ${V.oscuro}; background: ${fondo}; }
.una { white-space: nowrap; overflow: hidden; }
.foto { position: absolute; object-fit: contain; mix-blend-mode: multiply; }
.falta { position: absolute; display: grid; place-items: center; background: rgba(255,255,255,0.6); border-radius: 40px; color: #7a8f80; font: 800 30px Nunito; text-align: center; }
.precio { display: inline-flex; align-items: baseline; gap: 10px; padding: 14px 34px 16px; border-radius: 999px; background: ${V.naranja}; color: #fff; font-weight: 900; white-space: nowrap; }
.precio small { font-size: 0.5em; font-weight: 800; }
.antes { font-weight: 800; color: #3e564c; white-space: nowrap; }
.antes s { text-decoration-thickness: 3px; }
.pie { position: absolute; left: 0; right: 0; display: flex; flex-direction: column; align-items: center; gap: 14px; }
.pie img { height: 62px; display: block; }
.contacto { font-weight: 800; font-size: 24px; color: ${V.oscuro}; display: flex; gap: 22px; align-items: center; white-space: nowrap; }
.contacto i { width: 7px; height: 7px; border-radius: 50%; background: ${V.oliva}; display: inline-block; }
</style></head><body>`
export const final = `${AJUSTE}</body></html>`

// Ramas de hojas: arriba a la izquierda, arriba a la derecha y abajo a la derecha (más suave)
const RAMA = `<path d="M0 0 C120 60 240 110 420 140" stroke="${FONDO_HOJAS.hojas}" stroke-width="10" fill="none"/>
<ellipse cx="90" cy="20" rx="70" ry="26" transform="rotate(-35 90 20)"/><ellipse cx="120" cy="95" rx="72" ry="27" transform="rotate(40 120 95)"/>
<ellipse cx="200" cy="55" rx="74" ry="28" transform="rotate(-30 200 55)"/><ellipse cx="235" cy="135" rx="74" ry="28" transform="rotate(42 235 135)"/>
<ellipse cx="315" cy="88" rx="70" ry="26" transform="rotate(-25 315 88)"/><ellipse cx="350" cy="165" rx="66" ry="25" transform="rotate(45 350 165)"/>
<ellipse cx="440" cy="140" rx="60" ry="23" transform="rotate(5 440 140)"/>`
export function ramas(alto: number, tema: Tema, r: () => number, color = FONDO_HOJAS.hojas, izquierda = true): string {
  if (!tema.adorno('hojas')) return ''
  const g = (t: string, op = 1) => `<g transform="${t}" opacity="${op}"><g fill="${color}">${RAMA.replaceAll(FONDO_HOJAS.hojas, color)}</g></g>`
  const giro = Math.round(r() * 10 - 5)
  return `<svg aria-hidden="true"${el('ramas')} width="1080" height="${alto}" viewBox="0 0 1080 ${alto}" style="position: absolute; left: 0; top: 0;">
  ${izquierda ? g(`translate(-40,-10) scale(1.25) rotate(${giro})`) : ''}${g(`translate(1120,-30) scale(-1.15,1.15) rotate(${-8 - giro})`)}${g(`translate(1120,${alto - 230}) scale(-.9,.9) rotate(18)`, 0.7)}
</svg>`
}

export function pie(ctx: ContextoPlaca, abajo: number, conContacto = true): string {
  const k = ctx.contacto
  return `<div class="pie" style="bottom: ${abajo}px;"><img${el('logo')} src="/marca/horizontal-verde.svg" alt="Sabor y Aroma">${conContacto ? `<div class="contacto"${el('contacto')}>${e(k.web)}<i></i>WhatsApp ${e(k.whatsapp)}<i></i>${e(k.instagram)}</div>` : ''}</div>`
}

export const prod = (ctx: ContextoPlaca, id: Id) => (id != null ? ctx.productos.get(id) : undefined)

export function foto(p: ProductoPieza | undefined, lugar: string, giro = 0, id = '', clave = 'foto'): string {
  if (!p?.foto) return `<div class="falta"${el(clave)} style="${lugar}">${p ? 'Sin foto' : 'Elegí un producto'}</div>`
  return `<img class="foto"${el(clave)}${id ? ` id="${id}"` : ''} src="${e(p.foto)}" alt="" style="${lugar} transform: rotate(${giro}deg);">`
}

export function pastillaPrecio(precio: PrecioPieza, tam: number, T: Tema, antesAlLado = true): string {
  if (!precio) return `<span class="precio" style="font-size: ${T.p(tam * 0.6)}px;">Consultá</span>`
  const pastilla = `<span class="precio" style="font-size: ${T.p(tam)}px;">${e(precio.texto)}${precio.unidad ? `<small>${e(precio.unidad)}</small>` : ''}</span>`
  const antes = precio.antes ? `<span class="antes" style="font-size: ${Math.round(T.p(tam) * 0.42)}px;">antes <s>${e(precio.antes)}</s></span>` : ''
  const junto = !antes ? pastilla : antesAlLado
    ? `<span style="display: inline-flex; align-items: center; gap: 22px;">${pastilla}${antes}</span>`
    : `<span style="display: inline-flex; flex-direction: column; align-items: center; gap: 10px;">${antes}${pastilla}</span>`
  const renglon = renglonDetalle(precio)
  if (!renglon) return junto
  // Pack, 3×2 o 2.ª unidad: la mecánica en la pastilla y abajo, chico, cuánto sale cada uno
  const detalle = `<span class="una" ${aj(16)} style="max-width: 100%; font-weight: 900; font-size: ${Math.round(T.p(tam) * 0.36)}px; color: ${V.oscuro};">${renglon}</span>`
  return `<span style="display: inline-flex; flex-direction: column; align-items: ${antesAlLado ? 'flex-start' : 'center'}; gap: 8px; max-width: 100%;">${junto}${detalle}</span>`
}

// ---------------------------------------------------------------------------
// Textos de cada placa (los que escribe Lucas o los que salen solos)
// ---------------------------------------------------------------------------
export const fraseDe = (placa: PlacaHojas, p: ProductoPieza | undefined) => placa.frase || p?.fraseGrande || fraseGrande(p?.categoria)
export const nombreUno = (it: ProductoNutri, p: ProductoPieza | undefined) => it.nombre || (p ? nombreCorto(p) : 'Producto')
export function nombresTrio(placa: PlacaHojas, ctx: ContextoPlaca) {
  const ps = placa.productos.map((it) => prod(ctx, it.id))
  const cortos = ps.map((p) => (p ? nombreCorto(p) : 'Producto'))
  const comienzo = comienzoComun(cortos)
  return {
    titulo: placa.titulo || tituloTrio(cortos),
    linea: placa.linea ?? lineaTrio(ps.filter((p): p is ProductoPieza => !!p)),
    nombres: placa.productos.map((it, i) => it.nombre || sinComienzo(cortos[i], comienzo)),
    ps,
  }
}

/** Cuántos productos muestra el carrusel (el número grande de la portada). */
export const cantidadHojas = (d: DatosHojas) => d.placas.reduce((n, p) => n + p.productos.filter((x) => x.id != null).length, 0)

/** Los renglones de un título grande, el último en naranja si hay más de uno. */
export function lineasTitulo(t: string, tam: number, min: number, ancho: number, alinear: 'left' | 'center' = 'left', clave = 'titulo'): string {
  const r = renglones(t, 4)
  const filas = r.map((x, i) => `<div class="una" ${aj(min)} style="max-width: ${ancho}px;${r.length > 1 && i === r.length - 1 ? ` color: ${V.naranja};` : ''}">${e(x)}</div>`).join('')
  return `<div${clave ? el(clave) : ''} style="${TIT} font-size: ${tam}px; display: flex; flex-direction: column; align-items: ${alinear === 'center' ? 'center' : 'flex-start'}; text-align: ${alinear};">${filas}</div>`
}

// ---------------------------------------------------------------------------
// Placas de 1080×1350
// ---------------------------------------------------------------------------
function portada(ctx: ContextoPlaca, d: DatosHojas, r: () => number): string {
  const T = ctx.tema
  const n = cantidadHojas(d)
  const conNumero = d.portada.numero && n > 0
  const lineas = renglones(d.portada.titulo, 4)
  const tamPalabra = T.t(lineas.length > 3 ? 120 : 150)
  const palabras = lineas.map((x, i) => `<div class="una" ${aj(60)} style="max-width: ${conNumero ? (n > 9 ? 560 : 660) : 940}px; ${lineas.length > 1 && i === lineas.length - 1 ? `color: ${V.naranja};` : ''}">${e(x)}</div>`).join('')
  return `${ramas(1350, T, r)}
  <div style="position: absolute; left: 60px; right: 60px; top: ${conNumero ? 340 : 330}px; height: 560px; display: flex; align-items: center; gap: 20px;">
    ${conNumero ? `<div${el('numero')} style="${TIT} flex: none; font-size: ${T.t(n > 9 ? 470 : 600)}px; line-height: 0.8; letter-spacing: -0.04em; color: ${V.naranja};">${n}</div>` : ''}
    <div${el('titulo')} style="${TIT} font-size: ${conNumero ? tamPalabra : T.t(170)}px; min-width: 0;">${palabras}</div>
  </div>
  <div style="position: absolute; left: 0; right: 0; top: 930px; text-align: center;"><span class="una"${el('boton')} style="display: inline-block; max-width: 900px; padding: 16px 38px; border-radius: 14px; background: ${V.oscuro}; color: #fff; font-size: 44px; font-weight: 900; text-transform: uppercase;">${e(T.texto('botonPortada'))}</span></div>
  ${pie(ctx, 44)}`
}

/** La foto va a la derecha en la primera placa de un producto y se alterna; «derecha» lo invierte. */
const derechaUno = (k: number, d: DatosHojas) => (k % 2 === 0) !== (d.variante === 'derecha')

function uno(ctx: ContextoPlaca, d: DatosHojas, placa: PlacaHojas, k: number, r: () => number): string {
  const T = ctx.tema
  const it = placa.productos[0]
  const p = prod(ctx, it?.id ?? null)
  // La foto va a la derecha en la primera y se alterna; «derecha» lo invierte
  const derecha = derechaUno(k, d)
  const giro = Math.round((8 + r() * 8) * (derecha ? 1 : -1))
  const lado = derecha ? 'left: 70px;' : 'right: 70px; text-align: right;'
  const alinear = derecha ? 'left' : 'right'
  const [a, b, c] = (() => {
    const x = renglones(fraseDe(placa, p), 3)
    return x.length === 3 ? x : x.length === 2 ? [x[0], x[1], ''] : ['', x[0] ?? '', '']
  })()
  const linea = it?.linea ?? (p ? lineaPieza(p) : '')
  // Con renglón abajo de la pastilla (lo que sale cada uno o el medio de pago), nombre y precio suben un poco: así no tocan el logo
  const precio = d.conPrecio && it ? ctx.precio(it) : null
  const sube = renglonDetalle(precio) ? 50 : 0
  // Las cualidades elegidas van arriba del nombre: el nombre y la línea suben lo que ocupan
  const opPas = { tam: 26, ancho: 520, alinear: alinear as 'left' | 'right', estilo: 'margin-bottom: 12px;' }
  const subeTexto = sube + (altoPastillas(p?.pastillas ?? [], opPas) ? altoPastillas(p?.pastillas ?? [], opPas) + 12 : 0)
  // Cada renglón de la frase se achica también hasta no tapar el producto (frases largas: «rico y sano»)
  const fila = (t: string, tam: number, min: number, color = '', clave = '') => (t ? `<div class="una"${el(clave)} ${aj(min)} data-evitar="#foto-uno" data-evitar-min="${Math.round(min * 0.8)}" style="max-width: ${p?.granel ? 540 : 600}px; font-size: ${T.t(tam)}px;${color ? ` color: ${color};` : ''}">${e(t)}</div>` : '')
  return `${ramas(1350, T, r)}
  ${p?.granel
    // A granel la foto llena el cuadrado: más chica y más al borde, para no tapar la frase
    ? foto(p, `${derecha ? 'right: -30px;' : 'left: -30px;'} top: 270px; width: 600px; height: 600px;`, giro, 'foto-uno')
    : foto(p, `${derecha ? 'right: -90px;' : 'left: -90px;'} top: 200px; width: 820px; height: 820px;`, giro, 'foto-uno')}
  <div${el('frase')} style="position: absolute; top: 210px; ${lado} width: 600px; ${TIT} display: flex; flex-direction: column; align-items: ${derecha ? 'flex-start' : 'flex-end'};">
    ${fila(a, 118, 60, '', 'frase-1')}${fila(b, 190, 90, V.naranja, 'frase-2')}${fila(c, 110, 56, '', 'frase-3')}
  </div>
  <div style="position: absolute; top: ${(d.conPrecio ? 900 : 1000) - subeTexto}px; ${lado} width: 520px;">
    ${pastillasHtml(p?.pastillas, opPas)}<div${el('nombre')} ${aj(26, 2)} data-evitar="#foto-uno" data-evitar-min="24" style="font-weight: 800; font-size: 36px; line-height: 1.15; text-align: ${alinear};">${e(renglones(nombreUno(it, p), 2).join(' '))}</div>
    ${linea ? `<div class="una"${el('linea')} ${aj(20)} style="margin-top: 6px; font-weight: 700; font-size: 30px; color: ${V.verde}; text-align: ${alinear};">${e(linea)}</div>` : ''}
  </div>
  ${d.conPrecio && it ? `<div${el('precio')} style="position: absolute; top: ${1040 - sube}px; ${lado}">${pastillaPrecio(precio, 76, T)}</div>` : ''}
  ${pie(ctx, 44)}`
}

function trio(ctx: ContextoPlaca, d: DatosHojas, placa: PlacaHojas, r: () => number): string {
  const T = ctx.tema
  const { titulo, linea, nombres, ps } = nombresTrio(placa, ctx)
  const cuantos = placa.productos.length
  const ancho = cuantos === 1 ? 560 : cuantos === 2 ? 440 : 330
  // Con cualidades elegidas va la primera de cada producto abajo del nombre: las fotos se achican lo que ocupa
  const conPastillas = ps.some((p) => p?.pastillas?.length)
  const alto = (cuantos === 1 ? 560 : 500) - (conPastillas ? 56 : 0)
  return `${ramas(1350, T, r)}
  <div style="position: absolute; left: 80px; top: 200px; width: 920px;">${lineasTitulo(titulo, T.t(120), 64, 920)}</div>
  <div style="position: absolute; left: 40px; right: 40px; top: 430px; display: flex; justify-content: ${cuantos === 3 ? 'space-between' : 'center'}; gap: 40px;">
    ${placa.productos.map((it, i) => `<div${el(`producto-${i + 1}`)} style="width: ${ancho}px; display: flex; flex-direction: column; align-items: center; text-align: center;">
      <div style="position: relative; width: ${ancho + 10}px; height: ${alto}px;">${foto(ps[i], 'left: 0; top: 0; width: 100%; height: 100%;', 0, '', `foto-${i + 1}`)}</div>
      <div${el(`nombre-${i + 1}`)} ${aj(22, 2)} style="width: 100%; margin-top: 8px; font-weight: 900; font-size: 33px; line-height: 1.05; min-height: 70px;">${e(renglones(nombres[i], 2).join(' '))}</div>
      ${conPastillas ? `<div style="height: 44px; margin-top: 10px;">${pastillasHtml(ps[i]?.pastillas, { tam: 24, max: 1, ancho, alinear: 'center', clave: `pastillas-${i + 1}` })}</div>` : ''}
      ${d.conPrecio ? `<div${el(`precio-${i + 1}`)} style="margin-top: 14px;">${pastillaPrecio(ctx.precio(it), 44, T, false)}</div>` : ''}
    </div>`).join('')}
  </div>
  ${linea ? `<div class="una"${el('linea')} ${aj(22)} style="position: absolute; left: 60px; right: 60px; top: 1125px; text-align: center; font-weight: 800; font-size: 32px; color: ${V.verde};">${e(linea)}</div>` : ''}
  ${pie(ctx, 44)}`
}

export function cierre(ctx: ContextoPlaca, d: Pick<DatosHojas, 'cierre'>, r: () => number, colorHojas?: string): string {
  const T = ctx.tema
  const [a, b, c] = partirWeb(ctx.contacto.web)
  return `${ramas(1350, T, r, colorHojas)}
  <div style="position: absolute; left: 60px; right: 60px; top: 150px;">${lineasTitulo(d.cierre.titulo, T.t(150), 70, 960, 'center')}</div>
  ${d.cierre.bajada ? `<div class="una"${el('bajada')} ${aj(24)} style="position: absolute; left: 60px; right: 60px; top: 455px; text-align: center; font-size: 40px; font-weight: 900; letter-spacing: 3px; text-transform: uppercase; color: ${V.verde};">${e(d.cierre.bajada)}</div>` : ''}
  <div${el('tarjeta')} style="position: absolute; left: 110px; top: 545px; width: 860px; padding: 30px 40px; border-radius: 44px; background: #fff; display: flex; align-items: center; gap: 40px; box-shadow: 0 16px 34px rgba(11,59,46,0.14);">
    <img${el('qr')} src="${ctx.qr}" alt="Código QR a ${e(ctx.contacto.web)}" style="flex: none; width: 290px; height: 290px; display: block;">
    <div style="display: flex; flex-direction: column; gap: 14px; min-width: 0;">
      <div${el('qr-titulo')} data-texto-fijo="qrTitulo" style="${TIT} font-size: ${T.t(76)}px;">${renglones(T.texto('qrTitulo')).map(e).join('<br>')}</div>
      <div${el('qr-texto')}${ctx.contacto.enlace ? '' : ' data-texto-fijo="qrTexto"'}>${ctx.contacto.enlace ? bloqueEnlace(ctx.contacto.enlace, { color: V.naranja, gris: '#3e564c', tam: 66 }) : `<div ${aj(20, 3)} style="font-size: 30px; font-weight: 700; line-height: 1.3; color: #3e564c;">${e(T.texto('qrTexto'))}</div>`}</div>
    </div>
  </div>
  <div${el('tienda')} style="position: absolute; left: 60px; right: 60px; top: 935px; padding: 26px 20px; border-radius: 26px; border: 7px solid ${V.naranja}; background: ${V.oscuro}; text-align: center;">
    <div class="una" ${aj(34)} style="font-size: 58px; font-weight: 900; letter-spacing: -0.5px; color: #fff;">${e(a)}<span style="color: ${V.naranja};">${e(b)}</span>${e(c)}</div>
  </div>
  <div class="una"${el('whatsapp')} ${aj(26)} style="position: absolute; left: 60px; right: 60px; top: 1100px; text-align: center; font-size: 42px; font-weight: 900; color: ${V.oscuro};">WhatsApp ${e(ctx.contacto.whatsapp)} · ${e(ctx.contacto.instagram)}</div>
  ${pie(ctx, 50, false)}`
}

export function hojas(ctx: ContextoPlaca): string {
  const d = ctx.datos as DatosHojas
  const r = azar(ctx.semilla + ctx.indice * 23)
  let cuerpo: string
  let espejo = false
  if (ctx.placa.clave === 'portada') cuerpo = portada(ctx, d, r)
  else if (ctx.placa.clave === 'cierre') cuerpo = cierre(ctx, d, r)
  else {
    const k = Number(ctx.placa.clave.split('-')[1])
    const placa = d.placas[k]
    cuerpo = placa.tipo === 'trio' ? trio(ctx, d, placa, r) : uno(ctx, d, placa, k, r)
    // Las de un producto con la foto a la izquierda van en espejo: lo movido a mano en el diseño se da vuelta
    if (placa.tipo !== 'trio' && !derechaUno(k, d)) espejo = true
  }
  return `${cabeza(1350, ctx.tema)}<div class="placa"${espejo ? ' data-espejo' : ''}>${cuerpo}</div>${final}`
}

// ---------------------------------------------------------------------------
// Historia propia (1080×1920) de las placas de producto: cartel verde con borde naranja arriba
// ---------------------------------------------------------------------------
export const tieneHistoriaPropia = (clave: string) => clave.startsWith('producto-')

const cartel = (texto: string, T: Tema, clave: string) => `<div style="position: absolute; left: 60px; right: 60px; top: 300px; text-align: center;">
  <div${el(clave)} ${aj(56, 3)} style="display: inline-block; max-width: 960px; padding: 34px 50px; border-radius: 26px; border: 7px solid ${V.naranja}; background: ${V.oscuro}; color: #fff; ${TIT} font-size: ${T.t(96)}px; line-height: 0.95;">${e(texto)}</div>
</div>`

export function historiaHojas(ctx: ContextoPlaca): string {
  const d = ctx.datos as DatosHojas
  const T = ctx.tema
  const r = azar(ctx.semilla + ctx.indice * 23)
  const k = Number(ctx.placa.clave.split('-')[1])
  const placa = d.placas[k]
  let cuerpo: string
  if (placa.tipo === 'uno') {
    const it = placa.productos[0]
    const p = prod(ctx, it?.id ?? null)
    // Con renglón abajo de la pastilla, el precio sube y la foto se achica un poco: así no tocan el logo del pie
    const precio = d.conPrecio && it ? ctx.precio(it) : null
    const sube = renglonDetalle(precio) ? 60 : 0
    // Con cualidades, van abajo de la foto (que se achica) y arriba del precio
    const pas = p?.pastillas?.length ? 130 : 0
    const fin = 870 - sube / 2 + 760 - sube - pas
    cuerpo = `${cartel(renglones(fraseDe(placa, p), 3).join(' '), T, 'frase')}
  <div${el('nombre')} ${aj(56, 2)} style="position: absolute; left: 60px; right: 60px; top: 650px; text-align: center; font-family: Fraunces, Georgia, serif; font-style: italic; font-weight: 800; font-size: 100px; line-height: 1.05; color: ${V.verde};">${e(renglones(nombreUno(it, p), 2).join(' '))}</div>
  ${foto(p, `left: ${160 + (sube + pas) / 2}px; top: ${870 - sube / 2}px; width: ${760 - sube - pas}px; height: ${760 - sube - pas}px;`, Math.round(r() * 10 - 5))}
  ${pas ? pastillasHtml(p?.pastillas, { tam: 32, ancho: 960, alinear: 'center', estilo: `position: absolute; left: 60px; right: 60px; top: ${fin + 14}px; margin: 0 auto;` }) : ''}
  ${d.conPrecio && it ? `<div style="position: absolute; left: 0; right: 0; top: ${1580 - sube}px; text-align: center;"><div${el('precio')} style="display: inline-block;">${pastillaPrecio(precio, 86, T)}</div></div>` : ''}`
  } else {
    const { titulo, linea, nombres, ps } = nombresTrio(placa, ctx)
    cuerpo = `${cartel(renglones(titulo, 3).join(' '), T, 'titulo')}
  <div style="position: absolute; left: 70px; right: 70px; top: 640px; display: flex; flex-direction: column; gap: 20px;">
    ${placa.productos.map((it, i) => `<div${el(`producto-${i + 1}`)} style="display: flex; align-items: center; gap: 36px; height: 300px;">
      <div style="position: relative; flex: none; width: 340px; height: 300px;">${foto(ps[i], 'left: 0; top: 0; width: 100%; height: 100%;', 0, '', `foto-${i + 1}`)}</div>
      <div style="display: flex; flex-direction: column; gap: 18px; align-items: flex-start; min-width: 0;">
        <div${el(`nombre-${i + 1}`)} ${aj(30, 2)} style="font-weight: 900; font-size: 50px; line-height: 1.05;">${e(renglones(nombres[i], 2).join(' '))}</div>
        ${pastillasHtml(ps[i]?.pastillas, { tam: 26, max: 1, clave: `pastillas-${i + 1}` })}
        ${d.conPrecio ? `<div${el(`precio-${i + 1}`)}>${pastillaPrecio(ctx.precio(it), 56, T)}</div>` : ''}
      </div>
    </div>`).join('')}
  </div>
  ${linea ? `<div class="una"${el('linea')} ${aj(24)} style="position: absolute; left: 60px; right: 60px; top: 1640px; text-align: center; font-weight: 800; font-size: 36px; color: ${V.verde};">${e(linea)}</div>` : ''}`
  }
  return `${cabeza(1920, T)}<div class="placa">${ramas(1920, T, r)}${cuerpo}${pie(ctx, 70)}</div>${final}`
}
