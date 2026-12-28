import path from 'node:path'
import { CARPETA_MENSAJES } from '@/lib/mensajes/datos'
import { servirArchivo } from '@/lib/servir'

// Fotos, audios, videos y perfiles que llegaron por mensajes: privados (piden sesión, como todo /api; nunca van por /media).
// Solo lo de su carpeta: «..» no sale a otras partes de MEDIA_DIR.
export async function GET(req: Request, { params }: { params: Promise<{ ruta: string[] }> }) {
  const { ruta } = await params
  const relativa = path.posix.normalize(`${CARPETA_MENSAJES}/${ruta.map(decodeURIComponent).join('/')}`)
  if (!relativa.startsWith(`${CARPETA_MENSAJES}/`)) return new Response('No encontrado', { status: 404 })
  return servirArchivo(req, relativa, { privado: true })
}
