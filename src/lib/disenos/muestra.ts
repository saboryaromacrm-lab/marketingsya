import 'server-only'
import { and, desc, eq, inArray, sql } from 'drizzle-orm'
import { db, esquema } from '@/lib/db'
import { fotoEfectiva } from '@/lib/catalogo/fotos-propias'
import { leerConfig } from '@/lib/configuracion'
import { urlMedia } from '@/lib/media'
import { htmlDePlaca, marcaPieza, productosPieza, type CarruselCargado } from '@/lib/carruseles/datos'
import { ordenarCatalogo } from '@/lib/carruseles/catalogo'
import { cambiarUna, datosCatalogo, datosIniciales, limpiarDatos, placasDe, type DatosHojas, type DatosNutriofertas, type DatosRecetas, type ProductoNutri } from '@/lib/carruseles/tipos'
import { planDePlacas, type FilaPromo, type PromoCargada, type ProductoPromo } from '@/lib/promos/datos'
import { htmlFlyer } from '@/lib/promos/flyer'
import { hoyFormosa, sumarDias } from '@/lib/promos/fechas'
import { ANIMACION_INICIAL, FORMATOS_VIDEO, type FormatoVideo } from '@/lib/video/tipos'
import type { EstiloCarrusel } from '@/lib/db/esquema'
import { formaDe, temaDe, type BaseDiseno, type Tema } from './reglas'
import type { PlantillaIA } from './plantilla-ia'
import { lugarDePlaca } from './adornos-reglas'
import type { BorradorLibre } from './borradores'

const { productos, disenos, disenosVersiones } = esquema

// Vista previa de un diseño con productos de prueba: los «difíciles» (el de nombre más largo, uno de nombre
// corto y uno a granel), elegidos solos del catálogo; Lucas los puede cambiar en el editor del diseño.

const nombre = sql<string>`coalesce(${productos.nombrePiezas}, ${productos.nombreSugerido})`
const sirve = (listaId: number) => sql`not ${productos.dadoDeBaja} and not ${productos.excluirDePiezas} and ${fotoEfectiva} is not null and ${productos.preciosLista} ? ${String(listaId)}`

/** Los productos de prueba de entrada: nombre largo, nombre corto, a granel (y los de más stock para completar). */
/** En el catálogo de marca: los de más stock de una marca con logo (la de más productos con foto, hasta 20). */
export async function productosDePrueba(diseno?: BaseDiseno): Promise<number[]> {
  const { piezas } = await leerConfig()
  const base = sirve(piezas.listaId)
  if (diseno === 'catalogo') {
    const [m] = await db.select({ id: productos.marcaId }).from(productos).innerJoin(esquema.marcas, eq(esquema.marcas.id, productos.marcaId))
      .where(and(base, sql`coalesce(${esquema.marcas.logoPropio}, ${esquema.marcas.logoArchivo}) is not null`))
      .groupBy(productos.marcaId).having(sql`count(*) between 6 and 20`).orderBy(desc(sql`count(*)`), productos.marcaId).limit(1)
    if (m?.id != null) {
      const filas = await db.select({ id: productos.id }).from(productos).where(and(base, eq(productos.marcaId, m.id))).orderBy(desc(productos.stockTotal), productos.id).limit(6)
      if (filas.length) return filas.map((x) => x.id)
    }
  }
  const [largo, corto, granel, stock] = await Promise.all([
    db.select({ id: productos.id }).from(productos).where(and(base, sql`${productos.tipo} <> 'granel'`)).orderBy(desc(sql`length(${nombre})`), desc(productos.stockTotal)).limit(1),
    db.select({ id: productos.id }).from(productos).where(and(base, sql`${productos.tipo} <> 'granel'`, sql`length(${nombre}) between 8 and 18`)).orderBy(desc(productos.stockTotal)).limit(1),
    db.select({ id: productos.id }).from(productos).where(and(base, eq(productos.tipo, 'granel'))).orderBy(desc(productos.stockTotal)).limit(1),
    db.select({ id: productos.id }).from(productos).where(base).orderBy(desc(productos.stockTotal)).limit(6),
  ])
  return [...new Set([...largo, ...corto, ...granel, ...stock].map((x) => x.id))].slice(0, 6)
}

/** Ids que llegan de la dirección («12,40,7»): solo los que existen y sirven para piezas, en el orden pedido. */
export async function productosPedidos(texto: string | null, diseno?: BaseDiseno): Promise<number[]> {
  const ids = [...new Set((texto ?? '').split(',').map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 6)
  if (!ids.length) return productosDePrueba(diseno)
  const { piezas } = await leerConfig()
  const ok = new Set((await db.select({ id: productos.id }).from(productos).where(and(inArray(productos.id, ids), sirve(piezas.listaId)))).map((x) => x.id))
  const validos = ids.filter((x) => ok.has(x))
  return validos.length ? validos : productosDePrueba(diseno)
}

/** Nombres y fotos de los productos de prueba (para mostrarlos en el editor del diseño). */
export async function infoPrueba(ids: number[]) {
  if (!ids.length) return []
  const filas = await db.select({ id: productos.id, nombre, foto: fotoEfectiva, tipo: productos.tipo }).from(productos).where(inArray(productos.id, ids))
  return ids.map((x) => filas.find((f) => f.id === x)).filter((f) => !!f).map((f) => ({ ...f, foto: f.foto ? urlMedia(f.foto) : null }))
}

/** El tema de un diseño en una versión (o con ajustes que todavía no se guardaron, para la vista en vivo). */
export async function temaDeDiseno(id: number, version: number | null, ajustes0?: unknown, plantilla?: PlantillaIA | null, libre?: BorradorLibre | null): Promise<{ base: BaseDiseno; variante: string; tema: Tema } | null> {
  const [d] = await db.select().from(disenos).where(eq(disenos.id, id))
  if (!d) return null
  const [v] = await db.select({ ajustes: disenosVersiones.ajustes }).from(disenosVersiones).where(and(eq(disenosVersiones.disenoId, id), eq(disenosVersiones.numero, version ?? d.version)))
  // Lo editado a mano sin guardar (?lb=) va encima de los ajustes sin guardar (o de los de la versión)
  const ajustes = libre ? { ...((ajustes0 ?? v?.ajustes ?? {}) as Record<string, unknown>), libre: libre.libre, entradas: libre.entradas } : ajustes0
  if (ajustes !== undefined) {
    // Los diseños de la IA: la distribución no viaja en la dirección (es larga); se toma la propuesta (?pl=) o la guardada
    const a = ajustes && typeof ajustes === 'object' ? (ajustes as Record<string, unknown>) : {}
    const guardada = (v?.ajustes as Record<string, unknown> | undefined)?.plantilla
    return { base: d.base, variante: d.variante, tema: temaDe(d.base, { ...a, plantilla: plantilla ?? a.plantilla ?? guardada }) }
  }
  return { base: d.base, variante: d.variante, tema: temaDe(d.base, v?.ajustes) }
}

// ---------------------------------------------------------------------------
// Piezas de muestra (en memoria: no se guardan)
// ---------------------------------------------------------------------------

/** Estilos con «una sola imagen» propia en la vista del diseño (lugar «una»; el catálogo usa la placa de productos). */
const CON_UNA: BaseDiseno[] = ['hojas', 'nutriofertas', 'lanzamiento']
const tieneUna = (base: BaseDiseno) => CON_UNA.includes(base)

export async function carruselDeMuestra(estilo: EstiloCarrusel, ids: number[], tema: Tema, una = false): Promise<CarruselCargado> {
  const config = await leerConfig()
  let datos = datosIniciales(estilo, ids)
  let marca: CarruselCargado['marca'] = null
  if (estilo === 'catalogo' && ids.length) {
    // La marca que más se repite entre los productos de prueba; las placas, por categoría como en una pieza
    const filas = await db.select({ id: productos.id, marcaId: productos.marcaId, categoria: productos.categoria, nombre }).from(productos).where(inArray(productos.id, ids))
    const cuenta = new Map<number, number>()
    for (const f of filas) if (f.marcaId != null) cuenta.set(f.marcaId, (cuenta.get(f.marcaId) ?? 0) + 1)
    const marcaId = [...cuenta.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
    datos = { ...datosCatalogo(marcaId, ordenarCatalogo(filas)), una: { activa: false, titulo: null } }
    marca = await marcaPieza(marcaId)
  }
  if (estilo === 'nutriofertas') {
    const d = datos as DatosNutriofertas
    // El primero con descuento (precio «antes» tachado y sello), el resto sin
    d.productos = d.productos.map((p, i) => ({ ...p, descuento: i === 0 ? config.piezas.descuento || 10 : 0 }))
  }
  if (estilo === 'recetas') {
    const d = datos as DatosRecetas
    d.ingredientes.items = d.ingredientes.items.map((it, i) => ({ ...it, cantidad: ['1 taza', '2 cdas', '100 g', '1', '½ taza'][i] ?? '' }))
    d.preparacion.pasos = ['Mezclá los ingredientes secos en un bowl.', 'Sumá la fruta cortada y el yogur.', 'Terminá con semillas por encima y listo.']
  }
  if (estilo === 'hojas' && ids.length) {
    // Una placa de cada tipo: un producto con descuento, tres juntos, el de granel y el de nombre más largo
    const d = datos as DatosHojas
    const it = (id: number | undefined, descuento = 0): ProductoNutri => ({ id: id ?? null, nombre: null, linea: null, descuento, frase: null, presentacion: null })
    const trio = ids.slice(3, 6).length >= 2 ? ids.slice(3, 6) : ids.slice(0, 3)
    d.placas = [
      { tipo: 'uno', frase: null, titulo: null, linea: null, productos: [it(ids[0], config.piezas.descuento || 10)] },
      { tipo: 'trio', frase: null, titulo: null, linea: null, productos: trio.map((x) => it(x)) },
      ...(ids[2] != null ? [{ tipo: 'uno' as const, frase: null, titulo: null, linea: null, productos: [it(ids[2])] }] : []),
      ...(ids[1] != null ? [{ tipo: 'uno' as const, frase: null, titulo: null, linea: null, productos: [it(ids[1])] }] : []),
    ]
  }
  if (una) {
    datos = cambiarUna(estilo, datos, true, ids[0] ?? null)
    if (estilo === 'lanzamiento') (datos as { una: { conPrecio?: boolean } }).una.conPrecio = true
  }
  const limpios = limpiarDatos(estilo, datos)
  const prods = await productosPieza(ids)
  const carrusel = {
    id: 0, estilo, titulo: 'Muestra', listaId: config.piezas.listaId, datos: limpios as unknown as Record<string, unknown>, textoPosteo: null,
    formatos: { carrusel: true, historia: true }, animacion: ANIMACION_INICIAL, exportacionId: null, disenoId: null, disenoVersion: null,
    creadoEn: new Date(), actualizadoEn: new Date(),
  } as unknown as CarruselCargado['carrusel']
  return { carrusel, datos: limpios, productos: prods, contacto: config.contacto, tema, diseno: null, disenoVersion: 1, marca }
}

export async function promoDeMuestra(variante: string, ids: number[], tema: Tema): Promise<PromoCargada> {
  const config = await leerConfig()
  const hoy = hoyFormosa()
  const prods = await productosPieza(ids)
  const mapa = new Map<number, ProductoPromo>([...prods.values()].map((p) => [p.id, { id: p.id, nombre: p.nombre, foto: p.foto, erp: p.erp, tipo: p.granel ? 'granel' : 'unidad', dadoDeBaja: p.dadoDeBaja }]))
  const usados = ids.filter((x) => mapa.has(x))
  const fila = (orden: number, tipo: FilaPromo['tipo'], items: number[], descuento: number, cantidadMinima: number | null = null): FilaPromo =>
    ({ id: orden, promoId: 0, orden, tipo, titulo: null, descuento, cantidadMinima, precioFijo: null, origen: 'manual', productos: items.map((id) => ({ id })) }) as FilaPromo
  // Una fila sola con descuento, una con mínimo («X6 -15%») y un grupo con el resto
  const filas: FilaPromo[] = [
    ...(usados[0] ? [fila(0, 'producto', [usados[0]], config.piezas.descuento || 10)] : []),
    ...(usados[1] ? [fila(1, 'producto', [usados[1]], 15, 6)] : []),
    ...(usados.length > 2 ? [fila(2, 'grupo', usados.slice(2, 6), 10)] : []),
  ]
  const promo = {
    id: 0, titulo: 'PROMOCIONES', desde: hoy, hasta: sumarDias(hoy, 7), diseno: variante === '2' ? '2' : '1', listaId: config.piezas.listaId,
    formatos: { historia: true, feed: true, uno: true, reel: true, historiaVideo: false, videoFeed: false }, textoPosteo: null, animacion: ANIMACION_INICIAL,
    exportacionId: null, disenoId: null, disenoVersion: null, creadoEn: new Date(), actualizadoEn: new Date(),
  } as unknown as PromoCargada['promo']
  return { promo, filas, contacto: config.contacto, tema, diseno: null, disenoVersion: 1, variante: variante === '2' ? '2' : '1', productos: mapa }
}

export type FormatoMuestra = 'feed' | 'historia' | 'uno'

/** Las placas que se pueden ver en la vista previa de un diseño (número y nombre). */
/** (Con su «lugar»: el tipo de placa donde van los adornos de la biblioteca.) */
/** `forma`: la del diseño. */
export async function placasDeMuestra(base: BaseDiseno, variante: string, ids: number[], forma?: string | null): Promise<{ n: number; nombre: string; formato: FormatoMuestra; lugar: string }[]> {
  const tema = temaDe(base, forma ? { forma } : undefined)
  if (base === 'promo') {
    const plan = planDePlacas(await promoDeMuestra(variante, ids, tema))
    return plan.map((p, i) => ({ n: i + 1, nombre: { historia: 'Historia', feed: 'Feed', uno: 'Uno' }[p.formato] + (p.paginas > 1 ? ` ${p.pagina}` : ''), formato: p.formato, lugar: p.formato }))
  }
  const c = await carruselDeMuestra(base, ids, tema)
  const hojas = base === 'hojas' ? (c.datos as DatosHojas).placas : []
  const placas = placasDe(base, c.datos, forma).map((p, i) => ({
    n: i + 1, nombre: p.nombre, formato: 'feed' as const, lugar: lugarDePlaca(base, p.clave, hojas[Number(p.clave.split('-')[1])]?.tipo),
  }))
  // Al final, la «una sola imagen» (feed propio y su historia)
  return tieneUna(base) ? [...placas, { n: placas.length + 1, nombre: 'Una imagen', formato: 'feed' as const, lugar: 'una' }] : placas
}

/** HTML final de la placa N (o su historia) de un diseño, con productos de prueba. */
export async function htmlMuestra(base: BaseDiseno, variante: string, tema: Tema, ids: number[], n: number, historia: boolean): Promise<string | null> {
  if (base === 'promo') {
    const plan = planDePlacas(await promoDeMuestra(variante, ids, tema))
    const p = plan[n - 1]
    return p ? htmlFlyer(p.datos) : null
  }
  const c = await carruselDeMuestra(base, ids, tema)
  const total = placasDe(base, c.datos, formaDe(tema)).length
  if (n === total + 1 && tieneUna(base)) return htmlDePlaca(await carruselDeMuestra(base, ids, tema, true), 1, historia)
  return htmlDePlaca(c, n, historia)
}

export async function videoMuestra(base: BaseDiseno, variante: string, tema: Tema, ids: number[], formato: FormatoVideo, vista: boolean) {
  const { videoDeCargado } = await import('@/lib/video/piezas')
  if (base === 'promo') return videoDeCargado({ tipo: 'promo', d: await promoDeMuestra(variante, ids, tema) }, formato, vista)
  return videoDeCargado({ tipo: 'carrusel', c: await carruselDeMuestra(base, ids, tema) }, formato, vista)
}

export { FORMATOS_VIDEO }
