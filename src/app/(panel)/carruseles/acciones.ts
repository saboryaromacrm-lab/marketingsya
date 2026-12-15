'use server'

import { borrarPieza } from '@/lib/creacion/borrar'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm'
import { db, esquema } from '@/lib/db'
import type { EstiloCarrusel } from '@/lib/db/esquema'
import { encolarExportacion } from '@/lib/piezas/exportar'
import { cargarPieza } from '@/lib/publicaciones/piezas'
import { ANIMACION_INICIAL, limpiarAnimacion, limpiarFormatosCarrusel } from '@/lib/video/tipos'
import { cargarCarrusel, planDePlacas, placasExportar, precioNutri, productosPieza } from '@/lib/carruseles/datos'
import { datosIniciales, datosParaForma, esUna, ESTILOS, idsDe, limpiarDatos, type DatosCarrusel, type DatosHojas, type DatosNutriofertas, type DatosRecetas } from '@/lib/carruseles/tipos'
import { hoyFormosa } from '@/lib/promos/fechas'
import { leerConfig } from '@/lib/configuracion'
import { detalleBase } from '@/lib/promos/calculo'
import { disenoParaNueva } from '@/lib/disenos/datos'
import { asegurarEnlace } from '@/lib/enlaces/piezas'

const { carruseles, seleccion, productos, listas, exportaciones } = esquema
const esEstilo = (x: unknown): x is EstiloCarrusel => typeof x === 'string' && x in ESTILOS
type Resultado<T> = ({ ok: true } & T) | { error: string }

/** Lo que el editor muestra de cada producto (nombre, foto, precio con su unidad y textos para sugerir). */
export async function infoProductosCarrusel(ids: number[], listaId: number) {
  const limpios = (Array.isArray(ids) ? ids : []).filter((n) => Number.isInteger(n) && n > 0).slice(0, 60)
  const mapa = await productosPieza(limpios)
  return Object.fromEntries([...mapa.values()].map((p) => {
    const precio = precioNutri(p, { descuento: 0, presentacion: null }, listaId)
    return [p.id, {
      id: p.id, nombre: p.nombre, marca: p.marca, foto: p.foto, granel: p.granel, categoria: p.categoria, frase: p.frase, fraseGrande: p.fraseGrande ?? null,
      presentaciones: p.presentaciones, usable: !!p.foto && !p.dadoDeBaja && !p.excluido,
      precio: precio ? `${precio.texto} ${precio.unidad}` : null,
      // Precio base (sin descuento) por fraccionado ('' = el de siempre), para calcular el precio NutriOferta en el editor
      bases: Object.fromEntries(['', ...p.presentaciones.map((x) => x.tamano)].map((pr) => [pr, detalleBase(p.erp, p.granel, listaId, pr || null)])),
    }]
  }))
}
export type InfoCarrusel = Awaited<ReturnType<typeof infoProductosCarrusel>>[number]

/** Carrusel nuevo con el estilo elegido y los productos marcados en el catálogo. */
export async function crearCarrusel(estilo: string) {
  if (!esEstilo(estilo)) return
  // El catálogo de marca se arma desde Nueva pieza (ahí se elige la marca)
  if (estilo === 'catalogo') redirect('/creacion?tipo=catalogo')
  const elegidos = await db.select({ id: seleccion.productoId }).from(seleccion).orderBy(asc(seleccion.agregadoEn))
  const ids = elegidos.map((e) => e.id)
  const hoy = hoyFormosa()
  const config = await leerConfig()
  const diseno = await disenoParaNueva(estilo)
  const [{ id }] = await db
    .insert(carruseles)
    .values({ estilo, disenoId: diseno.id, listaId: config.piezas.listaId, titulo: `${ESTILOS[estilo].nombre} ${hoy.slice(8, 10)}/${hoy.slice(5, 7)}`, datos: datosParaForma(estilo, datosIniciales(estilo, ids), diseno.forma) as unknown as Record<string, unknown>, formatos: limpiarFormatosCarrusel(config.creacion.formatos, undefined, estilo, diseno.forma), animacion: { ...ANIMACION_INICIAL, ...config.creacion.animacion } })
    .returning({ id: carruseles.id })
  if (ids.length) {
    await db.delete(seleccion)
    revalidatePath('/', 'layout')
  }
  redirect(`/carruseles/${id}`)
}

type Guardar = { titulo: string; listaId: number; estilo: EstiloCarrusel; datos: unknown; textoPosteo: string | null; formatos?: unknown; animacion?: unknown }

export async function guardarCarrusel(id: number, g: Guardar): Promise<Resultado<{ placas: { numero: number; nombre: string; ruta: string }[] }>> {
  if (!esEstilo(g.estilo)) return { error: 'Estilo desconocido.' }
  const [lista] = await db.select({ id: listas.id }).from(listas).where(eq(listas.id, Number(g.listaId)))
  if (!lista) return { error: 'Esa lista de precios no existe.' }
  const datos = limpiarDatos(g.estilo, g.datos)
  // Ids que no existen en el catálogo se descartan (quedan como «elegí un producto»)
  const ids = idsDe(g.estilo, datos)
  const existen = new Set(ids.length ? (await db.select({ id: productos.id }).from(productos).where(inArray(productos.id, ids))).map((p) => p.id) : [])
  const limpio = JSON.parse(JSON.stringify(datos, (k, v) => ((k === 'id' || k === 'foto' || k === 'producto') && typeof v === 'number' && !existen.has(v) ? null : v)))
  const titulo = typeof g.titulo === 'string' && g.titulo.trim() ? g.titulo.trim().slice(0, 80) : ESTILOS[g.estilo].nombre
  const textoPosteo = typeof g.textoPosteo === 'string' && g.textoPosteo.trim() ? g.textoPosteo.slice(0, 2200) : null
  // Si cambió el estilo, el diseño pasa a ser uno de ese estilo
  const [antes] = await db.select({ estilo: carruseles.estilo, datos: carruseles.datos }).from(carruseles).where(eq(carruseles.id, id))
  // El catálogo de marca no se pasa a otro estilo (ni al revés): tiene su marca y sus categorías
  if (antes && (antes.estilo === 'catalogo') !== (g.estilo === 'catalogo')) return { error: 'El catálogo de marca no se puede pasar a otro estilo: armá uno nuevo.' }
  // «Una sola imagen» se prende o se apaga solo mientras es borrador: lo exportado o publicado no cambia
  if (antes && esUna(antes.estilo, antes.datos) !== esUna(g.estilo, limpio)) {
    const [hecha] = await db.select({ id: exportaciones.id }).from(exportaciones).where(and(eq(exportaciones.tipo, 'carrusel'), eq(exportaciones.referenciaId, id), eq(exportaciones.estado, 'ok'))).limit(1)
    if (hecha) return { error: 'Ya se exportó: para pasarla a una imagen (o a carrusel), duplicala.' }
  }
  const cambioDiseno = antes && antes.estilo !== g.estilo ? { disenoId: (await disenoParaNueva(g.estilo)).id, disenoVersion: null } : {}
  const [c] = await db
    .update(carruseles)
    .set({ ...cambioDiseno, estilo: g.estilo, titulo, listaId: lista.id, datos: limpio, textoPosteo, formatos: limpiarFormatosCarrusel(g.formatos, undefined, g.estilo, null, esUna(g.estilo, limpio)), animacion: limpiarAnimacion(g.animacion), actualizadoEn: new Date() })
    .where(eq(carruseles.id, id))
    .returning({ id: carruseles.id })
  if (!c) return { error: 'Ese carrusel ya no existe.' }
  await guardarFrases(g.estilo, limpio as DatosCarrusel)
  revalidatePath('/carruseles')
  const cargado = await cargarCarrusel(id)
  return { ok: true, placas: cargado ? planDePlacas(cargado).map(({ numero, nombre, ruta }) => ({ numero, nombre, ruta })) : [] }
}

/** Las frases escritas quedan guardadas en cada producto, así la próxima vez salen solas. */
async function guardarFrases(estilo: EstiloCarrusel, d: DatosCarrusel) {
  const frases: [number, string][] = []
  if (estilo === 'nutriofertas') for (const p of (d as DatosNutriofertas).productos) if (p.id && p.frase) frases.push([p.id, p.frase])
  if (estilo === 'recetas') for (const p of (d as DatosRecetas).porQue.items) if (p.id && p.texto) frases.push([p.id, p.texto])
  for (const [id, frase] of frases) await db.update(productos).set({ frasePiezas: frase.slice(0, 160) }).where(eq(productos.id, id))
  // Hojas y letra grande: la frase grande de las placas de un producto
  if (estilo === 'hojas') {
    for (const p of (d as DatosHojas).placas) {
      const id = p.productos[0]?.id
      if (p.tipo === 'uno' && id && p.frase) await db.update(productos).set({ fraseGrande: p.frase.slice(0, 160) }).where(eq(productos.id, id))
    }
  }
}

export async function duplicarCarrusel(id: number) {
  const [c] = await db.select().from(carruseles).where(eq(carruseles.id, id))
  if (!c) return
  const [{ id: nuevo }] = await db
    .insert(carruseles)
    .values({ estilo: c.estilo, disenoId: c.disenoId, titulo: `${c.titulo} (copia)`.slice(0, 80), listaId: c.listaId, datos: c.datos, textoPosteo: c.textoPosteo, formatos: c.formatos, animacion: c.animacion, enlace: c.enlace })
    .returning({ id: carruseles.id })
  redirect(`/carruseles/${nuevo}`)
}

/** Borra el carrusel (con sus exportaciones); si tiene algo programado o una pauta activa, dice por qué no. */
export async function borrarCarrusel(id: number): Promise<{ error: string }> {
  const r = await borrarPieza('carrusel', Number(id))
  if (!r.ok) return { error: r.motivo }
  revalidatePath('/carruseles')
  revalidatePath('/creacion/piezas')
  redirect('/carruseles')
}

export async function exportarCarrusel(id: number): Promise<Resultado<{ exportacionId: number }>> {
  await asegurarEnlace('carrusel', id) // si el ERP no había dado el link medible, se pide de nuevo
  const c = await cargarCarrusel(id)
  if (!c) return { error: 'Ese carrusel ya no existe.' }
  const ids = idsDe(c.carrusel.estilo, c.datos)
  const sinFoto = ids.map((x) => c.productos.get(x)).filter((p) => p && !p.foto)
  if (sinFoto.length) return { error: `No se puede exportar: ${sinFoto.map((p) => `«${p!.nombre}»`).join(', ')} no ${sinFoto.length === 1 ? 'tiene' : 'tienen'} foto.` }
  const placas = placasExportar(c)
  if (!placas.length) return { error: 'Marcá al menos «Carrusel» o «Historia» en los formatos para exportar imágenes.' }
  try {
    const exportacionId = await encolarExportacion('carrusel', placas.map((p) => p.ruta), id, (await cargarPieza('carrusel', id))?.huella ?? null)
    await db.update(carruseles).set({ exportacionId }).where(eq(carruseles.id, id))
    return { ok: true, exportacionId }
  } catch {
    return { error: 'No se pudo iniciar la exportación.' }
  }
}

export async function listarCarruseles() {
  const { exportaciones } = esquema
  return db
    .select({ id: carruseles.id, titulo: carruseles.titulo, estilo: carruseles.estilo, datos: carruseles.datos, disenoId: carruseles.disenoId, actualizadoEn: carruseles.actualizadoEn, zip: exportaciones.zip, estadoExportacion: exportaciones.estado })
    .from(carruseles)
    .leftJoin(exportaciones, eq(exportaciones.id, carruseles.exportacionId))
    .orderBy(desc(carruseles.actualizadoEn))
    .limit(200)
}

export async function cantidadElegidosCarrusel() {
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(seleccion)
  return n
}
