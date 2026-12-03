import 'server-only'
import { entorno } from '@/lib/entorno'
import { limpiarRespuesta, type OfertaErp } from './reglas'

// Las ofertas vigentes se leen del ERP en vivo (no se guardan en la base): cada vez que se abre Nueva pieza.
// Se reusan 30 segundos para que cambiar filtros o marcar casillas no le pida al ERP una y otra vez
// (el ERP, a su vez, las arma a lo sumo una vez por minuto). Pedidos simultáneos esperan uno solo.

export type OfertasLeidas = { ofertas: OfertaErp[]; error: string | null; leidasEn: string }

const VIGENCIA_MS = 30_000
let guardadas: { hasta: number; datos: OfertasLeidas } | null = null
let enCurso: Promise<OfertasLeidas> | null = null

async function pedir(): Promise<OfertasLeidas> {
  const leidasEn = new Date().toISOString()
  try {
    const res = await fetch(entorno.ofertasUrl, { headers: { Accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(10_000) })
    if (res.status === 404) return { ofertas: [], error: 'El ERP todavía no tiene la lista de ofertas (falta actualizarlo).', leidasEn }
    if (!res.ok) return { ofertas: [], error: `El ERP respondió ${res.status} al pedir las ofertas.`, leidasEn }
    return { ofertas: limpiarRespuesta(await res.json()), error: null, leidasEn }
  } catch (e) {
    const corte = e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError')
    console.error('[ofertas erp]', e)
    return { ofertas: [], error: corte ? 'El ERP tardó demasiado en mandar las ofertas.' : 'No se pudo conectar con el ERP para leer las ofertas.', leidasEn }
  }
}

/** Las ofertas vigentes del ERP. `fresco`: no reusar lo leído (al abrir la pantalla y al crear la pieza). */
export async function leerOfertasErp(fresco = false): Promise<OfertasLeidas> {
  if (!fresco && guardadas && guardadas.hasta > Date.now()) return guardadas.datos
  if (!enCurso) {
    enCurso = pedir()
      .then((datos) => { guardadas = { hasta: Date.now() + VIGENCIA_MS, datos }; return datos })
      .finally(() => { enCurso = null })
  }
  return enCurso
}
