import 'server-only'
import { and, eq, inArray } from 'drizzle-orm'
import { db, esquema } from '@/lib/db'
import { borrarMedia } from '@/lib/media'
import { encolarExportacion } from '@/lib/piezas/exportar'
import { huellaMiniatura, type DisenoLista } from './datos'
import { placasDeMuestra, productosDePrueba } from './muestra'

const { exportaciones } = esquema

// Miniatura de cada diseño: la primera placa de feed con los productos de prueba, exportada por la misma cola
// del motor (tipo «diseno»). Se arma una vez por versión; las de versiones viejas se borran.

/** Pone en la cola las miniaturas que faltan (las que fallaron se reintentan después de 10 minutos). */
export async function asegurarMiniaturas(lista: DisenoLista[]) {
  const faltan = lista.filter((d) => !d.miniatura && !d.miniaturaPendiente)
  if (!faltan.length) return 0
  const previas = await db
    .select({ ref: exportaciones.referenciaId, huella: exportaciones.huella, estado: exportaciones.estado, terminadoEn: exportaciones.terminadoEn })
    .from(exportaciones)
    .where(and(eq(exportaciones.tipo, 'diseno'), inArray(exportaciones.referenciaId, faltan.map((d) => d.id))))
  const comunes = await productosDePrueba()
  let n = 0
  for (const d of faltan) {
    const ids = d.base === 'catalogo' ? await productosDePrueba('catalogo') : comunes
    const huella = huellaMiniatura(d.version)
    const fallo = previas.find((p) => p.ref === d.id && p.huella === huella && p.estado === 'error' && p.terminadoEn && Date.now() - p.terminadoEn.getTime() < 10 * 60_000)
    if (fallo) continue
    await limpiarMiniaturasDe(d.id, huella)
    const placas = await placasDeMuestra(d.base, d.variante, ids, d.forma)
    // Hojas: la portada no tiene fotos; se muestra la primera placa de producto
    const placa = (d.base === 'hojas' ? placas[1] : undefined) ?? placas.find((p) => p.formato === 'feed') ?? placas[0]
    if (!placa) continue
    await encolarExportacion('diseno', [`/render/diseno/${d.id}?placa=${placa.n}&v=${d.version}`], d.id, huella)
    n++
  }
  return n
}

/** Borra las miniaturas de un diseño (menos la de `dejar`), con sus archivos. Las que se están armando quedan. */
export async function limpiarMiniaturasDe(id: number, dejar: string | null) {
  const filas = await db.select().from(exportaciones).where(and(eq(exportaciones.tipo, 'diseno'), eq(exportaciones.referenciaId, id)))
  const viejas = filas.filter((f) => f.huella !== dejar && f.estado !== 'en_cola' && f.estado !== 'corriendo')
  for (const v of viejas) for (const a of [...v.archivos, v.zip]) await borrarMedia(a)
  if (viejas.length) await db.delete(exportaciones).where(inArray(exportaciones.id, viejas.map((v) => v.id)))
}
