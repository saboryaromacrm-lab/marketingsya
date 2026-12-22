import 'server-only'
import { createHash, timingSafeEqual } from 'node:crypto'
import { leerAjuste } from '@/lib/ajustes'
import { entorno } from '@/lib/entorno'
import { verificarClave } from '@/lib/auth/clave'
import { esPinValido } from '@/lib/auth/pin'

/** Hash del PIN guardado en la base; en desarrollo, el del entorno (CLAVE_HASH). */
export async function hashDeClave(): Promise<string | null> {
  return (await leerAjuste('clave_hash')) ?? entorno.claveHashEntorno
}

/**
 * De dónde sale el PIN (22/12/2026): la variable PIN de Dokploy › Environment manda; si no está, el de la base.
 * Si la variable está pero no es un PIN válido, no se entra (y la pantalla avisa): nunca se cae al de la base sin avisar.
 */
export type OrigenPin = 'entorno' | 'entorno-mal' | 'base' | 'ninguno'

export async function origenPin(): Promise<OrigenPin> {
  const pin = entorno.pin
  if (pin) return esPinValido(pin) ? 'entorno' : 'entorno-mal'
  return (await hashDeClave()) ? 'base' : 'ninguno'
}

const huella = (texto: string) => createHash('sha256').update(texto).digest()

export async function pinCorrecto(clave: string): Promise<boolean> {
  if (!clave) return false
  const pin = entorno.pin
  if (pin) return esPinValido(pin) && timingSafeEqual(huella(clave), huella(pin))
  const guardado = await hashDeClave()
  return !!guardado && (await verificarClave(clave, guardado))
}
