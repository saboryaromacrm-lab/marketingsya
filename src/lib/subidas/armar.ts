import 'server-only'
import { randomBytes } from 'node:crypto'
import { mkdir, rename, rm } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import { eq, inArray } from 'drizzle-orm'
import { db, esquema } from '@/lib/db'
import { rutaSegura } from '@/lib/media'
import { avanzar } from '@/lib/piezas/exportar'
import { correrFfmpeg, cuadroJpeg } from '@/lib/render/video-propio'
import { argumentosAcomodar, pasoDeTexto, posterDe, segundoPortada, type PasoExportacion } from './reglas'
import { copiarMedia } from './datos'

// Arma lo que sale de una subida: cada archivo acomodado a la medida de su lugar (feed, reel o historia).
// Las fotos con sharp; los videos con ffmpeg (si ya tienen la medida justa, se usan tal cual). Cada video lleva al lado
// su cuadro de portada en JPEG con el mismo nombre (la portada del reel y la miniatura en Publicaciones y Pautas).

const { exportaciones, subidaArchivos } = esquema

/** La foto a la medida: recortada al centro, con fondo blanco o sobre la misma foto desenfocada. */
async function acomodarFoto(origen: string, destino: string, p: PasoExportacion) {
  const W = p.ancho, H = p.alto
  if (p.acomodo === 'blanco') {
    await sharp(origen).resize(W, H, { fit: 'contain', background: '#ffffff' }).flatten({ background: '#ffffff' }).jpeg({ quality: 90 }).toFile(destino)
    return
  }
  if (p.acomodo === 'desenfoque') {
    // El fondo: la misma foto chiquita, desenfocada y agrandada (como en los videos), un poco más oscura
    const chica = await sharp(origen).resize(Math.round(W / 8), Math.round(H / 8), { fit: 'cover' }).blur(3).toBuffer()
    const fondo = await sharp(chica).resize(W, H).modulate({ brightness: 0.94, saturation: 0.9 }).toBuffer()
    const frente = await sharp(origen).resize(W, H, { fit: 'inside' }).toBuffer({ resolveWithObject: true })
    await sharp(fondo)
      .composite([{ input: frente.data, left: Math.round((W - frente.info.width) / 2), top: Math.round((H - frente.info.height) / 2) }])
      .jpeg({ quality: 90 })
      .toFile(destino)
    return
  }
  await sharp(origen).resize(W, H, { fit: 'cover', position: 'centre' }).jpeg({ quality: 90 }).toFile(destino)
}

/** Lo hace la cola (exportaciones de tipo «subida»). Si algo falla, tira el error y la exportación queda con él. */
export async function armarSubida(exp: typeof exportaciones.$inferSelect) {
  const pasos = exp.placas.map(pasoDeTexto)
  if (!exp.referenciaId || pasos.some((p) => !p)) throw new Error('No se entiende qué hay que preparar.')
  const ids = [...new Set(pasos.map((p) => p!.archivoId))]
  const filas = await db.select().from(subidaArchivos).where(inArray(subidaArchivos.id, ids))
  // El avance: cada video pesa lo que dura; cada foto, como un segundo
  const peso = (p: PasoExportacion) => { const a = filas.find((x) => x.id === p.archivoId); return a?.clase === 'video' ? Math.max(1, a.duracion ?? 1) : 1 }
  const total = pasos.reduce((s, p) => s + peso(p!), 0)
  let hecho = 0
  const sufijo = randomBytes(5).toString('hex')
  const archivos: string[] = []
  for (const [i, paso] of pasos.entries()) {
    const p = paso!
    const a = filas.find((x) => x.id === p.archivoId)
    if (!a || a.estado !== 'lista' || !a.archivo) throw new Error(`Falta ${a ? `«${a.nombre}»` : 'un archivo'} de la subida: sacalo y subilo de nuevo.`)
    const origen = rutaSegura(a.archivo)
    if (!origen) throw new Error('Ruta inválida.')
    const base = `subidas/${exp.referenciaId}/x${exp.id}-${i}-${sufijo}`
    if (a.clase === 'foto') {
      const destino = rutaSegura(`${base}.jpg`)!
      await mkdir(path.dirname(destino), { recursive: true })
      await acomodarFoto(origen, destino, p)
      archivos.push(`${base}.jpg`)
    } else {
      const video = `${base}.mp4`
      const destino = rutaSegura(video)!
      await mkdir(path.dirname(destino), { recursive: true })
      if (a.ancho === p.ancho && a.alto === p.alto && a.conAudio) {
        // Ya tiene la medida justa y sonido: va tal cual (un enlace al mismo archivo, no ocupa lugar de más)
        await copiarMedia(a.archivo, video)
      } else {
        const temporal = `${destino}.${process.pid}.tmp.mp4`
        const args = argumentosAcomodar({ entrada: origen, salida: temporal, ancho: a.ancho ?? p.ancho, alto: a.alto ?? p.alto, conAudio: a.conAudio, W: p.ancho, H: p.alto, acomodo: p.acomodo })
        const antes = hecho
        try {
          await correrFfmpeg(args, a.duracion ?? 0, (pct) => avanzar(exp.id, 5 + Math.round(((antes + pct * peso(p)) / total) * 90)))
        } catch (e) {
          await rm(temporal, { force: true })
          throw e
        }
        await rename(temporal, destino)
      }
      await cuadroJpeg(destino, segundoPortada(a.duracion ?? 0), rutaSegura(posterDe(video))!)
      archivos.push(video)
    }
    hecho += peso(p)
    avanzar(exp.id, 5 + Math.round((hecho / total) * 90))
  }
  // El reel lleva su portada como segundo archivo (como los videos de las piezas)
  if (exp.formato === 'reel' && archivos[0]) archivos.push(posterDe(archivos[0]))
  await db.update(exportaciones).set({ estado: 'ok', avance: 100, archivos, terminadoEn: new Date() }).where(eq(exportaciones.id, exp.id))
}
