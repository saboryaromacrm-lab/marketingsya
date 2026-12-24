'use server'

import { and, eq, inArray, sql } from 'drizzle-orm'
import { db, esquema } from '@/lib/db'
import { fotoEfectiva } from '@/lib/catalogo/fotos-propias'
import { urlMedia } from '@/lib/media'
import { estadoIA } from '@/lib/ia/claude'
import { disponibilidad } from '@/lib/ia/disponibilidad'
import {
  confirmarFuentes, costoCualidades, costoCualidadesMarca, pedirCualidades, pedirCualidadesMarca, sumarAMano, sumarAManoMarca,
} from '@/lib/cualidades/buscar'
import {
  colgada, cualidadesDelErp, eleccionValida, limpiarCualidades, limpiarFuentesMarca, limpiarPastillas, limpiarUso,
  type Cualidad, type CualidadesProducto, type FuentesMarca,
} from '@/lib/cualidades/reglas'

const { productos, marcas } = esquema
const MAX_IDS = 30

export type ProductoCualidades = {
  id: number
  nombre: string
  foto: string | null
  marcaId: number | null
  cualidades: CualidadesProducto | null
  erp: Cualidad[] // lo que ya dice el ERP (nombre y etiquetas): se puede elegir sin buscar
  /** true = se cambió en este producto; false = lleva lo elegido en su marca (si tiene marca). */
  propias: boolean
  pastillas: string[] // las suyas (valen si propias o si no tiene marca)
  uso: string | null
}
export type MarcaCualidades = {
  id: number
  nombre: string
  fuentes: FuentesMarca | null
  cualidades: CualidadesProducto | null
  pastillas: string[] // lo elegido en la marca: lo llevan todos sus productos que no se cambiaron
  uso: string | null
  enPieza: number // productos de la marca en esta pieza
  total: number // productos de la marca en el catálogo (activos)
  costo: string // lo que sale buscarla (la primera vez suma su web y sus redes)
}
/** Lo que muestra el cuadro «Cualidades» de los editores. */
export type VistaCualidades = {
  productos: ProductoCualidades[]
  marcas: MarcaCualidades[]
  ia: { disponible: boolean; motivo: string | null; costo: string }
  buscando: boolean
}
type Respuesta = Promise<VistaCualidades | { error: string }>

const idsLimpios = (ids: unknown): number[] => (Array.isArray(ids) ? [...new Set(ids.map(Number).filter((x) => Number.isInteger(x) && x > 0))].slice(0, MAX_IDS) : [])
// Una búsqueda colgada (se reinició el servidor) se muestra con error para poder pedirla de nuevo
const sinColgar = (c: CualidadesProducto | null): CualidadesProducto | null => (c?.estado === 'buscando' && colgada(c.pedidoEn) ? { ...c, estado: 'error', error: 'La búsqueda se cortó. Probá de nuevo.' } : c)

export async function vistaCualidades(ids0: number[]): Promise<VistaCualidades> {
  const ids = idsLimpios(ids0)
  const [filas, estado] = await Promise.all([
    ids.length
      ? db.select({
        id: productos.id, nombre: sql<string>`coalesce(${productos.nombrePiezas}, ${productos.nombreSugerido})`, foto: fotoEfectiva, marcaId: productos.marcaId,
        cualidades: productos.cualidades, pastillas: productos.pastillas, uso: productos.usoPiezas, propias: productos.cualidadesPropias,
        nombreErp: productos.nombreErp, etiquetas: productos.etiquetas,
      }).from(productos).where(inArray(productos.id, ids))
      : [],
    estadoIA(),
  ])
  const marcaIds = [...new Set(filas.map((f) => f.marcaId).filter((x): x is number => x != null))]
  const [ms, totales] = marcaIds.length
    ? await Promise.all([
      db.select({ id: marcas.id, nombre: marcas.nombre, fuentes: marcas.fuentes, cualidades: marcas.cualidades, pastillas: marcas.pastillas, uso: marcas.usoPiezas }).from(marcas).where(inArray(marcas.id, marcaIds)),
      db.select({ marcaId: productos.marcaId, n: sql<number>`count(*)::int` }).from(productos).where(and(inArray(productos.marcaId, marcaIds), eq(productos.dadoDeBaja, false))).groupBy(productos.marcaId),
    ])
    : [[], []]
  const orden = new Map(ids.map((x, i) => [x, i]))
  const prods = filas
    .map((f) => ({ id: f.id, nombre: f.nombre, foto: f.foto ? urlMedia(f.foto) : null, marcaId: f.marcaId, cualidades: sinColgar(limpiarCualidades(f.cualidades)), erp: cualidadesDelErp({ nombre: f.nombreErp, etiquetas: f.etiquetas }), propias: f.propias, pastillas: f.pastillas, uso: f.uso }))
    .sort((a, b) => (orden.get(a.id) ?? 0) - (orden.get(b.id) ?? 0))
  const ia = disponibilidad(estado, costoCualidades())
  const total = new Map(totales.map((t) => [t.marcaId, t.n]))
  // Las marcas en el orden en que aparecen sus productos en la pieza
  const ordenMarca = new Map<number, number>()
  prods.forEach((p, i) => { if (p.marcaId != null && !ordenMarca.has(p.marcaId)) ordenMarca.set(p.marcaId, i) })
  const vistaMarcas = ms
    .map((m) => {
      const fuentes = limpiarFuentesMarca(m.fuentes)
      return {
        id: m.id, nombre: m.nombre, fuentes, cualidades: sinColgar(limpiarCualidades(m.cualidades)), pastillas: limpiarPastillas(m.pastillas), uso: limpiarUso(m.uso),
        enPieza: prods.filter((p) => p.marcaId === m.id).length, total: total.get(m.id) ?? 0,
        costo: costoCualidadesMarca(!!fuentes && fuentes.estado !== 'error'),
      }
    })
    .sort((a, b) => (ordenMarca.get(a.id) ?? 0) - (ordenMarca.get(b.id) ?? 0))
  return {
    productos: prods,
    marcas: vistaMarcas,
    ia: { disponible: ia.disponible, motivo: ia.motivo, costo: ia.costo },
    buscando: prods.some((p) => p.cualidades?.estado === 'buscando') || vistaMarcas.some((m) => m.cualidades?.estado === 'buscando' || m.fuentes?.estado === 'buscando'),
  }
}

/** «Buscar cualidades de {marca}»: lo que vale para toda la línea (mirando primero los envases de esta pieza). */
export async function accionBuscarMarca(marcaId: number, ids0: number[], deNuevo = false): Respuesta {
  const ids = idsLimpios(ids0)
  const deLaMarca = await db.select({ id: productos.id }).from(productos).where(and(inArray(productos.id, ids.length ? ids : [0]), eq(productos.marcaId, Number(marcaId))))
  const r = await pedirCualidadesMarca(Number(marcaId), deLaMarca.map((x) => x.id), deNuevo)
  if ('error' in r) return { error: r.error }
  return vistaCualidades(ids)
}

/** «Buscar solo este producto» (o «Buscar de nuevo»). */
export async function accionBuscarProducto(productoId: number, ids0: number[], deNuevo = false): Respuesta {
  const r = await pedirCualidades([Number(productoId)], deNuevo)
  if ('error' in r) return { error: r.error }
  if (!r.pedidos) return { error: 'Este producto ya tiene sus cualidades buscadas. Para buscar otra vez, usá «Buscar de nuevo».' }
  return vistaCualidades(ids0)
}

/** Lo elegido en la marca: hasta 3 pastillas y el uso, de lo que está en su lista. Lo llevan todos sus productos sin cambios. */
export async function accionElegirMarca(marcaId: number, pastillas: string[], uso: string | null, ids0: number[]): Respuesta {
  const [m] = await db.select({ cualidades: marcas.cualidades }).from(marcas).where(eq(marcas.id, Number(marcaId)))
  if (!m) return { error: 'Esa marca ya no existe.' }
  const e = eleccionValida(pastillas, uso, [limpiarCualidades(m.cualidades)?.items ?? []])
  await db.update(marcas).set({ pastillas: e.pastillas, usoPiezas: e.uso }).where(eq(marcas.id, Number(marcaId)))
  return vistaCualidades(ids0)
}

/** Lo elegido en un producto: hasta 3 pastillas y el uso, de su lista o de la de su marca. Queda «cambiado en este producto». */
export async function accionElegirCualidades(productoId: number, pastillas: string[], uso: string | null, ids0: number[]): Respuesta {
  const [f] = await db.select({ cualidades: productos.cualidades, marca: marcas.cualidades, nombreErp: productos.nombreErp, etiquetas: productos.etiquetas }).from(productos).leftJoin(marcas, eq(marcas.id, productos.marcaId)).where(eq(productos.id, Number(productoId)))
  if (!f) return { error: 'Ese producto ya no existe.' }
  const e = eleccionValida(pastillas, uso, [limpiarCualidades(f.cualidades)?.items ?? [], cualidadesDelErp({ nombre: f.nombreErp, etiquetas: f.etiquetas }), limpiarCualidades(f.marca)?.items ?? []])
  await db.update(productos).set({ pastillas: e.pastillas, usoPiezas: e.uso, cualidadesPropias: true }).where(eq(productos.id, Number(productoId)))
  return vistaCualidades(ids0)
}

/** «Volver a lo de la marca»: el producto deja lo suyo y lleva otra vez lo elegido en su marca. */
export async function accionComoLaMarca(productoId: number, ids0: number[]): Respuesta {
  await db.update(productos).set({ pastillas: [], usoPiezas: null, cualidadesPropias: false }).where(eq(productos.id, Number(productoId)))
  return vistaCualidades(ids0)
}

export async function accionConfirmarFuentes(marcaId: number, v: { web: string; instagram: string; facebook: string; nombreEnvase: string }, ids0: number[]): Respuesta {
  const r = await confirmarFuentes(Number(marcaId), v)
  if ('error' in r) return { error: r.error ?? 'No se pudo guardar.' }
  return vistaCualidades(ids0)
}

export async function accionSumarCualidad(productoId: number, texto: string, tipo: 'sello' | 'uso', ids0: number[]): Respuesta {
  const r = await sumarAMano(Number(productoId), texto, tipo === 'uso' ? 'uso' : 'sello')
  if ('error' in r) return { error: r.error }
  return vistaCualidades(ids0)
}

export async function accionSumarCualidadMarca(marcaId: number, texto: string, tipo: 'sello' | 'uso', ids0: number[]): Respuesta {
  const r = await sumarAManoMarca(Number(marcaId), texto, tipo === 'uso' ? 'uso' : 'sello')
  if ('error' in r) return { error: r.error }
  return vistaCualidades(ids0)
}

/** Para seguir la búsqueda mientras corre (cada 2 s). */
export async function accionVerCualidades(ids0: number[]): Promise<VistaCualidades> {
  return vistaCualidades(ids0)
}
