// Los textos de entrada del diseño (editor a mano, ver disenos/entradas.ts) sobre los datos de una pieza:
// donde la pieza todavía tiene el texto de siempre, va el del diseño. Puro.

import type { EstiloCarrusel } from '@/lib/db/esquema'
import { ENTRADAS } from '@/lib/disenos/entradas'
import { datosIniciales, type DatosCarrusel } from './tipos'

const leer = (o: unknown, ruta: string): unknown => ruta.split('.').reduce<unknown>((x, k) => (x && typeof x === 'object' ? (x as Record<string, unknown>)[k] : undefined), o)

export function conEntradas<T extends DatosCarrusel>(estilo: EstiloCarrusel, datos: T, entradas: Record<string, string> | undefined): T {
  const lista = ENTRADAS[estilo]
  if (!lista || !entradas || !Object.keys(entradas).length) return datos
  const molde = datosIniciales(estilo, [])
  let out: T = datos
  for (const { ruta } of lista) {
    const nuevo = entradas[ruta]
    const actual = leer(out, ruta)
    if (!nuevo || typeof actual !== 'string' || actual !== leer(molde, ruta)) continue
    // Copia solo el camino que cambia (los datos de la pieza no se tocan)
    const [a, b] = ruta.split('.')
    const parte = (out as Record<string, unknown>)[a] as Record<string, unknown>
    out = { ...out, [a]: { ...parte, [b]: nuevo } }
  }
  return out
}
