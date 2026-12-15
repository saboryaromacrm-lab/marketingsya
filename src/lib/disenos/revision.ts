import 'server-only'
import { and, desc, eq, sql } from 'drizzle-orm'
import { db, esquema } from '@/lib/db'
import { cola, COLA_RENDER } from '@/lib/cola'
import { fotoEfectiva } from '@/lib/catalogo/fotos-propias'
import { leerConfig } from '@/lib/configuracion'
import { firmaDeRuta, rutaCanonica } from '@/lib/render/firma'
import { medirPaginas } from '@/lib/render/navegador'
import { analizar, leerRevision, revisarContactoPieza, sumarPlaca, type Problema, type RevisionDiseno } from '@/lib/piezas/desbordes'
import { placasDeMuestra, productosDePrueba, temaDeDiseno } from './muestra'
import { formaDe } from './reglas'

const { disenos, disenosVersiones, productos } = esquema

// Prueba automática de desbordes de un diseño (Creación › Diseños, parte 2).
// - Sola: cada versión se revisa con los productos de prueba (todas las placas y sus historias).
// - Con el botón: con los 20 productos de nombre más largo del catálogo, de a 5 por vez.
// Corre en la cola del motor (la misma que arma las piezas, de a uno) y el resultado queda en la versión.

export type TrabajoRevision = { disenoId: number; numero: number; largos: boolean }

const base = () => `http://127.0.0.1:${process.env.PORT || 3000}`
const ahora = () => new Date().toISOString()
const columna = (largos: boolean) => (largos ? disenosVersiones.revisionLargos : disenosVersiones.revision)
const donde = (t: TrabajoRevision) => and(eq(disenosVersiones.disenoId, t.disenoId), eq(disenosVersiones.numero, t.numero))

async function guardar(t: TrabajoRevision, r: RevisionDiseno) {
  await db.update(disenosVersiones).set(t.largos ? { revisionLargos: r } : { revision: r }).where(donde(t))
}

/** Pone la revisión en la cola (si ya hay una esperando o corriendo, no hace nada). */
export async function pedirRevision(t: TrabajoRevision): Promise<{ ok: true } | { error: string }> {
  const [v] = await db.select({ r: columna(t.largos) }).from(disenosVersiones).where(donde(t))
  if (!v) return { error: 'No existe esa versión del diseño.' }
  const previa = leerRevision(v.r)
  if (previa && (previa.estado === 'en_cola' || previa.estado === 'corriendo') && !colgada(previa)) return { ok: true }
  await guardar(t, { estado: 'en_cola', pedido: ahora(), hechas: 0, total: 0, placas: [], generales: [], productos: [] })
  try {
    await (await cola()).send(COLA_RENDER, { revision: t })
  } catch {
    await guardar(t, { estado: 'error', pedido: ahora(), terminado: ahora(), error: 'No se pudo poner en la cola de tareas.', hechas: 0, total: 0, placas: [], generales: [], productos: [] })
    return { error: 'No se pudo poner en la cola de tareas.' }
  }
  return { ok: true }
}

// Una revisión que quedó «en cola» o «corriendo» más de 15 minutos se cortó (por ejemplo, se reinició el servidor)
const colgada = (r: RevisionDiseno) => Date.now() - new Date(r.pedido).getTime() > 15 * 60_000

/** Al abrir un diseño: si su versión actual nunca se revisó (o la revisión quedó colgada), se pide sola. */
export async function asegurarRevision(disenoId: number, numero: number, actual: unknown) {
  const r = leerRevision(actual)
  if (!r || ((r.estado === 'en_cola' || r.estado === 'corriendo') && colgada(r))) await pedirRevision({ disenoId, numero, largos: false })
}

/** Los productos de nombre más largo que se pueden usar en piezas (los que más fácil se salen). */
export async function nombresMasLargos(cantidad = 20): Promise<number[]> {
  const { piezas } = await leerConfig()
  const nombre = sql`coalesce(${productos.nombrePiezas}, ${productos.nombreSugerido})`
  const filas = await db
    .select({ id: productos.id })
    .from(productos)
    .where(sql`not ${productos.dadoDeBaja} and not ${productos.excluirDePiezas} and ${fotoEfectiva} is not null and ${productos.preciosLista} ? ${String(piezas.listaId)}`)
    .orderBy(desc(sql`length(${nombre})`), productos.id)
    .limit(cantidad)
  return filas.map((f) => f.id)
}

export async function ejecutarRevision(t: TrabajoRevision) {
  const [d] = await db.select().from(disenos).where(eq(disenos.id, t.disenoId))
  const inicio: RevisionDiseno = { estado: 'corriendo', pedido: ahora(), hechas: 0, total: 0, placas: [], generales: [], productos: [] }
  if (!d) return
  try {
    const ids = t.largos ? await nombresMasLargos(20) : await productosDePrueba(d.base)
    // Con los nombres largos, de a 5: cada tanda arma todas las placas con esos productos
    const t0 = await temaDeDiseno(d.id, t.numero)
    const forma = t0 ? formaDe(t0.tema) : null
    const tandas = t.largos ? Array.from({ length: Math.ceil(ids.length / 5) }, (_, i) => ids.slice(i * 5, i * 5 + 5)) : [ids]
    const paginas: { nombre: string; ruta: string; formato: 'feed' | 'historia' | 'uno'; tanda: number }[] = []
    for (const [k, tanda] of tandas.entries()) {
      const placas = await placasDeMuestra(d.base, d.variante, tanda, forma)
      const q = `v=${t.numero}&productos=${tanda.join(',')}`
      for (const p of placas) {
        paginas.push({ nombre: p.nombre, ruta: `/render/diseno/${d.id}?placa=${p.n}&${q}`, formato: p.formato, tanda: k })
        // Los carruseles también salen como historia: cada placa tiene su versión de 1080×1920
        if (d.base !== 'promo') paginas.push({ nombre: `${p.nombre} · historia`, ruta: `/render/diseno/${d.id}?placa=${p.n}&historia=1&${q}`, formato: 'historia', tanda: k })
      }
    }
    let r: RevisionDiseno = { ...inicio, total: paginas.length, productos: ids }
    await guardar(t, r)
    const secreto = process.env.SESION_SECRETO ?? ''
    const urls = paginas.map((p) => {
      const u = new URL(p.ruta, base())
      u.searchParams.set('firma', firmaDeRuta(rutaCanonica(u.pathname, u.searchParams), secreto, 1800))
      return u.toString()
    })
    let ultimo = 0
    const medidas = await medirPaginas(urls, (n) => {
      // El avance se guarda cada tanto (cada placa sería una escritura de más)
      if (n - ultimo >= 4) { ultimo = n; void guardar(t, { ...r, hechas: n }) }
    })
    const { contacto } = await leerConfig()
    let placas = r.placas
    const generales: Problema[] = []
    for (const [i, m] of medidas.entries()) placas = sumarPlaca(placas, { ...paginas[i], problemas: analizar(m) })
    for (const k of tandas.keys()) {
      for (const g of revisarContactoPieza(medidas.filter((_, i) => paginas[i].tanda === k && paginas[i].formato !== 'historia'), contacto)) {
        if (!generales.some((x) => x.tipo === g.tipo)) generales.push(g)
      }
    }
    r = { ...r, estado: 'ok', terminado: ahora(), hechas: medidas.length, placas, generales }
    await guardar(t, r)
  } catch (e) {
    console.error('[revisión de diseño]', e)
    await guardar(t, { ...inicio, estado: 'error', terminado: ahora(), error: e instanceof Error ? e.message.split('\n')[0] : String(e) })
  }
}

/** Las dos revisiones de una versión (con los productos de prueba y con los nombres largos). */
export async function revisionesDe(disenoId: number, numero: number) {
  const [v] = await db.select({ r: disenosVersiones.revision, l: disenosVersiones.revisionLargos }).from(disenosVersiones).where(donde({ disenoId, numero, largos: false }))
  return { revision: leerRevision(v?.r), largos: leerRevision(v?.l), version: numero }
}

/** Las revisiones de la versión actual de un diseño (la pantalla las pide mientras se revisa). */
export async function revisionesActuales(disenoId: number) {
  const [d] = await db.select({ version: disenos.version }).from(disenos).where(eq(disenos.id, disenoId))
  return d ? revisionesDe(disenoId, d.version) : null
}
export type Revisiones = NonNullable<Awaited<ReturnType<typeof revisionesActuales>>>
