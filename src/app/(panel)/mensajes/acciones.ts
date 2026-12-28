'use server'

import { eq, sql } from 'drizzle-orm'
import { db, esquema } from '@/lib/db'
import { guardarAjuste } from '@/lib/ajustes'
import { borrar, enviarProducto, enviarTexto, ErrorMensaje, ocultar, responderEnPublico, responderPorPrivado, textoDeError } from '@/lib/mensajes/enviar'
import { sugerirRespuesta } from '@/lib/mensajes/ia'
import { limpiarEtiqueta, limpiarGuardadas, MAX_ETIQUETAS, type Guardada } from '@/lib/mensajes/reglas'

// Acciones del centro de mensajes. Sin revalidatePath (recargaría todas las páginas visitadas): la pantalla se refresca sola.

const { charlas, contactos, etiquetas } = esquema
type Resultado = { ok: true } | { error: string }
const id = (n: unknown) => (Number.isInteger(n) && (n as number) > 0 ? (n as number) : 0)

async function hacer(f: () => Promise<unknown>): Promise<Resultado> {
  try { await f(); return { ok: true } } catch (e) { return { error: textoDeError(e) } }
}

export async function accionEnviar(charla: number, texto: string, modo: 'mensaje' | 'publico' | 'privado'): Promise<Resultado> {
  const t = String(texto ?? '')
  return hacer(() => (modo === 'publico' ? responderEnPublico(id(charla), t) : modo === 'privado' ? responderPorPrivado(id(charla), t) : enviarTexto(id(charla), t)))
}

export async function accionEnviarProducto(charla: number, producto: number): Promise<Resultado> {
  return hacer(() => enviarProducto(id(charla), id(producto)))
}
export async function accionOcultar(charla: number, mensaje: number, ocultarlo: boolean): Promise<Resultado> {
  return hacer(() => ocultar(id(charla), id(mensaje), !!ocultarlo))
}
export async function accionBorrarComentario(charla: number, mensaje: number): Promise<Resultado> {
  return hacer(() => borrar(id(charla), id(mensaje)))
}

export async function accionSugerir(charla: number, borrador: string): Promise<{ ok: true; texto: string } | { error: string }> {
  try { return { ok: true, texto: await sugerirRespuesta(id(charla), String(borrador ?? '')) } } catch (e) { return { error: textoDeError(e) } }
}

export async function accionArchivar(charla: number, archivar: boolean): Promise<Resultado> {
  return hacer(() => db.update(charlas).set({ archivada: !!archivar, ...(archivar ? { noLeidos: 0 } : {}), actualizadoEn: sql`now()` }).where(eq(charlas.id, id(charla))))
}

// «No leída» la deja en la bandeja (también si estaba archivada): así está en «No leídos», donde lleva el número del menú
export async function accionMarcarSinLeer(charla: number): Promise<Resultado> {
  return hacer(() => db.update(charlas).set({ noLeidos: sql`greatest(${charlas.noLeidos}, 1)`, archivada: false, actualizadoEn: sql`now()` }).where(eq(charlas.id, id(charla))))
}

export async function accionNota(contacto: number, nota: string): Promise<Resultado> {
  return hacer(() => db.update(contactos).set({ nota: String(nota ?? '').slice(0, 2000) }).where(eq(contactos.id, id(contacto))))
}

export async function accionEtiquetaContacto(contacto: number, etiqueta: number, poner: boolean): Promise<Resultado> {
  return hacer(() => db.update(contactos).set({
    etiquetas: poner ? sql`array_append(array_remove(${contactos.etiquetas}, ${id(etiqueta)}), ${id(etiqueta)})` : sql`array_remove(${contactos.etiquetas}, ${id(etiqueta)})`,
  }).where(eq(contactos.id, id(contacto))))
}

/** Crear (sin id) o cambiar una etiqueta. */
export async function accionGuardarEtiqueta(datos: { id?: number; nombre: string; color: string }): Promise<Resultado> {
  const e = limpiarEtiqueta(datos ?? {})
  if (!e) return { error: 'Poné el nombre de la etiqueta.' }
  return hacer(async () => {
    if (datos.id) return db.update(etiquetas).set(e).where(eq(etiquetas.id, id(datos.id)))
    const [n] = await db.select({ n: sql<number>`count(*)::int`, orden: sql<number>`coalesce(max(${etiquetas.orden}), -1)::int` }).from(etiquetas)
    if (n.n >= MAX_ETIQUETAS) throw new ErrorMensaje(`Hay un máximo de ${MAX_ETIQUETAS} etiquetas: borrá alguna que no uses.`)
    await db.insert(etiquetas).values({ ...e, orden: n.orden + 1 })
  })
}

/** Borrar una etiqueta: se saca de los contactos que la tenían. */
export async function accionBorrarEtiqueta(etiqueta: number): Promise<Resultado> {
  return hacer(() => db.transaction(async (tx) => {
    await tx.update(contactos).set({ etiquetas: sql`array_remove(${contactos.etiquetas}, ${id(etiqueta)})` }).where(sql`${id(etiqueta)} = any(${contactos.etiquetas})`)
    await tx.delete(etiquetas).where(eq(etiquetas.id, id(etiqueta)))
  }))
}

export async function accionGuardadas(lista: Guardada[]): Promise<Resultado> {
  return hacer(() => guardarAjuste('mensajes_guardadas', JSON.stringify(limpiarGuardadas(lista))))
}
