// Recetas con la forma «papel» (desde el 04/12/2026 es la de entrada: Hojas y Lanzamiento son los principales).
// Mismo contenido que Recetas (portada, ingredientes, preparación, ¿por qué te hace bien? y cierre) dibujado como
// Lanzamiento: papel crema con acuarelas, ramita de olivo que sigue de placa en placa, Fraunces, fotos en formas
// orgánicas y etiquetas tipo cinta. Colores de los diseños aprobados: el diseño elegido los cambia al final.

import { ajustar as aj, escaparHtml as e } from '@/lib/piezas/html'
import { fraseSugerida, nombreCorto, renglones, textoIngrediente } from './textos'
import { claveBase, MAX, numeroTanda, repartoParejo, tandas, type DatosRecetas } from './tipos'
import { el } from '@/lib/disenos/libre-reglas'
import { azar, cabeza, cierreLanzamiento, conCortes, foto, FORMAS, FRAUNCES, logo, pie, prod, SOMBRA, titulo, V, type ContextoPlaca, type ProductoPieza } from './plantillas'

const FONDO = "background-color: #F6EFDF; background-image: url('/piezas/papel.svg');"
// Función (no constante): este archivo y plantillas.ts se importan entre sí
const colorDe = (i: number) => [V.naranja, V.verde, V.oscuro, V.verde, V.naranja][i % 5]

/** Foto en forma orgánica, con marco opcional (adorno «marcos»). */
function fotoOrganica(p: ProductoPieza | undefined, lugar: string, tam: number, forma: number, marco: string | null, clave = 'foto'): string {
  return `<div${el(clave)} style="position: absolute; ${lugar} width: ${tam}px; height: ${tam}px;">
    ${marco ? `<div style="position: absolute; inset: -14px; ${marco} border-radius: ${FORMAS[(forma + 1) % 3]};"></div>` : ''}
    <div style="position: absolute; inset: 0; border-radius: ${FORMAS[forma % 3]}; overflow: hidden; background: #fff; ${SOMBRA}">${foto(p, tam, { zoom: 1.25, margen: `${Math.round(tam * 0.08)}px` })}</div>
  </div>`
}

/** Etiqueta tipo cinta pegada (washi), en cursiva. */
const cinta = (t: string, color: string, lugar: string, giro: number, tam = 34, max = 360, clave = 'cinta') =>
  t ? `<div class="una"${el(clave)} ${aj(20)} style="position: absolute; ${lugar} max-width: ${max}px; padding: 8px 24px; background: ${color}; color: #fff; ${FRAUNCES} font-style: italic; font-weight: 800; font-size: ${tam}px; transform: rotate(${giro}deg); box-shadow: 0 4px 10px rgba(90,60,20,0.15); z-index: 2;">${e(t)}</div>` : ''

/** Sello orgánico con borde punteado (como los de «¿Por qué Sabor y Aroma?» de Lanzamiento). */
const sello = (t: string, color: string, lugar: string, giro: number, tam = 220) =>
  t ? `<div${el('sello')} style="position: absolute; ${lugar} width: ${tam}px; height: ${tam}px; border-radius: 52% 48% 50% 50% / 49% 52% 48% 51%; background: ${color}; display: flex; align-items: center; justify-content: center; transform: rotate(${giro}deg); box-shadow: 0 12px 24px rgba(90,60,20,0.20);">
    <div style="width: ${tam - 38}px; height: ${tam - 38}px; border-radius: 50%; border: 3px dashed rgba(255,255,255,0.8); display: flex; align-items: center; justify-content: center; text-align: center; padding: 16px;"><div ${aj(22, 3)} style="max-width: 100%; ${FRAUNCES} font-weight: 900; font-size: ${renglones(t).some((x) => x.length > 9) ? 34 : 42}px; line-height: 1.04; color: #fff;">${conCortes(t)}</div></div>
  </div>` : ''

const h2 = (ctx: ContextoPlaca, t: string, top: number, ancho = 920, tam = 104) =>
  `<h2 class="una"${el('titulo')} ${aj(56)} style="position: absolute; left: 80px; top: ${top}px; margin: 0; width: ${ancho}px; ${FRAUNCES} font-weight: 900; font-size: ${ctx.tema.t(tam)}px; line-height: 1.0; letter-spacing: -1.5px; color: ${V.oscuro};">${titulo(t, V.verde)}</h2>`

function portada(ctx: ContextoPlaca, d: DatosRecetas, r: () => number): string {
  const T = ctx.tema
  const marcos = T.adorno('marcos')
  const p = prod(ctx, d.portada.producto)
  // La foto chica: el primer ingrediente que no sea el de la portada
  const otro = d.ingredientes.items.map((x) => prod(ctx, x.id)).find((x) => x && x.id !== p?.id)
  return `${logo('left: 80px; top: 64px; width: 150px; height: 128px;')}
  <div${el('kicker')} data-texto-fijo="kicker" style="position: absolute; left: 80px; top: 238px; display: flex; align-items: center; gap: 14px; transform: rotate(-3deg); transform-origin: left center;">
    <span class="una" ${aj(26)} style="max-width: 620px; ${FRAUNCES} font-style: italic; font-weight: 800; font-size: 46px; color: ${V.naranja};">${e(T.texto('kicker'))}</span>
    <svg aria-hidden="true" width="120" height="30" viewBox="0 0 120 30"><path d="M3 18 C 25 6, 45 26, 65 14 S 100 6, 117 16" fill="none" stroke="${V.naranja}" stroke-width="4" stroke-linecap="round"/></svg>
  </div>
  <h1 class="una"${el('titulo')} ${aj(60)} style="position: absolute; left: 80px; top: 300px; margin: 0; width: 920px; ${FRAUNCES} font-weight: 900; font-size: ${T.t(renglones(d.portada.titulo).length > 2 ? 96 : 118)}px; line-height: 0.98; letter-spacing: -2px; color: ${V.oscuro};">${titulo(d.portada.titulo, V.verde)}</h1>
  ${d.portada.bajada ? `<div class="una"${el('bajada')} ${aj(18)} style="position: absolute; left: 84px; top: 560px; max-width: 440px; font-size: 28px; font-weight: 800; letter-spacing: 4px; text-transform: uppercase; color: ${V.gris};">${e(d.portada.bajada)}</div>` : ''}
  ${d.portada.texto ? `<div${el('texto')} ${aj(22, 4)} style="position: absolute; left: 84px; top: 615px; width: 440px; font-size: 32px; font-weight: 700; line-height: 1.35; color: ${V.gris};">${e(d.portada.texto)}</div>` : ''}
  ${d.portada.boton ? `<div style="position: absolute; left: 80px; top: 810px;"><div class="una"${el('boton')} ${aj(26)} style="display: inline-block; max-width: 440px; padding: 20px 40px; border-radius: 999px; background: ${V.naranja}; color: #fff; font-size: 44px; font-weight: 900; box-shadow: 0 12px 26px rgba(90,55,10,0.25);">${e(d.portada.boton)}</div></div>` : ''}
  ${fotoOrganica(p, 'left: 555px; top: 580px;', 450, 0, marcos ? `border: 3px solid ${V.oscuro}; transform: rotate(${10 + r() * 4}deg);` : null, 'foto-1')}
  ${cinta(d.portada.destacado, V.verde, 'left: 630px; top: 548px;', -5, 38, 360, 'destacado')}
  ${otro ? fotoOrganica(otro, 'left: 150px; top: 960px;', 240, 1, marcos ? `border: 3px dashed ${V.verde}; transform: rotate(${-12 + r() * 4}deg);` : null, 'foto-2') : ''}
  ${otro ? cinta(d.portada.sello, V.naranja, 'left: 300px; top: 940px;', 6, 32, 280, 'sello') : ''}
  <div${el('pie')} data-texto-fijo="pieCorto" style="position: absolute; left: 450px; top: 1120px; display: flex; align-items: center; gap: 10px; ${FRAUNCES} font-style: italic; font-weight: 600; font-size: 38px; color: ${V.oscuro};">
    <span class="una" ${aj(24)} style="max-width: 460px;">${e(T.texto('pieCorto'))}</span>
    <svg aria-hidden="true" width="90" height="40" viewBox="0 0 90 40"><path d="M4 26 C 28 8, 54 34, 80 16" fill="none" stroke="${V.oscuro}" stroke-width="3.5" stroke-linecap="round"/><path d="M66 10 L82 15 L72 29" fill="none" stroke="${V.oscuro}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
  </div>`
}

function ingredientes(ctx: ContextoPlaca, d: DatosRecetas, r: () => number): string {
  // Con más de 5 van en varias placas parejas, con el mismo título
  const reparto = tandas(repartoParejo(d.ingredientes.items.length, MAX.ingredientesPorPlaca))
  const { desde, cuantos } = reparto[Math.min(numeroTanda(ctx.placa.clave), reparto.length - 1)]
  const items = d.ingredientes.items.slice(desde, desde + cuantos)
  // Dos columnas en zigzag que llenan la placa hasta la ramita (más grandes cuantos menos son)
  const filas = Math.ceil(items.length / 2)
  const arriba = 420
  const paso = Math.min(340, Math.floor((1130 - arriba) / filas))
  const tam = filas === 1 ? 280 : filas === 2 ? 240 : 200
  return `${h2(ctx, d.ingredientes.titulo, 80, 700)}
  ${d.ingredientes.bajada ? `<div class="una"${el('bajada')} ${aj(24)} style="position: absolute; left: 84px; top: ${renglones(d.ingredientes.titulo).length > 1 ? 310 : 210}px; max-width: 640px; ${FRAUNCES} font-style: italic; font-weight: 600; font-size: 38px; color: ${V.gris};">${e(d.ingredientes.bajada)}</div>` : ''}
  ${sello(d.ingredientes.sello, V.verde, 'left: 790px; top: 80px;', Math.round(4 + r() * 6), 210)}
  ${items.map((it, i) => {
    const p = prod(ctx, it.id)
    const col = i % 2
    const l = col ? 560 : 90
    const t = arriba + Math.floor(i / 2) * paso + (col ? Math.round(paso * 0.22) : 0)
    return `${fotoOrganica(p, `left: ${l}px; top: ${t}px;`, tam, i, null, `foto-${i + 1}`)}
    ${cinta(it.cantidad, colorDe(i), `left: ${l + Math.round(tam * 0.55)}px; top: ${t - 16}px;`, i % 2 ? 5 : -5, 32, 250, `cantidad-${i + 1}`)}
    <div${el(`ingrediente-${i + 1}`)} ${aj(22, 4)} style="position: absolute; left: ${l + tam + 20}px; top: ${t + Math.round(tam * 0.28)}px; width: ${Math.max(200, (col ? 1040 : 550) - (l + tam + 20))}px; font-size: 34px; font-weight: 800; line-height: 1.18; color: ${V.oscuro};">${e(it.texto || (p ? textoIngrediente(p) : ''))}</div>`
  }).join('')}`
}

function preparacion(ctx: ContextoPlaca, d: DatosRecetas, r: () => number): string {
  const T = ctx.tema
  const pasos = d.preparacion.pasos.filter((x) => x.trim()).length ? d.preparacion.pasos.filter((x) => x.trim()) : ['Escribí el primer paso', 'Escribí el segundo paso']
  const n = pasos.length
  const blob = n > 3 ? 120 : 150
  const gap = n > 3 ? 40 : 64
  return `${fotoOrganica(prod(ctx, d.preparacion.foto), 'left: 780px; top: 70px;', 230, 0, T.adorno('marcos') ? `border: 3px dashed ${V.naranja}; transform: rotate(${12 + r() * 4}deg);` : null)}
  ${h2(ctx, d.preparacion.titulo, 80, 680, 100)}
  <div class="una"${el('bajada')} style="position: absolute; left: 84px; top: ${renglones(d.preparacion.titulo).length > 1 ? 300 : 200}px; ${FRAUNCES} font-style: italic; font-weight: 800; font-size: 40px; color: ${V.naranja};">En ${n} ${n === 1 ? 'paso' : 'pasos'}</div>
  <svg aria-hidden="true"${el('dibujo')} width="40" height="560" viewBox="0 0 40 560" style="position: absolute; left: ${80 + blob / 2 - 20}px; top: 420px;"><path d="M20 0 C 2 90, 38 190, 20 280 S 2 470, 20 560" fill="none" stroke="${V.oscuro}" stroke-width="3.5" stroke-dasharray="2 14" stroke-linecap="round"/></svg>
  <div${el('lista')} style="position: absolute; left: 80px; top: 380px; width: 920px; height: 700px; display: flex; flex-direction: column; justify-content: center; gap: ${gap}px;">
    ${pasos.map((t, i) => {
      const [cabeza1, ...resto] = t.split(/(?<=^\S+)\s/)
      return `<div${el(`paso-${i + 1}`)} style="display: flex; align-items: center; gap: 36px;">
      <div style="flex-shrink: 0; width: ${blob}px; height: ${blob}px; border-radius: ${FORMAS[i % 3]}; background: ${colorDe(i)}; display: flex; align-items: center; justify-content: center; box-shadow: 0 10px 20px rgba(90,60,20,0.18); ${FRAUNCES} font-weight: 900; font-size: ${Math.round(blob * 0.56)}px; color: #fff;">${i + 1}</div>
      <div ${aj(22, n > 3 ? 3 : 4)} style="width: ${920 - blob - 36}px; font-size: 36px; font-weight: 700; line-height: 1.3; color: ${V.gris};"><span style="${FRAUNCES} font-weight: 800; color: ${V.oscuro};">${e(cabeza1)}</span> ${e(resto.join(' '))}</div>
    </div>`
    }).join('')}
  </div>
  <p class="una"${el('pie')} data-texto-fijo="pieRecetas" ${aj(24)} style="position: absolute; left: 80px; top: 1125px; margin: 0; width: 920px; text-align: center; ${FRAUNCES} font-style: italic; font-weight: 600; font-size: 36px; color: ${V.oscuro};">${e(T.texto('pieRecetas'))}</p>`
}

function porQue(ctx: ContextoPlaca, d: DatosRecetas, r: () => number): string {
  const items = d.porQue.items.slice(0, 4)
  return `${h2(ctx, d.porQue.titulo, 80, 700, 96)}
  ${sello(d.porQue.sello, V.naranja, 'left: 800px; top: 90px;', Math.round(-3 - r() * 6), 200)}
  <div${el('lista')} style="position: absolute; left: 70px; top: 420px; width: 940px; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 30px;">
    ${items.map((it, i) => {
      const p = prod(ctx, it.id)
      return `<div${el(`item-${i + 1}`)} style="position: relative; padding: 30px; border-radius: ${['42px 56px 38px 60px / 50px 40px 58px 44px', '56px 42px 60px 38px / 40px 50px 44px 58px'][i % 2]}; background: #FFFBF2; border: 3px dashed #c9b48e; display: flex; flex-direction: column; gap: 14px; height: ${items.length > 2 ? 330 : 420}px; overflow: hidden;">
      <div style="display: flex; align-items: center; gap: 20px;">
        <div style="flex: none; width: 120px; height: 120px; border-radius: ${FORMAS[i % 3]}; overflow: hidden; background: #fff; ${SOMBRA}">${foto(p, 120, { zoom: 1.25, margen: '12px' })}</div>
        <div ${aj(26, 2, false, [3, 22])} style="min-width: 0; ${FRAUNCES} font-style: italic; font-weight: 800; font-size: 42px; line-height: 1.05; color: ${V.verde};">${e(it.nombre || (p ? nombreCorto(p) : 'Ingrediente'))}</div>
      </div>
      <div ${aj(18, 4, true)} style="font-size: 28px; font-weight: 600; line-height: 1.35; color: ${V.gris};">${e(it.texto || p?.frase || fraseSugerida(p?.categoria))}</div>
    </div>`
    }).join('')}
  </div>`
}

export function recetasPapel(ctx: ContextoPlaca): string {
  const d = ctx.datos as DatosRecetas
  const r = azar(ctx.semilla + ctx.indice * 17)
  const T = ctx.tema
  // La ramita panorámica (5 placas de ancho) sigue de una placa a la otra
  const deco = !T.adorno('ramita') ? '' : `<img${el('ramita')} src="/piezas/deco-lanzamiento.svg" alt="" aria-hidden="true" style="position: absolute; left: ${-1080 * Math.min(ctx.indice, 4)}px; top: 0; width: 5400px; height: 1350px; max-width: none;">`
  let cuerpo: string
  switch (claveBase(ctx.placa.clave)) {
    case 'portada': cuerpo = portada(ctx, d, r); break
    case 'ingredientes': cuerpo = ingredientes(ctx, d, r); break
    case 'preparacion': cuerpo = preparacion(ctx, d, r); break
    case 'porQue': cuerpo = porQue(ctx, d, r); break
    default: cuerpo = cierreLanzamiento(ctx, d.cierre.titulo, d.cierre.bajada)
  }
  return `${cabeza(FONDO, T)}<div class="placa">${deco}${cuerpo}</div>${pie}`
}
