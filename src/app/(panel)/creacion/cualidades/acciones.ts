'use server'

import { eq, inArray, sql } from 'drizzle-orm'
import { db, esquema } from '@/lib/db'
import { fotoEfectiva } from '@/lib/catalogo/fotos-propias'
import { urlMedia } from '@/lib/media'
import { estadoIA } from '@/lib/ia/claude'
import { disponibilidad } from '@/lib/ia/disponibilidad'
import { confirmarFuentes, costoCualidades, pedirCualidades, sumarAMano } from '@/lib/cualidades/buscar'
import {
  claveDe, colgada, limpiarCualidades, limpiarFuentesMarca, limpiarPastillas, limpiarUso,
  type CualidadesProducto, type FuentesMarca,
} from '@/lib/cualidades/reglas'

const { productos, marcas } = esquema
const MAX_IDS = 30

export type ProductoCualidades = {
  id: number
  nombre: string
  foto: string | null
  marcaId: number | null
  cualidades: CualidadesProducto | null
  pastillas: string[]
  uso: string | null
}
export type MarcaCualidades = { id: number; nombre: string; fuentes: FuentesMarca | null }
/** Lo que muestra el cuadro «Cualidades» de los editores. */
export type VistaCualidades = {
  productos: ProductoCualidades[]
  marcas: MarcaCualidades[]
  ia: { disponible: boolean; motivo: string | null; costo: string }
  buscando: boolean
}

const idsLimpios = (ids: unknown): number[] => (Array.isArray(ids) ? [...new Set(ids.map(Number).filter((x) => Number.isInteger(x) && x > 0))].slice(0, MAX_IDS) : [])

export async function vistaCualidades(ids0: number[]): Promise<VistaCualidades> {
  const ids = idsLimpios(ids0)
  const [filas, estado] = await Promise.all([
    ids.length
      ? db.select({
        id: productos.id, nombre: sql<string>`coalesce(${productos.nombrePiezas}, ${productos.nombreSugerido})`, foto: fotoEfectiva, marcaId: productos.marcaId,
        cualidades: productos.cualidades, pastillas: productos.pastillas, uso: productos.usoPiezas,
      }).from(productos).where(inArray(productos.id, ids))
      : [],
    estadoIA(),
  ])
  const marcaIds = [...new Set(filas.map((f) => f.marcaId).filter((x): x is number => x != null))]
  const ms = marcaIds.length ? await db.select({ id: marcas.id, nombre: marcas.nombre, fuentes: marcas.fuentes }).from(marcas).where(inArray(marcas.id, marcaIds)) : []
  const orden = new Map(ids.map((x, i) => [x, i]))
  const prods = filas
    .map((f) => {
      const c = limpiarCualidades(f.cualidades)
      // Una búsqueda colgada (se reinició el servidor) se muestra con error para poder pedirla de nuevo
      const cualidades = c?.estado === 'buscando' && colgada(c.pedidoEn) ? { ...c, estado: 'error' as const, error: 'La búsqueda se cortó. Probá de nuevo.' } : c
      return { id: f.id, nombre: f.nombre, foto: f.foto ? urlMedia(f.foto) : null, marcaId: f.marcaId, cualidades, pastillas: f.pastillas, uso: f.uso }
    })
    .sort((a, b) => (orden.get(a.id) ?? 0) - (orden.get(b.id) ?? 0))
  const ia = disponibilidad(estado, costoCualidades())
  return {
    productos: prods,
    marcas: ms.map((m) => ({ id: m.id, nombre: m.nombre, fuentes: limpiarFuentesMarca(m.fuentes) })),
    ia: { disponible: ia.disponible, motivo: ia.motivo, costo: ia.costo },
    buscando: prods.some((p) => p.cualidades?.estado === 'buscando') || ms.some((m) => limpiarFuentesMarca(m.fuentes)?.estado === 'buscando'),
  }
}

/** «Buscar cualidades»: los productos sin resultados (o uno solo, con «Buscar de nuevo»). */
export async function accionBuscarCualidades(ids0: number[], deNuevo: number | null = null): Promise<VistaCualidades | { error: string }> {
  const ids = idsLimpios(ids0)
  const r = await pedirCualidades(deNuevo != null ? [Number(deNuevo)] : ids, deNuevo != null)
  if ('error' in r) return { error: r.error }
  if (!r.pedidos) return { error: 'Todos los productos ya tienen sus cualidades buscadas. Para buscar otra vez, usá «Buscar de nuevo» en cada uno.' }
  return vistaCualidades(ids)
}

/** Lo que Lucas elige para la pieza: hasta 3 pastillas y un uso. Solo de lo que está en la lista del producto. */
export async function accionElegirCualidades(productoId: number, pastillas: string[], uso: string | null, ids0: number[]): Promise<VistaCualidades | { error: string }> {
  const [f] = await db.select({ cualidades: productos.cualidades }).from(productos).where(eq(productos.id, Number(productoId)))
  if (!f) return { error: 'Ese producto ya no existe.' }
  const c = limpiarCualidades(f.cualidades)
  const sellos = new Set((c?.items ?? []).filter((x) => x.tipo === 'sello').map((x) => claveDe(x.texto)))
  const usos = new Set((c?.items ?? []).filter((x) => x.tipo === 'uso').map((x) => claveDe(x.texto)))
  const elegidas = limpiarPastillas(pastillas).filter((t) => sellos.has(claveDe(t)))
  const u = limpiarUso(uso)
  await db.update(productos).set({ pastillas: elegidas, usoPiezas: u && usos.has(claveDe(u)) ? u : null }).where(eq(productos.id, Number(productoId)))
  return vistaCualidades(ids0)
}

export async function accionConfirmarFuentes(marcaId: number, v: { web: string; instagram: string; facebook: string; nombreEnvase: string }, ids0: number[]): Promise<VistaCualidades | { error: string }> {
  const r = await confirmarFuentes(Number(marcaId), v)
  if ('error' in r) return { error: r.error ?? 'No se pudo guardar.' }
  return vistaCualidades(ids0)
}

export async function accionSumarCualidad(productoId: number, texto: string, tipo: 'sello' | 'uso', ids0: number[]): Promise<VistaCualidades | { error: string }> {
  const r = await sumarAMano(Number(productoId), texto, tipo === 'uso' ? 'uso' : 'sello')
  if ('error' in r) return { error: r.error }
  return vistaCualidades(ids0)
}

/** Para seguir la búsqueda mientras corre (cada 2 s). */
export async function accionVerCualidades(ids0: number[]): Promise<VistaCualidades> {
  return vistaCualidades(ids0)
}
