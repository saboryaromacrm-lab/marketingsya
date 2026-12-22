// HTML del flyer de promociones (1080 de ancho). Lo abre Chromium para pasarlo a JPEG
// y se ve igual en la vista previa del editor. Paleta de los carruseles aprobados (nunca la del ERP).
// Las alturas salen de ALTO (calculo.ts), así la paginación es exacta. Con pocos productos
// las filas crecen (escalaDePlaca) y los textos largos se achican solos hasta entrar, sin «…».

import type { ContactoPieza } from '@/lib/configuracion-tipos'
import { ALTO, altoEscalado, claveCabeza, escalaDePlaca, MEDIDAS, POR_LINEA, type Formato } from './calculo'
import { AJUSTE, escaparHtml as e, PALETA } from '@/lib/piezas/html'
import { enlaceResaltado } from '@/lib/piezas/enlace'
import { aplicarTema, cssTitulos, FONDOS, formaDe, type Tema } from '@/lib/disenos/reglas'
import { ramas } from '@/lib/carruseles/plantilla-hojas'
import { el, type ContextoLibre } from '@/lib/disenos/libre-reglas'
import { pastillasHtml } from '@/lib/piezas/pastillas'

export type ItemFlyer = {
  nombre: string
  tam: string | null
  foto: string | null
  precio: string | null // «$ 4.887», «$ 2.611,80» o, en promos del ERP, «3 × $ 2.300»
  unidad: string // «c/u», «el kg», «x250 g» o «» (promo del ERP por cantidad)
  antes: string | null
  desde?: boolean // variantes con precios distintos: se muestra el más bajo con «desde»
  pago?: string | null // «Pagando en efectivo» (05/12/2026): va pegado al precio, en el renglón de la unidad («c/u · en efectivo»)
  pastillas?: string[] // cualidades elegidas (22/12/2026): la primera va abajo del nombre; en «uno por producto», hasta 3
}
export type BloqueFlyer =
  | { tipo: 'producto'; nombre: string; tam: string | null; oferta: string; item: ItemFlyer }
  | { tipo: 'variantes'; nombre: string; tam: string | null; oferta: string; variantes: string[]; item: ItemFlyer }
  | { tipo: 'grupo'; titulo: string; oferta: string; items: ItemFlyer[]; continuacion: boolean }

export type DatosFlyer = {
  titulo: string
  vigencia: string // «DEL 18/11 AL 30/11»
  diseno: '1' | '2'
  formato: Formato
  bloques: BloqueFlyer[]
  pagina: number
  paginas: number
  borrador?: boolean
  contacto: ContactoPieza // de Configuración › General (con el link de la oferta, si la promo lo tiene)
  tema: Tema // diseño elegido (Creación › Diseños): colores, fondo, letra del título, tamaños, adornos y textos
  /** Contacto y QR para lo sumado a mano en el diseño (textos con {tienda}, QR): solo si el diseño lo usa. */
  libre?: ContextoLibre
}

/** «DEL 18/11 AL 30/11» → «Del 18/11 al 30/11» (abajo, junto a «Hasta agotar stock»). */
export const vigenciaChica = (v: string) => { const x = v.toLowerCase(); return x.charAt(0).toUpperCase() + x.slice(1) }


/** «X6 -15%» → «Llevando 6 o más» (el precio ya trae el descuento). */
export const notaOferta = (oferta: string) => { const m = /^X(\d+)\s/.exec(oferta); return m ? `Llevando ${m[1]} o más` : null }

/** «Pagando en efectivo» → «en efectivo»: en el renglón de la unidad, debajo del precio, se lee «$ 4.887 c/u · en efectivo». */
export const pagoCorto = (pago: string) => pago.replace(/^pagando\s+/i, '')

/** El renglón de abajo del precio: la unidad y el medio de pago; se achica solo si no entra. '' si no hay nada. */
function renglonUnidad(item: ItemFlyer, clase = '') {
  const t = [item.unidad, item.pago ? pagoCorto(item.pago) : ''].filter(Boolean).join(' · ')
  return t ? `<small${clase ? ` class="${clase}"` : ''}${item.pago ? ` ${aj(12)} style="white-space: nowrap; overflow: hidden;"` : ''}>${e(t)}</small>` : ''
}

/** El medio de pago que comparten todas las filas de la promo (null si alguna no tiene o hay distintos): va al lado de la fecha. */
export function pagoComun(filas: { pago: string | null }[]): string | null {
  const p = filas[0]?.pago ?? null
  return p && filas.every((f) => f.pago === p) ? p : null
}

const CALENDARIO = '<svg viewBox="0 0 24 24" fill="#fff"><path d="M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 16H5V9h14v11zM7 11h3v3H7z"/></svg>'

// data-ajustar="N": si el texto no entra, se achica de a 1 px hasta N px (ver AJUSTE).
// Con `lineas`, puede ocupar hasta esa cantidad de renglones; sin, va en uno solo.
const aj = (min: number, lineas = 1) => `data-ajustar="${min}"${lineas > 1 ? ` data-lineas="${lineas}"` : ''}`

function caja(item: ItemFlyer, clase = '', clave = 'foto') {
  return `<div class="caja ${clase}"${el(clave)}>${item.foto ? `<img src="${e(item.foto)}" alt="">` : '<span class="sin-foto">Sin foto</span>'}</div>`
}

function cuadroPrecio(item: ItemFlyer, rotulo: string, conAntes = false) {
  if (!item.precio) return `<div class="precio"><div>${e(rotulo)}</div><b class="sin-precio">Consultar</b></div>`
  const antes = conAntes && item.antes ? `<div class="antes">antes <s>${e(item.antes)}</s></div>` : ''
  return `${antes}<div class="precio"><div>${e(rotulo)}</div><b ${aj(22)}>${item.desde ? '<span class="desde">desde</span>' : ''}${e(item.precio)}</b>${renglonUnidad(item)}</div>`
}

// Forma «hojas» (desde el 04/12/2026, la de entrada): precio en pastilla naranja con la letra de los títulos
function precioHojas(item: ItemFlyer, rotulo: string | null, conAntes = false) {
  const antes = conAntes && item.antes ? `<div class="antes">antes <s>${e(item.antes)}</s></div>` : ''
  const r = rotulo ? `<div class="rotulo">${e(rotulo)}</div>` : ''
  if (!item.precio) return `${antes}${r}<div class="pastilla"><b class="sin-precio">Consultar</b></div>`
  return `${antes}${r}<div class="pastilla"><b ${aj(22)}>${item.desde ? '<span class="desde">desde</span>' : ''}${e(item.precio)}</b></div>${renglonUnidad(item, 'unidad')}`
}

const esHojas = (d: { tema: Tema }) => formaDe(d.tema) === 'hojas'

/** Título en dos renglones parejos («/» corta donde quiere Lucas); el último va en naranja. */
export function dosRenglones(t: string): string[] {
  if (t.includes('/')) return t.split('/').map((x) => x.trim()).filter(Boolean).slice(0, 2)
  const p = t.trim().split(/\s+/)
  if (p.length < 2) return [t.trim()]
  let mejor = 1
  for (let i = 1; i < p.length; i++) {
    const a = p.slice(0, i).join(' ').length, b = p.slice(i).join(' ').length
    const m = p.slice(0, mejor).join(' ').length, n = p.slice(mejor).join(' ').length
    if (Math.max(a, b) < Math.max(m, n)) mejor = i
  }
  return [p.slice(0, mejor).join(' '), p.slice(mejor).join(' ')]
}

const nombreYMedida = (nombre: string, tam: string | null, clase: string, min: number, lineas: number) =>
  `<div class="${clase}" ${aj(min, lineas)}>${e(nombre)}</div>${tam ? `<div class="medida">${e(tam)}</div>` : ''}`

// «3 × $ 2.300» no entra con la letra de «-10%»: las etiquetas largas empiezan más chicas
const claseOferta = (t: string) => (t.length > 9 ? 'oferta oferta-larga' : 'oferta')

function bloqueHtml(b: BloqueFlyer, k: number, rotulo: string, hojas: boolean, n: number): string {
  if (b.tipo === 'grupo') {
    const cols = b.items
      .map((it, j) => `<div class="col"${el(`producto-${n}-${j + 1}`)}>${caja(it, '', `foto-${n}-${j + 1}`)}<div class="texto-col"><div class="nombre-col" ${aj(18, 4)} data-caja>${e(it.nombre)}</div>${it.tam ? `<span class="tam">${e(it.tam)}</span>` : ''}</div><div class="pildora"><b ${aj(16)}>${it.precio ? e(it.precio) : 'Consultar'}</b>${renglonUnidad(it)}</div></div>`)
      .join('')
    const lineas = Math.ceil(b.items.length / POR_LINEA)
    return `<div class="grupo"${el(`fila-${n}`)} style="height:${altoEscalado({ grupo: true, lineas }, k)}px"><div class="pestana"${el(`titulo-${n}`)} ${aj(20)}>${e(b.titulo)}${b.continuacion ? ' (sigue)' : ''}</div><div class="${claseOferta(b.oferta)}"${el(`oferta-${n}`)} ${aj(26)}>${e(b.oferta)}</div><div class="columnas">${cols}</div></div>`
  }
  const variantes = b.tipo === 'variantes' && b.variantes.length
    ? `<div class="variantes">${b.variantes.slice(0, 4).map((v) => `<span ${aj(18)}>${e(v)}</span>`).join('')}${b.variantes.length > 4 ? `<span>y ${b.variantes.length - 4} más</span>` : ''}</div>`
    : ''
  return `<div class="fila"${el(`fila-${n}`)}>${caja(b.item, '', `foto-${n}`)}<div class="centro"${el(`nombre-${n}`)}>${nombreYMedida(b.nombre, b.tam, 'nombre', 20, variantes ? 2 : b.item.pastillas?.length ? 3 : 4)}${variantes}${pastillasHtml(b.item.pastillas, { tam: 20, max: 1, estilo: 'margin-top: 8px;', clave: `pastillas-${n}` })}</div><div class="divisor"></div><div class="lado"${el(`precio-${n}`)}><div class="${claseOferta(b.oferta)}" ${aj(26)}>${e(b.oferta)}</div>${hojas ? precioHojas(b.item, null) : cuadroPrecio(b.item, rotulo)}</div></div>`
}

function cabezaHojas(d: DatosFlyer) {
  const r = dosRenglones(d.titulo)
  // Las ramas salen del lado de la cabeza que queda libre (en la 1 el título va a la izquierda)
  const fondo = ramas(MEDIDAS[d.formato].alto, d.tema, () => 0.5, FONDOS.hojas.verdeClaro.colores[1], d.diseno === '2')
  if (d.diseno === '2') {
    return `${fondo}<div class="cabeza-h2"${el('cabeza')}><div class="cartel"${el('cartel')}><img${el('logo')} src="/marca/circular-blanco.svg" alt="Sabor y Aroma"><h1${el('titulo')} ${aj(44)}>${e(r[0])}${r[1] ? ` <span class="acento">${e(r[1])}</span>` : ''}</h1></div><div class="vigencia-h2"${el('fecha')} ${aj(26)}>${e(d.vigencia.toLowerCase())}</div></div>`
  }
  // Título y fecha juntos, centrados en el alto de la cabeza (con un título de un renglón no queda hueco)
  return `${fondo}<div class="cabeza-h1"${el('cabeza')}><img class="logo-h1"${el('logo')} src="/marca/circular-verde.svg" alt="Sabor y Aroma"><div class="titulo-h1"><h1${el('titulo')} ${aj(56, 2)}>${r.map((x, i) => (i === r.length - 1 && r.length > 1 ? `<span class="acento">${e(x)}</span>` : e(x))).join('<br>')}</h1><div${el('fecha')}><span class="vigencia-h1" ${aj(26)}>${e(d.vigencia)}</span></div></div></div>`
}

function cabeza(d: DatosFlyer) {
  if (esHojas(d)) return cabezaHojas(d)
  const fecha = `<div class="fecha"${el('fecha')}>${CALENDARIO}${e(d.vigencia)}</div>`
  if (d.diseno === '2') {
    return `<div class="cabeza2"${el('cabeza')}><div class="cinta2"${el('cinta')}><img${el('logo')} src="/marca/circular-blanco.svg" alt="Sabor y Aroma"><h1${el('titulo')} ${aj(44)}>${e(d.titulo)}</h1></div>${fecha}</div>`
  }
  const hojas = d.tema.adorno('hojas')
  return `<div class="cabeza"${el('cabeza')}>
    ${hojas ? `<div class="hoja"${el('hoja-1')} style="left:-60px;top:-40px;width:260px;height:150px;background:${PALETA.oliva};transform:rotate(-20deg)"></div>
    <div class="hoja"${el('hoja-2')} style="left:-40px;top:70px;width:200px;height:110px;background:${PALETA.verde2};transform:rotate(25deg)"></div>` : ''}
    <div class="logo"${el('logo')}><img src="/marca/circular-verde.svg" alt="Sabor y Aroma"></div>
    <div class="cinta"${el('cinta')}><h1${el('titulo')} ${aj(44)}>${e(d.titulo)}</h1></div>
    ${hojas ? `<svg class="rayitas"${el('dibujo')} width="70" height="60" viewBox="0 0 70 60"><path d="M10 50 L22 14 M34 50 L46 4 M56 52 L66 26" stroke="${PALETA.naranja}" stroke-width="8" stroke-linecap="round"/></svg>` : ''}
    ${fecha}</div>`
}

// Con link de la oferta, el pie lo muestra en lugar de la tienda (incluye la tienda y el camino resaltado)
const webPie = (d: DatosFlyer) => (d.contacto.enlace ? enlaceResaltado(d.contacto.enlace) : e(d.contacto.web))

function pie(d: DatosFlyer) {
  if (d.diseno === '2' && esHojas(d)) {
    return `<div class="pie2 pie-h2"${el('pie')}><img${el('logo-pie')} src="/marca/horizontal-blanco.svg" alt="Sabor y Aroma"><div class="datos"><span${el('tienda')}>${webPie(d)}</span><span${el('whatsapp')}>WhatsApp ${e(d.contacto.whatsapp)} · ${e(d.contacto.instagram)}</span></div></div>`
  }
  if (d.diseno === '2') {
    return `<div class="pie2"${el('pie')}><img${el('logo-pie')} src="/marca/horizontal-blanco.svg" alt="Sabor y Aroma"><div class="datos"><span${el('tienda')}>${webPie(d)}</span><span${el('whatsapp')}>WhatsApp ${e(d.contacto.whatsapp)} · ${e(d.contacto.instagram)}</span></div></div>`
  }
  // Con link no entra todo en un renglón: el link arriba y WhatsApp e Instagram abajo
  if (d.contacto.enlace) return `<div class="pie pie-enlace"${el('pie')}><div${el('tienda')}><i>●</i> ${webPie(d)}</div><div class="r2"${el('whatsapp')}>WhatsApp ${e(d.contacto.whatsapp)} <i>●</i> ${e(d.contacto.instagram)}</div></div>`
  return `<div class="pie"${el('pie')}><span${el('tienda')}><i>●</i> ${webPie(d)}</span><span${el('whatsapp')}><i>●</i> WhatsApp ${e(d.contacto.whatsapp)}</span><span${el('instagram')}><i>●</i> ${e(d.contacto.instagram)}</span></div>`
}

function uno(d: DatosFlyer) {
  const b = d.bloques[0]
  if (!b) return ''
  const item = b.tipo === 'grupo' ? b.items[0] : b.item
  const nombre = b.tipo === 'grupo' ? `${b.titulo} ${item.nombre}` : b.nombre
  const tam = b.tipo === 'grupo' ? item.tam : b.tam
  // Ocupa todo el alto entre la cabeza y el pie, centrado (sin hueco abajo)
  const alto = MEDIDAS.uno.alto - ALTO.cabeza[claveCabeza(d.diseno, formaDe(d.tema))] - ALTO.pie
  const precio = esHojas(d) ? precioHojas(item, d.tema.texto('rotuloPrecio'), true) : cuadroPrecio(item, d.tema.texto('rotuloPrecio'), true)
  return `<div class="uno" style="height:${alto}px">${caja(item, 'caja-grande')}<div class="texto-grande"${el('nombre')}>${nombreYMedida(nombre, tam, 'nombre-grande', 34, 2)}${pastillasHtml(item.pastillas, { tam: 28, alinear: 'center', estilo: 'margin-top: 14px;' })}</div><div class="fila-precio"><div class="${claseOferta(b.oferta)}"${el('oferta')} ${aj(40)}>${e(b.oferta)}</div><div class="cuadro-uno"${el('precio')}>${precio}</div></div></div>`
}



export function htmlFlyer(d: DatosFlyer): string {
  const { alto } = MEDIDAS[d.formato]
  let cuerpo: string
  if (d.formato === 'uno') cuerpo = uno(d)
  else {
    const medidas = d.bloques.map((b) => ({ grupo: b.tipo === 'grupo', lineas: b.tipo === 'grupo' ? Math.ceil(b.items.length / POR_LINEA) : 1 }))
    const { k, arriba, entre } = escalaDePlaca(medidas, d.formato, claveCabeza(d.diseno, formaDe(d.tema)))
    // Los textos crecen menos que las fotos, para que nada quede apretado
    const kt = Math.min(k, 1.3)
    const kn = Math.min(k, 1.15) // nombre y columna del precio: crecen poco, así el nombre tiene lugar
    const vars = `--k:${k};--kt:${kt};--kn:${kn};--alto-fila:${altoEscalado({ grupo: false, lineas: 1 }, k)}px;--alto-linea:${Math.round(ALTO.grupoLinea * k)}px`
    cuerpo = `<div class="lista"${el('lista')} style="${vars};padding-top:${arriba}px;gap:${entre}px">${d.bloques.map((b, i) => bloqueHtml(b, k, d.tema.texto('rotuloPrecio'), esHojas(d), i + 1)).join('')}</div>`
  }
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="pieza-tamano" content="1080x${alto}"><title>Promo</title><style>${css(alto, d.tema)}${esHojas(d) ? cssHojas(d.tema) : ''}</style></head><body class="d${d.diseno}${esHojas(d) ? ' hojas' : ''}">
${d.borrador ? '<span class="borrador">VISTA PREVIA</span>' : ''}${d.paginas > 1 ? `<span class="numero"${el('numero')}>${d.pagina}/${d.paginas}</span>` : ''}
${cabeza(d)}${cuerpo}${pie(d)}${AJUSTE}</body></html>`
  // Los adornos de la biblioteca van por formato (historia, feed y uno por producto tienen otra medida)
  return aplicarTema(html, d.tema, d.formato, { contexto: d.libre })
}

function css(alto: number, T: Tema) {
  const P = PALETA
  // Letra de los títulos (Titulos) y tamaños del diseño: T.t() para títulos y nombres, T.p() para precios
  return `${cssTitulos(T)}
@font-face { font-family: 'Nunito'; src: url('/fuentes/nunito-latin.woff2') format('woff2'); font-weight: 200 1000; font-style: normal; }
@font-face { font-family: 'Nunito'; src: url('/fuentes/nunito-latin-italica.woff2') format('woff2'); font-weight: 200 1000; font-style: italic; }
* { box-sizing: border-box; margin: 0; }
html, body { width: 1080px; height: ${alto}px; }
body { background: ${T.fondo[0]}; font-family: 'Nunito', sans-serif; color: #17251c; position: relative; overflow: hidden; }
.borrador { position: absolute; top: 14px; right: 18px; z-index: 9; background: #7c3aed; color: #fff; font: 800 18px Nunito; padding: 4px 10px; border-radius: 6px; }
.numero { position: absolute; z-index: 9; right: 30px; bottom: ${ALTO.pie + 4}px; font: 900 22px Nunito; color: ${P.verde2}; }
/* encabezado, variante 1 */
.cabeza { position: relative; height: ${ALTO.cabeza['1']}px; }
.hoja { position: absolute; border-radius: 0 100% 0 100%; }
.logo { position: absolute; left: 34px; top: 30px; width: 236px; height: 236px; border-radius: 50%; background: #fff; border: 12px solid ${P.naranja}; box-shadow: 0 0 0 7px #fff, 0 0 0 11px ${P.oliva}; display: grid; place-items: center; z-index: 3; }
.logo img { width: 164px; height: auto; display: block; }
.cinta { position: absolute; left: 196px; right: -20px; top: 40px; height: 140px; background: ${P.verde2}; border-radius: 0 0 0 90px; border-bottom: 10px solid ${P.oliva}; display: flex; align-items: center; padding: 0 50px 0 96px; z-index: 2; }
.cinta h1, .cinta2 h1 { flex: 1; min-width: 0; font: italic 900 ${T.t(92)}px/1.15 Titulos, Nunito; color: #fff; letter-spacing: -1px; white-space: nowrap; overflow: hidden; }
.fecha { position: absolute; left: 330px; top: 176px; z-index: 4; background: ${P.naranja}; color: #fff; border: 6px solid #fff; box-shadow: 0 0 0 3px ${P.naranja}; border-radius: 60px; padding: 10px 40px 10px 28px; display: flex; gap: 18px; align-items: center; font: 900 42px Nunito; white-space: nowrap; }
.fecha svg { width: 42px; height: 42px; }
.rayitas { position: absolute; right: 30px; top: 186px; z-index: 3; transform: rotate(180deg); }
/* encabezado, variante 2 */
.cabeza2 { position: relative; height: ${ALTO.cabeza['2']}px; }
.cinta2 { position: absolute; left: 0; right: 0; top: 0; height: 226px; background: ${P.verde2}; border-bottom: 10px solid ${P.oliva}; border-radius: 0 0 70px 70px; display: flex; align-items: center; gap: 26px; padding: 0 40px; }
.cinta2 img { height: 186px; width: auto; flex: none; }
.cabeza2 .fecha { left: 50%; transform: translateX(-50%); top: 196px; }
/* filas: crecen con --k cuando sobra lugar */
.lista { padding: 0 26px; display: grid; gap: ${ALTO.separacion}px; align-content: start; }
.lista > .grupo:first-child { margin-top: ${ALTO.grupoPrimero}px; }
.fila { height: var(--alto-fila); border: 4px solid #9fcb8a; border-radius: 30px; padding: 16px 20px; display: grid; grid-template-columns: calc(250px * var(--kt)) minmax(0,1fr) 4px calc(300px * var(--kn)); gap: 20px; align-items: center; background: #fff; }
.caja { background: #ecebee; border-radius: 22px; height: calc(var(--alto-fila) - 50px); display: grid; place-items: center; overflow: hidden; }
.caja img { height: 93%; max-width: 94%; object-fit: contain; mix-blend-mode: multiply; }
.sin-foto { font: 800 22px Nunito; color: #888; }
.centro { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 4px; }
.nombre { font: 900 calc(${T.t(38)}px * var(--kn))/1.06 Titulos, Nunito; text-transform: uppercase; }
.medida { font: 800 calc(26px * var(--kt)) Nunito; color: #2b3a30; }
.variantes { margin-top: 4px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 2px; font: 700 calc(24px * var(--kt)) Nunito; color: #2b3a30; }
.variantes span { white-space: nowrap; overflow: hidden; display: block; }
.variantes span::before { content: ''; display: inline-block; width: 12px; height: 12px; border-radius: 50%; background: ${P.naranja}; margin-right: 12px; vertical-align: 3px; }
.divisor { width: 4px; height: 82%; background: #17251c; border-radius: 2px; opacity: .85; }
.lado { display: grid; gap: 10px; justify-items: center; min-width: 0; }
.oferta { max-width: 100%; overflow: hidden; background: ${P.verde2} linear-gradient(rgba(255,255,255,.1), rgba(255,255,255,0)); color: #fff; font: italic 900 calc(46px * var(--kt, 1))/1.1 Titulos, Nunito; padding: 4px 26px; border-radius: 40px 14px 40px 14px; border-bottom: 6px solid ${P.verde}; transform: skewX(-8deg); white-space: nowrap; }
.oferta-larga { font-size: calc(36px * var(--kt, 1)); }
.precio { width: 100%; border: 5px solid ${P.naranja}; border-radius: 26px; overflow: hidden; text-align: center; background: #fff7ec; }
.precio div:first-child { background: ${P.naranja}; color: #fff; font: 900 calc(20px * var(--kt, 1)) Nunito; letter-spacing: .04em; padding: 1px 0; }
.precio b { display: block; padding: 0 8px; font: 900 calc(${T.p(44)}px * var(--kt, 1))/1.12 Nunito; color: #17251c; white-space: nowrap; overflow: hidden; }
.precio b.sin-precio { font-size: 34px; padding: 8px 0; }
.precio small { display: block; font: 800 calc(20px * var(--kt, 1))/1 Nunito; margin: -2px 0 6px; }
.desde { font-size: .5em; font-weight: 800; margin-right: 6px; vertical-align: .3em; text-transform: uppercase; }
.antes { font: 800 30px Nunito; color: #555; }
.antes s { text-decoration-thickness: 3px; }
/* grupos */
.grupo { position: relative; border: 4px solid #9fcb8a; border-radius: 30px; padding: 46px 16px 14px; background: #fff; }
.pestana { position: absolute; left: 20px; top: -30px; max-width: 64%; background: ${P.verde2}; color: #fff; font: italic 900 32px/1.2 Titulos, Nunito; padding: 4px 28px; border-radius: 30px; border-bottom: 5px solid ${P.verde}; text-transform: uppercase; white-space: nowrap; overflow: hidden; }
.grupo .oferta { position: absolute; right: 24px; top: -34px; max-width: 34%; font-size: 44px; padding: 4px 26px; }
.grupo .oferta-larga { font-size: 34px; }
.columnas { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); row-gap: ${ALTO.grupoEntreLineas}px; }
.col { height: var(--alto-linea); min-width: 0; display: grid; grid-template-rows: calc(124px * var(--k)) minmax(0, 1fr) auto; align-items: center; justify-items: center; gap: 8px; padding: 0 12px; text-align: center; border-left: 3px solid #17251c; }
.col:nth-child(4n+1) { border-left: 0; }
.col .caja { width: 100%; height: calc(124px * var(--k)); } .col .caja img { height: 92%; }
.texto-col { min-width: 0; width: 100%; align-self: stretch; display: flex; flex-direction: column; justify-content: center; overflow: hidden; }
.nombre-col { font: 900 calc(${T.t(25)}px * var(--kt))/1.05 Titulos, Nunito; text-transform: uppercase; }
.tam { display: block; font: 800 calc(21px * var(--kt)) Nunito; text-transform: none; color: #2b3a30; }
.pildora { background: ${P.naranja}; color: #fff; border-radius: 22px; padding: 6px 8px 4px; width: 100%; min-width: 0; }
.pildora b { display: block; font: 900 calc(${T.p(29)}px * var(--kt))/1 Nunito; white-space: nowrap; overflow: hidden; }
.pildora small { display: block; font: 800 calc(17px * var(--kt)) Nunito; }
/* uno por producto */
.uno { padding: 0 50px 10px; display: grid; justify-items: center; align-content: center; gap: 18px; text-align: center; }
.caja-grande { width: 620px; height: 540px; border-radius: 40px; border: 5px solid #9fcb8a; }
.texto-grande { width: 100%; display: grid; grid-template-columns: minmax(0, 1fr); gap: 4px; }
.nombre-grande { font: 900 ${T.t(54)}px/1.05 Titulos, Nunito; text-transform: uppercase; }
.texto-grande .medida { font-size: 34px; }
.fila-precio { display: flex; gap: 30px; align-items: center; max-width: 100%; }
.fila-precio .oferta { font-size: 76px; padding: 14px 36px; max-width: 46%; }
.fila-precio .oferta-larga { font-size: 56px; }
.cuadro-uno { width: 440px; display: grid; gap: 6px; justify-items: center; }
.cuadro-uno .precio b { font-size: ${T.p(66)}px; }
.cuadro-uno .precio small { font-size: 24px; }
/* pie con contacto (siempre visible) */
.pie { position: absolute; left: 0; right: 0; bottom: 0; height: ${ALTO.pie}px; background: ${P.verde}; color: #fff; display: flex; align-items: center; justify-content: center; gap: 22px; font: 900 25px Nunito; white-space: nowrap; }
.pie span { display: flex; align-items: center; gap: 10px; } .pie i { color: ${P.naranja}; font-style: normal; }
.pie2 { position: absolute; left: 0; right: 0; bottom: 0; height: ${ALTO.pie}px; background: ${P.verde}; color: #fff; display: flex; align-items: center; justify-content: space-between; padding: 0 30px; }
.pie2 img { height: 66px; width: auto; }
.pie b, .pie2 b { color: #ffd08a; font-weight: 900; }
body .pie.pie-enlace { flex-direction: column; gap: 4px; font-size: 27px; } .pie-enlace .r2 { font-size: 22px; }
.pie2 .datos { display: grid; gap: 2px; text-align: right; font: 900 24px/1.2 Nunito; }
`
}

// Forma «hojas»: verde claro con ramas, títulos y precios en la letra angosta, nombres en Nunito, tarjetas blancas sin borde.
// Va después del CSS de siempre y lo pisa (las medidas de ALTO no cambian: la paginación sigue siendo exacta).
function cssHojas(T: Tema) {
  const V = { oscuro: '#0b3b2e', verde: '#137a52', naranja: '#ff8f00', gris: '#3e564c' }
  return `
@font-face { font-family: 'Fraunces'; src: url('/fuentes/fraunces-latin-italica.woff2') format('woff2'); font-weight: 100 900; font-style: italic; }
body.hojas { color: ${V.oscuro}; }
.hojas svg[aria-hidden] { z-index: 0; }
.hojas .cabeza-h1, .hojas .cabeza-h2 { position: relative; z-index: 2; }
.cabeza-h1 { height: ${ALTO.cabeza.h1}px; }
.logo-h1 { position: absolute; right: 56px; top: 46px; width: 170px; height: 150px; object-fit: contain; }
.titulo-h1 { position: absolute; left: 60px; top: 24px; bottom: 18px; width: 740px; display: flex; flex-direction: column; justify-content: center; gap: 18px; }
.cabeza-h1 h1 { width: 740px; font: 800 ${T.t(118)}px/0.9 Titulos, Impact, sans-serif; color: ${V.oscuro}; white-space: nowrap; overflow: hidden; }
.acento { color: ${V.naranja}; }
.vigencia-h1 { display: inline-block; max-width: 740px; padding: 10px 26px 4px; border-radius: 12px; background: ${V.oscuro}; color: #fff; font: 800 44px/0.95 Titulos, Impact, sans-serif; text-transform: uppercase; white-space: nowrap; overflow: hidden; }
.cabeza-h2 { height: ${ALTO.cabeza.h2}px; }
.cartel { position: absolute; left: 50px; right: 50px; top: 36px; height: 170px; padding: 0 30px; border-radius: 26px; border: 7px solid ${V.naranja}; background: ${V.oscuro}; display: flex; align-items: center; justify-content: center; gap: 26px; }
.cartel img { height: 120px; width: auto; flex: none; }
.cartel h1 { min-width: 0; font: 800 ${T.t(86)}px/0.95 Titulos, Impact, sans-serif; color: #fff; white-space: nowrap; overflow: hidden; }
.vigencia-h2 { position: absolute; left: 60px; right: 60px; top: 214px; text-align: center; font: italic 800 48px/1.15 Fraunces, serif; color: ${V.verde}; white-space: nowrap; overflow: hidden; }
.hojas .lista { padding: 0 34px; position: relative; z-index: 1; }
.hojas .fila { border: 0; border-radius: 34px; box-shadow: 0 10px 24px rgba(11,59,46,.10); padding: 14px 26px 14px 14px; grid-template-columns: calc(230px * var(--kt, 1)) minmax(0,1fr) calc(290px * var(--kn, 1)); gap: 22px; }
.hojas .divisor { display: none; }
.hojas .caja { background: transparent; }
.hojas .fila .caja { height: calc(var(--alto-fila) - 28px); }
.hojas .nombre { font: 900 calc(38px * var(--kn, 1))/1.06 Nunito, sans-serif; text-transform: none; color: ${V.oscuro}; }
.hojas .medida { font: 800 calc(26px * var(--kt, 1)) Nunito; color: ${V.verde}; }
.hojas .texto-grande .medida { font-size: 34px; }
.hojas .variantes { color: ${V.gris}; }
.hojas .lado { gap: 8px; grid-template-columns: minmax(0, 1fr); }
.hojas .cuadro-uno { grid-template-columns: minmax(0, 1fr); }
.hojas .oferta { background: ${V.oscuro}; border: 0; border-radius: 12px; padding: 8px 22px 2px; transform: rotate(-3deg); font: 800 calc(54px * var(--kt, 1))/0.95 Titulos, Impact, sans-serif; text-transform: uppercase; }
.hojas .oferta-larga { font-size: calc(40px * var(--kt, 1)); }
.hojas .rotulo { font: 800 calc(24px * var(--kt, 1)) Titulos, Impact, sans-serif; letter-spacing: .06em; text-transform: uppercase; color: ${V.verde}; }
.pastilla { max-width: 100%; padding: 10px 26px 4px; border-radius: 999px; background: ${V.naranja}; color: #fff; text-align: center; }
.pastilla b { display: block; font: 800 calc(${T.p(66)}px * var(--kt, 1))/1 Titulos, Impact, sans-serif; white-space: nowrap; overflow: hidden; }
.pastilla b.sin-precio { font-size: 40px; }
.pastilla .desde { font-size: .42em; vertical-align: .5em; margin-right: 6px; }
.hojas .unidad { font: 800 max(20px, calc(22px * var(--kt, 1))) Nunito; color: ${V.gris}; }
.hojas .antes { font: 800 30px Nunito; color: ${V.gris}; }
.hojas .grupo { border: 0; border-radius: 34px; box-shadow: 0 10px 24px rgba(11,59,46,.10); }
.hojas .pestana { background: ${V.verde}; border: 0; border-radius: 12px; font: 800 36px/1.05 Titulos, Impact, sans-serif; padding: 8px 26px 2px; }
.hojas .grupo .oferta { font-size: 46px; }
.hojas .grupo .oferta-larga { font-size: 34px; }
.hojas .col { border-left: 3px solid #e1e8da; }
.hojas .col:nth-child(4n+1) { border-left: 0; }
.hojas .nombre-col { font: 900 calc(24px * var(--kt, 1))/1.08 Nunito, sans-serif; text-transform: none; color: ${V.oscuro}; }
.hojas .tam { color: ${V.verde}; }
.hojas .pildora { border-radius: 999px; padding: 8px 8px 2px; }
.hojas .pildora b { font: 800 calc(${T.p(40)}px * var(--kt, 1))/1 Titulos, Impact, sans-serif; }
.hojas .pildora small { font-size: max(20px, calc(18px * var(--kt, 1))); line-height: 1.1; padding-bottom: 2px; }
.hojas .uno { position: relative; z-index: 1; }
/* La cabeza de la forma hojas es más alta: la foto se achica para que el precio y su unidad no toquen el pie */
.hojas .uno { gap: 12px; }
.hojas .caja-grande { width: 580px; height: 450px; border: 0; background: #fff; box-shadow: 0 14px 30px rgba(11,59,46,.12); }
.hojas .caja-grande img { height: 88%; }
.hojas .nombre-grande { font: 900 ${T.t(54)}px/1.08 Nunito, sans-serif; text-transform: none; }
.hojas .fila-precio .oferta { font-size: 84px; padding: 14px 34px 6px; }
.hojas .fila-precio .oferta-larga { font-size: 60px; }
.hojas .cuadro-uno .pastilla b { font-size: ${T.p(100)}px; }
.hojas .cuadro-uno .unidad { font-size: 28px; }
.hojas .pie { background: ${V.oscuro}; gap: 26px; font-size: 26px; }
.pie-h2 { background: ${V.oscuro}; border-top: 7px solid ${V.naranja}; }
.pie-h2 img { height: 62px; }
`
}
