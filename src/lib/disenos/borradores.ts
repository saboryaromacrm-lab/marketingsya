import 'server-only'
import { createHash } from 'node:crypto'
import type { PlantillaIA } from './plantilla-ia'

// Distribuciones que propuso la IA en un retoque y todavía no se guardaron: son largas para viajar en la dirección
// de la vista previa (?a=…), así que quedan acá un rato y la vista las pide por su clave (?pl=…).
// Si el servidor se reinicia se pierden: la vista muestra la guardada hasta que se pida de nuevo.

const MAX = 60
// En globalThis: las acciones de servidor y las rutas cargan este archivo por separado (cada una tendría su mapa)
const g = globalThis as unknown as { borradoresPlantilla?: Map<string, PlantillaIA> }
const borradores = (g.borradoresPlantilla ??= new Map<string, PlantillaIA>())

export function guardarBorrador(p: PlantillaIA): string {
  const clave = createHash('sha256').update(JSON.stringify(p)).digest('base64url').slice(0, 22)
  borradores.delete(clave)
  borradores.set(clave, p)
  while (borradores.size > MAX) borradores.delete(borradores.keys().next().value!)
  return clave
}

export const leerBorrador = (clave: string | null) => (clave ? borradores.get(clave) ?? null : null)

// Lo editado a mano (libre y textos de entrada) que todavía no se guardó: puede ser largo para la dirección (?a=…),
// así que la pantalla lo deja acá por una acción y la vista lo pide por su clave (?lb=…). Va sin limpiar: se limpia
// junto con los demás ajustes al armar el tema.
export type BorradorLibre = { libre?: unknown; entradas?: unknown }
const g2 = globalThis as unknown as { borradoresLibre?: Map<string, BorradorLibre> }
const libres = (g2.borradoresLibre ??= new Map<string, BorradorLibre>())

export function guardarBorradorLibre(v: BorradorLibre): string {
  const texto = JSON.stringify({ libre: v.libre ?? null, entradas: v.entradas ?? null })
  if (texto.length > 200_000) throw new Error('Demasiado grande')
  const clave = createHash('sha256').update(texto).digest('base64url').slice(0, 22)
  libres.delete(clave)
  libres.set(clave, JSON.parse(texto))
  while (libres.size > MAX * 4) libres.delete(libres.keys().next().value!)
  return clave
}

export const leerBorradorLibre = (clave: string | null) => (clave ? libres.get(clave) ?? null : null)
