import 'server-only'
import { randomUUID } from 'node:crypto'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import sharp, { type Metadata, type SharpOptions } from 'sharp'
import { asc, eq, sql } from 'drizzle-orm'
import { db, esquema } from '@/lib/db'
import { rutaSegura, urlMedia } from '@/lib/media'
import { esDeUnColor, LADO_ADORNO, limpiarSvg, nombreDeArchivo, PESO_MAXIMO_ADORNO, type AdornoBiblioteca } from './adornos-reglas'

// Biblioteca de adornos (Creación › Diseños › Adornos). Los de la marca vienen en /piezas/adornos; los que sube
// Lucas se pasan siempre a WebP con transparencia (también los SVG: así nunca se sirve un SVG subido, que podría
// traer scripts), recortados a lo que se ve y hasta 1600 px de lado.

const { adornos } = esquema
export const CARPETA_ADORNOS = 'adornos'

export class AdornoInvalido extends Error {}

const srcDe = (archivo: string) => (archivo.startsWith('/') ? archivo : urlMedia(archivo))
const aBiblioteca = (a: typeof adornos.$inferSelect): AdornoBiblioteca => ({
  id: a.id, nombre: a.nombre, src: srcDe(a.archivo), prop: Math.round((a.ancho / Math.max(1, a.alto)) * 10000) / 10000, pintable: a.pintable,
  origen: a.origen, oculto: a.oculto, ancho: a.ancho, alto: a.alto,
})

export type AdornoConUsos = AdornoBiblioteca & { disenos: { id: number; nombre: string }[]; peso: number }

// Diseños cuya versión actual usa cada adorno (para «en 3 diseños»)
async function usosActuales(): Promise<Map<number, { id: number; nombre: string }[]>> {
  const filas = await db.execute<{ adorno: number; id: number; nombre: string }>(sql`
    select distinct (c->>'id')::int as adorno, d.id, d.nombre
    from disenos d
    join disenos_versiones v on v.diseno_id = d.id and v.numero = d.version,
    jsonb_each(coalesce(v.ajustes->'colocados', '{}'::jsonb)) l,
    jsonb_array_elements(l.value) c
    order by d.nombre`)
  const m = new Map<number, { id: number; nombre: string }[]>()
  for (const f of filas.rows) m.set(Number(f.adorno), [...(m.get(Number(f.adorno)) ?? []), { id: Number(f.id), nombre: f.nombre }])
  return m
}

/** Todos los adornos (los ocultos también, marcados), con los diseños que los usan. */
export async function listarAdornos(): Promise<AdornoConUsos[]> {
  const [filas, usos] = await Promise.all([db.select().from(adornos).orderBy(asc(adornos.origen), asc(adornos.id)), usosActuales()])
  return filas.map((a) => ({ ...aBiblioteca(a), disenos: usos.get(a.id) ?? [], peso: a.peso }))
}

// ---------------------------------------------------------------------------
// Subir
// ---------------------------------------------------------------------------

async function procesar(entrada: Buffer): Promise<{ webp: Buffer; ancho: number; alto: number; pintable: boolean }> {
  let meta: Metadata
  try {
    meta = await sharp(entrada, { limitInputPixels: 60_000_000 }).metadata()
  } catch {
    throw new AdornoInvalido('No se pudo abrir: tiene que ser PNG, WebP o SVG.')
  }
  let fuente = entrada
  let opciones: SharpOptions = { limitInputPixels: 60_000_000 }
  if (meta.format === 'svg') {
    fuente = Buffer.from(limpiarSvg(entrada.toString('utf8')))
    const m = await sharp(fuente).metadata().catch(() => null)
    if (!m?.width || !m.height) throw new AdornoInvalido('El SVG no tiene medidas: guardalo de nuevo desde el programa de diseño.')
    // Se dibuja a ~1600 px de lado (los SVG chicos no quedan borrosos)
    opciones = { ...opciones, density: Math.max(36, Math.min(1200, (72 * LADO_ADORNO) / Math.max(m.width, m.height))) }
  } else if (meta.format === 'jpeg') {
    throw new AdornoInvalido('Los JPG no tienen fondo transparente: pasalo a PNG con el fondo transparente.')
  } else if (meta.format !== 'png' && meta.format !== 'webp') {
    throw new AdornoInvalido('Tiene que ser PNG, WebP o SVG.')
  }
  let recortado: Buffer
  try {
    // Recortado a lo que se ve (sin el borde transparente que traen muchos PNG)
    recortado = await sharp(fuente, opciones).rotate().ensureAlpha().trim({ threshold: 2 }).png().toBuffer()
  } catch {
    throw new AdornoInvalido('La imagen está vacía (es toda transparente).')
  }
  const { data, info } = await sharp(recortado)
    .resize(LADO_ADORNO, LADO_ADORNO, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 90, alphaQuality: 100, effort: 4 })
    .toBuffer({ resolveWithObject: true })
  const muestra = await sharp(data).resize(48, 48, { fit: 'fill' }).ensureAlpha().raw().toBuffer()
  return { webp: data, ancho: info.width, alto: info.height, pintable: esDeUnColor(muestra) }
}

/** Sube un adorno a la biblioteca. */
export async function subirAdorno(nombreArchivo: string, contenido: Buffer): Promise<AdornoBiblioteca> {
  if (contenido.length > PESO_MAXIMO_ADORNO) throw new AdornoInvalido('Pesa más de 5 MB.')
  const p = await procesar(contenido)
  const relativa = `${CARPETA_ADORNOS}/${randomUUID()}.webp`
  const destino = rutaSegura(relativa)!
  await mkdir(path.dirname(destino), { recursive: true })
  await writeFile(destino, p.webp)
  const [fila] = await db.insert(adornos).values({
    nombre: nombreDeArchivo(nombreArchivo), archivo: relativa, origen: 'subido', ancho: p.ancho, alto: p.alto, pintable: p.pintable, peso: p.webp.length,
  }).returning()
  return aBiblioteca(fila)
}

// ---------------------------------------------------------------------------
// Cambios
// ---------------------------------------------------------------------------

type Resultado = { ok: true } | { error: string }

export async function renombrarAdorno(id: number, nombre: string): Promise<Resultado> {
  const n = nombre.replace(/\s+/g, ' ').trim().slice(0, 60)
  if (!n) return { error: 'Poné un nombre.' }
  const r = await db.update(adornos).set({ nombre: n }).where(eq(adornos.id, id)).returning({ id: adornos.id })
  return r.length ? { ok: true } : { error: 'Ese adorno ya no existe.' }
}

export async function ocultarAdorno(id: number, oculto: boolean): Promise<Resultado> {
  const r = await db.update(adornos).set({ oculto }).where(eq(adornos.id, id)).returning({ id: adornos.id })
  return r.length ? { ok: true } : { error: 'Ese adorno ya no existe.' }
}

/**
 * Borra un adorno subido. No se puede si lo usa la versión actual de un diseño o una versión en la que quedó fija
 * una pieza exportada (se puede ocultar). Los de la marca no se borran: se ocultan.
 */
export async function borrarAdorno(id: number): Promise<Resultado> {
  const [a] = await db.select().from(adornos).where(eq(adornos.id, id))
  if (!a) return { error: 'Ese adorno ya no existe.' }
  if (a.origen === 'marca') return { error: 'Los adornos de la marca no se borran: ocultalo si no lo querés ver.' }
  const usan = await db.execute<{ nombre: string }>(sql`
    select distinct d.nombre
    from disenos d
    join disenos_versiones v on v.diseno_id = d.id,
    jsonb_each(coalesce(v.ajustes->'colocados', '{}'::jsonb)) l,
    jsonb_array_elements(l.value) c
    where (c->>'id')::int = ${id}
      and (v.numero = d.version
        or exists (select 1 from carruseles x where x.diseno_id = d.id and x.diseno_version = v.numero)
        or exists (select 1 from promos x where x.diseno_id = d.id and x.diseno_version = v.numero))`)
  if (usan.rows.length) {
    const nombres = usan.rows.map((r) => `«${r.nombre}»`).join(', ')
    return { error: `No se puede borrar: lo usa${usan.rows.length > 1 ? 'n' : ''} ${nombres} (o una pieza ya exportada con ese diseño). Podés ocultarlo.` }
  }
  await db.delete(adornos).where(eq(adornos.id, id))
  const ruta = rutaSegura(a.archivo)
  if (ruta) await rm(ruta, { force: true })
  return { ok: true }
}
