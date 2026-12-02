import 'server-only'
import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import sharp, { type Metadata } from 'sharp'
import { and, desc, eq, inArray, isNull, lt, or, sql } from 'drizzle-orm'
import { db, esquema } from '@/lib/db'
import { cola, COLA_IA } from '@/lib/cola'
import { leerConfig } from '@/lib/configuracion'
import { ErrorIA, estadoIA, llamarClaude } from '@/lib/ia/claude'
import { disponibilidad } from '@/lib/ia/disponibilidad'
import { sistemaMarca } from '@/lib/ia/contexto'
import { CARPETA_PRIVADA, rutaSegura } from '@/lib/media'
import type { ModoCaptura } from '@/lib/db/esquema'
import {
  aplicarNuevo, esquemaNuevo, INSTRUCCIONES_AJUSTAR, instruccionesNuevo, limpiarPedido, MAX_CAPTURAS, medidaCaptura,
  PESO_MAXIMO_CAPTURA, type RespuestaNuevo,
} from './captura-reglas'
import { aplicarRetoque, describirPerillas, esquemaRetoque, type RespuestaRetoque } from './retoque-reglas'
import { limpiarAjustes, type Ajustes, type BaseDiseno } from './reglas'

// Importar captura (Creación › Diseños): Lucas sube hasta 3 capturas; en la cola de la IA se arma el diseño
// (una copia con las perillas movidas, o uno nuevo con distribución propia), que queda oculto hasta que lo aprueba.

const { capturasIa, disenos, disenosVersiones } = esquema
const CARPETA = `${CARPETA_PRIVADA}/capturas`

export class CapturaInvalida extends Error {}

function esHeic(b: Buffer) {
  const marca = b.subarray(4, 12).toString('latin1')
  return marca.startsWith('ftyp') && ['heic', 'heix', 'hevc', 'hevx', 'mif1', 'msf1'].includes(marca.slice(4))
}

/** Revisa y guarda una captura (achicada, en JPEG) en la carpeta privada. Devuelve la ruta relativa. */
async function guardarCaptura(datos: Buffer): Promise<string> {
  if (!datos.length) throw new CapturaInvalida('Una de las imágenes está vacía.')
  if (datos.length > PESO_MAXIMO_CAPTURA) throw new CapturaInvalida('Cada captura puede pesar hasta 10 MB.')
  if (esHeic(datos)) throw new CapturaInvalida('Es una imagen HEIC del iPhone: sacá la captura de pantalla (se guarda en PNG) o compartila como JPG.')
  let meta: Metadata
  try {
    meta = await sharp(datos).metadata()
  } catch {
    throw new CapturaInvalida('Una de las imágenes no se pudo abrir. Usá JPG, PNG o WebP.')
  }
  if (!meta.format || !['jpeg', 'png', 'webp'].includes(meta.format)) throw new CapturaInvalida('Usá capturas en JPG, PNG o WebP.')
  const girada = (meta.orientation ?? 1) >= 5
  const m = medidaCaptura(girada ? meta.height ?? 1 : meta.width ?? 1, girada ? meta.width ?? 1 : meta.height ?? 1)
  const jpeg = await sharp(datos).rotate().resize(m.ancho, m.alto, { fit: 'fill' }).flatten({ background: '#ffffff' }).jpeg({ quality: 86 }).toBuffer()
  const relativa = `${CARPETA}/${randomUUID()}.jpg`
  const destino = rutaSegura(relativa)!
  await mkdir(path.dirname(destino), { recursive: true })
  await writeFile(destino, jpeg)
  return relativa
}

async function borrarArchivos(archivos: string[]) {
  for (const a of archivos) {
    const r = a.startsWith(`${CARPETA}/`) ? rutaSegura(a) : null
    if (r) await rm(r, { force: true })
  }
}

export type PedidoCaptura = { modo: ModoCaptura; disenoOrigen: number | null; pedido: string; imagenes: Buffer[] }

/** Guarda las capturas y encola el pedido a la IA. */
export async function pedirCaptura(p: PedidoCaptura): Promise<{ ok: true; id: number } | { error: string }> {
  if (!p.imagenes.length) return { error: 'Elegí al menos una captura.' }
  if (p.imagenes.length > MAX_CAPTURAS) return { error: `Hasta ${MAX_CAPTURAS} capturas por vez.` }
  if (p.modo === 'ajustar') {
    if (!p.disenoOrigen) return { error: 'Elegí qué diseño querés ajustar.' }
    const [d] = await db.select({ id: disenos.id }).from(disenos).where(eq(disenos.id, p.disenoOrigen))
    if (!d) return { error: 'Ese diseño ya no existe.' }
  }
  const ia = disponibilidad(await estadoIA(), '')
  if (!ia.disponible) return { error: ia.motivo ?? 'La IA no está disponible.' }
  const archivos: string[] = []
  try {
    for (const img of p.imagenes) archivos.push(await guardarCaptura(img))
  } catch (e) {
    await borrarArchivos(archivos)
    if (e instanceof CapturaInvalida) return { error: e.message }
    throw e
  }
  const [{ id }] = await db.insert(capturasIa).values({
    modo: p.modo, disenoOrigen: p.modo === 'ajustar' ? p.disenoOrigen : null, archivos, pedido: limpiarPedido(p.pedido), estado: 'en_cola',
  }).returning({ id: capturasIa.id })
  await (await cola()).send(COLA_IA, { captura: id })
  return { ok: true, id }
}

const imagenes = async (archivos: string[]) =>
  Promise.all(archivos.map(async (a) => ({
    type: 'image' as const,
    source: { type: 'base64' as const, media_type: 'image/jpeg' as const, data: (await readFile(rutaSegura(a)!)).toString('base64') },
  })))

async function crearDiseno(v: { base: BaseDiseno; variante: string; nombre: string; origen: 'copia' | 'ia'; copiadoDe: number | null; ajustes: Ajustes; nota: string }) {
  const id = await db.transaction(async (tx) => {
    const [{ id: n }] = await tx.insert(disenos).values({ base: v.base, variante: v.variante, nombre: v.nombre.slice(0, 60), origen: v.origen, copiadoDe: v.copiadoDe, oculto: true }).returning({ id: disenos.id })
    await tx.insert(disenosVersiones).values({ disenoId: n, numero: 1, ajustes: v.ajustes, nota: v.nota.slice(0, 200) })
    return n
  })
  const { pedirRevision } = await import('./revision')
  await pedirRevision({ disenoId: id, numero: 1, largos: false }).catch((e) => console.error('[revisión de diseño]', e))
  return id
}

/** Lo corre la cola de la IA: arma el diseño y lo deja oculto, listo para comparar con la captura. */
export async function ejecutarCaptura(id: number) {
  const [cap] = await db.update(capturasIa).set({ estado: 'corriendo' }).where(and(eq(capturasIa.id, id), eq(capturasIa.estado, 'en_cola'))).returning()
  if (!cap) return
  let costoTotal = 0
  try {
    const c = await leerConfig()
    const fotos = await imagenes(cap.archivos)
    const pedido = cap.pedido ? `\n\nLo que pidió el dueño: «${cap.pedido}»` : ''
    let disenoId: number
    let explicacion = ''
    let avisos: string[] = []
    if (cap.modo === 'ajustar') {
      const [o] = cap.disenoOrigen ? await db.select().from(disenos).where(eq(disenos.id, cap.disenoOrigen)) : []
      if (!o) throw new ErrorIA('El diseño que ibas a ajustar ya no existe.')
      const [v] = await db.select({ ajustes: disenosVersiones.ajustes }).from(disenosVersiones).where(and(eq(disenosVersiones.disenoId, o.id), eq(disenosVersiones.numero, o.version)))
      const a = limpiarAjustes(o.base, v?.ajustes)
      const r = await llamarClaude<RespuestaRetoque>({
        tipo: 'capturaAjuste',
        system: [sistemaMarca(c), INSTRUCCIONES_AJUSTAR],
        mensajes: [{ role: 'user', content: [...fotos, { type: 'text', text: `${describirPerillas(o.base, { ...a, plantilla: undefined })}${pedido}` }] }],
        esquema: esquemaRetoque(o.base),
        maxTokens: 3000,
      })
      costoTotal += r.costo
      const ret = aplicarRetoque(o.base, { ...a, plantilla: undefined }, r.json ?? {})
      // La distribución de un diseño de la IA no se toca en este modo
      const ajustes = a.plantilla ? limpiarAjustes(o.base, { ...ret.ajustes, plantilla: a.plantilla }) : ret.ajustes
      explicacion = ret.explicacion
      if (ret.noSePuede) avisos = [ret.noSePuede]
      disenoId = await crearDiseno({
        base: o.base, variante: o.variante, nombre: `${o.nombre} · captura`, origen: o.origen === 'ia' ? 'ia' : 'copia', copiadoDe: o.id, ajustes,
        nota: `desde una captura (copia de «${o.nombre}» v${o.version})`,
      })
    } else {
      const r = await llamarClaude<RespuestaNuevo>({
        tipo: 'capturaNuevo',
        system: [sistemaMarca(c), instruccionesNuevo()],
        mensajes: [{ role: 'user', content: [...fotos, { type: 'text', text: `Armá el diseño nuevo inspirado en ${cap.archivos.length > 1 ? 'estas capturas' : 'esta captura'}.${pedido}` }] }],
        esquema: esquemaNuevo(),
        maxTokens: 20000,
      })
      costoTotal += r.costo
      const n = aplicarNuevo(r.json ?? {})
      if (!n.ok) throw new ErrorIA(n.error)
      explicacion = n.diseno.explicacion
      avisos = n.diseno.avisos
      disenoId = await crearDiseno({ base: 'hojas', variante: '', nombre: n.diseno.nombre, origen: 'ia', copiadoDe: null, ajustes: n.diseno.ajustes, nota: 'diseño nuevo desde una captura' })
    }
    await db.update(capturasIa).set({ estado: 'lista', disenoId, explicacion, avisos, costo: costoTotal, terminadoEn: new Date() }).where(eq(capturasIa.id, id))
  } catch (e) {
    const msg = e instanceof ErrorIA ? e.message : 'No se pudo armar el diseño. Probá de nuevo en un rato.'
    if (!(e instanceof ErrorIA)) console.error('[captura]', e)
    await db.update(capturasIa).set({ estado: 'error', error: msg, costo: costoTotal, terminadoEn: new Date() }).where(eq(capturasIa.id, id))
  }
}

/** Al arrancar el servidor: los pedidos que quedaron a medias se marcan con error (la IA no se vuelve a pagar sola). */
export async function recuperarCapturas() {
  await db.update(capturasIa)
    .set({ estado: 'error', error: 'Se interrumpió porque se reinició el servidor. Probá de nuevo.', terminadoEn: new Date() })
    .where(inArray(capturasIa.estado, ['en_cola', 'corriendo']))
}

export type Captura = typeof capturasIa.$inferSelect

export async function leerCaptura(id: number): Promise<Captura | null> {
  const [c] = await db.select().from(capturasIa).where(eq(capturasIa.id, id))
  return c ?? null
}

/** La captura de la que salió un diseño (para mostrarla al lado mientras se aprueba). */
export async function capturaDeDiseno(disenoId: number): Promise<Captura | null> {
  const [c] = await db.select().from(capturasIa).where(eq(capturasIa.disenoId, disenoId)).orderBy(desc(capturasIa.id)).limit(1)
  return c ?? null
}

/** Las últimas (para la pantalla de importar): las que están en curso y las recientes. */
export async function capturasRecientes(): Promise<Captura[]> {
  return db.select().from(capturasIa).orderBy(desc(capturasIa.id)).limit(8)
}

/** La ruta en disco de un archivo de una captura (solo los que son de una captura de la tabla). */
export async function archivoDeCaptura(id: number, n: number): Promise<string | null> {
  const c = await leerCaptura(id)
  const a = c?.archivos[n]
  return a ? rutaSegura(a) : null
}

/** Borra las capturas de un diseño (al borrarlo o descartarlo). */
export async function borrarCapturasDe(disenoId: number) {
  const filas = await db.select().from(capturasIa).where(eq(capturasIa.disenoId, disenoId))
  for (const f of filas) await borrarArchivos(f.archivos)
  if (filas.length) await db.delete(capturasIa).where(eq(capturasIa.disenoId, disenoId))
}

/** Limpieza (cada hora): las capturas que no dieron diseño (error, o el diseño se borró) después de 7 días. */
export async function limpiarCapturas() {
  const viejas = await db.select().from(capturasIa).where(and(
    isNull(capturasIa.disenoId),
    or(eq(capturasIa.estado, 'error'), eq(capturasIa.estado, 'lista')),
    lt(capturasIa.creadoEn, sql`now() - interval '7 days'`),
  ))
  for (const f of viejas) await borrarArchivos(f.archivos)
  if (viejas.length) await db.delete(capturasIa).where(inArray(capturasIa.id, viejas.map((f) => f.id)))
}
