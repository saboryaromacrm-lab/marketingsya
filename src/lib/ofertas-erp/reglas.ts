// Ofertas vigentes del ERP (GET /api/catalogo-externo/ofertas): qué se muestra en la lista de Nueva pieza y cómo pasa
// cada oferta a la pieza. Puras: se prueban solas. Recordatorio: solo diseñan, nunca cambian precios en el ERP.

import type { ProductoNormalizado } from '@/lib/catalogo/tipos'
import { detalleBase, pesosEnteros } from '@/lib/promos/calculo'
import { hoyFormosa } from '@/lib/promos/fechas'
import { limpiarMecanica, type MecanicaOferta } from '@/lib/carruseles/mecanica'

export type TipoOfertaErp = 'porcentaje' | 'precio_fijo' | 'nxm' | 'segunda_unidad' | 'pack'
const TIPOS: TipoOfertaErp[] = ['porcentaje', 'precio_fijo', 'nxm', 'segunda_unidad', 'pack']

export type AlcanceErp = { productoId: number; presentacionId: number | null }
export type VencimientoErp = AlcanceErp & { sucursalId: number; fecha: string; cantidad: number }
export type OfertaErp = {
  id: number
  nombre: string
  tipo: TipoOfertaErp
  porcentaje: number
  // Precio final con IVA (precio especial y pack)
  precio: number
  lleva: number
  paga: number
  desde: string | null
  hasta: string | null
  // Máscara lunes→domingo ('' = todos los días)
  dias: string
  sucursales: number[]
  listas: number[]
  // Medios con que hay que pagar lo que está en oferta («solo efectivo»); vacío = cualquiera. `medios`: «efectivo o transferencia»
  mediosPago: string[]
  medios: string
  porVencer: boolean
  productos: AlcanceErp[]
  vencimientos: VencimientoErp[]
}

export const TEXTO_VENCIMIENTO = 'Hasta agotar stock'

/** «efectivo» → «Pagando en efectivo» (para la pieza); null si vale con cualquier medio. */
export const textoMedios = (o: Pick<OfertaErp, 'mediosPago' | 'medios'>) =>
  o.mediosPago.length ? `Pagando en ${o.medios || o.mediosPago.join(' o ').replace(/_/g, ' ')}` : null

const num = (x: unknown) => { const n = Number(x); return Number.isFinite(n) ? n : 0 }
const entero = (x: unknown) => (Number.isInteger(x) && (x as number) > 0 ? (x as number) : null)
const ids = (x: unknown) => (Array.isArray(x) ? x.map(entero).filter((n): n is number => n != null) : [])
const instante = (x: unknown) => (typeof x === 'string' && !Number.isNaN(Date.parse(x)) ? x : null)
const alcance = (x: unknown): AlcanceErp | null => {
  const a = x as Record<string, unknown> | null
  const productoId = entero(a?.productoId)
  return productoId ? { productoId, presentacionId: entero(a?.presentacionId) } : null
}

/** Lo que responde el ERP, validado: lo que no tiene la forma esperada se descarta (nunca rompe la pantalla). */
export function limpiarRespuesta(json: unknown): OfertaErp[] {
  const lista = (json as { ofertas?: unknown })?.ofertas
  if (!Array.isArray(lista)) return []
  const r: OfertaErp[] = []
  for (const x of lista as Record<string, unknown>[]) {
    const id = entero(x?.id)
    if (!id || !TIPOS.includes(x.tipo as TipoOfertaErp)) continue
    const productos = (Array.isArray(x.productos) ? x.productos : []).map(alcance).filter((a): a is AlcanceErp => !!a)
    if (!productos.length) continue
    const vencimientos = (Array.isArray(x.vencimientos) ? x.vencimientos : []).flatMap((v: Record<string, unknown>) => {
      const a = alcance(v)
      const sucursalId = entero(v?.sucursalId)
      const fecha = typeof v?.fecha === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.fecha) ? v.fecha : null
      return a && sucursalId && fecha ? [{ ...a, sucursalId, fecha, cantidad: num(v.cantidad) }] : []
    })
    r.push({
      id, nombre: String(x.nombre ?? '').slice(0, 120), tipo: x.tipo as TipoOfertaErp,
      porcentaje: num(x.porcentaje), precio: num(x.precio), lleva: num(x.lleva), paga: num(x.paga),
      desde: instante(x.desde), hasta: instante(x.hasta),
      dias: typeof x.dias === 'string' && /^[01]{7}$/.test(x.dias) ? x.dias : '',
      sucursales: ids(x.sucursales), listas: ids(x.listas), porVencer: x.porVencer === true,
      mediosPago: Array.isArray(x.mediosPago) ? x.mediosPago.filter((m): m is string => typeof m === 'string' && /^[a-z_]{1,30}$/.test(m)) : [],
      medios: typeof x.medios === 'string' ? x.medios.slice(0, 80) : '',
      productos, vencimientos,
    })
  }
  return r
}

/** Una oferta que corre solo en otras listas (por ejemplo, solo Mayorista) no va en piezas con la lista de Configuración. */
export const aplicaALista = (o: OfertaErp, listaId: number) => !o.listas.length || o.listas.includes(listaId)

export type OfertaDeProducto = { oferta: OfertaErp; presentacionId: number | null }

/**
 * Las ofertas de cada producto que se ven: las de la lista de las piezas y, si está tildado, también las de vencimiento.
 * Un producto puede tener varias (la suelta y la de un fraccionado, o dos ofertas): se elige después con `elegirOferta`.
 */
export function ofertasPorProducto(ofertas: OfertaErp[], listaId: number, conVencimiento: boolean): Map<number, OfertaDeProducto[]> {
  const m = new Map<number, OfertaDeProducto[]>()
  for (const o of ofertas) {
    if (!aplicaALista(o, listaId) || (o.porVencer && !conVencimiento)) continue
    for (const a of o.productos) m.set(a.productoId, [...(m.get(a.productoId) ?? []), { oferta: o, presentacionId: a.presentacionId }])
  }
  return m
}

/** Cuántos productos tienen alguna oferta: sin las de vencimiento, solo de vencimiento, y todas. */
export function idsConOferta(ofertas: OfertaErp[], listaId: number) {
  const comunes = new Set<number>(), vencimiento = new Set<number>()
  for (const o of ofertas) {
    if (!aplicaALista(o, listaId)) continue
    for (const a of o.productos) (o.porVencer ? vencimiento : comunes).add(a.productoId)
  }
  return { comunes: [...comunes], vencimiento: [...vencimiento], todas: [...new Set([...comunes, ...vencimiento])] }
}

type ErpPrecios = Pick<ProductoNormalizado, 'precios' | 'presentaciones'>
const r2 = (n: number) => Math.round(n * 100) / 100

/** Tamaño del fraccionado («250 g») de una presentación del ERP; null = el producto suelto. */
export const tamanoDe = (erp: ErpPrecios, presentacionId: number | null) =>
  presentacionId == null ? null : (erp.presentaciones.find((p) => p.id === presentacionId)?.tamano ?? null)

/**
 * Precio por unidad que deja la oferta, si la mecánica lo define: % y precio especial siempre;
 * 3×2, 2.ª unidad y pack, comprando la cantidad de la oferta (para comparar y para la promo).
 */
export function precioUnitario(o: OfertaErp, base: number | null): number | null {
  if (o.tipo === 'precio_fijo') return o.precio > 0 ? r2(o.precio) : null
  if (o.tipo === 'pack') return o.precio > 0 && o.lleva > 0 ? r2(o.precio / o.lleva) : null
  if (base == null) return null
  if (o.tipo === 'porcentaje') return r2(base * (1 - Math.min(100, o.porcentaje) / 100))
  if (o.tipo === 'nxm') return o.lleva > 0 && o.paga > 0 && o.paga < o.lleva ? r2((base * o.paga) / o.lleva) : null
  return r2(base * (1 - Math.min(100, o.porcentaje) / 200)) // segunda unidad: en 2 unidades, la mitad del %
}

/** La oferta que se muestra y que pasa a la pieza: la que deja el precio más bajo; a igualdad, la del producto suelto. */
export function elegirOferta(candidatas: OfertaDeProducto[] | undefined, erp: ErpPrecios, granel: boolean, listaId: number): OfertaDeProducto | null {
  if (!candidatas?.length) return null
  let mejor: { c: OfertaDeProducto; precio: number } | null = null
  for (const c of candidatas) {
    const base = detalleBase(erp, granel, listaId, tamanoDe(erp, c.presentacionId))?.precio ?? null
    const precio = precioUnitario(c.oferta, base) ?? Infinity
    if (!mejor || precio < mejor.precio || (precio === mejor.precio && c.presentacionId == null && mejor.c.presentacionId != null)) mejor = { c, precio }
  }
  return mejor!.c
}

/** Cartel corto: «25 % OFF», «3×2», «Precio especial», «2.ª unidad 50 % OFF», «3 x $ 5.000». */
export function cartelOferta(o: OfertaErp): string {
  const pct = (n: number) => `${Number.isInteger(n) ? n : String(r2(n)).replace('.', ',')} %`
  switch (o.tipo) {
    case 'porcentaje': return `${pct(o.porcentaje)} OFF`
    case 'precio_fijo': return 'Precio especial'
    case 'nxm': return `${o.lleva}×${o.paga}`
    case 'segunda_unidad': return `2.ª unidad ${pct(o.porcentaje)} OFF`
    case 'pack': return `${o.lleva} x ${pesosEnteros(o.precio)}`
  }
}

const DIAS = ['lun.', 'mar.', 'mié.', 'jue.', 'vie.', 'sáb.', 'dom.']
/** «sáb. y dom.», «lun., mié. y vie.»; '' si son todos los días. */
export function textoDias(dias: string): string {
  if (!/^[01]{7}$/.test(dias) || dias === '1111111') return ''
  const n = DIAS.filter((_, i) => dias[i] === '1')
  return n.length > 1 ? `${n.slice(0, -1).join(', ')} y ${n[n.length - 1]}` : (n[0] ?? '')
}

const ddmm = (fecha: string) => `${fecha.slice(8, 10)}/${fecha.slice(5, 7)}`
const diasEntre = (desde: string, hasta: string) => Math.round((Date.parse(`${hasta}T12:00:00Z`) - Date.parse(`${desde}T12:00:00Z`)) / 86_400_000)

/** La fecha de Formosa en que termina (AAAA-MM-DD); null = sin fecha de fin. */
export const hastaFormosa = (o: Pick<OfertaErp, 'hasta'>) => (o.hasta ? hoyFormosa(new Date(o.hasta)) : null)

export type VistaOferta = { cartel: string; linea: string; vencimiento: boolean; precio: number | null; antes: number | null; unidad: string | null }

/**
 * Lo que muestra la tarjeta: cartel, una línea («hasta 15/12 · las 4 sucursales» o
 * «Vence en 12 días · Fontana · hasta agotar stock») y el precio con oferta y el «antes» (si la mecánica da un precio).
 */
export function vistaOferta(
  elegida: OfertaDeProducto, productoId: number, erp: ErpPrecios, granel: boolean, listaId: number,
  sucursales: { id: number; nombre: string }[], hoy: string,
): VistaOferta {
  const o = elegida.oferta
  const tam = tamanoDe(erp, elegida.presentacionId)
  const det = detalleBase(erp, granel, listaId, tam)
  const unico = o.tipo === 'porcentaje' || o.tipo === 'precio_fijo'
  const precio = unico ? precioUnitario(o, det?.precio ?? null) : null
  const nombreSuc = (id: number) => sucursales.find((s) => s.id === id)?.nombre ?? `Sucursal ${id}`
  const lugares = (lista: number[]) => (lista.length ? lista.map(nombreSuc).join(', ') : `las ${sucursales.length || 4} sucursales`)
  const partes: string[] = []
  const medios = o.mediosPago.length ? `solo ${o.medios || o.mediosPago.join(' o ')}` : null
  const venc = o.vencimientos.filter((v) => v.productoId === productoId).sort((a, b) => a.fecha.localeCompare(b.fecha))
  if (o.porVencer && venc.length) {
    const d = diasEntre(hoy, venc[0].fecha)
    partes.push(d <= 0 ? 'Vence hoy' : d === 1 ? 'Vence mañana' : `Vence en ${d} días`, lugares([...new Set(venc.map((v) => v.sucursalId))]), 'hasta agotar stock')
    if (medios) partes.push(medios)
  } else {
    const h = hastaFormosa(o)
    const dias = textoDias(o.dias)
    if (dias) partes.push(dias)
    partes.push(h ? `hasta ${ddmm(h)}` : 'sin fecha de fin', lugares(o.sucursales))
    if (medios) partes.push(medios)
    if (o.porVencer) partes.push('hasta agotar stock')
  }
  return {
    // La medida del fraccionado va con el precio («x250 g»), no en el cartel: así entra en el celular
    cartel: cartelOferta(o),
    linea: partes.join(' · '),
    vencimiento: o.porVencer,
    precio,
    antes: precio != null && det && precio < det.precio ? det.precio : null,
    unidad: det?.unidad ?? null,
  }
}

// ---------------------------------------------------------------------------
// Al crear la pieza: la oferta pasa sola
// ---------------------------------------------------------------------------

/** Pack, 3×2 y 2.ª unidad como mecánica de la pieza (los demás tipos no tienen: son un precio por unidad). */
export function mecanicaDe(o: OfertaErp): MecanicaOferta | null {
  if (o.tipo === 'pack') return limpiarMecanica({ tipo: 'pack', lleva: o.lleva, precio: o.precio })
  if (o.tipo === 'nxm') return limpiarMecanica({ tipo: 'nxm', lleva: o.lleva, paga: o.paga })
  if (o.tipo === 'segunda_unidad') return limpiarMecanica({ tipo: 'segunda', porcentaje: o.porcentaje })
  return null
}

/** Lo que va en la línea chica de NutriOfertas cuando la oferta no es un precio por unidad. */
export function lineaMecanica(o: OfertaErp): string | null {
  if (o.tipo === 'nxm') return `Llevá ${o.lleva}, pagá ${o.paga}`
  if (o.tipo === 'segunda_unidad') return `2.ª unidad al ${cartelOferta(o).slice('2.ª unidad '.length, -' OFF'.length)}`
  if (o.tipo === 'pack') return `${o.lleva} por ${pesosEnteros(o.precio)}`
  return null
}

/**
 * Un producto de NutriOfertas con su oferta: el % como descuento (con «antes» tachado), el precio especial como precio fijo,
 * 3×2 / 2.ª unidad / pack como mecánica, el medio de pago aparte, y «Hasta agotar stock» en la línea chica de las de vencimiento. El fraccionado, si la oferta es de uno.
 */
export function nutriDesdeOferta(e: OfertaDeProducto, erp: ErpPrecios): { descuento: number; precioFijo: number | null; oferta: MecanicaOferta | null; pago: string | null; linea: string | null; presentacion: string | null } {
  const o = e.oferta
  // Desde el 05/12/2026 la mecánica (pack, 3×2, 2.ª unidad) va como dato: en grande en el precio, no en la línea chica;
  // y el medio de pago («Pagando en efectivo») también: va pegado al precio, abajo de la pastilla
  const oferta = mecanicaDe(o)
  const linea = [oferta ? null : lineaMecanica(o), o.porVencer ? TEXTO_VENCIMIENTO : null].filter(Boolean).join(' · ') || null
  return {
    descuento: o.tipo === 'porcentaje' ? Math.min(90, Math.max(0, r2(o.porcentaje))) : 0,
    precioFijo: o.tipo === 'precio_fijo' && o.precio > 0 ? r2(o.precio) : null,
    oferta,
    pago: textoMedios(o),
    linea,
    presentacion: tamanoDe(erp, e.presentacionId),
  }
}

export type ReglaPromoErp = { descuento: number | null; cantidadMinima: number | null; precioFijo: number | null; origen: 'manual' | 'erp'; presentacion: string | null }

/**
 * Una fila de Promo con su oferta: el % como «-25%»; precio especial, 3×2, 2.ª unidad y pack como precio del ERP
 * («3 × $ 4.000», el total de la cantidad de la oferta). Sin precio base para calcular el 3×2, la fila queda sin descuento.
 */
export function filaDesdeOferta(e: OfertaDeProducto, erp: ErpPrecios, granel: boolean, listaId: number): ReglaPromoErp {
  const o = e.oferta
  const presentacion = tamanoDe(erp, e.presentacionId)
  if (o.tipo === 'porcentaje') return { descuento: Math.min(100, Math.max(0, r2(o.porcentaje))), cantidadMinima: null, precioFijo: null, origen: 'manual', presentacion }
  const base = detalleBase(erp, granel, listaId, presentacion)?.precio ?? null
  const unidad = precioUnitario(o, base)
  if (unidad == null) return { descuento: 0, cantidadMinima: null, precioFijo: null, origen: 'manual', presentacion }
  const cantidad = o.tipo === 'precio_fijo' ? null : o.tipo === 'segunda_unidad' ? 2 : o.lleva
  return { descuento: null, cantidadMinima: cantidad && cantidad > 1 ? cantidad : null, precioFijo: unidad, origen: 'erp', presentacion }
}

/**
 * La aclaración del medio de pago en el texto del posteo de una promo: «💵 Pagando en efectivo: tostadas y avena.»
 * (una línea por cada medio distinto). Se pone antes del cierre con la tienda y el WhatsApp.
 */
export function aclaracionMedios(con: { oferta: OfertaErp; nombre: string }[]): string | null {
  const grupos = new Map<string, string[]>()
  for (const x of con) {
    const t = textoMedios(x.oferta)
    if (t) grupos.set(t, [...(grupos.get(t) ?? []), x.nombre])
  }
  if (!grupos.size) return null
  const enumerar = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}` : xs[0])
  return [...grupos].map(([t, ns]) => `💵 ${t}: ${enumerar(ns.map((n) => n.toLowerCase()))}.`).join('\n')
}

export function conAclaracion(posteo: string, aclaracion: string | null): string {
  if (!aclaracion) return posteo
  const i = posteo.indexOf('\n🛒')
  return i >= 0 ? `${posteo.slice(0, i)}\n${aclaracion}${posteo.slice(i)}` : `${posteo}\n${aclaracion}`
}

/** Vigencia de la promo: desde hoy hasta que termina la primera de sus ofertas (sin fecha de fin, la de Configuración). */
export function vigenciaPromo(ofertas: OfertaErp[], hoy: string, hastaPorDefecto: string): { desde: string; hasta: string } {
  const fines = ofertas.map(hastaFormosa).filter((h): h is string => !!h && h >= hoy).sort()
  return { desde: hoy, hasta: fines[0] ?? hastaPorDefecto }
}
