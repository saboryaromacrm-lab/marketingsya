import 'server-only'
import { entorno } from '@/lib/entorno'

// Pide al ERP el link medible de una pieza (`POST /api/catalogo-externo/links`, con la clave de servicio).
// Si ya existe uno con el mismo nombre y destino, el ERP devuelve ese: reintentar no crea repetidos.
// Sin la clave cargada no se pide nada y la pieza sigue con el link directo (largo).

export type RespuestaCodigo = { codigo: string } | { error: string }

export async function pedirCodigo(nombre: string, ruta: string): Promise<RespuestaCodigo> {
  const clave = entorno.claveLinks
  if (!clave) return { error: 'Falta cargar la clave del ERP (ERP_CLAVE_LINKS en Dokploy): mientras tanto va el link directo.' }
  try {
    const res = await fetch(entorno.linksUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-Clave-Servicio': clave },
      body: JSON.stringify({ nombre, destino: ruta, canal: '' }),
      cache: 'no-store',
      signal: AbortSignal.timeout(8_000),
    })
    if (res.status === 401) return { error: 'El ERP no aceptó la clave (revisá ERP_CLAVE_LINKS y MARKETING_CLAVE_LINKS): va el link directo.' }
    if (res.status === 404) return { error: 'El ERP todavía no tiene la ruta de links (falta actualizarlo): va el link directo.' }
    if (!res.ok) return { error: `El ERP respondió ${res.status} al crear el link: va el link directo.` }
    const j = (await res.json()) as { codigo?: unknown }
    const codigo = typeof j.codigo === 'string' ? j.codigo.toLowerCase() : ''
    if (!/^[a-z0-9]{4,12}$/.test(codigo)) return { error: 'El ERP devolvió un link raro: va el link directo.' }
    return { codigo }
  } catch (e) {
    console.error('[links erp]', e)
    const corte = e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError')
    return { error: corte ? 'El ERP tardó demasiado en crear el link: va el link directo.' : 'No se pudo conectar con el ERP para crear el link: va el link directo.' }
  }
}
