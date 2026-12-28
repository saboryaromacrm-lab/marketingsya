import 'server-only'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import path from 'node:path'
import { Readable } from 'node:stream'
import { rutaSegura, TIPO_POR_EXTENSION } from '@/lib/media'

/**
 * Manda un archivo de MEDIA_DIR, con pedidos por pedazos («Range»: los reproductores de video y audio del celular los piden
 * para empezar a ver y adelantar). `privado`: sin caché compartida (los archivos que piden sesión).
 */
export async function servirArchivo(req: Request, relativa: string, opciones: { privado?: boolean } = {}): Promise<Response> {
  const archivo = rutaSegura(relativa)
  const tipo = TIPO_POR_EXTENSION[path.extname(relativa).slice(1).toLowerCase()]
  if (!archivo || !tipo) return new Response('No encontrado', { status: 404 })
  try {
    const info = await stat(archivo)
    if (!info.isFile()) return new Response('No encontrado', { status: 404 })
    const comunes: Record<string, string> = {
      'content-type': tipo,
      'cache-control': opciones.privado ? 'private, max-age=31536000, immutable' : 'public, max-age=31536000, immutable',
      'x-content-type-options': 'nosniff',
      'accept-ranges': 'bytes',
      ...(tipo.startsWith('application/') ? { 'content-disposition': `attachment; filename="${path.basename(relativa)}"` } : {}),
    }
    const rango = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') ?? '')
    if (rango && (rango[1] || rango[2])) {
      const desde = rango[1] ? Number(rango[1]) : Math.max(0, info.size - Number(rango[2]))
      const hasta = rango[1] && rango[2] ? Math.min(Number(rango[2]), info.size - 1) : info.size - 1
      if (desde > hasta || desde >= info.size) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${info.size}` } })
      return new Response(Readable.toWeb(createReadStream(archivo, { start: desde, end: hasta })) as ReadableStream, {
        status: 206,
        headers: { ...comunes, 'content-length': String(hasta - desde + 1), 'content-range': `bytes ${desde}-${hasta}/${info.size}` },
      })
    }
    return new Response(Readable.toWeb(createReadStream(archivo)) as ReadableStream, { headers: { ...comunes, 'content-length': String(info.size) } })
  } catch {
    return new Response('No encontrado', { status: 404 })
  }
}
