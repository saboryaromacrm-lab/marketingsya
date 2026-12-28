'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { desc, eq } from 'drizzle-orm'
import { db, esquema } from '@/lib/db'
import { urlMedia } from '@/lib/media'
import { borrarPieza } from '@/lib/creacion/borrar'
import { ErrorIA, estadoIA } from '@/lib/ia/claude'
import { aInstante } from '@/lib/publicaciones/reglas'
import { esTipo } from '@/lib/subidas/reglas'
import { acomodarArchivo, cambiarSubida, crearSubida, duplicarSubida, ordenarArchivos, sacarArchivo, sumarDeMisVideos, verSubida } from '@/lib/subidas/datos'
import { crearPublicacionSubida } from '@/lib/subidas/publicar'
import { escribirTextoSubida } from '@/lib/subidas/ia'

// Acciones de las subidas propias. Ninguna llama a revalidatePath (salvo publicar y borrar): la pantalla se actualiza
// con lo que devuelven (ver «Rendimiento, paso 1» en CLAUDE.md).

const num = (x: unknown) => (Number.isInteger(Number(x)) && Number(x) > 0 ? Number(x) : 0)

export async function accionCrearSubida(datos: FormData) {
  const tipo = datos.get('tipo')
  const id = await crearSubida(esTipo(tipo) ? tipo : 'carrusel')
  redirect(`/publicaciones/subir/${id}`)
}

export async function accionVerSubida(id: number) {
  return verSubida(num(id))
}

export async function accionCambiarSubida(id: number, cambios: { titulo?: string; tipo?: string; forma?: string; texto?: string; productos?: number[] }) {
  const r = await cambiarSubida(num(id), cambios ?? {})
  return 'error' in r ? r : { ok: true as const, subida: await verSubida(num(id)) }
}

export async function accionOrdenarArchivos(id: number, ids: number[]) {
  const r = await ordenarArchivos(num(id), (Array.isArray(ids) ? ids : []).map(num).filter(Boolean))
  return 'error' in r ? r : { ok: true as const, subida: await verSubida(num(id)) }
}

export async function accionAcomodarArchivo(id: number, archivoId: number, acomodo: string) {
  const r = await acomodarArchivo(num(id), num(archivoId), acomodo)
  return 'error' in r ? r : { ok: true as const, subida: await verSubida(num(id)) }
}

export async function accionSacarArchivo(id: number, archivoId: number) {
  const r = await sacarArchivo(num(id), num(archivoId))
  return 'error' in r ? r : { ok: true as const, subida: await verSubida(num(id)) }
}

/** Los videos listos de «Mis videos», para elegir (los más nuevos primero). */
export async function accionMisVideosListos() {
  const { videos } = esquema
  const filas = await db.select().from(videos).where(eq(videos.estado, 'listo')).orderBy(desc(videos.creadoEn)).limit(200)
  return filas.filter((v) => v.archivo).map((v) => ({ id: v.id, nombre: v.nombre, miniatura: v.miniatura ? urlMedia(v.miniatura) : null, duracion: v.duracion, ancho: v.ancho, alto: v.alto }))
}

export async function accionSumarDeMisVideos(id: number, ids: number[]) {
  const r = await sumarDeMisVideos(num(id), (Array.isArray(ids) ? ids : []).map(num).filter(Boolean))
  return 'error' in r ? r : { ok: true as const, subida: await verSubida(num(id)) }
}

export async function accionDuplicarSubida(id: number) {
  const r = await duplicarSubida(num(id))
  if ('error' in r) return r
  revalidatePath('/creacion/piezas')
  return { ok: true as const, id: r.id }
}

export async function accionBorrarSubida(id: number): Promise<{ ok: true } | { error: string }> {
  const r = await borrarPieza('subida', num(id))
  if (!r.ok) return { error: r.motivo }
  revalidatePath('/creacion/piezas')
  return { ok: true }
}

/** «Escribir con IA»: la IA mira las fotos (y un cuadro de cada video) y escribe el texto del posteo. */
export async function accionEscribirConIA(id: number, actual: string) {
  try {
    const texto = await escribirTextoSubida(num(id), String(actual ?? ''))
    return { ok: true as const, texto, estado: await estadoIA() }
  } catch (e) {
    if (e instanceof ErrorIA) return { error: e.message }
    console.error('[subidas] IA', e)
    return { error: 'Algo falló al hablar con la IA. Probá de nuevo en un rato.' }
  }
}

type Aprobar = { id: number; texto: string; alt: string | null; redes: { instagram: boolean; facebook: boolean }; compartirFeed?: boolean; programar: { fecha: string; hora: string } | null }

/** Lucas aprobó: sale ahora o queda programada (programarla ya es la aprobación). */
export async function accionPublicarSubida(a: Aprobar): Promise<{ ok: true; id: number } | { error: string }> {
  let cuando: Date | null = null
  if (a.programar) {
    cuando = aInstante(String(a.programar.fecha ?? ''), String(a.programar.hora ?? ''))
    if (!cuando) return { error: 'Revisá el día y la hora.' }
  }
  const r = await crearPublicacionSubida({ id: num(a.id), texto: String(a.texto ?? ''), alt: a.alt == null ? null : String(a.alt), redes: { instagram: !!a.redes?.instagram, facebook: !!a.redes?.facebook }, compartirFeed: a.compartirFeed !== false, cuando })
  if ('error' in r) return r
  revalidatePath('/publicaciones')
  revalidatePath('/')
  return { ok: true, id: r.id }
}

