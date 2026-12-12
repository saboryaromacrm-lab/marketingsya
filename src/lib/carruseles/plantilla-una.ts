// «Una sola imagen» (12/12/2026, borrador aprobado por Lucas): un producto en una placa bien armada, sin portada ni cierre.
// Feed 1080×1350 e historia propia de 1080×1920 (sin la envoltura). Sin QR: la tienda (o el link de la oferta) en una
// pastilla grande y abajo WhatsApp e Instagram. Cuatro dibujos: Hojas, «Ahorrá y festejá», NutriOfertas hojas y Lanzamiento.
// Colores de los diseños aprobados: el diseño elegido los cambia al final (aplicarTema).

import { ajustar as aj, escaparHtml as e } from '@/lib/piezas/html'
import { enlaceResaltado } from '@/lib/piezas/enlace'
import { htmlFiesta, type AltoFiesta } from '@/lib/piezas/fiesta'
import { formaDe } from '@/lib/disenos/reglas'
import { lineaChica, nombreCorto, renglones } from './textos'
import { productoUna, type DatosLanzamiento, type ProductoNutri } from './tipos'
import { cabeza as cabezaPapel, foto as fotoForma, FRAUNCES, pie as finalPapel, SOMBRA, type ContextoPlaca, type PrecioPieza } from './plantillas'
import { azar, cabeza, final, foto, pastillaPrecio, prod, ramas, TIT, V } from './plantilla-hojas'
import { CURSIVA, FONDO as FONDO_DURAZNO, HOJAS as HOJAS_DURAZNO, interiorDescuento, interiorMecanica, interiorTexto, precioGrande, sello } from './plantilla-nutri-hojas'
import { renglonDetalle } from './mecanica'
import { etiquetaLanzamiento, muestraPrecio, tituloUna } from './una'

export type AltoUna = 1350 | 1920

// Medidas del borrador aprobado: dónde va la pastilla de la tienda (y el WhatsApp abajo)
const CONTACTO: Record<AltoUna, number> = { 1350: 1170, 1920: 1700 }

/** La tienda (o el link de la oferta) en una pastilla grande y abajo WhatsApp e Instagram. */
function contacto(ctx: ContextoPlaca, alto: AltoUna, o: { fondo: string; color: string; borde?: string; pie: string }): string {
  const k = ctx.contacto
  const top = CONTACTO[alto]
  const largo = alto === 1920
  const web = k.enlace ? enlaceResaltado(k.enlace) : e(k.web)
  return `<div style="position: absolute; left: 40px; right: 40px; top: ${top}px; text-align: center;"><span class="una" ${aj(24)} style="display: inline-block; max-width: 1000px; padding: ${largo ? 20 : 18}px ${largo ? 48 : 44}px; border-radius: 999px; background: ${o.fondo}; color: ${o.color}; ${o.borde ? `border: ${o.borde};` : ''} font-size: ${largo ? 44 : 40}px; font-weight: 900; line-height: 1.1;">${web.replace('<b>', `<b style="color: ${V.naranja};">`)}</span></div>
  <div class="una" ${aj(20)} style="position: absolute; left: 40px; right: 40px; top: ${top + (largo ? 118 : 108)}px; text-align: center; font-size: ${largo ? 34 : 30}px; font-weight: 800; color: ${o.pie};">WhatsApp ${e(k.whatsapp)} · ${e(k.instagram)}</div>`
}

/** Lo que va de abajo hacia arriba (nombre, línea y precio): queda siempre arriba de la tienda, crezca lo que crezca. */
const bloqueAbajo = (alto: AltoUna, contenido: string, alinear: 'left' | 'center' = 'left') =>
  `<div style="position: absolute; left: 70px; right: 70px; bottom: ${alto - CONTACTO[alto] + 26}px; display: flex; flex-direction: column; align-items: ${alinear === 'center' ? 'center' : 'flex-start'}; text-align: ${alinear}; gap: 8px;">${contenido}</div>`

/** Alto aproximado de lo de abajo (nombre, línea y precio), para que la foto termine antes y nunca los tape. */
export function altoBloque(o: { nombre: string; fs: number; letra: number; linea: boolean; lineaFs: number; precio: number; detalle: boolean }): number {
  const renglonesNombre = o.nombre.length * o.fs * o.letra > 940 ? 2 : 1
  return renglonesNombre * o.fs * 1.05 + (o.linea ? 8 + o.lineaFs * 1.3 : 0) + (o.precio ? 20 + o.precio * 1.2 + (o.detalle ? 50 : 0) : 0)
}

/** Lugar y tamaño de la foto: entre lo de arriba (desde «arriba») y lo de abajo, lo más grande posible hasta «max». */
export function lugarFoto(alto: AltoUna, bloque: number, o: { arriba: number; minimo: number; max: number; tope: number }): { top: number; tam: number } {
  const abajo = CONTACTO[alto] - 26 - bloque - 24
  const tam = Math.max(o.minimo, Math.min(o.max, abajo - o.arriba))
  const top = Math.max(o.tope, Math.min(o.arriba, abajo - tam))
  return { top, tam: Math.max(260, Math.min(tam, abajo - top)) }
}

const logoHorizontal = (lugar: string, ancho: number) => `<img src="/marca/horizontal-verde.svg" alt="Sabor y Aroma" style="position: absolute; ${lugar} width: ${ancho}px; height: auto;">`

const precioDe = (ctx: ContextoPlaca, it: ProductoNutri | null): PrecioPieza | null => (it && muestraPrecio(ctx.estilo, ctx.datos) ? ctx.precio(it) : null)

// ---------------------------------------------------------------------------
// Hojas y letra grande: la frase de 3 renglones (el del medio enorme y naranja), la foto inclinada y el precio
// ---------------------------------------------------------------------------
function hojasUna(ctx: ContextoPlaca, alto: AltoUna): string {
  const T = ctx.tema
  const largo = alto === 1920
  const r = azar(ctx.semilla + 17)
  const it = productoUna('hojas', ctx.datos)
  const p = prod(ctx, it?.id ?? null)
  const precio = precioDe(ctx, it)
  const conPrecio = muestraPrecio('hojas', ctx.datos)
  const [a, b, c] = (() => {
    const x = renglones(tituloUna('hojas', formaDe(T), ctx.datos, p), 3)
    return x.length === 3 ? x : x.length === 2 ? [x[0], x[1], ''] : ['', x[0] ?? '', '']
  })()
  const fila = (t: string, tam: number, min: number, color = '') => (t ? `<div class="una" ${aj(min)} data-evitar="#foto-una" data-evitar-min="${Math.round(min * 0.8)}" style="max-width: 940px; font-size: ${T.t(tam)}px;${color ? ` color: ${color};` : ''}">${e(t)}</div>` : '')
  const linea = it?.linea ?? (p ? lineaChica(p) : '')
  const nombre = it?.nombre || (p ? nombreCorto(p) : 'Producto')
  const bloque = altoBloque({ nombre, fs: largo ? 64 : 54, letra: 0.58, linea: !!linea, lineaFs: largo ? 34 : 30, precio: conPrecio && it ? T.p(largo ? 104 : 88) : 0, detalle: !!renglonDetalle(precio) })
  const { top: fotoTop, tam } = lugarFoto(alto, bloque, largo ? { arriba: 600, minimo: 600, max: 860, tope: 520 } : { arriba: 400, minimo: 440, max: 600, tope: 340 })
  return `${cabeza(alto, T)}<div class="placa">${ramas(alto, T, r)}
  ${logoHorizontal(`right: 64px; top: ${largo ? 80 : 56}px;`, largo ? 300 : 250)}
  ${foto(p, `left: ${(1080 - tam) / 2 + 40}px; top: ${fotoTop}px; width: ${tam}px; height: ${tam}px;`, Math.round(-4 - r() * 5), 'foto-una')}
  <div style="position: absolute; left: 70px; top: ${largo ? 220 : 130}px; ${TIT} display: flex; flex-direction: column; align-items: flex-start;">
    ${fila(a, largo ? 120 : 96, 52)}${fila(b, largo ? 210 : 168, 80, V.naranja)}${fila(c, largo ? 120 : 96, 48)}
  </div>
  ${bloqueAbajo(alto, `<div ${aj(30, 2)} data-evitar="#foto-una" data-evitar-min="28" style="max-width: 940px; font-weight: 1000; font-size: ${largo ? 64 : 54}px; line-height: 1.02;">${e(renglones(nombre, 2).join(' '))}</div>
    ${linea ? `<div class="una" ${aj(20)} style="max-width: 940px; font-weight: 800; font-size: ${largo ? 34 : 30}px; color: ${V.verde};">${e(linea)}</div>` : ''}
    ${conPrecio && it ? `<div style="margin-top: 12px; max-width: 940px;">${pastillaPrecio(precio, largo ? 104 : 88, T)}</div>` : ''}`)}
  ${contacto(ctx, alto, { fondo: V.oscuro, color: '#fff', borde: `4px solid ${V.naranja}`, pie: V.oscuro })}
</div>${final}`
}

// ---------------------------------------------------------------------------
// NutriOfertas con la forma «hojas»: «NutriOferta» en cursiva, la foto grande con el sello y la pastilla del precio
// ---------------------------------------------------------------------------
function nutriUna(ctx: ContextoPlaca, alto: AltoUna): string {
  const T = ctx.tema
  const largo = alto === 1920
  const r = azar(ctx.semilla + 31)
  const it = productoUna('nutriofertas', ctx.datos)
  const p = prod(ctx, it?.id ?? null)
  const precio = it ? ctx.precio(it) : null
  const [t1, ...resto] = renglones(tituloUna('nutriofertas', formaDe(T), ctx.datos, p, T.texto('kicker')), 3)
  const desc = it && !it.precioFijo && (it.descuento ?? 0) > 0 ? it.descuento! : 0
  const tamSello = largo ? 220 : 180
  const interior = precio?.sello ? interiorMecanica(precio.sello, tamSello) : desc ? interiorDescuento(desc, tamSello) : interiorTexto(T.texto('selloOferta'), tamSello)
  const linea = it?.linea ?? (p ? lineaChica(p) : '')
  const nombre = it?.nombre || (p ? nombreCorto(p) : 'Producto')
  const bloque = altoBloque({ nombre, fs: T.t(largo ? 76 : 62), letra: 0.46, linea: !!linea, lineaFs: largo ? 34 : 30, precio: T.p(largo ? 110 : 90), detalle: !!renglonDetalle(precio) })
  const { top: fotoTop, tam } = lugarFoto(alto, bloque, largo ? { arriba: 520, minimo: 600, max: 760, tope: 480 } : { arriba: 330, minimo: 440, max: 560, tope: 300 })
  return `${cabeza(alto, T, FONDO_DURAZNO)}<div class="placa">${ramas(alto, T, r, HOJAS_DURAZNO, false)}
  ${logoHorizontal(`left: 70px; top: ${largo ? 80 : 56}px;`, largo ? 290 : 240)}
  <div style="position: absolute; left: 70px; top: ${largo ? 220 : 150}px; width: 940px;">
    <div class="una" ${aj(48)} style="${CURSIVA} max-width: 700px; font-size: ${T.t(largo ? 120 : 96)}px; line-height: 1; color: ${V.naranja};">${e(t1 ?? '')}</div>
    ${resto.map((x) => `<div class="una" ${aj(44)} style="${TIT} max-width: 940px; margin-top: 6px; font-size: ${T.t(largo ? 110 : 88)}px;">${e(x)}</div>`).join('')}
  </div>
  ${foto(p, `left: ${(1080 - tam) / 2 + 60}px; top: ${fotoTop}px; width: ${tam}px; height: ${tam}px;`, Math.round(r() * 8 - 4), 'foto-una')}
  ${sello(T, interior, `right: ${largo ? 90 : 80}px; top: ${fotoTop - 30}px;`, tamSello, 8, V.oscuro)}
  ${bloqueAbajo(alto, `<div ${aj(32, 2)} data-evitar="#foto-una" data-evitar-min="30" style="${TIT} max-width: 940px; font-size: ${T.t(largo ? 76 : 62)}px; line-height: 0.95;">${e(renglones(nombre, 2).join(' '))}</div>
    ${linea ? `<div class="una" ${aj(20)} style="max-width: 940px; font-size: ${largo ? 34 : 30}px; font-weight: 800; color: ${V.verde};">${e(linea)}</div>` : ''}
    <div style="margin-top: 12px; max-width: 940px;">${precioGrande(precio, largo ? 110 : 90, T, false)}</div>`)}
  ${contacto(ctx, alto, { fondo: V.oscuro, color: '#fff', borde: `4px solid ${V.naranja}`, pie: V.oscuro })}
</div>${final}`
}

// ---------------------------------------------------------------------------
// NutriOfertas con «Ahorrá y festejá»: la misma cabeza, el panel crema y el producto grande con su sello
// ---------------------------------------------------------------------------
const pct = (n: number) => `${Math.round(n * 10) / 10}`.replace('.', ',')
function fiestaUna(ctx: ContextoPlaca, alto: AltoUna): string {
  const T = ctx.tema
  const it = productoUna('nutriofertas', ctx.datos)
  const p = it?.id != null ? ctx.productos.get(it.id) : undefined
  const precio = it ? ctx.precio(it) : null
  const desc = it && !it.precioFijo && (it.descuento ?? 0) > 0 ? it.descuento! : 0
  return htmlFiesta({
    alto: alto as AltoFiesta,
    titulo: tituloUna('nutriofertas', 'fiesta', ctx.datos, p),
    tema: T,
    contacto: ctx.contacto,
    abajo: T.texto('agotar'),
    grande: {
      nombre: it?.nombre || p?.nombre || 'Producto',
      foto: p?.foto ?? null,
      falta: p ? 'Sin foto' : 'Elegí un producto',
      precio: precio ? { texto: precio.texto, unidad: precio.unidad, antes: precio.antes, nota: precio.detalle ?? null, pago: precio.pago ?? null } : null,
    },
    sello: precio?.sello ?? (desc ? `-${pct(desc)}% / off` : null),
  })
}

// ---------------------------------------------------------------------------
// Lanzamiento: papel crema, acuarela, ramita, la foto en forma orgánica con la etiqueta washi y el nombre en Fraunces
// ---------------------------------------------------------------------------
function lanzamientoUna(ctx: ContextoPlaca, alto: AltoUna): string {
  const T = ctx.tema
  const largo = alto === 1920
  const d = ctx.datos as DatosLanzamiento
  const it = productoUna('lanzamiento', d)
  const p = prod(ctx, it?.id ?? null)
  const conPrecio = muestraPrecio('lanzamiento', d) && !!it
  const precio = precioDe(ctx, it)
  const lineas = renglones(tituloUna('lanzamiento', formaDe(T), d, p), 3)
  const linea = it?.linea ?? (p ? lineaChica(p) : '')
  const nombre = it?.nombre || (p ? nombreCorto(p) : 'Producto')
  const bloque = altoBloque({ nombre, fs: T.t(largo ? 76 : 62), letra: 0.52, linea: !!linea, lineaFs: largo ? 34 : 30, precio: conPrecio ? T.p(largo ? 100 : 84) : 0, detalle: !!renglonDetalle(precio) })
  // La foto arranca abajo del título (que puede tener 1 a 3 renglones)
  const bajoTitulo = (largo ? 290 : 190) + lineas.length * T.t(largo ? 118 : 96) * 0.98 + 30
  const { top: fotoTop, tam } = lugarFoto(alto, bloque, largo ? { arriba: Math.max(560, bajoTitulo), minimo: 520, max: 700, tope: bajoTitulo } : { arriba: Math.max(380, bajoTitulo), minimo: 380, max: 540, tope: bajoTitulo })
  const fotoLeft = (1080 - tam) / 2 + 40
  const adornos = T.adorno('ramita')
    ? `<img src="/piezas/adornos/acuarela.svg" alt="" aria-hidden="true" style="position: absolute; right: -120px; top: ${fotoTop - 80}px; width: ${largo ? 900 : 760}px; opacity: 0.55;">
  <img src="/piezas/adornos/ramita-olivo.svg" alt="" aria-hidden="true" style="position: absolute; left: ${fotoLeft - 260}px; top: ${Math.round(fotoTop + tam * 0.45)}px; width: 380px; transform: rotate(-18deg);">`
    : ''
  const marco = T.adorno('marcos') ? SOMBRA : ''
  return `${cabezaPapel("background-color: #F6EFDF; background-image: url('/piezas/papel.svg');", T, alto)}<div class="placa">${adornos}
  ${logoHorizontal(`right: 70px; top: ${largo ? 90 : 60}px;`, largo ? 290 : 240)}
  <h1 style="position: absolute; left: 80px; top: ${largo ? 290 : 190}px; margin: 0; width: 920px; ${FRAUNCES} font-weight: 900; font-size: ${T.t(largo ? 118 : 96)}px; line-height: 0.98; letter-spacing: -1.5px; color: ${V.oscuro};">${lineas.map((x, i) => `<div class="una" ${aj(48)} style="max-width: 920px;${lineas.length > 1 && i === lineas.length - 1 ? ` font-style: italic; color: ${V.verde};` : ''}">${e(x)}</div>`).join('')}</h1>
  <div style="position: absolute; left: ${fotoLeft}px; top: ${fotoTop}px; width: ${tam}px; height: ${tam}px; border-radius: 58% 42% 55% 45% / 48% 58% 42% 52%; overflow: hidden; background: #fff; ${marco}">${fotoForma(p, tam, { margen: '40px', zoom: 1.15 })}</div>
  <div class="una" ${aj(20)} style="position: absolute; left: ${fotoLeft + tam - 190}px; top: ${fotoTop + 30}px; max-width: 260px; padding: 10px 30px; background: rgba(110,154,53,0.85); color: #fff; font-size: 30px; font-weight: 900; letter-spacing: 2px; text-transform: uppercase; transform: rotate(8deg);">${e(etiquetaLanzamiento(d))}</div>
  ${bloqueAbajo(alto, `<div ${aj(32, 2)} style="max-width: 940px; ${FRAUNCES} font-weight: 800; font-size: ${T.t(largo ? 76 : 62)}px; line-height: 1;">${e(renglones(nombre, 2).join(' '))}</div>
    ${linea ? `<div class="una" ${aj(20)} style="max-width: 940px; font-size: ${largo ? 34 : 30}px; font-weight: 800; color: ${V.verde};">${e(linea)}</div>` : ''}
    ${conPrecio ? `<div style="margin-top: 12px; max-width: 940px;">${pastillaPrecio(precio, largo ? 100 : 84, T, true)}</div>` : ''}`, 'center')}
  ${contacto(ctx, alto, { fondo: V.verde, color: '#fff', pie: V.oscuro })}
</div>${finalPapel}`
}

/** La pieza de una sola imagen, en el feed (1350) o en la historia (1920). */
export function htmlUna(ctx: ContextoPlaca, alto: AltoUna = 1350): string {
  const forma = formaDe(ctx.tema)
  if (ctx.estilo === 'lanzamiento') return lanzamientoUna(ctx, alto)
  if (ctx.estilo === 'nutriofertas') return forma === 'fiesta' ? fiestaUna(ctx, alto) : nutriUna(ctx, alto)
  return hojasUna(ctx, alto)
}
