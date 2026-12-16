import 'server-only'
import { createHash } from 'node:crypto'
import { mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import { eq, sql } from 'drizzle-orm'
import { db, esquema } from '@/lib/db'
import { fotoEfectiva } from '@/lib/catalogo/fotos-propias'
import { rutaSegura, urlMedia } from '@/lib/media'
import { fotosParaBorrar, fotosUsadas, srcFotoValido } from './libre-reglas'

// Fotos sumadas a mano en un diseño (editor a mano): las que sube Lucas (JPG, PNG o WebP, hasta 10 MB) o la foto de un
// producto del catálogo. Las subidas se guardan en WebP (hasta 1600 px, giradas según el celular) con el nombre por su
// huella: subir dos veces la misma no la repite. Son públicas como las demás fotos de las piezas (Meta las necesita).

export const PESO_MAXIMO_FOTO = 10 * 1024 * 1024
export const CARPETA_FOTOS = 'disenos/fotos'
export class FotoInvalida extends Error {}

export async function subirFotoLibre(contenido: Buffer): Promise<{ src: string; prop: number }> {
  if (contenido.length > PESO_MAXIMO_FOTO) throw new FotoInvalida('Pesa más de 10 MB.')
  const meta = await sharp(contenido, { limitInputPixels: 60_000_000 }).metadata().catch(() => null)
  if (!meta || !['jpeg', 'png', 'webp'].includes(meta.format ?? '')) {
    throw new FotoInvalida(meta?.format === 'heif' ? 'Las fotos HEIC del iPhone no se pueden abrir: mandala como JPG (en el iPhone, Ajustes › Cámara › Formatos › Más compatible).' : 'Tiene que ser JPG, PNG o WebP.')
  }
  const { data, info } = await sharp(contenido, { limitInputPixels: 60_000_000 }).rotate().resize(1600, 1600, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 85 }).toBuffer({ resolveWithObject: true })
  const nombre = createHash('sha256').update(data).digest('hex').slice(0, 24)
  const relativa = `${CARPETA_FOTOS}/${nombre}.webp`
  const destino = rutaSegura(relativa)!
  await mkdir(path.dirname(destino), { recursive: true })
  await writeFile(destino, data)
  return { src: urlMedia(relativa), prop: Math.round((info.width / info.height) * 10_000) / 10_000 }
}

/** La foto de un producto del catálogo para sumarla fija al diseño (la propia si la tiene, si no la del ERP). */
export async function fotoDeProducto(id: number): Promise<{ src: string; prop: number; nombre: string } | null> {
  const [p] = await db.select({ foto: fotoEfectiva, nombre: esquema.productos.nombre }).from(esquema.productos).where(eq(esquema.productos.id, id))
  if (!p?.foto) return null
  const src = urlMedia(p.foto)
  if (!srcFotoValido(src)) return null
  const archivo = rutaSegura(p.foto.split('?')[0])
  const m = archivo ? await sharp(archivo).metadata().catch(() => null) : null
  return { src, prop: m?.width && m.height ? Math.round((m.width / m.height) * 10_000) / 10_000 : 1, nombre: p.nombre }
}

/**
 * Limpieza (cada hora): borra las fotos subidas al editor que no usa ninguna versión de ningún diseño, a los 7 días.
 * Si la foto se vuelve a subir, el archivo se escribe de nuevo (mismo nombre) y el plazo arranca otra vez.
 */
export async function limpiarFotosLibre(): Promise<number> {
  const carpeta = rutaSegura(CARPETA_FOTOS)
  if (!carpeta) return 0
  const nombres = await readdir(carpeta).catch(() => [] as string[])
  if (!nombres.length) return 0
  const archivos = []
  for (const nombre of nombres) {
    const s = await stat(path.join(carpeta, nombre)).catch(() => null)
    if (s?.isFile()) archivos.push({ nombre, modificado: s.mtimeMs })
  }
  const filas = await db.select({ a: sql<string>`${esquema.disenosVersiones.ajustes}::text` }).from(esquema.disenosVersiones)
    .where(sql`${esquema.disenosVersiones.ajustes}::text like '%/disenos/fotos/%'`)
  const usadas = fotosUsadas(filas.map((f) => f.a).join('\n'))
  const borrar = fotosParaBorrar(archivos, usadas, Date.now())
  for (const n of borrar) await rm(path.join(carpeta, n), { force: true })
  if (borrar.length) console.log(`[disenos] se borraron ${borrar.length} fotos subidas sin usar`)
  return borrar.length
}
