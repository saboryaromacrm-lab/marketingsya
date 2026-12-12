// La mecánica de una oferta del ERP que no es un precio por unidad (pack «6 x $ 12.000», 3×2 y 2.ª unidad), guardada en el
// producto de la pieza (05/12/2026, pedido de Lucas: «el precio de la oferta me pone chiquitito y el de lista grande»).
// Va en grande en la pastilla del precio y en el sello; abajo, chico, lo que cuesta cada uno. Puras, con pruebas.

import { pesosPromo, precioPromo } from '@/lib/promos/calculo'
import { escaparHtml } from '@/lib/piezas/html'

export type MecanicaOferta = {
  tipo: 'pack' | 'nxm' | 'segunda'
  lleva: number
  paga: number // 3×2: paga 2
  porcentaje: number // 2.ª unidad: % de descuento de la segunda
  precio: number // pack: precio total de las `lleva` unidades (con IVA)
}

const r2 = (n: number) => Math.round(n * 100) / 100
const entero = (x: unknown, min: number, max: number) => (Number.isInteger(x) && (x as number) >= min && (x as number) <= max ? (x as number) : null)
const pct = (n: number) => String(r2(n)).replace('.', ',')

/** Lo que viene de la base o de la pantalla, siempre dentro de lo permitido; null = sin mecánica. */
export function limpiarMecanica(v: unknown): MecanicaOferta | null {
  if (!v || typeof v !== 'object') return null
  const x = v as Record<string, unknown>
  if (x.tipo === 'pack') {
    const lleva = entero(x.lleva, 2, 99)
    const precio = typeof x.precio === 'number' && Number.isFinite(x.precio) && x.precio > 0 ? r2(x.precio) : null
    return lleva && precio ? { tipo: 'pack', lleva, paga: 0, porcentaje: 0, precio } : null
  }
  if (x.tipo === 'nxm') {
    const lleva = entero(x.lleva, 2, 99), paga = entero(x.paga, 1, 98)
    return lleva && paga && paga < lleva ? { tipo: 'nxm', lleva, paga, porcentaje: 0, precio: 0 } : null
  }
  if (x.tipo === 'segunda') {
    const p = typeof x.porcentaje === 'number' && x.porcentaje > 0 && x.porcentaje <= 100 ? r2(x.porcentaje) : null
    return p ? { tipo: 'segunda', lleva: 2, paga: 0, porcentaje: p, precio: 0 } : null
  }
  return null
}

/** El texto de la mecánica como iba antes en la línea chica («6 por $ 12.000», «Llevá 3, pagá 2», «2.ª unidad al 50 %»). */
export function textoMecanica(m: MecanicaOferta): string {
  if (m.tipo === 'pack') return `${m.lleva} por ${pesosPromo(m.precio)}`
  if (m.tipo === 'nxm') return `Llevá ${m.lleva}, pagá ${m.paga}`
  return `2.ª unidad al ${pct(m.porcentaje)} %`
}

/**
 * Las piezas armadas antes del 05/12/2026 tenían la mecánica escrita en la línea chica: se reconoce y pasa al dato
 * (así se ven bien sin rehacerlas). También sirve si Lucas la escribe a mano. Devuelve la línea sin esa parte.
 */
export function mecanicaDeLinea(linea: string | null): { oferta: MecanicaOferta | null; linea: string | null } {
  if (!linea) return { oferta: null, linea }
  const partes = linea.split(' · ')
  for (let i = 0; i < partes.length; i++) {
    const t = partes[i].trim()
    let m: MecanicaOferta | null = null
    let x: RegExpMatchArray | null
    if ((x = t.match(/^(\d+)\s*(?:por|x)\s*\$\s*([\d.]+(?:,\d{1,2})?)$/i))) m = limpiarMecanica({ tipo: 'pack', lleva: Number(x[1]), precio: Number(x[2].replace(/\./g, '').replace(',', '.')) })
    else if ((x = t.match(/^llev[aá] (\d+),? pag[aá] (\d+)$/i))) m = limpiarMecanica({ tipo: 'nxm', lleva: Number(x[1]), paga: Number(x[2]) })
    else if ((x = t.match(/^2\.?ª? unidad al (\d+(?:,\d+)?)\s*%$/i))) m = limpiarMecanica({ tipo: 'segunda', porcentaje: Number(x[1].replace(',', '.')) })
    if (m) {
      const resto = partes.filter((_, j) => j !== i).join(' · ').trim()
      return { oferta: m, linea: resto || null }
    }
  }
  return { oferta: null, linea }
}

export type PrecioMecanica = { texto: string; unidad: string; antes: string | null; detalle: string; sello: string }

/**
 * El precio de la pieza con la mecánica en grande:
 * - pack: «6 x $ 12.000», abajo «$ 2.000 c/u», y el «antes» de las 6 a precio de lista ($ 15.750) tachado;
 * - 3×2: «3x2», abajo «Llevá 3, pagá 2 · $ 1.750 c/u»;
 * - 2.ª unidad: «2.ª al 50 %», abajo «$ 2.625 c/u · la 2.ª a $ 1.312,50».
 * `base` es el precio de lista por unidad (o del fraccionado) y su unidad («c/u», «x500 g», «el kg»); puede faltar.
 */
export function precioMecanica(m: MecanicaOferta, base: { precio: number; unidad: string } | null): PrecioMecanica {
  const u = base?.unidad || 'c/u'
  if (m.tipo === 'pack') {
    const lista = base ? r2(base.precio * m.lleva) : null
    return {
      texto: `${m.lleva} x ${pesosPromo(m.precio)}`, unidad: '',
      antes: lista && lista > m.precio ? pesosPromo(lista) : null,
      detalle: `${pesosPromo(r2(m.precio / m.lleva))} ${u}`,
      sello: `${m.lleva} x / ${pesosPromo(m.precio)}`,
    }
  }
  if (m.tipo === 'nxm') {
    const cada = base ? ` · ${pesosPromo(r2((base.precio * m.paga) / m.lleva))} ${u}` : ''
    return { texto: `${m.lleva}x${m.paga}`, unidad: '', antes: null, detalle: `Llevá ${m.lleva}, pagá ${m.paga}${cada}`, sello: `${m.lleva}x${m.paga}` }
  }
  const segunda = base ? ` · la 2.ª a ${pesosPromo(r2(base.precio * (1 - m.porcentaje / 100)))}` : ''
  return {
    texto: `2.ª al ${pct(m.porcentaje)} %`, unidad: '', antes: null,
    detalle: base ? `${pesosPromo(base.precio)} ${u}${segunda}` : 'en la segunda unidad',
    sello: `2.ª al / ${pct(m.porcentaje)} %`,
  }
}

// ---------------------------------------------------------------------------
// Medio de pago (05/12/2026, pedido de Lucas: «la forma de pago tiene que ir cerca de la oferta, no separado»).
// Antes iba en la línea chica, abajo del nombre; ahora es un dato propio y se dibuja pegado al precio.
// ---------------------------------------------------------------------------

export const LARGO_PAGO = 40
const PAGO = /^pagando (en|con) /i

/** Lo que viene de la base o de la pantalla: texto corto o null. */
export function limpiarPago(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const t = v.replace(/\s+/g, ' ').trim().slice(0, LARGO_PAGO)
  return t || null
}

/** Piezas viejas: «Pagando en efectivo» dentro de la línea chica pasa a ser el medio de pago; devuelve la línea sin esa parte. */
export function pagoDeLinea(linea: string | null): { pago: string | null; linea: string | null } {
  if (!linea) return { pago: null, linea }
  const partes = linea.split(' · ')
  const i = partes.findIndex((t) => PAGO.test(t.trim()))
  if (i < 0) return { pago: null, linea }
  const resto = partes.filter((_, j) => j !== i).join(' · ').trim()
  return { pago: limpiarPago(partes[i]), linea: resto || null }
}

/**
 * El renglón de abajo de la pastilla del precio: lo que sale cada uno (pack, 3×2, 2.ª unidad) y el medio de pago en mayúscula,
 * «$ 2.000 c/u · PAGANDO EN EFECTIVO». HTML ya escapado; '' si no hay nada.
 */
export function renglonDetalle(precio: { detalle?: string | null; pago?: string | null } | null | undefined): string {
  if (!precio) return ''
  const pago = precio.pago ? `<span style="text-transform: uppercase; letter-spacing: .03em;">${escaparHtml(precio.pago)}</span>` : ''
  return [precio.detalle ? escaparHtml(precio.detalle) : '', pago].filter(Boolean).join(' · ')
}

/**
 * El precio de la pieza desde el precio de lista (de la lista elegida, por unidad o por kilo): con pack, 3×2 o 2.ª unidad
 * la mecánica; si no, la lista menos el descuento (o el precio especial) con el «antes». El medio de pago va pegado.
 * Pura: la usan las placas (en el servidor) y el editor (el texto del posteo de una sola imagen).
 */
export function precioDesdeBase(
  it: { descuento: number | null; precioFijo?: number | null; oferta?: MecanicaOferta | null; pago?: string | null },
  base: { precio: number; unidad: string } | null,
): { texto: string; unidad: string; antes: string | null; detalle?: string | null; sello?: string | null; pago?: string | null } | null {
  const sinPago = (() => {
    if (it.oferta && (base || it.oferta.tipo === 'pack')) return precioMecanica(it.oferta, base)
    if (!base) return null
    const promo = precioPromo(base.precio, { descuento: it.descuento, cantidadMinima: null, precioFijo: it.precioFijo ?? null })
    if (promo == null) return null
    return { texto: pesosPromo(promo), unidad: base.unidad, antes: promo < base.precio ? pesosPromo(base.precio) : null }
  })()
  return sinPago && it.pago ? { ...sinPago, pago: it.pago } : sinPago
}
