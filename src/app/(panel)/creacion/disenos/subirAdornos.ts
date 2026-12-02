import type { AdornoBiblioteca } from '@/lib/disenos/adornos-reglas'

// Sube adornos de a uno (el servidor corta los pedidos en 25 MB y así se ve el avance).
export type ResultadoSubida = { archivo: string; adorno?: AdornoBiblioteca; error?: string }

export async function subirAdornos(archivos: File[], alAvanzar?: (hechos: number, total: number) => void): Promise<ResultadoSubida[]> {
  const out: ResultadoSubida[] = []
  for (const [i, a] of archivos.entries()) {
    alAvanzar?.(i, archivos.length)
    try {
      const datos = new FormData()
      datos.append('archivo', a)
      const r = await fetch('/api/adornos', { method: 'POST', body: datos })
      const j = (await r.json().catch(() => null)) as { resultados?: ResultadoSubida[]; error?: string } | null
      if (j?.resultados?.[0]) out.push(j.resultados[0])
      else out.push({ archivo: a.name, error: j?.error ?? 'No se pudo subir. Probá de nuevo.' })
    } catch {
      out.push({ archivo: a.name, error: 'Se cortó la conexión. Probá de nuevo.' })
    }
  }
  alAvanzar?.(archivos.length, archivos.length)
  return out
}

export const TIPOS_ADORNO = 'image/png,image/webp,image/svg+xml,.png,.webp,.svg'
