import { readFile } from 'node:fs/promises'
import { archivoDeCaptura } from '@/lib/disenos/captura'

// Una captura subida para la IA (privada: pide sesión, como todo /api; nunca se sirve en /media).
export async function GET(_req: Request, { params }: { params: Promise<{ id: string; n: string }> }) {
  const { id, n } = await params
  const ruta = await archivoDeCaptura(Number(id) || 0, Number(n) || 0)
  const datos = ruta ? await readFile(ruta).catch(() => null) : null
  if (!datos) return new Response('No encontrado', { status: 404 })
  return new Response(new Uint8Array(datos), {
    headers: { 'content-type': 'image/jpeg', 'content-length': String(datos.length), 'cache-control': 'private, max-age=86400', 'x-content-type-options': 'nosniff' },
  })
}
