import 'server-only'
import { eq, inArray, sql } from 'drizzle-orm'
import { db, esquema } from '@/lib/db'
import { leerConfig } from '@/lib/configuracion'
import { pedirCodigo } from './erp'
import { codigoVigente, enlaceNuevo, limpiarEnlace, nombreLink, reemplazarEnlace, textoEnlace, type DestinoEnlace, type EnlacePieza } from './reglas'

// El link de cada pieza en la base: crearlo, pedirle al ERP el medible y cambiar a dónde lleva.
// Lo usan Nueva pieza (al crear), los editores (cuadro «Link de la pieza") y, antes de exportar o publicar,
// `asegurarEnlace` (si el ERP no lo había dado, se vuelve a pedir; el ERP no repite links).

const { carruseles, promos, productos } = esquema
export type TipoEnlace = 'carrusel' | 'promo'

async function leer(tipo: TipoEnlace, id: number) {
  if (tipo === 'carrusel') {
    const [r] = await db.select({ enlace: carruseles.enlace, titulo: carruseles.titulo, textoPosteo: carruseles.textoPosteo }).from(carruseles).where(eq(carruseles.id, id))
    return r ?? null
  }
  const [r] = await db.select({ enlace: promos.enlace, titulo: promos.titulo, textoPosteo: promos.textoPosteo }).from(promos).where(eq(promos.id, id))
  return r ?? null
}

async function guardar(tipo: TipoEnlace, id: number, enlace: EnlacePieza | null, textoPosteo: string | null) {
  if (tipo === 'carrusel') await db.update(carruseles).set({ enlace, textoPosteo }).where(eq(carruseles.id, id))
  else await db.update(promos).set({ enlace, textoPosteo }).where(eq(promos.id, id))
}

/** Le pide al ERP el medible de la ruta (si hace falta) y devuelve el enlace actualizado (sin guardarlo). */
async function conCodigo(tipo: TipoEnlace, id: number, titulo: string, e: EnlacePieza): Promise<EnlacePieza> {
  if (codigoVigente(e) || e.ruta === '/') return { ...e, error: null }
  const r = await pedirCodigo(nombreLink(tipo === 'carrusel' ? 'Carrusel' : 'Promo', id, titulo), e.ruta)
  return 'codigo' in r ? { ...e, codigo: r.codigo, codigoDe: e.ruta, error: null } : { ...e, error: r.error }
}

/**
 * Guarda un enlace nuevo (o cambiado) con su medible. Si el texto del posteo lo escribió Lucas, el link viejo se
 * cambia por el nuevo adentro del texto. Devuelve lo guardado.
 */
export async function guardarEnlace(tipo: TipoEnlace, id: number, nuevo: EnlacePieza | null): Promise<{ enlace: EnlacePieza | null; textoPosteo: string | null } | null> {
  const fila = await leer(tipo, id)
  if (!fila) return null
  const { contacto } = await leerConfig()
  const antes = textoEnlace(contacto.web, limpiarEnlace(fila.enlace))
  const enlace = nuevo ? await conCodigo(tipo, id, fila.titulo, nuevo) : null
  const textoPosteo = reemplazarEnlace(fila.textoPosteo, antes, textoEnlace(contacto.web, enlace))
  await guardar(tipo, id, enlace, textoPosteo)
  return { enlace, textoPosteo }
}

/** Antes de exportar o publicar: si la pieza tiene link y todavía no tiene el medible, se pide de nuevo. */
export async function asegurarEnlace(tipo: TipoEnlace, id: number): Promise<void> {
  const fila = await leer(tipo, id)
  const e = limpiarEnlace(fila?.enlace)
  if (!fila || !e || codigoVigente(e) || e.ruta === '/') return
  await guardarEnlace(tipo, id, e)
}

/** Cambiar a dónde lleva (cuadro del editor). Las ofertas de la pieza se conservan para poder volver. */
export async function cambiarDestino(tipo: TipoEnlace, id: number, destino: DestinoEnlace, productoId: number | null) {
  const fila = await leer(tipo, id)
  if (!fila) return null
  const actual = limpiarEnlace(fila.enlace)
  const ofertas = actual?.ofertas ?? []
  let producto: { id: number; nombre: string } | null = null
  if (destino === 'producto') {
    if (!productoId) return { error: 'Elegí el producto.' }
    // La dirección de la tienda se arma con el nombre del ERP (como la arma la tienda)
    const [p] = await db.select({ id: productos.id, nombre: sql<string>`${productos.erp}->>'nombre'` }).from(productos).where(eq(productos.id, productoId))
    if (!p) return { error: 'Ese producto no está en el catálogo.' }
    producto = p
  }
  if (destino === 'oferta' && !ofertas.length) return { error: 'Esta pieza no se armó con ofertas del ERP.' }
  const marcaId = actual?.marcaId ?? null
  if (destino === 'marca' && !marcaId) return { error: 'Esta pieza no es el catálogo de una marca.' }
  return guardarEnlace(tipo, id, enlaceNuevo(destino, ofertas, producto, marcaId))
}

/** El link del catálogo de marca: a la tienda con solo esa marca (el ERP da el medible; si no, el directo). */
export async function enlaceDeMarca(tipo: TipoEnlace, id: number, marcaId: number | null) {
  if (!marcaId) return null
  return guardarEnlace(tipo, id, enlaceNuevo('marca', [], null, marcaId))
}

/** El link de una pieza nueva desde Nueva pieza: a sus ofertas del ERP (si tiene). */
export async function enlaceDeNueva(tipo: TipoEnlace, id: number, ofertas: number[]) {
  if (!ofertas.length) return null
  return guardarEnlace(tipo, id, enlaceNuevo('oferta', ofertas, null))
}

/** Nombres de los productos (para el elegidor del destino «Un producto»). */
export async function nombresDe(ids: number[]) {
  if (!ids.length) return []
  return db.select({ id: productos.id, nombre: sql<string>`coalesce(${productos.nombrePiezas}, ${productos.nombreSugerido})` }).from(productos).where(inArray(productos.id, ids))
}

/**
 * Para el botón «Comprar» de las pautas de Tráfico: la página a la que lleva el link de la pieza (sin pasar por el
 * medible, porque la pauta suma sus propias marcas utm). Sin link propio, la tienda.
 */
export async function destinoDePieza(pieza: { tipo: string; id: number | null }, web: string): Promise<string> {
  if ((pieza.tipo !== 'carrusel' && pieza.tipo !== 'promo') || !pieza.id) return web
  const fila = await leer(pieza.tipo, pieza.id)
  const e = limpiarEnlace(fila?.enlace)
  return e && e.ruta !== '/' ? `${web}${e.ruta}` : web
}
