import 'server-only'
import { asc, eq, ilike, inArray, sql } from 'drizzle-orm'
import { db, esquema } from '@/lib/db'
import { fotoEfectiva } from '@/lib/catalogo/fotos-propias'
import { urlMedia } from '@/lib/media'
import type { ItemFila, TipoFila } from '@/lib/db/esquema'
import type { ProductoNormalizado } from '@/lib/catalogo/tipos'
import { claveCabeza, detalleBase, nombresCortos, paginar, pesosPromo, precioBase, precioPromo, separarMedida, textoOferta, textoPrecioErp, tituloComun, type Formato } from './calculo'
import { textoVigencia } from './fechas'
import type { BloqueFlyer, DatosFlyer, ItemFlyer } from './flyer'
import { celdaFiesta, notaOferta, pagoComun } from './flyer'
import type { CeldaFiesta } from '@/lib/piezas/fiesta'
import { repartoParejo, tandas } from '@/lib/carruseles/tipos'
import { leerConfig } from '@/lib/configuracion'
import { temaDePieza } from '@/lib/disenos/datos'
import { formaDe } from '@/lib/disenos/reglas'
import { conEnlace, limpiarEnlace } from '@/lib/enlaces/reglas'

const { promos, promoFilas, productos, listas } = esquema

export type FilaPromo = typeof promoFilas.$inferSelect
export type ProductoPromo = { id: number; nombre: string; foto: string | null; erp: ProductoNormalizado; tipo: string; dadoDeBaja: boolean }

export async function cargarPromo(id: number) {
  const [promo] = await db.select().from(promos).where(eq(promos.id, id))
  if (!promo) return null
  const filas = await db.select().from(promoFilas).where(eq(promoFilas.promoId, id)).orderBy(asc(promoFilas.orden))
  const ids = [...new Set(filas.flatMap((f) => f.productos.map((p) => p.id)))]
  const prods = ids.length
    ? await db
        .select({ id: productos.id, nombre: sql<string>`coalesce(${productos.nombrePiezas}, ${productos.nombreSugerido})`, foto: fotoEfectiva, erp: productos.erp, tipo: productos.tipo, dadoDeBaja: productos.dadoDeBaja })
        .from(productos)
        .where(inArray(productos.id, ids))
    : []
  const [{ contacto }, diseno] = await Promise.all([leerConfig(), temaDePieza('promo', promo.disenoId, promo.disenoVersion)])
  // La variante (logo en círculo o cinta verde) sale del diseño elegido
  const variante: '1' | '2' = diseno.diseno ? (diseno.diseno.variante === '2' ? '2' : '1') : promo.diseno
  return { promo, filas, contacto: conEnlace(contacto, limpiarEnlace(promo.enlace)), tema: diseno.tema, diseno: diseno.diseno, disenoVersion: diseno.version, variante, productos: new Map<number, ProductoPromo>(prods.map((p) => [p.id, { ...p, foto: p.foto ? urlMedia(p.foto) : null }])) }
}
export type PromoCargada = NonNullable<Awaited<ReturnType<typeof cargarPromo>>>

/** Precio base y promo de un producto dentro de una fila. */
export function preciosDe(p: ProductoPromo | undefined, item: ItemFila, fila: Pick<FilaPromo, 'descuento' | 'cantidadMinima' | 'precioFijo'>, listaId: number) {
  const base = p ? precioBase(p.erp, listaId, item.presentacion) : null
  return { base, promo: precioPromo(base, fila) }
}

/** Un producto como lo dibuja el flyer: precio promo con su unidad («c/u», «el kg», «x250 g»). */
function itemFlyer(p: ProductoPromo | undefined, item: ItemFila, fila: FilaPromo, listaId: number, corto: { nombre: string; tam: string | null }): ItemFlyer {
  const det = p ? detalleBase(p.erp, p.tipo === 'granel', listaId, item.presentacion) : null
  const base = det?.precio ?? null
  const promo = precioPromo(base, fila)
  const comun = { nombre: item.nombre || corto.nombre, tam: item.tam ?? corto.tam, foto: p?.foto ?? null, pago: fila.pago ?? null }
  // Promo del ERP por cantidad: un solo precio, entero y claro («3 × $ 2.300»)
  if (fila.precioFijo != null && fila.cantidadMinima && fila.cantidadMinima > 1) {
    const n = fila.cantidadMinima
    return { ...comun, precio: textoPrecioErp(fila.precioFijo, n), unidad: '', antes: base != null && base * n > fila.precioFijo * n ? textoPrecioErp(base, n) : null }
  }
  return {
    ...comun,
    precio: promo != null ? pesosPromo(promo) : null,
    unidad: det?.unidad ?? 'c/u',
    antes: base != null && promo != null && promo < base ? pesosPromo(base) : null,
  }
}

/** Cada fila de la promo pasada a lo que dibuja el flyer (los productos [desde, hasta)). */
const sinPago = (b: BloqueFlyer): BloqueFlyer => (b.tipo === 'grupo' ? { ...b, items: b.items.map((x) => ({ ...x, pago: null })) } : { ...b, item: { ...b.item, pago: null } })

export function bloque(d: PromoCargada, i: number, desde: number, hasta: number): BloqueFlyer {
  return bloqueDe(d, i, desde, hasta)
}

function bloqueDe(d: PromoCargada, i: number, desde: number, hasta: number): BloqueFlyer {
  const fila = d.filas[i]
  const lista = d.promo.listaId
  const prods = fila.productos.map((it) => d.productos.get(it.id))
  const nombres = prods.map((p) => p?.nombre ?? 'Producto')
  const cortos = nombresCortos(nombres)
  const oferta = textoOferta(fila)
  const items = fila.productos.map((it, k) => itemFlyer(prods[k], it, fila, lista, cortos[k]))
  if (fila.tipo === 'grupo') {
    return { tipo: 'grupo', titulo: fila.titulo || tituloComun(nombres) || 'Promo', oferta, items: items.slice(desde, hasta), continuacion: desde > 0 }
  }
  if (fila.tipo === 'variantes') {
    const medidas = new Set(cortos.map((c) => c.tam))
    const medida = medidas.size === 1 ? [...medidas][0] : null
    const t = separarMedida(fila.titulo || tituloComun(nombres))
    // Si los sabores cuestan distinto, va el más barato con «desde» (nunca un precio que no corresponde)
    const conPrecio = fila.productos.map((it, k) => ({ k, v: precioPromo(preciosDe(prods[k], it, fila, lista).base, fila) })).filter((x) => x.v != null)
    const menor = conPrecio.sort((a, b) => a.v! - b.v!)[0]
    const distintos = new Set(conPrecio.map((x) => x.v)).size > 1
    const item = menor ? { ...items[menor.k], desde: distintos } : items[0]
    return { tipo: 'variantes', nombre: t.nombre, tam: t.tam ?? medida, oferta, variantes: items.map((it) => it.nombre), item }
  }
  const t = separarMedida(fila.titulo || nombres[0])
  return { tipo: 'producto', nombre: t.nombre, tam: t.tam, oferta, item: items[0] }
}

export type Placa = { formato: Formato; pagina: number; paginas: number; datos: DatosFlyer }

/** Todas las placas que salen de la promo, en orden: historias, feed y uno por producto. */
export function planDePlacas(d: PromoCargada): Placa[] {
  if (formaDe(d.tema) === 'fiesta') return planFiesta(d)
  const { promo, filas } = d
  // Medio de pago: si todas las filas tienen el mismo, va una sola vez al lado de la fecha (y no en cada precio)
  const pago = pagoComun(d.filas)
  const vigencia = textoVigencia(promo.desde, promo.hasta)
  const base = { titulo: promo.titulo, vigencia: pago ? `${vigencia} · ${pago.toUpperCase()}` : vigencia, diseno: d.variante, contacto: d.contacto, tema: d.tema }
  const bloque = (dd: PromoCargada, i: number, desde: number, hasta: number) => (pago ? sinPago(bloqueDe(dd, i, desde, hasta)) : bloqueDe(dd, i, desde, hasta))
  const placas: Placa[] = []
  for (const formato of ['historia', 'feed'] as const) {
    if (!promo.formatos[formato]) continue
    const paginas = paginar(filas, formato, claveCabeza(d.variante, formaDe(d.tema)))
    paginas.forEach((bloques, n) =>
      placas.push({ formato, pagina: n + 1, paginas: paginas.length, datos: { ...base, formato, pagina: n + 1, paginas: paginas.length, bloques: bloques.map((b) => bloque(d, b.fila, b.desde, b.hasta)) } }),
    )
  }
  if (promo.formatos.uno) {
    const unos = filas.flatMap((f, i) => f.productos.map((_, k) => ({ i, k })))
    unos.forEach(({ i, k }, n) => {
      const b = bloque(d, i, 0, d.filas[i].productos.length)
      // En «uno por producto» cada producto va solo, con su nombre completo
      const p = d.productos.get(d.filas[i].productos[k].id)
      const item = b.tipo === 'grupo' ? b.items[k] : itemFlyer(p, d.filas[i].productos[k], d.filas[i], promo.listaId, separarMedida(p?.nombre ?? ''))
      const t = separarMedida(d.filas[i].tipo === 'producto' ? (d.filas[i].titulo || p?.nombre || '') : (p?.nombre ?? ''))
      placas.push({ formato: 'uno', pagina: n + 1, paginas: unos.length, datos: { ...base, formato: 'uno', pagina: n + 1, paginas: unos.length, bloques: [{ tipo: 'producto', nombre: t.nombre, tam: t.tam, oferta: b.oferta, item: { ...item, desde: false, ...(pago ? { pago: null } : {}) } }] } })
    })
  }
  return placas
}

/** Cuántos productos entran por placa en «Ahorrá y festejá». */
export const POR_PLACA_FIESTA = { historia: 6, feed: 4 } as const

/** Los productos de la promo como casilleros de «Ahorrá y festejá»: uno por producto; las variantes en uno solo («desde»). */
export function celdasFiesta(d: PromoCargada): CeldaFiesta[] {
  const conMedida = (n: string, tam: string | null) => [n, tam].filter(Boolean).join(' ')
  return d.filas.flatMap((fila, i) => {
    const b = bloqueDe(d, i, 0, fila.productos.length)
    const nota = notaOferta(b.oferta)
    if (b.tipo !== 'grupo') return [celdaFiesta(conMedida(b.nombre, b.tam), b.item, nota)]
    // Cada producto del grupo en su casillero, con su nombre completo (el corto del grupo no se entiende solo)
    return b.items.map((it, k) => {
      const p = d.productos.get(fila.productos[k].id)
      const t = separarMedida(p?.nombre || it.nombre)
      return celdaFiesta(conMedida(t.nombre, t.tam), it, nota)
    })
  })
}

/** «Ahorrá y festejá»: la misma cabeza en cada placa y los productos repartidos parejo (6 en la historia, 4 en el feed). */
function planFiesta(d: PromoCargada): Placa[] {
  const { promo } = d
  const base = { titulo: promo.titulo, vigencia: textoVigencia(promo.desde, promo.hasta), diseno: d.variante, contacto: d.contacto, tema: d.tema }
  const celdas = celdasFiesta(d)
  const placas: Placa[] = []
  for (const formato of ['historia', 'feed'] as const) {
    if (!promo.formatos[formato]) continue
    const partes = tandas(repartoParejo(celdas.length, POR_PLACA_FIESTA[formato]))
    partes.forEach(({ desde, cuantos }, n) =>
      placas.push({ formato, pagina: n + 1, paginas: partes.length, datos: { ...base, formato, pagina: n + 1, paginas: partes.length, bloques: [], celdas: celdas.slice(desde, desde + cuantos) } }),
    )
  }
  if (promo.formatos.uno) {
    const unos = d.filas.flatMap((f, i) => f.productos.map((_, k) => ({ i, k })))
    unos.forEach(({ i, k }, n) => {
      const fila = d.filas[i]
      const p = d.productos.get(fila.productos[k].id)
      const b = bloqueDe(d, i, 0, fila.productos.length)
      const item = b.tipo === 'grupo' ? b.items[k] : itemFlyer(p, fila.productos[k], fila, promo.listaId, separarMedida(p?.nombre ?? ''))
      const t = separarMedida(fila.tipo === 'producto' ? (fila.titulo || p?.nombre || '') : (p?.nombre ?? ''))
      placas.push({ formato: 'uno', pagina: n + 1, paginas: unos.length, datos: { ...base, formato: 'uno', pagina: n + 1, paginas: unos.length, bloques: [{ tipo: 'producto', nombre: t.nombre, tam: t.tam, oferta: b.oferta, item: { ...item, desde: false } }] } })
    })
  }
  return placas
}

export const rutaPlaca = (promoId: number, p: Pick<Placa, 'formato' | 'pagina'>) => `/render/promo/${promoId}?formato=${p.formato}&pagina=${p.pagina}`

/**
 * Promos cargadas en el ERP (lista «Promo»): se suman solas a cada promo nueva.
 * La lista se busca por nombre, no por número, por si cambia en el ERP.
 */
async function productosDeListaPromo() {
  const [lista] = await db.select({ id: listas.id }).from(listas).where(ilike(listas.nombre, 'promo%')).limit(1)
  if (!lista) return { lista: null, filas: [] }
  const filas = await db
    .select({ id: productos.id, nombre: sql<string>`coalesce(${productos.nombrePiezas}, ${productos.nombreSugerido})`, precios: productos.preciosLista, foto: fotoEfectiva })
    .from(productos)
    .where(sql`not ${productos.dadoDeBaja} and not ${productos.excluirDePiezas} and ${productos.preciosLista} ? ${String(lista.id)}`)
  return { lista, filas }
}

/** Promos del ERP que no se pueden sumar porque el producto no tiene foto (para avisar en el editor). */
export async function erpSinFoto(): Promise<{ id: number; nombre: string }[]> {
  const { filas } = await productosDeListaPromo()
  return filas.filter((f) => !f.foto).map((f) => ({ id: f.id, nombre: f.nombre }))
}

export async function filasDelErp(): Promise<{ tipo: TipoFila; precioFijo: number; cantidadMinima: number | null; productos: ItemFila[] }[]> {
  const { lista, filas: todas } = await productosDeListaPromo()
  if (!lista) return []
  // Sin foto no se suma (una placa con «Sin foto» no sale): se avisa en el editor con erpSinFoto()
  const filas = todas.filter((f) => f.foto)
  return filas.map((f) => {
    const x = f.precios[String(lista.id)]
    return { tipo: 'producto' as const, precioFijo: x.precio, cantidadMinima: x.unidades > 1 ? x.unidades : null, productos: [{ id: f.id, presentacion: x.presentacion }] }
  })
}
