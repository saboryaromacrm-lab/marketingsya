'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import {
  borrarDiseno, duplicarDiseno, elegirDisenoDePieza, guardarAlternar, guardarVersion, marcarDeEntrada, ocultarDiseno,
  renombrarDiseno, usarVersionNueva, volverAVersion, type TipoPiezaDiseno,
} from '@/lib/disenos/datos'
import { infoPrueba, placasDeMuestra, productosPedidos } from '@/lib/disenos/muestra'
import { esBaseDiseno, esForma } from '@/lib/disenos/reglas'
import { pedirRevision, revisionesActuales } from '@/lib/disenos/revision'
import { ErrorIA } from '@/lib/ia/claude'
import { esquema, db } from '@/lib/db'
import { eq } from 'drizzle-orm'

const esTipo = (x: unknown): x is TipoPiezaDiseno => x === 'carrusel' || x === 'promo'
const id = (x: unknown) => (typeof x === 'number' && Number.isInteger(x) && x > 0 ? x : 0)
const revalidar = () => revalidatePath('/creacion/disenos')

export async function accionGuardarVersion(disenoId: number, ajustes: unknown, nota?: string) {
  // La nota la pone el retoque escrito (la frase de Lucas); si no, se describe sola
  const r = await guardarVersion(id(disenoId), ajustes, typeof nota === 'string' && nota.trim() ? nota.slice(0, 200) : undefined)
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
export async function accionMuestra(base: string, variante: string, ids: number[], forma: string | null = null) {
  if (!esBaseDiseno(base)) return { error: 'Diseño desconocido.' }
  const validos = await productosPedidos((Array.isArray(ids) ? ids : []).filter((x) => Number.isInteger(x)).join(','), base)
  const [productos, placas] = await Promise.all([infoPrueba(validos), placasDeMuestra(base, variante === '2' ? '2' : '1', validos, esForma(base, forma) ? forma : null)])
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

/** Retoque escrito: la IA pasa la frase a las perillas. Solo propone (no guarda nada). */
export async function accionRetocar(disenoId: number, ajustes: unknown, frase: string) {
  const texto = typeof frase === 'string' ? frase.trim() : ''
  if (texto.length < 3) return { error: 'Escribí qué querés cambiar.' }
  const [d] = await db.select({ base: esquema.disenos.base }).from(esquema.disenos).where(eq(esquema.disenos.id, id(disenoId)))
  if (!d) return { error: 'Ese diseño ya no existe.' }
  try {
    const { retocarDiseno } = await import('@/lib/disenos/retoque')
    const retoque = await retocarDiseno(d.base, ajustes, texto)
    // La distribución nueva (diseños de la IA) se ve en la vista por su clave
    const { guardarBorrador } = await import('@/lib/disenos/borradores')
    return { ok: true as const, retoque, plantillaClave: retoque.ajustes.plantilla ? guardarBorrador(retoque.ajustes.plantilla) : null }
  } catch (e) {
    if (e instanceof ErrorIA) return { error: e.message }
    console.error('[retoque]', e)
    return { error: 'No se pudo hacer el retoque. Probá de nuevo.' }
  }
}

/** Importar captura: cómo va el pedido (la pantalla lo pide cada 2 s mientras la IA trabaja). */
export async function accionEstadoCaptura(capturaId: number) {
  const { leerCaptura } = await import('@/lib/disenos/captura')
  const c = await leerCaptura(id(capturaId))
  if (!c) return null
  return { estado: c.estado, error: c.error, disenoId: c.disenoId }
}

/** Aprobar el diseño que salió de una captura: deja de estar oculto. */
export async function accionAprobarCaptura(disenoId: number) {
  const r = await ocultarDiseno(id(disenoId), false)
  if ('ok' in r) revalidar()
  return r
}

// ---------------------------------------------------------------------------
// Biblioteca de adornos
// ---------------------------------------------------------------------------

export async function accionAdornos() {
  const { listarAdornos } = await import('@/lib/disenos/adornos')
  return listarAdornos()
}

export async function accionRenombrarAdorno(adornoId: number, nombre: string) {
  const { renombrarAdorno } = await import('@/lib/disenos/adornos')
  const r = await renombrarAdorno(id(adornoId), typeof nombre === 'string' ? nombre : '')
  if ('ok' in r) revalidar()
  return r
}

export async function accionOcultarAdorno(adornoId: number, oculto: boolean) {
  const { ocultarAdorno } = await import('@/lib/disenos/adornos')
  const r = await ocultarAdorno(id(adornoId), oculto === true)
  if ('ok' in r) revalidar()
  return r
}

export async function accionBorrarAdorno(adornoId: number) {
  const { borrarAdorno } = await import('@/lib/disenos/adornos')
  const r = await borrarAdorno(id(adornoId))
  if ('ok' in r) revalidar()
  return r
}

// ---------------------------------------------------------------------------
// Editor a mano
// ---------------------------------------------------------------------------

/** Deja lo editado a mano sin guardar para la vista previa (?lb=clave). */
export async function accionBorradorLibre(libre: unknown, entradas: unknown) {
  const { guardarBorradorLibre } = await import('@/lib/disenos/borradores')
  try {
    return { clave: guardarBorradorLibre({ libre, entradas }) }
  } catch {
    return { error: 'Es demasiado para la vista previa.' }
  }
}

/** La foto de un producto del catálogo, para sumarla fija al diseño. */
export async function accionFotoProducto(productoId: number) {
  const { fotoDeProducto } = await import('@/lib/disenos/fotos-libre')
  const f = await fotoDeProducto(id(productoId))
  return f ?? { error: 'Ese producto no tiene foto.' }
}
