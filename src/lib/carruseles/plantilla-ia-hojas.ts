// Placas de «Destacados» dibujadas con un diseño nuevo de la IA (ver src/lib/disenos/plantilla-ia.ts):
// el mismo contenido que «Hojas y letra grande» (portada, uno, trío y cierre con QR) en la distribución
// que escribió la IA, ya limpia. La historia es la envoltura de siempre (franjas arriba y abajo).

import { AJUSTE, escaparHtml as e } from '@/lib/piezas/html'
import { cssTitulos, type Tema } from '@/lib/disenos/reglas'
import { llenarPlaca, type PlantillaIA, type TipoPlacaIA } from '@/lib/disenos/plantilla-ia'
import { cantidadHojas, fraseDe, nombresTrio, nombreUno, prod } from './plantilla-hojas'
import { lineaChica, renglones } from './textos'
import type { DatosHojas } from './tipos'
import type { ContextoPlaca, PrecioPieza, ProductoPieza } from './plantillas'
import { renglonDetalle } from './mecanica'

const V = { oscuro: '#0b3b2e', verde: '#137a52', oliva: '#6E9A35', naranja: '#ff8f00' }

// Marca para la política de seguridad (respuestaHtml): estas páginas no pueden correr más script que el del ajuste
export const MARCA_IA = '<meta name="pieza-ia" content="1">'

const cabeza = (p: PlantillaIA, tema: Tema) => `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="pieza-tamano" content="1080x1350">${MARCA_IA}<title>Placa</title><style>
${cssTitulos(tema)}
@font-face { font-family: Nunito; src: url('/fuentes/nunito-latin.woff2') format('woff2'); font-weight: 200 1000; font-style: normal; }
@font-face { font-family: Nunito; src: url('/fuentes/nunito-latin-italica.woff2') format('woff2'); font-weight: 200 1000; font-style: italic; }
@font-face { font-family: Fraunces; src: url('/fuentes/fraunces-latin.woff2') format('woff2'); font-weight: 100 900; font-style: normal; }
@font-face { font-family: Fraunces; src: url('/fuentes/fraunces-latin-italica.woff2') format('woff2'); font-weight: 100 900; font-style: italic; }
@font-face { font-family: "Barlow Condensed"; src: url('/fuentes/barlow-condensed-800.woff2') format('woff2'); font-weight: 100 1000; }
* { box-sizing: border-box; } body { margin: 0; width: 1080px; height: 1350px; overflow: hidden; }
.placa { width: 1080px; height: 1350px; position: relative; overflow: hidden; font-family: Nunito, system-ui, sans-serif; color: ${V.oscuro}; --et: ${tema.ajustes.escalaTitulo}; --ep: ${tema.ajustes.escalaPrecio}; }
.una { white-space: nowrap; overflow: hidden; }
.titulo { font-family: Titulos, Georgia, serif; }
.foto-ia { display: block; width: 100%; height: 100%; object-fit: contain; }
.foto-ia.mezcla { mix-blend-mode: multiply; }
.falta-ia { width: 100%; height: 100%; display: grid; place-items: center; background: rgba(255,255,255,0.6); border-radius: 30px; color: #7a8f80; font: 800 30px Nunito; text-align: center; }
.qr-ia { display: block; width: 100%; height: 100%; object-fit: contain; }
.logo-ia { display: block; width: 100%; height: 100%; object-fit: contain; }
/* Si no entra en su caja, el «antes» baja a otro renglón (nunca se sale ni pisa otro texto) */
.precio-ia { display: inline-flex; flex-wrap: wrap; align-items: center; justify-content: inherit; gap: 6px 18px; max-width: 100%; font-size: calc(var(--precio, 64px) * var(--ep, 1)); white-space: nowrap; }
.precio-ia b { display: inline-flex; align-items: baseline; gap: 0.15em; padding: 0.18em 0.5em 0.22em; border-radius: 999px; background: ${V.naranja}; color: #fff; font-weight: 900; line-height: 1; }
.precio-ia b small { font-size: 0.48em; font-weight: 800; }
.precio-ia .antes { font-size: 0.42em; font-weight: 800; color: #3e564c; } .precio-ia .antes s { text-decoration-thickness: 3px; }
.pie-ia { display: flex; flex-direction: column; align-items: center; gap: 12px; }
.pie-ia img { height: 58px; display: block; }
.pie-ia .contacto { font-weight: 800; font-size: 24px; display: flex; gap: 20px; align-items: center; white-space: nowrap; color: ${V.oscuro}; }
.pie-ia .contacto i { width: 7px; height: 7px; border-radius: 50%; background: ${V.naranja}; display: inline-block; }
.pie-ia.blanco .contacto { color: #fff; }
${p.css}
</style></head><body>`

function foto(p: ProductoPieza | undefined, i: number): string {
  if (!p?.foto) return `<div class="falta-ia" data-el="foto-${i + 1}" id="foto-${i}">${p ? 'Sin foto' : 'Elegí un producto'}</div>`
  // Como en Hojas: el fondo blanco de la foto se funde con el fondo de la placa
  return `<img class="foto-ia mezcla" data-el="foto-${i + 1}" id="foto-${i}" src="${e(p.foto)}" alt="">`
}

function precio(pr: PrecioPieza, i: number): string {
  if (!pr) return `<span class="precio-ia" data-el="precio-${i + 1}"><b>Consultá</b></span>`
  return `<span class="precio-ia" data-el="precio-${i + 1}"><b>${e(pr.texto)}${pr.unidad ? `<small>${e(pr.unidad)}</small>` : ''}</b>${pr.antes ? `<span class="antes">antes <s>${e(pr.antes)}</s></span>` : ''}${renglonDetalle(pr) ? `<span class="antes">${renglonDetalle(pr)}</span>` : ''}</span>`
}

const pie = (ctx: ContextoPlaca, blanco: boolean) => {
  const k = ctx.contacto
  return `<div class="pie-ia${blanco ? ' blanco' : ''}" data-el="pie"><img src="/marca/horizontal-${blanco ? 'blanco' : 'verde'}.svg" alt="Sabor y Aroma"><div class="contacto">${e(k.web)}<i></i>WhatsApp ${e(k.whatsapp)}<i></i>${e(k.instagram)}</div></div>`
}

const tresRenglones = (t: string | null | undefined): [string, string, string] => {
  const x = renglones(t, 3)
  return [x[0] ?? '', x[1] ?? '', x[2] ?? '']
}

/** Qué tipo de placa de la IA corresponde a cada placa del carrusel. */
export function tipoPlacaIA(ctx: ContextoPlaca): TipoPlacaIA {
  if (ctx.placa.clave === 'portada') return 'portada'
  if (ctx.placa.clave === 'cierre') return 'cierre'
  const d = ctx.datos as DatosHojas
  return d.placas[Number(ctx.placa.clave.split('-')[1])]?.tipo === 'trio' ? 'trio' : 'uno'
}

export function hojasIA(ctx: ContextoPlaca, plantilla: PlantillaIA): string {
  const d = ctx.datos as DatosHojas
  const T = ctx.tema
  const tipo = tipoPlacaIA(ctx)
  const comunes = {
    qr: `<img class="qr-ia" data-el="qr" src="${ctx.qr}" alt="Código QR a ${e(ctx.contacto.web)}">`,
    pie: pie(ctx, false),
    pieBlanco: pie(ctx, true),
    web: ctx.contacto.web,
    whatsapp: ctx.contacto.whatsapp,
    instagram: ctx.contacto.instagram,
    textoFijo: (k: string) => T.texto(k),
  }
  let textos: Record<string, string> = {}
  let fotos: string[] = []
  let precios: string[] = []
  let nombres: string[] = []
  if (tipo === 'portada') {
    const [a, b, c] = tresRenglones(d.portada.titulo)
    const n = cantidadHojas(d)
    const primero = d.placas[0]?.productos[0]
    textos = { titulo1: a, titulo2: b, titulo3: c, numero: d.portada.numero && n > 0 ? String(n) : '' }
    fotos = [foto(prod(ctx, primero?.id ?? null), 0)]
  } else if (tipo === 'cierre') {
    const [a, b] = tresRenglones(d.cierre.titulo)
    textos = { titulo1: a, titulo2: b, bajada: d.cierre.bajada ?? '' }
  } else {
    const placa = d.placas[Number(ctx.placa.clave.split('-')[1])]
    if (tipo === 'uno') {
      const it = placa.productos[0]
      const p = prod(ctx, it?.id ?? null)
      const [a, b, c] = tresRenglones(fraseDe(placa, p))
      textos = { frase1: a, frase2: b, frase3: c, linea: it?.linea ?? (p ? lineaChica(p) : '') }
      nombres = [renglones(nombreUno(it, p), 2).join(' ')]
      fotos = [foto(p, 0)]
      precios = [d.conPrecio && it ? precio(ctx.precio(it), 0) : '']
    } else {
      const { titulo, linea, nombres: ns, ps } = nombresTrio(placa, ctx)
      const [a, b] = tresRenglones(titulo)
      textos = { titulo1: a, titulo2: b, linea: linea ?? '' }
      nombres = ns.map((x) => renglones(x, 2).join(' '))
      fotos = ps.map((p, i) => foto(p, i))
      precios = placa.productos.map((it, i) => (d.conPrecio ? precio(ctx.precio(it), i) : ''))
    }
  }
  const cuerpo = llenarPlaca(plantilla.placas[tipo], { ...comunes, textos, fotos, precios, nombres })
  return `${cabeza(plantilla, T)}<div class="placa" style="background: ${plantilla.fondo};">${cuerpo}</div>${AJUSTE}</body></html>`
}
