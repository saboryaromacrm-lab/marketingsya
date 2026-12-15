import 'server-only'
import { and, desc, eq, inArray, isNull, ne, sql } from 'drizzle-orm'
import { db, esquema } from '@/lib/db'
import { leerAjuste, guardarAjuste } from '@/lib/ajustes'
import { urlMedia } from '@/lib/media'
import { ajustesIniciales, describirCambios, esForma, limpiarAjustes, temaDe, tipoDeBase, type Ajustes, type BaseDiseno, type Tema } from './reglas'

const { disenos, disenosVersiones, carruseles, promos, exportaciones } = esquema

export type Diseno = typeof disenos.$inferSelect
export type TipoPiezaDiseno = 'carrusel' | 'promo'

// ---------------------------------------------------------------------------
// Lectura
// ---------------------------------------------------------------------------

async function deEntrada(base: BaseDiseno): Promise<Diseno | null> {
  const [d] = await db.select().from(disenos).where(and(eq(disenos.base, base), eq(disenos.deEntrada, true)))
  if (d) return d
  // Por si acaso (no debería pasar: la migración deja uno por base): el original más viejo
  const [o] = await db.select().from(disenos).where(eq(disenos.base, base)).orderBy(disenos.id).limit(1)
  return o ?? null
}

async function ajustesDe(disenoId: number, numero: number): Promise<Record<string, unknown> | null> {
  const [v] = await db.select({ ajustes: disenosVersiones.ajustes }).from(disenosVersiones).where(and(eq(disenosVersiones.disenoId, disenoId), eq(disenosVersiones.numero, numero)))
  return v?.ajustes ?? null
}

export type TemaPieza = { tema: Tema; diseno: Diseno | null; version: number }

/**
 * El tema con que se dibuja una pieza: su diseño en la versión fija (si quedó fija al exportar o publicar)
 * o en la actual. Si no tiene diseño o no corresponde a su base, el de entrada de la base.
 */
export async function temaDePieza(base: BaseDiseno, disenoId: number | null, version: number | null): Promise<TemaPieza> {
  let d: Diseno | null = null
  if (disenoId != null) [d] = await db.select().from(disenos).where(eq(disenos.id, disenoId))
  if (!d || d.base !== base) d = await deEntrada(base)
  if (!d) return { tema: temaDe(base), diseno: null, version: 1 }
  const numero = version != null && version <= d.version ? version : d.version
  const ajustes = (await ajustesDe(d.id, numero)) ?? (await ajustesDe(d.id, d.version))
  return { tema: temaDe(base, ajustes), diseno: d, version: numero }
}

/** Para los videos propios (no guardan diseño): el de entrada de la base elegida. */
export async function temaDeEntrada(base: BaseDiseno): Promise<Tema> {
  return (await temaDePieza(base, null, null)).tema
}

export type DisenoLista = Diseno & { usos: number; miniatura: string | null; miniaturaPendiente: boolean; nota: string; cambiado: Date; forma: string | null }

/** La forma (distribución) guardada en los ajustes de un diseño, o null si es la de los aprobados de la base. */
const formaGuardada = (base: BaseDiseno, ajustes: unknown) => {
  const f = ajustes && typeof ajustes === 'object' ? (ajustes as { forma?: unknown }).forma : null
  return esForma(base, f) ? f : null
}

/** Todos los diseños, con en cuántas piezas están y su miniatura (si ya se armó). */
export async function listarDisenos(): Promise<DisenoLista[]> {
  const filas = await db.select().from(disenos).orderBy(disenos.base, desc(disenos.deEntrada), disenos.id)
  if (!filas.length) return []
  const ids = filas.map((f) => f.id)
  const [usosC, usosP, versiones, minis] = await Promise.all([
    db.select({ id: carruseles.disenoId, n: sql<number>`count(*)::int` }).from(carruseles).where(inArray(carruseles.disenoId, ids)).groupBy(carruseles.disenoId),
    db.select({ id: promos.disenoId, n: sql<number>`count(*)::int` }).from(promos).where(inArray(promos.disenoId, ids)).groupBy(promos.disenoId),
    db.select().from(disenosVersiones).where(inArray(disenosVersiones.disenoId, ids)),
    db.select({ ref: exportaciones.referenciaId, huella: exportaciones.huella, estado: exportaciones.estado, archivos: exportaciones.archivos }).from(exportaciones).where(and(eq(exportaciones.tipo, 'diseno'), inArray(exportaciones.referenciaId, ids))).orderBy(desc(exportaciones.id)),
  ])
  const usos = new Map<number, number>()
  for (const u of [...usosC, ...usosP]) if (u.id != null) usos.set(u.id, (usos.get(u.id) ?? 0) + u.n)
  return filas.map((f) => {
    const v = versiones.find((x) => x.disenoId === f.id && x.numero === f.version)
    const propias = minis.filter((m) => m.ref === f.id && m.huella === huellaMiniatura(f.version))
    const lista = propias.find((m) => m.estado === 'ok' && m.archivos[0])
    return {
      ...f,
      usos: usos.get(f.id) ?? 0,
      miniatura: lista ? urlMedia(lista.archivos[0]) : null,
      miniaturaPendiente: !lista && propias.some((m) => m.estado === 'en_cola' || m.estado === 'corriendo'),
      nota: v?.nota ?? '',
      cambiado: v?.creadoEn ?? f.actualizadoEn,
      forma: formaGuardada(f.base, v?.ajustes),
    }
  })
}

export type VersionDiseno = { numero: number; nota: string; creadoEn: Date; ajustes: Ajustes }

export async function cargarDiseno(id: number) {
  const [d] = await db.select().from(disenos).where(eq(disenos.id, id))
  if (!d) return null
  const filas = await db.select().from(disenosVersiones).where(eq(disenosVersiones.disenoId, id)).orderBy(desc(disenosVersiones.numero))
  const versiones: VersionDiseno[] = filas.map((v) => ({ numero: v.numero, nota: v.nota, creadoEn: v.creadoEn, ajustes: limpiarAjustes(d.base, v.ajustes) }))
  const actual = versiones.find((v) => v.numero === d.version)?.ajustes ?? ajustesIniciales(d.base)
  const [uc] = await db.select({ n: sql<number>`count(*)::int` }).from(carruseles).where(eq(carruseles.disenoId, id))
  const [up] = await db.select({ n: sql<number>`count(*)::int` }).from(promos).where(eq(promos.disenoId, id))
  return { diseno: d, versiones, actual, usos: (uc?.n ?? 0) + (up?.n ?? 0) }
}
export type DisenoCargado = NonNullable<Awaited<ReturnType<typeof cargarDiseno>>>

/** Diseños que se pueden elegir en una pieza de esa base (los visibles, y el que ya tiene aunque esté oculto). */
export async function disenosParaElegir(base: BaseDiseno, actual: number | null = null) {
  const filas = await listarDisenos()
  return filas.filter((d) => d.base === base && (!d.oculto || d.id === actual))
}

// ---------------------------------------------------------------------------
// Piezas nuevas: el de entrada, o alternando entre los visibles
// ---------------------------------------------------------------------------

export type Alternar = { carrusel: boolean; promo: boolean }
const ALTERNAR_INICIAL: Alternar = { carrusel: false, promo: true } // las promos ya alternaban sus dos diseños

export async function leerAlternar(): Promise<Alternar> {
  try {
    const v = JSON.parse((await leerAjuste('disenos_alternar')) ?? '{}')
    return { carrusel: typeof v.carrusel === 'boolean' ? v.carrusel : ALTERNAR_INICIAL.carrusel, promo: typeof v.promo === 'boolean' ? v.promo : ALTERNAR_INICIAL.promo }
  } catch {
    return ALTERNAR_INICIAL
  }
}

export async function guardarAlternar(tipo: TipoPiezaDiseno, valor: boolean) {
  const a = await leerAlternar()
  await guardarAjuste('disenos_alternar', JSON.stringify({ ...a, [tipo]: valor }))
}

/** El diseño de una pieza nueva de esa base: el de entrada o, si se alterna, el que sigue al de la última pieza. */
export async function disenoParaNueva(base: BaseDiseno): Promise<{ id: number | null; variante: string; forma: string | null }> {
  const d = await disenoParaNuevaSinForma(base)
  if (d.id == null) return { ...d, forma: null }
  const [x] = await db.select({ version: disenos.version }).from(disenos).where(eq(disenos.id, d.id))
  return { ...d, forma: x ? formaGuardada(base, await ajustesDe(d.id, x.version)) : null }
}

async function disenoParaNuevaSinForma(base: BaseDiseno): Promise<{ id: number | null; variante: string }> {
  const entrada = await deEntrada(base)
  const alternar = (await leerAlternar())[tipoDeBase(base)]
  if (alternar) {
    const visibles = await db.select().from(disenos).where(and(eq(disenos.base, base), eq(disenos.oculto, false))).orderBy(desc(disenos.deEntrada), disenos.id)
    if (visibles.length > 1) {
      const [ultima] = base === 'promo'
        ? await db.select({ id: promos.disenoId }).from(promos).orderBy(desc(promos.id)).limit(1)
        : await db.select({ id: carruseles.disenoId }).from(carruseles).where(eq(carruseles.estilo, base)).orderBy(desc(carruseles.id)).limit(1)
      const i = visibles.findIndex((d) => d.id === ultima?.id)
      const d = visibles[(i + 1) % visibles.length]
      return { id: d.id, variante: d.variante }
    }
  }
  return { id: entrada?.id ?? null, variante: entrada?.variante ?? '' }
}

// ---------------------------------------------------------------------------
// Cambios en los diseños
// ---------------------------------------------------------------------------

type Resultado = { ok: true } | { error: string }
const ORIGINAL = 'Es un diseño aprobado: no se cambia. Duplicalo y cambiá la copia.'

async function leer(id: number) {
  const [d] = await db.select().from(disenos).where(eq(disenos.id, id))
  return d ?? null
}

/** Guarda los ajustes como una versión nueva (si cambiaron). */
export async function guardarVersion(id: number, valor: unknown, nota?: string): Promise<{ ok: true; version: number } | { error: string }> {
  const d = await leer(id)
  if (!d) return { error: 'Ese diseño ya no existe.' }
  if (d.origen === 'original') return { error: ORIGINAL }
  const actuales = limpiarAjustes(d.base, await ajustesDe(id, d.version))
  // La forma (distribución) la fija el diseño: lo que venga de la pantalla no la cambia
  const nuevos = limpiarAjustes(d.base, { ...(valor && typeof valor === 'object' ? valor : {}), forma: actuales.forma, letraTextos: actuales.letraTextos })
  if (JSON.stringify(nuevos) === JSON.stringify(actuales)) return { ok: true, version: d.version }
  const numero = await db.transaction(async (tx) => {
    const [{ max }] = await tx.select({ max: sql<number>`coalesce(max(${disenosVersiones.numero}), 0)::int` }).from(disenosVersiones).where(eq(disenosVersiones.disenoId, id))
    const n = max + 1
    await tx.insert(disenosVersiones).values({ disenoId: id, numero: n, ajustes: nuevos, nota: (nota ?? describirCambios(d.base, actuales, nuevos)).slice(0, 200) })
    await tx.update(disenos).set({ version: n, actualizadoEn: new Date() }).where(eq(disenos.id, id))
    return n
  })
  // Cada versión nueva pasa sola por la prueba de desbordes (en la cola, sin frenar el guardado)
  const { pedirRevision } = await import('./revision')
  await pedirRevision({ disenoId: id, numero, largos: false }).catch((e) => console.error('[revisión de diseño]', e))
  return { ok: true, version: numero }
}

/** Vuelve a una versión anterior: se guarda como una versión nueva (el historial no se pierde). */
export async function volverAVersion(id: number, numero: number) {
  const ajustes = await ajustesDe(id, numero)
  if (!ajustes) return { error: 'Esa versión no existe.' }
  return guardarVersion(id, ajustes, `vuelta a la v${numero}`)
}

/** Copia del diseño en su versión actual (los originales se cambian así). */
export async function duplicarDiseno(id: number): Promise<{ ok: true; id: number } | { error: string }> {
  const d = await leer(id)
  if (!d) return { error: 'Ese diseño ya no existe.' }
  const ajustes = limpiarAjustes(d.base, await ajustesDe(id, d.version))
  const nuevo = await db.transaction(async (tx) => {
    const [{ id: n }] = await tx.insert(disenos).values({ base: d.base, variante: d.variante, nombre: `${d.nombre} (copia)`.slice(0, 60), origen: d.origen === 'ia' ? 'ia' : 'copia', copiadoDe: d.id }).returning({ id: disenos.id })
    await tx.insert(disenosVersiones).values({ disenoId: n, numero: 1, ajustes, nota: `copia de «${d.nombre}» v${d.version}` })
    return n
  })
  return { ok: true, id: nuevo }
}

export async function renombrarDiseno(id: number, nombre: string): Promise<Resultado> {
  const d = await leer(id)
  if (!d) return { error: 'Ese diseño ya no existe.' }
  if (d.origen === 'original') return { error: ORIGINAL }
  const n = nombre.replace(/\s+/g, ' ').trim().slice(0, 60)
  if (!n) return { error: 'Poné un nombre.' }
  await db.update(disenos).set({ nombre: n, actualizadoEn: new Date() }).where(eq(disenos.id, id))
  return { ok: true }
}

export async function marcarDeEntrada(id: number): Promise<Resultado> {
  const d = await leer(id)
  if (!d) return { error: 'Ese diseño ya no existe.' }
  await db.transaction(async (tx) => {
    await tx.update(disenos).set({ deEntrada: false }).where(and(eq(disenos.base, d.base), ne(disenos.id, id)))
    await tx.update(disenos).set({ deEntrada: true, oculto: false }).where(eq(disenos.id, id))
  })
  return { ok: true }
}

export async function ocultarDiseno(id: number, oculto: boolean): Promise<Resultado> {
  const d = await leer(id)
  if (!d) return { error: 'Ese diseño ya no existe.' }
  if (oculto && d.deEntrada) return { error: 'Es el de entrada: marcá otro de entrada antes de ocultarlo.' }
  await db.update(disenos).set({ oculto }).where(eq(disenos.id, id))
  return { ok: true }
}

export async function borrarDiseno(id: number): Promise<Resultado> {
  const d = await leer(id)
  if (!d) return { ok: true }
  if (d.origen === 'original') return { error: 'Los diseños aprobados no se borran (se pueden ocultar).' }
  if (d.deEntrada) return { error: 'Es el de entrada: marcá otro de entrada antes de borrarlo.' }
  const [uc] = await db.select({ n: sql<number>`count(*)::int` }).from(carruseles).where(eq(carruseles.disenoId, id))
  const [up] = await db.select({ n: sql<number>`count(*)::int` }).from(promos).where(eq(promos.disenoId, id))
  const usos = (uc?.n ?? 0) + (up?.n ?? 0)
  if (usos) return { error: `Lo usa${usos === 1 ? ' 1 pieza' : `n ${usos} piezas`}: cambiales el diseño o ocultalo en lugar de borrarlo.` }
  const { limpiarMiniaturasDe } = await import('./miniaturas')
  await limpiarMiniaturasDe(id, null)
  // Y las capturas de las que salió (son privadas: no quedan sueltas)
  const { borrarCapturasDe } = await import('./captura')
  await borrarCapturasDe(id)
  await db.delete(disenos).where(eq(disenos.id, id))
  return { ok: true }
}

// ---------------------------------------------------------------------------
// Piezas: elegir diseño, versión fija y pasar a la nueva
// ---------------------------------------------------------------------------

/** Cambia el diseño de una pieza (sigue su versión actual). Tiene que ser de la misma base. */
export async function elegirDisenoDePieza(tipo: TipoPiezaDiseno, piezaId: number, disenoId: number): Promise<Resultado> {
  const d = await leer(disenoId)
  if (!d) return { error: 'Ese diseño ya no existe.' }
  if (tipo === 'promo') {
    if (d.base !== 'promo') return { error: 'Ese diseño no es de promos.' }
    await db.update(promos).set({ disenoId, disenoVersion: null, diseno: d.variante === '2' ? '2' : '1', actualizadoEn: new Date() }).where(eq(promos.id, piezaId))
  } else {
    const [c] = await db.select({ estilo: carruseles.estilo }).from(carruseles).where(eq(carruseles.id, piezaId))
    if (!c) return { error: 'Ese carrusel ya no existe.' }
    if (c.estilo !== d.base) return { error: 'Ese diseño es de otro estilo de carrusel.' }
    await db.update(carruseles).set({ disenoId, disenoVersion: null, actualizadoEn: new Date() }).where(eq(carruseles.id, piezaId))
  }
  return { ok: true }
}

/** Una pieza que quedó fija en una versión vieja pasa a seguir la actual. */
export async function usarVersionNueva(tipo: TipoPiezaDiseno, piezaId: number) {
  if (tipo === 'promo') await db.update(promos).set({ disenoVersion: null, actualizadoEn: new Date() }).where(eq(promos.id, piezaId))
  else await db.update(carruseles).set({ disenoVersion: null, actualizadoEn: new Date() }).where(eq(carruseles.id, piezaId))
}

/**
 * Al exportar o publicar, la pieza queda fija en la versión de su diseño: así lo ya exportado o publicado
 * no cambia si después se retoca el diseño. (Los borradores siguen la versión actual.)
 */
export async function congelarVersion(tipo: TipoPiezaDiseno, piezaId: number) {
  const t = tipo === 'promo' ? promos : carruseles
  await db
    .update(t)
    .set({ disenoVersion: sql`(select ${disenos.version} from ${disenos} where ${disenos.id} = ${t.disenoId})` })
    .where(and(eq(t.id, piezaId), isNull(t.disenoVersion)))
}

export const huellaMiniatura = (version: number) => `v${version}`

/** Lo que muestra el selector de diseño en los editores: el diseño de la pieza, si quedó fijo en una versión vieja y las opciones. */
export async function disenoDePieza(tipo: TipoPiezaDiseno, piezaId: number) {
  const t = tipo === 'promo' ? promos : carruseles
  const [p] = await db.select({ disenoId: t.disenoId, disenoVersion: t.disenoVersion, ...(tipo === 'carrusel' ? { estilo: carruseles.estilo } : {}) }).from(t).where(eq(t.id, piezaId))
  if (!p) return null
  const base: BaseDiseno = tipo === 'promo' ? 'promo' : ((p as { estilo: BaseDiseno }).estilo)
  const opciones = await disenosParaElegir(base, p.disenoId)
  const actual = opciones.find((d) => d.id === p.disenoId) ?? opciones.find((d) => d.deEntrada) ?? null
  return {
    base,
    disenoId: actual?.id ?? null,
    // Versión fija (la pieza ya se exportó o publicó) y si quedó atrás de la actual
    fija: p.disenoVersion,
    actual: actual?.version ?? 1,
    opciones: opciones.map((d) => ({ id: d.id, nombre: d.nombre, miniatura: d.miniatura, deEntrada: d.deEntrada, oculto: d.oculto, forma: d.forma })),
  }
}
export type DisenoDePieza = NonNullable<Awaited<ReturnType<typeof disenoDePieza>>>
