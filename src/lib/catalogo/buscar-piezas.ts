import 'server-only'
import { inArray } from 'drizzle-orm'
import { db, esquema } from '@/lib/db'
import type { ResultadoBusqueda } from '@/components/piezas/Editor'
import { leerFiltros } from './filtros'
import { buscarProductos } from './listado'
import { detalleBase, pesosPromo } from '@/lib/promos/calculo'
import { urlMedia } from '@/lib/media'

const { productos } = esquema

/**
 * Los productos que pueden ir en piezas (activos, con foto y no excluidos) que coinciden con lo buscado, con el precio de la
 * lista. Lo usan los buscadores de los editores y el centro de mensajes (la tarjeta de producto y la IA).
 */
export async function buscarParaPiezas(q: string, listaId: number, cuantos = 8): Promise<{ resultados: ResultadoBusqueda[]; aproximada: boolean }> {
  const texto = typeof q === 'string' ? q.trim().slice(0, 80) : ''
  if (texto.length < 2) return { resultados: [], aproximada: false }
  const f = leerFiltros({ q: texto, foto: 'con', piezas: 'si', lista: String(Number(listaId) || 3) })
  const r = await buscarProductos(f)
  const filas = r.filas.slice(0, cuantos)
  const erp = filas.length ? await db.select({ id: productos.id, erp: productos.erp, tipo: productos.tipo }).from(productos).where(inArray(productos.id, filas.map((p) => p.id))) : []
  const porId = new Map(erp.map((p) => [p.id, p]))
  return {
    aproximada: r.aproximada,
    resultados: filas.map((p) => {
      const x = porId.get(p.id)
      const det = x ? detalleBase(x.erp, x.tipo === 'granel', f.lista) : null
      return { id: p.id, nombre: p.nombrePiezas || p.nombreSugerido, foto: urlMedia(p.foto!), precio: det ? `${pesosPromo(det.precio)} ${det.unidad}` : null }
    }),
  }
}
