// «Ahorrá y festejá» (09/12/2026, pedido de Lucas, inspirado en un flyer que pasó; con su marca): verde oscuro con
// ramas de hojas, título de dos renglones arriba («/» corta: el primero en cursiva, el segundo en mayúscula con
// borde naranja), panel crema con los productos en dos columnas en zigzag (foto a la izquierda; a su derecha el
// nombre, el precio y el «Precio regular» tachado), «Hasta agotar stock», la tienda en una pastilla y el contacto.
// Lo usan el flyer de Promos (historia de 6, feed de 4 y uno por producto) y NutriOfertas (placas de 4 y el cierre).
// Puro: devuelve el documento con los colores de los diseños aprobados; el diseño elegido los cambia al final (aplicarTema).

import { AJUSTE, ajustar as aj, escaparHtml as e } from './html'
import { enlaceResaltado } from './enlace'
import type { ContactoPieza } from '@/lib/configuracion-tipos'
import { cssTitulos, type Tema } from '@/lib/disenos/reglas'

/** Precio de un casillero. `texto`: «$ 2.100», «3 × $ 5.000» o una mecánica sin «$» («3x2»). */
export type PrecioFiesta = { texto: string; unidad: string; antes: string | null; desde?: boolean; nota?: string | null; pago?: string | null } | null
export type CeldaFiesta = { nombre: string; foto: string | null; precio: PrecioFiesta; falta?: string }
export type AltoFiesta = 1920 | 1350

export type PlacaFiesta = {
  alto: AltoFiesta
  titulo: string
  tema: Tema
  contacto: ContactoPieza
  abajo: string // «Hasta agotar stock» (en promos, con la vigencia adelante)
  celdas?: CeldaFiesta[]
  grande?: CeldaFiesta // uno por producto (y la pieza de una sola imagen): la misma cabeza y un solo producto grande
  sello?: string | null // con el producto grande: el sello naranja del descuento o la oferta («-25% / off», «3x2»)
  cierre?: { qr: string; titulo: string; bajada: string } // NutriOfertas: QR, tienda y WhatsApp
  numero?: string // «1/2»
  borrador?: boolean
}

// Colores de los diseños aprobados (aplicarTema los cambia): fondo y textos oscuros, naranja, el panel y la letra clara
// del título (distinta del panel, así cambiar el panel no cambia el título)
const C = { oscuro: '#0b3b2e', verde: '#137a52', oliva: '#6E9A35', naranja: '#ff8f00', panel: '#FBF5E6', claro: '#FFF8EA' }

// Medidas de la historia (1920) y del feed (1350), las del borrador aprobado
const MED = {
  1920: { tituloTop: 36, t1: 170, t2: 128, ramTop: 120, sep: 330, panel: { l: 88, r: 36, top: 300, h: 1490 }, sub: { top: 340, fs: 50 }, zona: [430, 1720], desfase: 100, k: 1, abajo: { top: 1700, fs: 22 }, pill: { top: 1748, fs: 36 }, pie: 1852 },
  1350: { tituloTop: 22, t1: 120, t2: 92, ramTop: 70, sep: 250, panel: { l: 88, r: 36, top: 228, h: 1030 }, sub: { top: 256, fs: 40 }, zona: [340, 1200], desfase: 90, k: 0.95, abajo: { top: 1186, fs: 20 }, pill: { top: 1228, fs: 30 }, pie: 1310 },
} as const
const CENTRO = (MED[1350].panel.l + 1080 - MED[1350].panel.r) / 2 // el medio del panel (566)
const IZQ = { x: 110, w: 470, foto: 270 }
const DER = { x: 584, w: 450, foto: 240 }
const ALTO_FILA = 430 // casillero de la izquierda + el desfase del de la derecha + su foto
const ENTRE_MAX = 460

export type LugarCelda = { x: number; y: number; w: number; foto: number; k: number }

/**
 * Dónde va cada casillero: de a dos por fila en zigzag (el de la derecha más abajo), las filas centradas en el panel
 * (con pocas, más separadas). Si queda uno solo en la última fila, va al medio; uno solo en la placa, más grande.
 */
export function lugaresFiesta(n: number, alto: AltoFiesta): LugarCelda[] {
  const m = MED[alto]
  const [a, b] = m.zona
  if (n <= 0) return []
  if (n === 1) {
    const k = m.k * 1.3
    const foto = Math.round(IZQ.foto * 1.3)
    const w = Math.round(IZQ.w * 1.3)
    return [{ x: Math.round(CENTRO - w / 2), y: Math.round((a + b) / 2 - (foto + 60 * k) / 2), w, foto, k }]
  }
  const filas = Math.ceil(n / 2)
  const entre = filas > 1 ? Math.min(ENTRE_MAX, (b - a - ALTO_FILA) / (filas - 1)) : 0
  const desde = a + (b - a - ((filas - 1) * entre + ALTO_FILA)) / 2
  const r: LugarCelda[] = []
  for (let i = 0; i < n; i++) {
    const fila = Math.floor(i / 2)
    const y = desde + fila * entre
    if (i % 2 === 0 && i === n - 1) r.push({ x: Math.round(CENTRO - IZQ.w / 2), y: Math.round(y + m.desfase / 2), w: IZQ.w, foto: IZQ.foto, k: m.k })
    else if (i % 2 === 0) r.push({ x: IZQ.x, y: Math.round(y), w: IZQ.w, foto: IZQ.foto, k: m.k })
    else r.push({ x: DER.x, y: Math.round(y + m.desfase), w: DER.w, foto: DER.foto, k: m.k })
  }
  return r
}

/** «Ahorrá / y festejá» → ['Ahorrá', 'y festejá']. Sin «/», la primera palabra arriba. */
export function renglonesFiesta(t: string): [string, string] {
  const x = t.replace(/\s+/g, ' ').trim()
  if (x.includes('/')) {
    const [p, ...q] = x.split('/')
    return [p.trim(), q.join(' ').replace(/\s+/g, ' ').trim()]
  }
  const i = x.indexOf(' ')
  return i < 0 ? [x, ''] : [x.slice(0, i), x.slice(i + 1)]
}

/** «$ 2.100» → ['', '2.100']; «3 × $ 5.000» → ['3 ×', '5.000']; sin «$», null. */
export function partirPrecio(t: string): [string, string] | null {
  const m = /^(.*?)\$\s?(.+)$/.exec(t.trim())
  return m ? [m[1].trim(), m[2].trim()] : null
}

/** El número grande: «$» arriba, chico; la unidad abajo a la derecha. */
function numero(t: string, unidad: string, clase: string, desde = false): string {
  const u = unidad ? `<span class="u">${e(unidad)}</span>` : ''
  const d = desde ? '<span class="de">desde</span>' : ''
  const p = partirPrecio(t)
  if (!p) return `<div class="${clase} sin-signo" ${aj(clase === 'num' ? 30 : 22)}>${d}${e(t)}${u}</div>`
  return `<div class="${clase}" ${aj(clase === 'num' ? 30 : 22)}>${d}${p[0] ? `<span class="pre">${e(p[0])}</span>` : ''}<span class="s">$</span>${e(p[1])}${u}</div>`
}

function bloquePrecio(p: PrecioFiesta, T: Tema, fs: number): string {
  if (!p) return `<div class="precio" style="font-size: ${fs}px;"><div class="num sin-signo">Consultá</div></div>`
  const nota = p.nota ? `<div class="nota" ${aj(18)}>${e(p.nota)}</div>` : ''
  const pago = p.pago ? `<div class="pago" ${aj(18)}>${e(p.pago)}</div>` : ''
  const antes = p.antes
    ? `<div class="reg">${e(T.texto('regular'))}</div><div class="tachado" style="font-size: ${Math.round(fs * 0.62)}px;">${numero(p.antes, p.unidad, 'tach')}</div>`
    : ''
  return `<div class="precio" style="font-size: ${fs}px;">${numero(p.texto, p.unidad, 'num', p.desde)}${nota}${pago}${antes}</div>`
}

const nombreConMedida = (n: string) => e(n).replace(/ x (\d+(?:[.,]\d+)?) (g|kg|ml|l|cc|u\.)/gi, ' x&nbsp;$1&nbsp;$2')

function fotoCelda(c: CeldaFiesta, estilo: string): string {
  return c.foto ? `<img class="foto" src="${e(c.foto)}" alt="" style="${estilo}">` : `<div class="falta" style="${estilo}">${e(c.falta ?? 'Sin foto')}</div>`
}

function celda(c: CeldaFiesta, l: LugarCelda, T: Tema): string {
  const k = l.k
  return `<div class="celda" style="left: ${l.x}px; top: ${l.y}px; width: ${l.w}px; height: ${l.foto + Math.round(60 * k)}px;">
  ${fotoCelda(c, `left: 0; top: ${Math.round(30 * k)}px; width: ${l.foto}px; height: ${l.foto}px;`)}
  <div class="col" style="left: ${l.foto + Math.round(12 * k)}px; height: ${l.foto + Math.round(60 * k)}px;">
    <div class="desc" ${aj(18, 5, true)} style="font-size: ${Math.round(30 * k)}px;">${nombreConMedida(c.nombre)}</div>
    <div style="margin-top: ${Math.round(16 * k)}px; width: 100%;">${bloquePrecio(c.precio, T, T.p(Math.round(58 * k)))}</div>
  </div></div>`
}

/** Uno por producto: la foto grande al medio del panel y abajo el nombre y el precio, centrados (en la historia, más grande). */
function grande(c: CeldaFiesta, T: Tema, alto: AltoFiesta, sello?: string | null): string {
  const m = MED[alto]
  const largo = alto === 1920
  // En el feed, cada renglón de más abajo del precio (lo que sale c/u, el medio de pago) achica la foto: el nombre no se achica
  const extras = largo ? 0 : (c.precio?.nota ? 1 : 0) + (c.precio?.pago ? 1 : 0)
  const foto = largo ? 680 : 470 - 45 * extras
  const arriba = m.sub.top + (largo ? 90 : 80)
  const tam = largo ? 190 : 160
  // El sello: primer renglón grande («-25%», «3x2»), el segundo chico («off»)
  const [s1, s2] = sello ? sello.split(/\s*\/\s*/) : []
  const circulo = s1 ? `<div class="sello-f" style="right: ${m.panel.r + (largo ? 70 : 90)}px; top: ${arriba + (largo ? 30 : 10)}px; width: ${tam}px; height: ${tam}px;"><div><div class="una-f" ${aj(24)} style="font-size: ${Math.round(tam * 0.36)}px; max-width: ${tam - 24}px;">${e(s1)}</div>${s2 ? `<div class="una-f" ${aj(16)} style="font-size: ${Math.round(tam * 0.16)}px; max-width: ${tam - 30}px;">${e(s2)}</div>` : ''}</div></div>` : ''
  return `${fotoCelda(c, `left: ${CENTRO - foto / 2}px; top: ${arriba}px; width: ${foto}px; height: ${foto}px;`)}
  ${circulo}
  <div class="grande" style="left: ${m.panel.l + 40}px; right: ${m.panel.r + 40}px; top: ${arriba + foto}px; height: ${m.abajo.top - (arriba + foto) - 10}px;">
    <div class="desc" ${aj(24, 2, true)} style="font-size: ${largo ? 58 : 46}px; text-align: center;">${nombreConMedida(c.nombre)}</div>
    <div style="margin-top: 14px;">${bloquePrecio(c.precio, T, T.p(largo ? 160 : 116))}</div>
  </div>`
}

/** Cierre de NutriOfertas: título y bajada del cierre, el QR y al lado qué hacer (o el link de la oferta). */
function cierre(d: NonNullable<PlacaFiesta['cierre']>, p: PlacaFiesta): string {
  const m = MED[p.alto]
  const T = p.tema
  const largo = p.alto === 1920
  const top = m.sub.top + (largo ? 150 : 110)
  const qrTop = top + (largo ? 420 : 300)
  const [r1, r2] = renglonesFiesta(d.titulo)
  const [q1, q2] = renglonesFiesta(T.texto('qrTitulo'))
  const lado = p.contacto.enlace
    ? `<div class="qr-texto" ${aj(20)} style="font-weight: 900; letter-spacing: 1px; text-transform: uppercase; color: ${C.verde};">La oferta, directo</div><div class="qr-link" ${aj(20)}>${enlaceResaltado(p.contacto.enlace)}</div>`
    : `<div class="qr-texto" ${aj(20, 3)}>${e(T.texto('qrTexto'))}</div>`
  return `<div class="cierre-t" style="top: ${top}px;"><div class="ct1" ${aj(40)}>${e(r1)}</div>${r2 ? `<div class="ct2" ${aj(40)}>${e(r2)}</div>` : ''}${d.bajada ? `<div class="cb" ${aj(22)}>${e(d.bajada)}</div>` : ''}</div>
  <div class="qr-fila" style="top: ${qrTop}px;"><img class="qr" src="${d.qr}" alt="Código QR a ${e(p.contacto.web)}"><div class="qr-lado"><div class="qt" ${aj(36)}>${e(q1)}${q2 ? `<br>${e(q2)}` : ''}</div>${lado}</div></div>`
}

// Ramas (las de la marca) y ramitas de olivo junto al título, dibujadas acá (no son imágenes: salen siempre)
const RAMA = `<path d="M0 0 C120 60 240 110 420 140" stroke="currentColor" stroke-width="10" fill="none" stroke-linecap="round"/><ellipse cx="90" cy="20" rx="70" ry="26" transform="rotate(-35 90 20)"/><ellipse cx="120" cy="95" rx="72" ry="27" transform="rotate(40 120 95)"/><ellipse cx="200" cy="55" rx="74" ry="28" transform="rotate(-30 200 55)"/><ellipse cx="235" cy="135" rx="74" ry="28" transform="rotate(42 235 135)"/><ellipse cx="315" cy="88" rx="70" ry="26" transform="rotate(-25 315 88)"/><ellipse cx="350" cy="165" rx="66" ry="25" transform="rotate(45 350 165)"/><ellipse cx="440" cy="140" rx="60" ry="23" transform="rotate(5 440 140)"/>`
const RAMITA = `<path d="M20 170 C 140 120 300 74 500 76" stroke="currentColor" stroke-width="6" fill="none" stroke-linecap="round"/>${[74, 134, 194, 254, 314, 374, 434].map((x, i) => { const y = [128, 106, 88, 74, 64, 58, 56][i]; return `<ellipse cx="${x}" cy="${y}" rx="38" ry="10" transform="rotate(22 ${x} ${y})"/><ellipse cx="${x}" cy="${y + 44}" rx="38" ry="10" transform="rotate(-38 ${x} ${y + 44})"/>` }).join('')}<ellipse cx="478" cy="76" rx="40" ry="11" transform="rotate(-4 478 76)"/>`
const svg = (contenido: string, caja: string, color: string, estilo: string) =>
  `<svg aria-hidden="true" class="rama" viewBox="${caja}" fill="currentColor" style="color: ${color}; ${estilo}">${contenido}</svg>`

function ramas(alto: number, T: Tema): string {
  if (!T.adorno('hojas')) return ''
  const r = (w: number, h: number, lugar: string, giro: string) => svg(RAMA, '-14 -44 540 272', C.verde, `width: ${w}px; height: ${h}px; ${lugar} transform: ${giro};`)
  return r(560, 282, 'left: -210px; top: -60px;', 'rotate(28deg)') + r(560, 282, 'right: -220px; top: -50px;', 'scaleX(-1) rotate(28deg)') +
    r(420, 212, `left: -230px; top: ${Math.round(alto * 0.55)}px;`, 'rotate(-60deg)') + r(420, 212, `right: -250px; top: ${alto - 240}px;`, 'scaleX(-1) rotate(-30deg)')
}

function ramitas(top: number, sep: number, T: Tema): string {
  if (!T.adorno('ramitas')) return ''
  const r = (left: number, giro: string) => svg(RAMITA, '0 20 520 220', C.oliva, `width: 200px; height: 85px; left: ${left}px; top: ${top}px; transform: ${giro}; z-index: 4;`)
  return r(540 - sep - 200, 'rotate(-35deg)') + r(540 + sep, 'scaleX(-1) rotate(-35deg)')
}

/** «Tu precio en Sabor y Aroma»: «Sabor y Aroma» en cursiva naranja. */
const subtitulo = (t: string) => e(t).replace(/Sabor y Aroma/g, '<b>Sabor y Aroma</b>')

export function htmlFiesta(p: PlacaFiesta): string {
  const m = MED[p.alto]
  const T = p.tema
  const [t1, t2] = renglonesFiesta(p.titulo)
  let cuerpo = ''
  if (p.cierre) cuerpo = cierre(p.cierre, p)
  else if (p.grande) cuerpo = grande(p.grande, T, p.alto, p.sello)
  else {
    const celdas = p.celdas ?? []
    const lugares = lugaresFiesta(celdas.length, p.alto)
    cuerpo = celdas.map((c, i) => celda(c, lugares[i], T)).join('')
  }
  const web = p.contacto.enlace ? enlaceResaltado(p.contacto.enlace) : e(p.contacto.web)
  const placa = `${ramas(p.alto, T)}
  <div class="panel" style="left: ${m.panel.l}px; right: ${m.panel.r}px; top: ${m.panel.top}px; height: ${m.panel.h}px;"></div>
  ${ramitas(m.ramTop, m.sep, T)}
  <h1 class="titulo-f" style="top: ${m.tituloTop}px;"><div class="t1" ${aj(60)} style="font-size: ${T.t(m.t1)}px;">${e(t1)}</div>${t2 ? `<div class="t2" ${aj(44)} style="font-size: ${T.t(m.t2)}px;">${e(t2)}</div>` : ''}</h1>
  <div class="sub" ${aj(24)} style="top: ${m.sub.top}px; font-size: ${m.sub.fs}px;">${subtitulo(T.texto('subtitulo'))}</div>
  ${cuerpo}
  ${p.abajo && !p.cierre ? `<div class="abajo" ${aj(18)} style="top: ${m.abajo.top}px; font-size: ${Math.max(20, m.abajo.fs)}px;">${e(p.abajo)}</div>` : ''}
  ${p.numero ? `<div class="numero" style="top: ${m.abajo.top}px;">${e(p.numero)}</div>` : ''}
  <div class="pill" ${aj(20)} style="top: ${m.pill.top}px; font-size: ${m.pill.fs}px; padding: ${Math.round(m.pill.fs * 0.4)}px ${Math.round(m.pill.fs * 1.2)}px;">${web}</div>
  <div class="pie" ${aj(18)} style="top: ${m.pie}px; font-size: ${Math.round(m.pill.fs * 0.82)}px;">WhatsApp ${e(p.contacto.whatsapp)} · ${e(p.contacto.instagram)}</div>`
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="pieza-tamano" content="1080x${p.alto}"><title>Placa</title><style>${css(p.alto, T)}</style></head><body>
${p.borrador ? '<span class="borrador">VISTA PREVIA</span>' : ''}<div class="placa">${placa}</div>${AJUSTE}</body></html>`
}

function css(alto: number, T: Tema): string {
  return `${cssTitulos(T)}
@font-face { font-family: Nunito; src: url('/fuentes/nunito-latin.woff2') format('woff2'); font-weight: 200 1000; font-style: normal; }
@font-face { font-family: Nunito; src: url('/fuentes/nunito-latin-italica.woff2') format('woff2'); font-weight: 200 1000; font-style: italic; }
@font-face { font-family: Fraunces; src: url('/fuentes/fraunces-latin-italica.woff2') format('woff2'); font-weight: 100 900; font-style: italic; }
@font-face { font-family: Barlow; src: url('/fuentes/barlow-condensed-800.woff2') format('woff2'); font-weight: 100 1000; font-style: normal; }
* { box-sizing: border-box; margin: 0; }
html, body { width: 1080px; height: ${alto}px; }
body { overflow: hidden; font-family: Nunito, sans-serif; color: ${C.oscuro}; background: ${C.oscuro}; }
.borrador { position: absolute; top: 14px; right: 18px; z-index: 9; background: #7c3aed; color: #fff; font: 800 18px Nunito; padding: 4px 10px; border-radius: 6px; }
.placa { position: relative; width: 1080px; height: ${alto}px; overflow: hidden; background: radial-gradient(ellipse at 50% 0%, ${C.verde} 0, ${C.oscuro} 60%); }
.rama { position: absolute; }
.panel { position: absolute; background: ${C.panel}; border-radius: 28px 90px 28px 28px; }
.titulo-f { position: absolute; left: 40px; right: 40px; text-align: center; z-index: 4; font-weight: inherit; }
.t1 { font-family: Titulos, Fraunces, serif; font-style: italic; font-weight: 800; line-height: .85; color: ${C.claro}; letter-spacing: -1px; white-space: nowrap; overflow: hidden; padding: 0 10px 6px;
      text-shadow: 4px 4px 0 ${C.oscuro}; -webkit-text-stroke: 3px ${C.oscuro}; paint-order: stroke fill; }
.t2 { font-family: Nunito, sans-serif; font-weight: 1000; text-transform: uppercase; line-height: .95; color: ${C.claro}; letter-spacing: -1px; white-space: nowrap; overflow: hidden; padding: 6px 14px 10px;
      -webkit-text-stroke: 10px ${C.naranja}; paint-order: stroke fill; text-shadow: 6px 7px 0 ${C.oscuro}; }
.sub { position: absolute; left: 120px; right: 70px; text-align: center; font-weight: 900; color: ${C.verde}; letter-spacing: -.5px; white-space: nowrap; overflow: hidden; }
.sub b { font-family: Fraunces, serif; font-style: italic; font-weight: 800; color: ${C.naranja}; }
.celda { position: absolute; }
.foto { position: absolute; mix-blend-mode: multiply; object-fit: contain; }
.falta { position: absolute; display: grid; place-items: center; background: #eee; color: #888; font: 800 24px Nunito; border-radius: 18px; text-align: center; }
.col { position: absolute; right: 0; top: 0; display: flex; flex-direction: column; justify-content: center; align-items: flex-start; }
.desc { font-family: Barlow, Impact, sans-serif; font-weight: 800; text-transform: uppercase; line-height: 1.02; letter-spacing: .3px; color: ${C.oscuro}; width: 100%; }
.precio { text-align: left; width: 100%; }
.num, .tach { display: flex; align-items: flex-start; max-width: 100%; white-space: nowrap; overflow: hidden; }
.num { font-weight: 1000; color: ${C.oscuro}; line-height: .9; letter-spacing: -3px; padding-top: .04em; }
.num.sin-signo { font-size: .7em; letter-spacing: -1px; }
.num .s { font-size: max(22px, .36em); letter-spacing: 0; margin: .06em .06em 0 0; }
.num .pre { font-size: .5em; letter-spacing: 0; margin: .12em .18em 0 0; }
.num .de { font-size: max(18px, .3em); letter-spacing: 0; margin: .2em .2em 0 0; text-transform: uppercase; font-weight: 900; }
.num .u { font-size: max(22px, .34em); letter-spacing: 0; align-self: flex-end; margin: 0 0 .05em .1em; font-weight: 900; }
.nota, .pago { font-size: max(18px, .34em); font-weight: 900; line-height: 1.15; margin-top: .2em; white-space: nowrap; overflow: hidden; }
.nota { color: ${C.oscuro}; }
.pago { color: ${C.naranja}; text-transform: uppercase; letter-spacing: .02em; }
.reg { font-size: max(18px, .34em); font-weight: 800; color: ${C.verde}; letter-spacing: 0; margin-top: .25em; }
.tachado { display: block; width: fit-content; position: relative; max-width: 100%; line-height: .9; }
.tachado::after { content: ''; position: absolute; left: .2em; right: .7em; top: 50%; height: .11em; background: ${C.naranja}; transform: rotate(-12deg); border-radius: 9px; }
.tach { font-weight: 1000; color: ${C.oscuro}; letter-spacing: -1px; line-height: .9; }
.tach .s { font-size: max(22px, .5em); margin-top: .08em; }
.tach .pre { font-size: .7em; margin-right: .15em; }
.tach .u { font-size: max(22px, .55em); align-self: flex-end; margin-left: .12em; }
.sello-f { position: absolute; z-index: 3; border-radius: 50%; background: ${C.naranja}; color: #fff; display: grid; place-items: center; text-align: center; transform: rotate(-10deg); box-shadow: 0 0 0 8px rgba(255,255,255,.6); }
.sello-f > div { display: flex; flex-direction: column; align-items: center; }
.una-f { font-weight: 1000; line-height: .9; white-space: nowrap; overflow: hidden; text-transform: uppercase; }
.grande { position: absolute; display: flex; flex-direction: column; justify-content: center; align-items: center; }
.grande .precio, .grande .num, .grande .tach { text-align: center; justify-content: center; }
.grande .num, .grande .tachado { margin: 0 auto; }
.abajo { position: absolute; left: 130px; right: 200px; font-weight: 800; font-style: italic; color: ${C.verde}; white-space: nowrap; overflow: hidden; }
.numero { position: absolute; right: 80px; font: 900 22px Nunito; color: ${C.verde}; }
.pill { position: absolute; left: 50%; transform: translateX(-50%); max-width: 920px; background: ${C.oscuro}; border: 5px solid ${C.naranja}; color: ${C.claro}; border-radius: 999px; font-weight: 900; white-space: nowrap; overflow: hidden; z-index: 5; }
.pill b { color: ${C.naranja}; }
.pie { position: absolute; left: 40px; right: 40px; text-align: center; color: ${C.claro}; font-weight: 800; white-space: nowrap; overflow: hidden; }
.cierre-t { position: absolute; left: 140px; right: 90px; text-align: center; }
.ct1 { font-family: Titulos, Fraunces, serif; font-style: italic; font-weight: 800; font-size: ${T.t(84)}px; line-height: 1; color: ${C.oscuro}; white-space: nowrap; overflow: hidden; }
.ct2 { font-family: Nunito, sans-serif; font-weight: 1000; text-transform: uppercase; font-size: ${T.t(76)}px; line-height: 1.05; color: ${C.naranja}; white-space: nowrap; overflow: hidden; }
.cb { margin-top: 12px; font-size: 34px; font-weight: 800; color: ${C.verde}; white-space: nowrap; overflow: hidden; }
.qr-fila { position: absolute; left: 150px; right: 90px; display: flex; gap: 40px; align-items: center; }
.qr { width: 300px; height: 300px; flex: none; background: #fff; padding: 14px; border-radius: 22px; border: 5px solid ${C.oscuro}; }
.qr-lado { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 14px; }
.qt { font-family: Titulos, Fraunces, serif; font-style: italic; font-weight: 800; font-size: ${T.t(64)}px; line-height: 1; color: ${C.oscuro}; white-space: nowrap; overflow: hidden; }
.qr-texto { font-size: 30px; font-weight: 700; line-height: 1.3; color: ${C.oscuro}; }
.qr-link { font-size: 30px; font-weight: 800; color: ${C.oscuro}; white-space: nowrap; overflow: hidden; }
.qr-link b { color: ${C.naranja}; font-size: 1.3em; }
`
}
