'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import {
  borrarDiseno, duplicarDiseno, elegirDisenoDePieza, guardarAlternar, guardarVersion, marcarDeEntrada, ocultarDiseno,
  renombrarDiseno, usarVersionNueva, volverAVersion, type TipoPiezaDiseno,
} from '@/lib/disenos/datos'
import { infoPrueba, placasDeMuestra, productosPedidos } from '@/lib/disenos/muestra'
import { esBaseDiseno } from '@/lib/disenos/reglas'
import { pedirRevision, revisionesActuales } from '@/lib/disenos/revision'

const esTipo = (x: unknown): x is TipoPiezaDiseno => x === 'carrusel' || x === 'promo'
const id = (x: unknown) => (typeof x === 'number' && Number.isInteger(x) && x > 0 ? x : 0)
const revalidar = () => revalidatePath('/creacion/disenos')

export async function accionGuardarVersion(disenoId: number, ajustes: unknown) {
  const r = await guardarVersion(id(disenoId), ajustes)
  if ('ok' in r) revalidar()
  return r
}

export async function accionVolverAVersion(disenoId: number, numero: number) {
  const r = await volverAVersion(id(disenoId), id(numero))
  if ('ok' in r) revalidar()
  return r
}

export async function accionDuplicar(disenoId: number) {
  const r = await duplicarDiseno(id(disenoId))
  if ('error' in r) return r
  revalidar()
  redirect(`/creacion/disenos/${r.id}`)
}

export async function accionRenombrar(disenoId: number, nombre: string) {
  const r = await renombrarDiseno(id(disenoId), typeof nombre === 'string' ? nombre : '')
  if ('ok' in r) revalidar()
  return r
}

export async function accionDeEntrada(disenoId: number) {
  const r = await marcarDeEntrada(id(disenoId))
  if ('ok' in r) revalidar()
  return r
}

export async function accionOcultar(disenoId: number, oculto: boolean) {
  const r = await ocultarDiseno(id(disenoId), oculto === true)
  if ('ok' in r) revalidar()
  return r
}

export async function accionBorrar(disenoId: number) {
  const r = await borrarDiseno(id(disenoId))
  if ('error' in r) return r
  revalidar()
  redirect('/creacion/disenos')
}

export async function accionAlternar(tipo: TipoPiezaDiseno, valor: boolean) {
  if (!esTipo(tipo)) return { error: 'Tipo desconocido.' }
  await guardarAlternar(tipo, valor === true)
  revalidar()
  return { ok: true as const }
}

/** En los editores de carrusel y promo: cambiar el diseño de la pieza (sigue su versión actual). */
export async function accionElegirEnPieza(tipo: TipoPiezaDiseno, piezaId: number, disenoId: number) {
  if (!esTipo(tipo)) return { error: 'Tipo desconocido.' }
  return elegirDisenoDePieza(tipo, id(piezaId), id(disenoId))
}

/** Una pieza que quedó en una versión vieja de su diseño pasa a la actual. */
export async function accionUsarVersionNueva(tipo: TipoPiezaDiseno, piezaId: number) {
  if (!esTipo(tipo)) return { error: 'Tipo desconocido.' }
  await usarVersionNueva(tipo, id(piezaId))
  return { ok: true as const }
}

/** Productos de prueba (los pedidos o, si no hay, los automáticos) y las placas que salen con ellos. */
export async function accionMuestra(base: string, variante: string, ids: number[]) {
  if (!esBaseDiseno(base)) return { error: 'Diseño desconocido.' }
  const validos = await productosPedidos((Array.isArray(ids) ? ids : []).filter((x) => Number.isInteger(x)).join(','))
  const [productos, placas] = await Promise.all([infoPrueba(validos), placasDeMuestra(base, variante === '2' ? '2' : '1', validos)])
  return { ok: true as const, productos, placas }
}

export async function accionDisenoDePieza(tipo: TipoPiezaDiseno, piezaId: number) {
  if (!esTipo(tipo)) return null
  const { disenoDePieza } = await import('@/lib/disenos/datos')
  return disenoDePieza(tipo, id(piezaId))
}

/** Prueba de desbordes: cómo va (la pantalla la pide cada 2 s mientras se revisa). */
export async function accionRevisiones(disenoId: number) {
  return revisionesActuales(id(disenoId))
}

/** Revisar de nuevo la versión actual, o con los 20 nombres más largos del catálogo. */
export async function accionPedirRevision(disenoId: number, largos: boolean) {
  const r = await revisionesActuales(id(disenoId))
  if (!r) return { error: 'Ese diseño ya no existe.' }
  return pedirRevision({ disenoId: id(disenoId), numero: r.version, largos: largos === true })
}
