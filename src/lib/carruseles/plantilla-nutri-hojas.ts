// NutriOfertas con la forma «hojas» (desde el 04/12/2026 es la de entrada: Hojas y Lanzamiento son los principales).
// Mismo contenido que NutriOfertas (portada, una placa por producto o de a 2/3, cierre) dibujado como Hojas:
// letra angosta, ramas de hojas y foto grande, pero con fondo durazno, el sello del descuento y el precio bien grande.
// Colores de los diseños aprobados: el diseño elegido los cambia al final (aplicarTema).

import { ajustar as aj, escaparHtml as e } from '@/lib/piezas/html'
import { FONDOS, type Tema } from '@/lib/disenos/reglas'
import { fraseSugerida, lineaPieza, nombreEnPlaca, renglones, textosGrupo } from './textos'
import { repartoNutri, tandas, type DatosNutriofertas, type ProductoNutri } from './tipos'
import type { ContextoPlaca, PrecioPieza } from './plantillas'
import { azar, cabeza, cierre, final, foto, lineasTitulo, pie, prod, ramas, TIT, V } from './plantilla-hojas'
import { renglonDetalle } from './mecanica'
import { el } from '@/lib/disenos/libre-reglas'
import { pastillasHtml } from '@/lib/piezas/pastillas'

// El fondo de esta forma (durazno, de la perilla «Fondo» de Hojas): fondo y ramas
export const [FONDO, HOJAS] = FONDOS.hojas.durazno.colores
export const CURSIVA = 'font-family: Fraunces, Georgia, serif; font-style: italic; font-weight: 800;'

/** Pastilla naranja con el precio en letra angosta, y el «antes» tachado arriba (o al lado). */
export function precioGrande(precio: PrecioPieza, tam: number, T: Tema, antesArriba = true, alinear: 'flex-start' | 'center' | 'flex-end' = 'flex-start'): string {
  if (!precio) return `<span style="${TIT} display: inline-block; padding: 12px 34px 8px; border-radius: 999px; background: ${V.naranja}; color: #fff; font-size: ${T.p(Math.round(tam * 0.6))}px; line-height: 1;">Consultá</span>`
  const unidad = precio.unidad && precio.unidad !== 'c/u' ? `<small style="font-size: 0.42em; margin-left: 10px;">${e(precio.unidad)}</small>` : ''
  const pastilla = `<span class="una" ${aj(Math.round(tam * 0.45))} style="${TIT} display: inline-block; max-width: 100%; padding: ${Math.round(tam * 0.1)}px ${Math.round(tam * 0.3)}px ${Math.round(tam * 0.06)}px; border-radius: 999px; background: ${V.naranja}; color: #fff; font-size: ${T.p(tam)}px; line-height: 1;">${e(precio.texto)}${unidad}</span>`
  const antes = precio.antes ? `<span class="una" style="font-weight: 800; font-size: ${Math.round(T.p(tam) * 0.36)}px; color: ${V.gris};">antes <s style="text-decoration-thickness: 3px;">${e(precio.antes)}</s></span>` : ''
  // Pack, 3×2 o 2.ª unidad: la mecánica va en la pastilla y abajo, chico, cuánto sale cada uno
  const renglon = renglonDetalle(precio)
  const detalle = renglon ? `<span class="una" ${aj(18)} style="max-width: 100%; font-weight: 900; font-size: ${Math.round(T.p(tam) * 0.3)}px; color: ${V.oscuro};">${renglon}</span>` : ''
  return `<div style="display: flex; flex-direction: ${antesArriba ? 'column' : 'row'}; align-items: ${antesArriba ? alinear : 'center'}; gap: ${antesArriba ? 6 : 20}px; max-width: 100%;">${antesArriba ? antes + pastilla : pastilla + antes}</div>${detalle ? `<div style="display: flex; justify-content: ${alinear}; max-width: 100%; margin-top: 8px;">${detalle}</div>` : ''}`
}

/** Sello redondo (el descuento o el texto «Oferta»). */
export function sello(T: Tema, interior: string, lugar: string, tam: number, giro: number, color = V.naranja, clave = 'sello'): string {
  if (!T.adorno('sello')) return ''
  return `<div${el(clave)} style="position: absolute; ${lugar} width: ${tam}px; height: ${tam}px; border-radius: 50%; background: ${color}; display: grid; place-items: center; transform: rotate(${giro}deg); box-shadow: 0 0 0 10px rgba(255,255,255,0.65); z-index: 3;">
    <div style="width: ${tam - 30}px; height: ${tam - 30}px; border-radius: 50%; border: 3px dashed rgba(255,255,255,0.85); display: grid; place-items: center; text-align: center; color: #fff; padding: 10px;">${interior}</div>
  </div>`
}
const pct = (n: number) => `${Math.round(n * 10) / 10}`.replace('.', ',')
export const interiorDescuento = (n: number, tam: number) => `<div style="${TIT} font-size: ${Math.round(tam * 0.4)}px; line-height: 0.85; white-space: nowrap;">-${pct(n)}%<div style="font-size: 0.42em;">off</div></div>`
/** La mecánica en el sello («6 x / $ 12.000», «3x2», «2.ª al / 50 %»): cuanto más corta, más grande. */
export function interiorMecanica(t: string, tam: number): string {
  const r = renglones(t, 2)
  const largo = Math.max(...r.map((x) => x.length))
  const f = largo <= 3 ? 0.42 : largo <= 6 ? 0.3 : 0.22
  return `<div ${aj(20, 2)} style="${TIT} font-size: ${Math.round(tam * f)}px; line-height: 0.92; max-width: 100%; white-space: nowrap;">${r.map(e).join('<br>')}</div>`
}
export const interiorTexto = (t: string, tam: number) => `<div ${aj(20, 3)} style="${TIT} font-size: ${Math.round(tam * (renglones(t).length > 1 ? 0.2 : 0.26))}px; line-height: 0.95; max-width: 100%;">${renglones(t).map(e).join('<br>')}</div>`

function portada(ctx: ContextoPlaca, d: DatosNutriofertas, r: () => number): string {
  const T = ctx.tema
  const p = prod(ctx, d.portada.producto)
  const lineas = renglones(d.portada.titulo, 3)
  const tam = T.t(lineas.length > 2 ? 160 : 215)
  const max = Math.max(0, ...d.productos.map((x) => (x.precioFijo ? 0 : x.descuento ?? 0)))
  const interior = max > 0
    ? `<div style="${TIT} line-height: 0.85; white-space: nowrap;"><div style="font-size: 40px;">hasta</div><div style="font-size: 92px;">${pct(max)}%</div><div style="font-size: 42px;">off</div></div>`
    : interiorTexto(d.portada.sello, 230)
  const boton = d.portada.boton || T.texto('botonPortada')
  return `${ramas(1350, T, r, HOJAS)}
  ${foto(p, 'right: -150px; top: 640px; width: 620px; height: 620px;', Math.round(6 + r() * 6), 'foto-portada')}
  ${sello(T, interior, 'left: 770px; top: 230px;', 230, -12)}
  <div style="position: absolute; left: 76px; top: 290px; width: 700px;">
    <div${el('titulo')} style="${TIT} font-size: ${tam}px;">${lineas.map((x, i) => `<div class="una" ${aj(90)} data-evitar="#foto-portada" data-evitar-min="80" style="max-width: 700px;${lineas.length > 1 && i === lineas.length - 1 ? ` color: ${V.naranja};` : ''}">${e(x)}</div>`).join('')}</div>
    ${d.portada.bajada ? `<div class="una"${el('bajada')} ${aj(30)} style="${CURSIVA} margin-top: 10px; max-width: 640px; font-size: 60px; color: ${V.naranja};">${e(d.portada.bajada)}</div>` : ''}
  </div>
  ${d.portada.destacado || d.portada.texto ? `<div${el('texto')} ${aj(22, 3)} data-evitar="#foto-portada" data-evitar-min="22" style="position: absolute; left: 84px; top: 800px; width: 480px; font-size: 33px; font-weight: 700; line-height: 1.35; color: ${V.gris};">${d.portada.destacado ? `<b style="color: ${V.oscuro};">${e(d.portada.destacado)}.</b> ` : ''}${e(d.portada.texto)}</div>` : ''}
  ${boton ? `<div style="position: absolute; left: 80px; top: 975px;"><span class="una"${el('boton')} ${aj(28)} style="${TIT} display: inline-block; max-width: 560px; padding: 16px 36px 12px; border-radius: 14px; background: ${V.oscuro}; color: #fff; font-size: 46px;">${e(boton)}</span></div>` : ''}
  ${pie(ctx, 44)}`
}

/** La foto va a la derecha en la primera placa de un producto y se alterna; «derecha» lo invierte. */
const derechaNutri = (placa: number, d: DatosNutriofertas) => (placa % 2 === 0) !== (d.variante === 'derecha')

function uno(ctx: ContextoPlaca, d: DatosNutriofertas, it: ProductoNutri, placa: number, r: () => number): string {
  const T = ctx.tema
  const p = prod(ctx, it.id)
  // La foto va a la derecha en la primera y se alterna; «derecha» lo invierte
  const derecha = derechaNutri(placa, d)
  const lado = derecha ? 'left: 70px;' : 'right: 70px; text-align: right;'
  const al = derecha ? 'flex-start' : 'flex-end'
  const giro = Math.round((7 + r() * 6) * (derecha ? 1 : -1))
  const nombre = it.nombre || (p ? nombreEnPlaca(p) : 'Producto')
  const lineas = renglones(nombre, 4)
  const linea = it.linea ?? (p ? lineaPieza(p) : '')
  const frase = it.frase || p?.frase || fraseSugerida(p?.categoria)
  const precio = ctx.precio(it)
  const desc = !it.precioFijo && (it.descuento ?? 0) > 0 ? it.descuento! : 0
  const fotoLugar = p?.granel
    ? `${derecha ? 'right: -30px;' : 'left: -30px;'} top: 330px; width: 560px; height: 560px;`
    : `${derecha ? 'right: -80px;' : 'left: -80px;'} top: 300px; width: 740px; height: 740px;`
  return `${ramas(1350, T, r, HOJAS)}
  ${foto(p, fotoLugar, giro, 'foto-uno')}
  ${sello(T, precio?.sello ? interiorMecanica(precio.sello, 220) : desc ? interiorDescuento(desc, 220) : interiorTexto(T.texto('selloOferta'), 220), derecha ? 'right: 90px; top: 190px;' : 'left: 90px; top: 190px;', 220, derecha ? 10 : -10)}
  <div style="position: absolute; top: 190px; ${lado} width: 580px; display: flex; flex-direction: column; align-items: ${al};">
    <div class="una"${el('kicker')} data-texto-fijo="kicker" ${aj(28)} style="${CURSIVA} max-width: 560px; font-size: 52px; color: ${V.naranja};">${e(T.texto('kicker'))}</div>
    <div${el('nombre')} style="${TIT} margin-top: 10px; font-size: ${T.t(lineas.length > 3 ? 96 : 118)}px; display: flex; flex-direction: column; align-items: ${al};">${lineas.map((x) => `<div class="una" ${aj(48)} data-evitar="#foto-uno" data-evitar-min="44" style="max-width: 580px;">${e(x)}</div>`).join('')}</div>
    ${linea ? `<div class="una"${el('linea')} ${aj(20)} style="margin-top: 16px; max-width: 560px; font-size: 30px; font-weight: 800; letter-spacing: 2px; text-transform: uppercase; color: ${V.verde};">${e(linea)}</div>` : ''}
    ${pastillasHtml(p?.pastillas, { tam: 26, ancho: 560, alinear: derecha ? 'left' : 'right', estilo: 'margin-top: 16px;' })}
    ${frase ? `<div${el('frase')} ${aj(20, 2)} data-evitar="#foto-uno" data-evitar-min="20" style="margin-top: 12px; width: 470px; font-size: 28px; font-weight: 600; line-height: 1.3; color: ${V.gris};">${e(frase)}</div>` : ''}
  </div>
  <div${el('precio')} style="position: absolute; top: 880px; ${lado} width: 600px; display: flex; flex-direction: column; align-items: ${al}; gap: 6px;">
    <span class="una"${el('rotulo')} data-texto-fijo="rotuloPrecio" style="font-weight: 900; font-size: 26px; letter-spacing: 3px; text-transform: uppercase; color: ${V.naranja};">${e(T.texto('rotuloPrecio'))}</span>
    ${precioGrande(precio, 128, T, true, al)}
  </div>
  ${pie(ctx, 44)}`
}

function grupo(ctx: ContextoPlaca, items: ProductoNutri[], g: { titulo: string | null; linea: string | null }, r: () => number): string {
  const T = ctx.tema
  const n = items.length
  const ps = items.map((it) => prod(ctx, it.id))
  const { titulo, linea, nombres } = textosGrupo(items, ps, g)
  // El sello: el descuento si es el mismo en todos; si no, «Oferta»
  const descs = [...new Set(items.map((it) => (!it.precioFijo && (it.descuento ?? 0) > 0 ? it.descuento! : 0)))]
  // La misma mecánica en todos (por ejemplo, todos 3×2): va en el sello
  const sellos = [...new Set(items.map((it) => ctx.precio(it)?.sello ?? ''))]
  const selloComun = sellos.length === 1 && sellos[0] ? sellos[0] : null
  const ancho = n === 2 ? 440 : 330
  // Con cualidades elegidas va la primera de cada producto abajo del nombre: las fotos se achican lo que ocupa
  const conPastillas = ps.some((p) => p?.pastillas?.length)
  const alto = (n === 2 ? 430 : 380) - (conPastillas ? 50 : 0)
  return `${ramas(1350, T, r, HOJAS)}
  <div class="una"${el('kicker')} data-texto-fijo="kicker" style="position: absolute; left: 80px; top: 160px; ${CURSIVA} font-size: 52px; color: ${V.naranja};">${e(T.texto('kicker'))}</div>
  <div style="position: absolute; left: 80px; top: 235px; width: 720px;">${lineasTitulo(titulo, T.t(124), 60, 720)}</div>
  ${sello(T, selloComun ? interiorMecanica(selloComun, 200) : descs.length === 1 && descs[0] && !items.some((it) => it.oferta) ? interiorDescuento(descs[0], 200) : interiorTexto(T.texto('selloOferta'), 200), 'right: 70px; top: 170px;', 200, 8, V.oscuro)}
  ${linea ? `<div class="una"${el('linea')} ${aj(20)} style="position: absolute; left: 80px; right: 80px; top: 485px; font-size: 30px; font-weight: 800; letter-spacing: 2px; text-transform: uppercase; color: ${V.verde};">${e(linea)}</div>` : ''}
  <div style="position: absolute; left: 40px; right: 40px; top: 540px; display: flex; justify-content: ${n === 2 ? 'center' : 'space-between'}; gap: 40px; align-items: flex-start;">
    ${items.map((it, i) => `<div${el(`producto-${i + 1}`)} style="width: ${ancho}px; display: flex; flex-direction: column; align-items: center; text-align: center;${i === 1 ? ' margin-top: 30px;' : ''}">
      <div style="position: relative; width: ${ancho + 10}px; height: ${alto}px;">${foto(ps[i], 'left: 0; top: 0; width: 100%; height: 100%;', [-6, 4, -3][i] ?? 0, '', `foto-${i + 1}`)}</div>
      <div${el(`nombre-${i + 1}`)} ${aj(22, 2)} style="width: 100%; margin-top: 6px; font-weight: 900; font-size: ${n === 2 ? 40 : 34}px; line-height: 1.05; min-height: 72px;">${e(renglones(nombres[i], 2).join(' '))}</div>
      ${conPastillas ? `<div style="height: 40px; margin-top: 8px;">${pastillasHtml(ps[i]?.pastillas, { tam: 22, max: 1, ancho, alinear: 'center', clave: `pastillas-${i + 1}` })}</div>` : ''}
      <div${el(`precio-${i + 1}`)} style="margin-top: 10px; max-width: 100%;">${precioGrande(ctx.precio(it), n === 2 ? 72 : 60, T, true, 'center')}</div>
    </div>`).join('')}
  </div>
  ${pie(ctx, 44)}`
}

export function nutriHojas(ctx: ContextoPlaca): string {
  const d = ctx.datos as DatosNutriofertas
  const r = azar(ctx.semilla + ctx.indice * 31)
  let cuerpo: string
  let espejo = false
  if (ctx.placa.clave === 'portada') cuerpo = portada(ctx, d, r)
  else if (ctx.placa.clave === 'cierre') cuerpo = cierre(ctx, d, r, HOJAS)
  else {
    const placa = Number(ctx.placa.clave.split('-')[1])
    const { desde, cuantos } = tandas(repartoNutri(d.productos.length))[placa] ?? { desde: 0, cuantos: 1 }
    cuerpo = cuantos > 1
      ? grupo(ctx, d.productos.slice(desde, desde + cuantos), d.grupos[placa] ?? { titulo: null, linea: null }, r)
      : uno(ctx, d, d.productos[desde], placa, r)
    // Con la foto a la izquierda, lo movido a mano en el diseño va en espejo
    if (cuantos === 1 && !derechaNutri(placa, d)) espejo = true
  }
  return `${cabeza(1350, ctx.tema, FONDO)}<div class="placa"${espejo ? ' data-espejo' : ''}>${cuerpo}</div>${final}`
}
