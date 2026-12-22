import 'server-only'
import fs from 'node:fs/promises'
import sharp from 'sharp'
import { guardarMedia, rutaSegura } from '@/lib/media'
import { cajaDelLogo } from './logos-reglas'

// Logos de marca sin el borde vacío (15/12/2026, catálogo de marca): varios logos del ERP vienen chicos en el medio de un
// lienzo blanco o transparente (Lilen: 84×165 adentro de 400×200) y en la placa quedaban diminutos. La primera vez que
// se pide se recorta y queda guardado en MEDIA_DIR/recortes/ (el nombre lleva el del original, que trae su versión).
// Desde el 22/12/2026 también se saca el blanco de alrededor y el recuadro finito que traen algunos (Natuzen, Cuarto Creciente),
// y si queda chico se agranda: «-r2» en el nombre, así los recortes guardados antes se rehacen.
const enCurso = new Map<string, Promise<string>>()

/** La ruta relativa del logo recortado (o la original si no se pudo recortar). */
export function logoRecortado(relativa: string): Promise<string> {
  const destino = `recortes/${relativa.replace(/\//g, '_').replace(/\.[a-z0-9]+$/i, '')}-r2.png`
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
      await guardarMedia(destino, await agrandado(await sinRecuadro(recortado)))
      return destino
    } catch {
      return relativa
    }
  })().finally(() => enCurso.delete(destino))
  enCurso.set(destino, tarea)
  return tarea
}

/** Si el logo viene con blanco alrededor o adentro de un recuadro finito, queda solo el logo. */
async function sinRecuadro(png: Buffer): Promise<Buffer> {
  try {
    const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    const caja = cajaDelLogo(new Uint8Array(data.buffer, data.byteOffset, data.length), info.width, info.height, info.channels)
    return caja ? await sharp(png).extract(caja).png().toBuffer() : png
  } catch {
    return png
  }
}

// La placa no agranda una imagen más allá de su tamaño (max-width): un logo que quedó de 182 px se veía chico en el cuadro de
// 300 × 200. Se agranda acá, con buen filtro, hasta 600 px del lado largo (como mucho ×4).
const LADO_MINIMO = 600
async function agrandado(png: Buffer): Promise<Buffer> {
  try {
    const { width = 0, height = 0 } = await sharp(png).metadata()
    const largo = Math.max(width, height)
    if (!largo || largo >= LADO_MINIMO) return png
    const factor = Math.min(4, LADO_MINIMO / largo)
    return await sharp(png).resize(Math.round(width * factor), Math.round(height * factor), { kernel: 'lanczos3' }).png().toBuffer()
  } catch {
    return png
  }
}
