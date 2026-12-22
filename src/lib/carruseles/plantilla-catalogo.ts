// «Catálogo de marca» (15/12/2026, borrador aprobado por Lucas: «sin el fondo blanco»). Papel crema, títulos de categoría
// en la letra angosta, fotos fundidas con el papel (sin tarjeta blanca, con una sombra de piso) y nombres sin precio.
// Placas: portada (dos modelos: «Somos distribuidores de» y «Encontrá toda la línea»), una por tanda de cada categoría,
// cierre con dos tarjetas (comprá online con QR · mayoristas por WhatsApp) y la imagen sola (hasta 6 productos).
// Feed 1080×1350 e historia propia 1080×1920 (sin la envoltura). Colores de los diseños aprobados: el diseño elegido
// los cambia al final (aplicarTema).

import { ajustar as aj, escaparHtml as e } from '@/lib/piezas/html'
import { partirEnlace } from '@/lib/piezas/enlace'
import { el } from '@/lib/disenos/libre-reglas'
import { separarMedida } from '@/lib/promos/calculo'
import { cabeza, pie, prod, V, webResaltada, type ContextoPlaca, type ProductoPieza } from './plantillas'
import { comoOracion, renglones, sinMarca } from './textos'
import { chipsPortada, grillaCatalogo, MODELOS, nombreDeMarca, placasCatalogo } from './catalogo'
import { placasDe, type DatosCatalogo } from './tipos'
import { pastillasHtml } from '@/lib/piezas/pastillas'

export type AltoCatalogo = 1350 | 1920
export type MarcaPieza = { id: number; nombre: string; logo: string | null }

const C = { ...V, crema: '#F6EFDF', panel: '#FBF5E6', letraClara: '#FAF3E3' }
const FONDO_PAPEL = "background-color: #F6EFDF; background-image: url('/piezas/papel.svg'); background-size: cover;"
const FR = "font-family: Fraunces, Georgia, serif;"
const TIT = 'font-family: Titulos, Georgia, sans-serif; font-weight: 800; letter-spacing: 0.5px;'

const estilos = `<style>
@font-face { font-family: Fraunces; src: url('/fuentes/fraunces-latin.woff2') format('woff2'); font-weight: 100 900; font-style: normal; }
@font-face { font-family: Fraunces; src: url('/fuentes/fraunces-latin-italica.woff2') format('woff2'); font-weight: 100 900; font-style: italic; }
.abs { position: absolute; }
.chip { display: inline-block; border: 3px solid ${C.letraClara}; color: ${C.letraClara}; border-radius: 999px; padding: 6px 22px; font-weight: 900; font-size: 26px; margin: 5px; white-space: nowrap; }
.prod { position: absolute; display: flex; flex-direction: column; align-items: center; }
.prod .caja { position: relative; display: flex; align-items: center; justify-content: center; overflow: hidden; }
.prod .caja img { object-fit: contain; mix-blend-mode: multiply; transform: scale(1.12); display: block; }
.piso { position: absolute; left: 18%; right: 18%; height: 26px; border-radius: 50%; background: radial-gradient(closest-side, rgba(11,59,46,0.22), transparent); }
.nom { font-weight: 900; line-height: 1.08; text-align: center; padding: 0 16px; color: ${C.oscuro}; }
.med { font-weight: 800; color: ${C.verde}; margin-top: 6px; }
.pastilla-web { background: ${C.crema}; color: ${C.oscuro}; border-radius: 999px; padding: 14px 30px; font-size: 30px; font-weight: 1000; white-space: nowrap; }
</style>`

const conEstilos = (html: string) => html.replace('</style></head>', `</style>${estilos}</head>`)
const marcaDe = (ctx: ContextoPlaca) => ctx.marca ?? null
/** El nombre de la marca como sale en las placas: el que escribió Lucas o el del ERP escrito lindo. */
export const nombreMarcaPieza = (d: DatosCatalogo, m: MarcaPieza | null) => d.nombreMarca?.trim() || nombreDeMarca(m?.nombre ?? null)
const conMarca = (t: string, marca: string) => t.split('{marca}').join(marca)

/** El logo de la marca (sin tarjeta, fundido con el papel) o, si no tiene, su nombre en letras grandes. */
function logoMarca(ctx: ContextoPlaca, w: number, h: number, o: { tarjeta?: boolean; colorNombre?: string; clave?: string; arribaDerecha?: boolean } = {}): string {
  const m = marcaDe(ctx)
  const nombre = nombreMarcaPieza(ctx.datos as DatosCatalogo, m)
  const interior = m?.logo
    ? `<img src="${e(m.logo)}" alt="${e(nombre)}" style="max-width: 100%; max-height: 100%; object-fit: contain; mix-blend-mode: multiply; display: block;">`
    : `<div class="una" ${aj(18)} style="${TIT} text-transform: uppercase; font-size: ${Math.round(h * 0.42)}px; line-height: 1; color: ${o.colorNombre ?? C.oscuro}; max-width: ${w}px;">${e(nombre)}</div>`
  // Arriba a la derecha (cabecera de las placas de productos): un logo apaisado queda a la altura del título y pegado al margen
  const lugar = o.arribaDerecha ? 'align-items: flex-start; justify-content: flex-end;' : 'align-items: center; justify-content: center;'
  return `<div${o.clave ? el(o.clave) : ''} style="width: ${w}px; height: ${h}px; display: flex; ${lugar} ${o.tarjeta ? `background: ${C.panel}; border-radius: 22px; padding: ${Math.round(h * 0.12)}px ${Math.round(h * 0.16)}px;` : ''}">${interior}</div>`
}

const rama = (estilo: string, clave = 'ramas') => `<img class="abs"${el(clave)} src="/piezas/adornos/rama-hojas.svg" alt="" aria-hidden="true" style="${estilo}">`
const olivo = (estilo: string, clave = 'ramita') => `<img class="abs"${el(clave)} src="/piezas/adornos/ramita-olivo.svg" alt="" aria-hidden="true" style="${estilo}">`

/** Nombre sin marca ni medida (o el que escribió Lucas) y la medida aparte («60 g»; a granel, «A granel»). */
export function nombreYMedida(p: ProductoPieza | undefined, propio: string | null): { nombre: string; medida: string } {
  if (!p) return { nombre: propio || 'Elegí un producto', medida: '' }
  const s = separarMedida(p.nombre)
  // «… Cachafaz x225» (sin unidad): la medida va aparte, como viene
  const suelta = s.tam ? null : /\s+(x\s?\d+)\s*$/i.exec(s.nombre)
  const base = suelta ? s.nombre.slice(0, suelta.index) : s.nombre
  const medida = p.granel ? 'A granel' : (s.tam?.replace(/^x\s*/i, '') ?? suelta?.[1].replace(/\s+/g, '') ?? '')
  // «%63 cacao» → «63% cacao» (así viene en el ERP)
  const nombre = comoOracion(sinMarca(base, p.marca)).replace(/%\s?(\d+)/g, '$1%')
  return { nombre: propio?.trim() || nombre, medida }
}

// ---------------------------------------------------------------------------
// La grilla que se adapta: 1–2 y 3 en fila, 4 en 2×2, 5–6 en 3×2; la fila incompleta va centrada
// ---------------------------------------------------------------------------
function grilla(ctx: ContextoPlaca, ids: number[], top: number, abajo: number, alto: AltoCatalogo): string {
  const d = ctx.datos as DatosCatalogo
  const [cols, filas] = grillaCatalogo(ids.length)
  const gap = 26
  const lado = 56
  const w = (1080 - lado * 2 - gap * (cols - 1)) / cols
  const libre = alto - top - abajo
  const h = Math.min((libre - gap * (filas - 1)) / filas, w * 1.5)
  const y0 = top + (libre - (h * filas + gap * (filas - 1))) / 2
  const fs = cols === 3 ? 31 : 38
  // Con cualidades elegidas va la primera de cada producto abajo del nombre: las fotos de la placa se achican parejo
  const tamPas = cols === 3 ? 20 : 24
  const conPastillas = ids.some((id) => prod(ctx, id)?.pastillas?.length)
  return ids.map((id, i) => {
    const c = i % cols
    const f = Math.floor(i / cols)
    const enFila = Math.min(cols, ids.length - f * cols)
    const corrido = ((cols - enFila) * (w + gap)) / 2
    const p = prod(ctx, id)
    const it = d.productos.find((x) => x.id === id)
    const { nombre, medida } = nombreYMedida(p, it?.nombre ?? null)
    const fotoAlto = Math.max(120, h - (fs * 2.3 + (medida ? fs * 0.78 + 14 : 0) + 30 + (conPastillas ? tamPas * 1.8 + 12 : 0)))
    const fotoAncho = Math.min(w - 20, fotoAlto * 1.15)
    const foto = p?.foto
      ? `<img id="foto-${i}" src="${e(p.foto)}" alt="" style="width: ${fotoAncho}px; height: ${fotoAlto}px;">`
      : `<div class="falta" style="width: ${fotoAncho}px; height: ${fotoAlto}px;">${p ? 'Sin foto' : 'Elegí un producto'}</div>`
    return `<div class="prod"${el(`producto-${i + 1}`)} style="left: ${lado + c * (w + gap) + corrido}px; top: ${y0 + f * (h + gap)}px; width: ${w}px; height: ${h}px; padding-top: 12px;">
      <div class="piso" style="top: ${12 + fotoAlto - 22}px;"></div>
      <div class="caja" style="width: ${w - 20}px; height: ${fotoAlto}px;">${foto}</div>
      <div class="nom" ${aj(20, 3)} style="font-size: ${fs}px; max-width: ${w}px; max-height: ${Math.round(fs * 1.08 * 3 + 4)}px;">${e(nombre)}</div>
      ${medida ? `<div class="med una" ${aj(18)} style="font-size: ${Math.round(fs * 0.78)}px; max-width: ${w}px;">${e(medida)}</div>` : ''}
      ${pastillasHtml(p?.pastillas, { tam: tamPas, max: 1, ancho: w, alinear: 'center', estilo: 'margin-top: 10px;', clave: `pastillas-${i + 1}` })}
    </div>`
  }).join('')
}

/** La franja oscura de abajo: la tienda (o el link) en pastilla y a la derecha un texto. */
function franja(ctx: ContextoPlaca, derecha: string, alto = 118): string {
  const k = ctx.contacto
  const web = webResaltada(k.web, C.naranja)
  return `<div class="abs"${el('pie')} style="left: 0; right: 0; bottom: 0; height: ${alto}px; background: ${C.oscuro}; display: flex; align-items: center; justify-content: space-between; gap: 24px; padding: 0 56px; color: ${C.letraClara}; font-weight: 900; font-size: 28px;">
    <span class="pastilla-web una"${el('tienda')} ${aj(20)} style="max-width: 640px;">${web}</span>${derecha}</div>`
}

const ramasAbajo = (ctx: ContextoPlaca, alto: AltoCatalogo) => (!ctx.tema.adorno('ramas') ? '' : `${rama(`right: -220px; bottom: ${alto === 1920 ? 160 : 100}px; width: 480px; opacity: 0.25; transform: scaleX(-1) rotate(-30deg);`, 'ramas-1')}
  ${rama(`left: -200px; bottom: ${alto === 1920 ? 160 : 90}px; width: 480px; opacity: 0.25; transform: rotate(-30deg);`, 'ramas-2')}`)

const subrayado = `<div${el('subrayado')} style="width: 140px; height: 8px; border-radius: 4px; background: ${C.naranja}; margin-top: 16px;"></div>`

// ---------------------------------------------------------------------------
// Portada
// ---------------------------------------------------------------------------
function portada(ctx: ContextoPlaca, alto: AltoCatalogo): string {
  const d = ctx.datos as DatosCatalogo
  const T = ctx.tema
  const L = alto === 1920
  const marca = nombreMarcaPieza(d, marcaDe(ctx))
  const modelo = MODELOS[d.portada.modelo]
  const kicker = conMarca(d.portada.kicker?.trim() || modelo.kicker, marca)
  const r = renglones(conMarca(d.portada.titulo?.trim() || modelo.titulo, marca), 3)
  const banda = r.map((x, i) => (i === r.length - 1 && r.length > 1 ? `<span style="color: ${C.naranja};">${e(x)}</span>` : e(x))).join(' ')
  const n = d.productos.filter((p) => p.id != null).length
  const chips = d.portada.chips ? chipsPortada(d.productos, d.titulos) : []
  const verChips = (chips.length > 6 ? [...chips.slice(0, 5), `y ${chips.length - 5} más`] : chips).map((c) => c.charAt(0) + c.slice(1).toLowerCase())
  const tarjetaTop = L ? 430 : 290
  const tam = L ? 640 : 520
  const yb = L ? 1180 : 840
  const olivos = !T.adorno('olivo') ? '' : `${olivo(`left: ${540 - tam / 2 - 260}px; top: ${tarjetaTop + tam * 0.35}px; width: 360px; transform: rotate(-24deg);`, 'ramita-1')}
  ${olivo(`left: ${540 + tam / 2 - 100}px; top: ${tarjetaTop + tam * 0.35}px; width: 360px; transform: scaleX(-1) rotate(-24deg);`, 'ramita-2')}`
  return `<img class="abs"${el('logo')} src="/marca/horizontal-verde.svg" alt="Sabor y Aroma" style="left: 50%; transform: translateX(-50%); top: ${L ? 90 : 56}px; width: ${L ? 330 : 280}px;">
  <div class="abs una"${el('kicker')} ${aj(36)} data-cursiva style="left: 60px; right: 60px; top: ${L ? 270 : 170}px; text-align: center; ${FR} font-style: italic; font-weight: 800; font-size: ${T.t(L ? 84 : 72)}px; color: ${C.verde};">${e(kicker)}</div>
  <svg class="abs"${el('ondas')} aria-hidden="true" viewBox="0 0 1080 200" preserveAspectRatio="none" style="left: 0; top: ${yb - 120}px; width: 1080px; height: 200px;"><path d="M0 120 C 260 20 520 200 780 90 C 900 40 1000 60 1080 90 L1080 200 L0 200Z" fill="${C.oscuro}"/></svg>
  <div class="abs"${el('fondo')} style="left: 0; right: 0; top: ${yb + 60}px; bottom: 0; background: ${C.oscuro};"></div>
  ${olivos}
  <div class="abs"${el('logo-marca')} style="left: ${540 - tam / 2}px; top: ${tarjetaTop}px;">${logoMarca(ctx, tam, Math.round(tam * 0.78))}</div>
  <div class="abs" style="left: 40px; right: 40px; top: ${yb + (L ? 100 : 66)}px; text-align: center; color: ${C.letraClara};">
    <div class="titulo"${el('titulo')} ${aj(56, 2)} style="${TIT} font-size: ${T.t(L ? 120 : 100)}px; line-height: 1; max-width: 1000px; margin: 0 auto;">${banda}</div>
    <div${el('cantidad')} style="margin-top: 20px;"><span class="pastilla-web" style="background: ${C.naranja}; color: #fff;">${n === 1 ? '1 producto' : `${n} productos`}</span></div>
    ${verChips.length ? `<div${el('categorias')} style="margin-top: ${L ? 50 : 16}px; max-height: ${L ? 200 : 112}px; overflow: hidden;">${verChips.map((c) => `<span class="chip">${e(c)}</span>`).join('')}</div>` : ''}
  </div>
  <div class="abs"${el('pie')} style="left: 40px; right: 40px; bottom: ${L ? 70 : 30}px; text-align: center; color: ${C.letraClara}; font-weight: 900;">
    <div class="una"${el('publico')} data-texto-fijo="publico" ${aj(20)} style="font-size: ${L ? 34 : 28}px;">${e(T.texto('publico'))}</div>
    <div class="una"${el('contacto')} ${aj(20)} style="margin-top: ${L ? 14 : 6}px; font-size: ${L ? 30 : 26}px; opacity: 0.85;">${e(ctx.contacto.web)} · WhatsApp ${e(ctx.contacto.whatsapp)}</div>
  </div>`
}

// ---------------------------------------------------------------------------
// Placa de productos de una categoría
// ---------------------------------------------------------------------------
function productos(ctx: ContextoPlaca, alto: AltoCatalogo): string {
  const d = ctx.datos as DatosCatalogo
  const T = ctx.tema
  const L = alto === 1920
  const k = Number(ctx.placa.clave.split('-')[1])
  const placa = placasCatalogo(d.productos, d.titulos)[k]
  if (!placa) return ''
  const total = placasDe('catalogo', d).length
  const sigue = placa.parte > 1 ? ` <span style="font-size: 0.45em; color: ${C.oliva};">(sigue)</span>` : ''
  // Desde el 22/12/2026 (Lucas): sin la línea «Catálogo {marca}» arriba (el logo ya dice la marca), el logo más grande
  // (300 × 200) y el número de placa al lado del subrayado; lo que queda libre es para los productos.
  const numero = total > 1 ? `<div${el('numero')} style="${TIT} font-size: 28px; line-height: 1; color: ${C.verde};">${ctx.indice + 1}/${total}</div>` : ''
  return `${ramasAbajo(ctx, alto)}
  <div class="abs"${el('cabeza')} style="left: 56px; top: ${L ? 170 : 64}px; width: 640px;">
    <div class="titulo"${el('titulo')} ${aj(48, 2)} style="${TIT} font-size: ${T.t(L ? 112 : 92)}px; line-height: 0.95; max-width: 640px; color: ${C.oscuro};">${e(placa.titulo)}${sigue}</div>
    <div style="display: flex; align-items: center; gap: 20px; margin-top: 16px;">${subrayado.replace('margin-top: 16px;', '')}${numero}</div>
  </div>
  <div class="abs"${el('logo-marca')} style="right: 56px; top: ${L ? 166 : 60}px;">${logoMarca(ctx, 300, 200, { arribaDerecha: true })}</div>
  ${grilla(ctx, placa.ids, L ? 440 : 270, 118 + (L ? 140 : 44), alto)}
  ${franja(ctx, `<span class="una"${el('texto')} data-texto-fijo="pieProductos" ${aj(20)}>${e(T.texto('pieProductos'))}</span>`)}`
}

// ---------------------------------------------------------------------------
// Cierre: comprá online (QR) y mayoristas por WhatsApp, del mismo tamaño
// ---------------------------------------------------------------------------
function cierre(ctx: ContextoPlaca, alto: AltoCatalogo): string {
  const d = ctx.datos as DatosCatalogo
  const T = ctx.tema
  const L = alto === 1920
  const k = ctx.contacto
  const marca = nombreMarcaPieza(d, marcaDe(ctx))
  const r = renglones(conMarca(d.cierre.titulo?.trim() || 'Toda la línea / {marca}', marca), 3)
  const tituloHtml = r.map((x, i) => (i === r.length - 1 && r.length > 1 ? `<i style="color: ${C.naranja};">${e(x)}</i>` : e(x))).join('<br>')
  const t = L ? 330 : 200
  const [tienda, camino] = k.enlace ? partirEnlace(k.enlace) : [k.web, '']
  const consulta = renglones(T.texto('consulta'), 3).map(e).join('<br>')
  const ramas = !T.adorno('ramas') ? '' : `${rama('left: -180px; top: -80px; width: 560px; opacity: 0.5; transform: rotate(25deg); filter: brightness(1.6);', 'ramas-1')}
  ${rama('right: -200px; bottom: -60px; width: 560px; opacity: 0.5; transform: scaleX(-1) rotate(-20deg); filter: brightness(1.6);', 'ramas-2')}`
  return `<div class="abs" style="inset: 0; background: ${C.oscuro};"></div>${ramas}
  <img class="abs"${el('logo')} src="/marca/horizontal-blanco.svg" alt="Sabor y Aroma" style="left: 50%; transform: translateX(-50%); top: ${L ? 100 : 60}px; width: 260px;">
  <div class="abs"${el('titulo')} ${aj(48, 2)} style="left: 60px; right: 60px; top: ${t}px; text-align: center; color: ${C.letraClara}; ${FR} font-weight: 900; font-size: ${T.t(L ? 104 : 92)}px; line-height: 1;">${tituloHtml}</div>
  <div class="abs" style="left: 56px; right: 56px; top: ${t + (L ? 330 : 250)}px; height: ${L ? 900 : 640}px; display: flex; gap: 28px;">
    <div${el('tarjeta-1')} style="flex: 1; min-width: 0; border-radius: 30px; padding: 40px 26px; background: ${C.panel}; color: ${C.oscuro}; display: flex; flex-direction: column; align-items: center; justify-content: center;">
      <div class="titulo una"${el('online')} data-texto-fijo="online" ${aj(30)} style="${TIT} font-size: 54px; line-height: 1; max-width: 400px;">${e(T.texto('online'))}</div>
      <img${el('qr')} src="${ctx.qr}" alt="Código QR a ${e(k.enlace ?? k.web)}" style="width: 300px; height: 300px; margin: 30px 0; display: block;">
      <div class="una"${el('tienda')} ${aj(18)} style="font-weight: 1000; font-size: 26px; max-width: 420px; text-align: center;">${e(tienda)}</div>
      ${camino ? `<div class="una"${el('enlace')} ${aj(18)} style="font-weight: 1000; font-size: 30px; color: ${C.naranja}; max-width: 420px;">${e(camino)}</div>` : ''}
      <div class="una"${el('qr-texto')} data-texto-fijo="sinMinimo" ${aj(18)} style="margin-top: 12px; font-weight: 800; font-size: 24px; color: ${C.verde}; max-width: 420px;">${e(T.texto('sinMinimo'))}</div>
    </div>
    <div${el('tarjeta-2')} style="flex: 1; min-width: 0; border-radius: 30px; padding: 40px 26px; background: ${C.naranja}; color: #fff; display: flex; flex-direction: column; align-items: center; justify-content: center;">
      <div class="titulo una"${el('mayoristas')} data-texto-fijo="mayoristas" ${aj(30)} style="${TIT} font-size: 54px; line-height: 1; max-width: 400px;">${e(T.texto('mayoristas'))}</div>
      <div${el('texto')} data-texto-fijo="consulta" ${aj(30, 3)} style="${FR} font-style: italic; font-weight: 800; font-size: 50px; margin-top: 40px; text-align: center; line-height: 1.1; max-width: 420px;">${consulta}</div>
      <div class="una"${el('whatsapp')} ${aj(24)} style="margin-top: 60px; background: #fff; color: ${C.oscuro}; border-radius: 999px; padding: 18px 26px; font-weight: 1000; font-size: 40px; max-width: 420px;">${e(k.whatsapp)}</div>
      <div${el('linea')} data-texto-fijo="negocios" ${aj(20, 3)} style="margin-top: 40px; font-weight: 900; font-size: 28px; text-align: center; max-width: 400px;">${e(T.texto('negocios'))}</div>
    </div>
  </div>
  <div class="abs"${el('pie')} style="left: 40px; right: 40px; bottom: ${L ? 120 : 50}px; display: flex; align-items: center; justify-content: center; gap: 22px; color: ${C.letraClara}; font-weight: 900; font-size: 30px;"><span class="una">${e(T.texto('distribuidores'))}</span>${logoMarca(ctx, 170, 96, { tarjeta: true })}<span class="una">· ${e(k.instagram)}</span></div>`
}

// ---------------------------------------------------------------------------
// Una sola imagen (hasta 6 productos): la cabeza con la marca, la grilla y abajo la tienda y el WhatsApp
// ---------------------------------------------------------------------------
function una(ctx: ContextoPlaca, alto: AltoCatalogo): string {
  const d = ctx.datos as DatosCatalogo
  const T = ctx.tema
  const L = alto === 1920
  const marca = nombreMarcaPieza(d, marcaDe(ctx))
  const modelo = MODELOS[d.portada.modelo]
  const kicker = conMarca(d.portada.kicker?.trim() || modelo.kicker, marca)
  const r = renglones(conMarca(d.una.titulo?.trim() || d.portada.titulo?.trim() || modelo.titulo, marca), 3)
  const tituloHtml = r.map((x, i) => (i === r.length - 1 && r.length > 1 ? `<span style="color: ${C.naranja};">${e(x)}</span>` : e(x))).join('<br>')
  const ids = d.productos.map((p) => p.id).filter((x): x is number => x != null)
  const k = ctx.contacto
  // Sin cierre: el WhatsApp va acá (la regla: siempre visible en el feed)
  const derecha = `<div${el('whatsapp')} style="text-align: right; line-height: 1.25; min-width: 0;"><div class="una" ${aj(18)} style="font-size: 26px;">${e(T.texto('pieProductos'))}</div><div class="una" ${aj(18)} style="font-size: 26px; color: ${C.naranja};">WhatsApp ${e(k.whatsapp)}</div></div>`
  return `${ramasAbajo(ctx, alto)}
  <div class="abs"${el('cabeza')} style="left: 56px; top: ${L ? 150 : 56}px; width: 720px;">
    <div class="una"${el('kicker')} ${aj(24)} style="${FR} font-style: italic; font-weight: 800; font-size: ${L ? 58 : 50}px; color: ${C.verde}; max-width: 720px;">${e(kicker)}</div>
    <div class="titulo"${el('titulo')} ${aj(48, 3)} style="${TIT} font-size: ${T.t(L ? 112 : 92)}px; line-height: 0.95; max-width: 700px; max-height: ${Math.round(T.t(L ? 112 : 92) * 0.95 * 2 + 6)}px; color: ${C.oscuro};">${tituloHtml}</div>
    ${subrayado}
  </div>
  <div class="abs"${el('logo-marca')} style="right: 56px; top: ${L ? 150 : 56}px;">${logoMarca(ctx, 230, 150)}</div>
  ${grilla(ctx, ids, L ? 540 : 330, 118 + (L ? 140 : 44), alto)}
  ${franja(ctx, derecha)}
  ${L ? `<div class="abs una"${el('publico')} ${aj(20)} style="left: 40px; right: 40px; bottom: 150px; text-align: center; font-size: 32px; font-weight: 900; color: ${C.oscuro};">${e(k.instagram)} · ${e(T.texto('publico'))}</div>` : ''}`
}

/** El HTML de una placa del catálogo (feed 1350 o historia 1920). */
export function htmlCatalogo(ctx: ContextoPlaca, alto: AltoCatalogo): string {
  const clave = ctx.placa.clave
  const cuerpo = clave === 'una' ? una(ctx, alto) : clave === 'portada' ? portada(ctx, alto) : clave === 'cierre' ? cierre(ctx, alto) : productos(ctx, alto)
  return `${conEstilos(cabeza(FONDO_PAPEL, ctx.tema, alto))}<div class="placa">${cuerpo}</div>${pie}`
}
