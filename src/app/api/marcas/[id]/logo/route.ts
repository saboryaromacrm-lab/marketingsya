import sharp from 'sharp'
import { eq } from 'drizzle-orm'
import { db, esquema } from '@/lib/db'
import { esMismoOrigen } from '@/lib/mismo-origen'
import { borrarMedia, guardarMedia, urlMedia } from '@/lib/media'
import { limpiarSvg } from '@/lib/disenos/adornos-reglas'

// Logo propio de una marca (15/12/2026, catálogo de marca): para las que no tienen logo en el ERP (La Serenísima, Arcor…)
// o para reemplazarlo. Gana sobre el del ERP y la sincronización no lo pisa. Se guarda en PNG (con su transparencia),
// sin el borde vacío y hasta 800 px. Se acepta PNG, SVG, WebP o JPG (sharp dibuja el SVG: nunca se sirve tal cual).
const { marcas } = esquema
const error = (mensaje: string, status: number) => Response.json({ error: mensaje }, { status })
const MAX = 5 * 1024 * 1024

async function marca(params: Promise<{ id: string }>) {
  const id = Number((await params).id)
  if (!Number.isInteger(id) || id <= 0) return null
  const [m] = await db.select({ id: marcas.id, propio: marcas.logoPropio, erp: marcas.logoArchivo }).from(marcas).where(eq(marcas.id, id))
  return m ?? null
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!esMismoOrigen(req)) return error('Pedido no permitido.', 403)
  const m = await marca(params)
  if (!m) return error('Esa marca no existe.', 404)
  const archivo = (await req.formData().catch(() => null))?.get('logo')
  if (!(archivo instanceof File)) return error('No llegó ningún archivo.', 400)
  if (archivo.size > MAX) return error('El logo pesa más de 5 MB.', 413)
  let entrada = Buffer.from(await archivo.arrayBuffer())
  // Un SVG se limpia antes de dibujarlo (sin scripts, entidades ni enlaces de afuera), como los adornos
  const inicio = entrada.subarray(0, 512).toString('utf8').trimStart()
  if (archivo.type === 'image/svg+xml' || inicio.startsWith('<?xml') || inicio.startsWith('<svg')) entrada = Buffer.from(limpiarSvg(entrada.toString('utf8')))
  let png: Buffer
  try {
    const base = await sharp(entrada, { density: 300 }).rotate().png().toBuffer()
    // Sin el borde vacío (transparente o del color del fondo); si el recorte falla, queda como vino
    const recortado = await sharp(base).trim({ threshold: 12 }).png().toBuffer().catch(() => base)
    png = await sharp(recortado).resize({ width: 800, height: 800, fit: 'inside', withoutEnlargement: true }).png().toBuffer()
  } catch {
    return error('No es una imagen válida. Usá PNG, SVG, WebP o JPG (las del iPhone, HEIC, no se pueden abrir: exportala como JPG).', 422)
  }
  const ruta = `propias/marcas/marca-${m.id}-${Date.now()}.png`
  await guardarMedia(ruta, png)
  await db.update(marcas).set({ logoPropio: ruta }).where(eq(marcas.id, m.id))
  await borrarMedia(m.propio)
  return Response.json({ ok: true, logo: urlMedia(ruta) })
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!esMismoOrigen(req)) return error('Pedido no permitido.', 403)
  const m = await marca(params)
  if (!m) return error('Esa marca no existe.', 404)
  await db.update(marcas).set({ logoPropio: null }).where(eq(marcas.id, m.id))
  await borrarMedia(m.propio)
  return Response.json({ ok: true, logo: m.erp ? urlMedia(m.erp) : null })
}
