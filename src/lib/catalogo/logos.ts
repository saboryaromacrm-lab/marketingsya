import 'server-only'
import fs from 'node:fs/promises'
import sharp from 'sharp'
import { guardarMedia, rutaSegura } from '@/lib/media'

// Logos de marca sin el borde vacío (15/12/2026, catálogo de marca): varios logos del ERP vienen chicos en el medio de un
// lienzo blanco o transparente (Lilen: 84×165 adentro de 400×200) y en la placa quedaban diminutos. La primera vez que
// se pide se recorta y queda guardado en MEDIA_DIR/recortes/ (el nombre lleva el del original, que trae su versión).
const enCurso = new Map<string, Promise<string>>()

/** La ruta relativa del logo recortado (o la original si no se pudo recortar). */
export function logoRecortado(relativa: string): Promise<string> {
  const destino = `recortes/${relativa.replace(/\//g, '_').replace(/\.[a-z0-9]+$/i, '')}.png`
  const ya = enCurso.get(destino)
  if (ya) return ya
  const tarea = (async () => {
    const final = rutaSegura(destino)
    const origen = rutaSegura(relativa)
    if (!final || !origen) return relativa
    try {
      await fs.access(final)
      return destino
    } catch { /* no está: se arma */ }
    try {
      const base = await sharp(origen, { density: 300 }).rotate().png().toBuffer()
      const recortado = await sharp(base).trim({ threshold: 12 }).png().toBuffer().catch(() => base)
      await guardarMedia(destino, recortado)
      return destino
    } catch {
      return relativa
    }
  })().finally(() => enCurso.delete(destino))
  enCurso.set(destino, tarea)
  return tarea
}
