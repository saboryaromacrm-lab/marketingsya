'use server'

import { eq } from 'drizzle-orm'
import { db, esquema } from '@/lib/db'
import { leerConfig } from '@/lib/configuracion'
import { cambiarDestino, guardarEnlace, nombresDe, type TipoEnlace } from '@/lib/enlaces/piezas'
import { codigoVigente, DESTINOS, limpiarEnlace, textoEnlace, type DestinoEnlace, type EnlacePieza } from '@/lib/enlaces/reglas'
import { leerOfertasErp } from '@/lib/ofertas-erp/leer'
import { cartelOferta } from '@/lib/ofertas-erp/reglas'
import type { ContactoPieza } from '@/lib/configuracion-tipos'

/** Lo que muestra el cuadro «Link de la pieza» del editor. */
export type VistaEnlace = {
  enlace: EnlacePieza | null
  texto: string | null // el link que se ve en la pieza (sin https), o null = la tienda de siempre
  medible: boolean
  contacto: ContactoPieza // el de la pieza, con el link: el editor arma el texto automático con esto
  textoPosteo?: string | null // si el texto del posteo lo escribió Lucas, ya con el link nuevo
  ofertas: { id: number; cartel: string; nombre: string; vigente: boolean }[]
  productos: { id: number; nombre: string }[] // para «Un producto»
}

/** Lo que hace falta para mostrar el cuadro (lo usan las páginas de los editores). */
export async function vistaEnlace(tipo: TipoEnlace, id: number, productoIds: number[]): Promise<VistaEnlace> {
  const tabla = tipo === 'carrusel' ? esquema.carruseles : esquema.promos
  const [[fila], config, productos, { ofertas: vigentes }] = await Promise.all([
    db.select({ enlace: tabla.enlace, textoPosteo: tabla.textoPosteo }).from(tabla).where(eq(tabla.id, id)),
    leerConfig(),
    nombresDe([...new Set(productoIds)].slice(0, 40)),
    leerOfertasErp(),
  ])
  const enlace = limpiarEnlace(fila?.enlace)
  const texto = textoEnlace(config.contacto.web, enlace)
  const porId = new Map(vigentes.map((o) => [o.id, o]))
  return {
    enlace,
    texto,
    medible: !!(enlace && codigoVigente(enlace)),
    contacto: texto ? { ...config.contacto, enlace: texto } : config.contacto,
    textoPosteo: fila?.textoPosteo ?? null,
    ofertas: (enlace?.ofertas ?? []).map((o) => {
      const v = porId.get(o)
      return { id: o, cartel: v ? cartelOferta(v) : '', nombre: v?.nombre ?? `Oferta ${o}`, vigente: !!v }
    }),
    productos: productos.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
  }
}

/** Cambiar a dónde lleva el link (y pedir de nuevo el medible si hace falta). */
export async function accionDestinoEnlace(tipo: TipoEnlace, id: number, destino: DestinoEnlace, productoId: number | null, productoIds: number[]): Promise<VistaEnlace | { error: string }> {
  if (tipo !== 'carrusel' && tipo !== 'promo') return { error: 'Tipo de pieza desconocido.' }
  if (!DESTINOS.includes(destino)) return { error: 'Destino desconocido.' }
  const r = await cambiarDestino(tipo, Number(id), destino, productoId)
  if (!r) return { error: 'Esa pieza ya no existe.' }
  if ('error' in r) return { error: r.error }
  return vistaEnlace(tipo, Number(id), productoIds)
}

/** «Reintentar»: volver a pedirle el medible al ERP (si antes no respondió). */
export async function accionReintentarEnlace(tipo: TipoEnlace, id: number, productoIds: number[]): Promise<VistaEnlace | { error: string }> {
  if (tipo !== 'carrusel' && tipo !== 'promo') return { error: 'Tipo de pieza desconocido.' }
  const tabla = tipo === 'carrusel' ? esquema.carruseles : esquema.promos
  const [fila] = await db.select({ enlace: tabla.enlace }).from(tabla).where(eq(tabla.id, Number(id)))
  const e = limpiarEnlace(fila?.enlace)
  if (!e) return { error: 'Esta pieza no tiene link propio.' }
  await guardarEnlace(tipo, Number(id), e)
  return vistaEnlace(tipo, Number(id), productoIds)
}
