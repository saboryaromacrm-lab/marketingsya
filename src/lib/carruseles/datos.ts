import 'server-only'
import { eq, inArray, sql } from 'drizzle-orm'
import { db, esquema } from '@/lib/db'
import { fotoEfectiva } from '@/lib/catalogo/fotos-propias'
import { urlMedia } from '@/lib/media'
import { logoRecortado } from '@/lib/catalogo/logos'
import type { ProductoNormalizado } from '@/lib/catalogo/tipos'
import { detalleBase } from '@/lib/promos/calculo'
import { historiaHojas, tieneHistoriaPropia } from './plantilla-hojas'
import { htmlUna } from './plantilla-una'
import { hojasIA } from './plantilla-ia-hojas'
import { precioDesdeBase } from './mecanica'
import type { ContactoPieza } from '@/lib/configuracion-tipos'
import { htmlPlaca, type ContextoPlaca, type PrecioPieza, type ProductoPieza } from './plantillas'
import { leerConfig } from '@/lib/configuracion'
import { qrContacto } from '@/lib/piezas/qr'
import { conEnlace, limpiarEnlace } from '@/lib/enlaces/reglas'
import { esUna, idsDe, productoUna, limpiarDatos, placasDe, type DatosCarrusel, type DatosCatalogo, type DatosHojas, type ProductoNutri } from './tipos'
import { limpiarFormatosCarrusel } from '@/lib/video/tipos'
import { envolverHistoria } from './historia'
import { temaDePieza } from '@/lib/disenos/datos'
import { aplicarTema, formaDe } from '@/lib/disenos/reglas'
import { lugarDePlaca } from '@/lib/disenos/adornos-reglas'
import { htmlCatalogo, type MarcaPieza } from './plantilla-catalogo'
import { conEntradas } from './entradas'
import { eleccionDe } from '@/lib/cualidades/reglas'

const { carruseles, productos, marcas } = esquema

export type ProductoCarrusel = ProductoPieza & { erp: ProductoNormalizado; dadoDeBaja: boolean; excluido: boolean }

/** Productos del catálogo con lo que necesitan las placas y el editor. */
export async function productosPieza(ids: number[]): Promise<Map<number, ProductoCarrusel>> {
  if (!ids.length) return new Map()
  const filas = await db
    .select({
      id: productos.id,
      nombre: sql<string>`coalesce(${productos.nombrePiezas}, ${productos.nombreSugerido})`,
      marca: marcas.nombre,
      foto: fotoEfectiva,
      tipo: productos.tipo,
      categoria: productos.categoria,
      frase: productos.frasePiezas,
      fraseGrande: productos.fraseGrande,
      pastillas: productos.pastillas,
      uso: productos.usoPiezas,
      propias: productos.cualidadesPropias,
      marcaId: productos.marcaId,
      marcaPastillas: marcas.pastillas,
      marcaUso: marcas.usoPiezas,
      erp: productos.erp,
      dadoDeBaja: productos.dadoDeBaja,
      excluido: productos.excluirDePiezas,
    })
    .from(productos)
    .leftJoin(marcas, eq(marcas.id, productos.marcaId))
    .where(inArray(productos.id, ids))
  return new Map(
    filas.map((p) => [p.id, {
      id: p.id, nombre: p.nombre, marca: p.marca, foto: p.foto ? urlMedia(p.foto) : null, granel: p.tipo === 'granel',
      categoria: p.categoria, frase: p.frase, fraseGrande: p.fraseGrande, ...eleccionDe(p), erp: p.erp, dadoDeBaja: p.dadoDeBaja, excluido: p.excluido,
      presentaciones: p.erp.presentaciones.map((x) => ({ tamano: x.tamano, kg: x.kg ?? null })),
    }]),
  )
}

/** La marca de un catálogo: nombre y logo (el que subió Lucas gana sobre el del ERP). */
export async function marcaPieza(marcaId: number | null | undefined): Promise<MarcaPieza | null> {
  if (marcaId == null) return null
  const [m] = await db.select({ id: marcas.id, nombre: marcas.nombre, propio: marcas.logoPropio, erp: marcas.logoArchivo }).from(marcas).where(eq(marcas.id, marcaId))
  if (!m) return null
  // El propio ya se guarda recortado; el del ERP se recorta la primera vez (algunos vienen chicos en un lienzo grande)
  const logo = m.propio ?? (m.erp ? await logoRecortado(m.erp) : null)
  return { id: m.id, nombre: m.nombre, logo: logo ? urlMedia(logo) : null }
}

export async function cargarCarrusel(id: number) {
  const [c] = await db.select().from(carruseles).where(eq(carruseles.id, id))
  if (!c) return null
  const datos = limpiarDatos(c.estilo, c.datos)
  const [prods, config, diseno, marca] = await Promise.all([
    productosPieza(idsDe(c.estilo, datos)), leerConfig(), temaDePieza(c.estilo, c.disenoId, c.disenoVersion),
    c.estilo === 'catalogo' ? marcaPieza((datos as DatosCatalogo).marcaId) : null,
  ])
  // Los títulos que la pieza no cambió salen con el texto de entrada del diseño (editor a mano)
  return { carrusel: c, datos: conEntradas(c.estilo, datos, diseno.tema.ajustes.entradas), productos: prods, contacto: conEnlace(config.contacto, limpiarEnlace(c.enlace)), tema: diseno.tema, diseno: diseno.diseno, disenoVersion: diseno.version, marca }
}
export type CarruselCargado = NonNullable<Awaited<ReturnType<typeof cargarCarrusel>>>

/** Precio NutriOferta de un producto: lista elegida menos el descuento; con su unidad y el «antes» si hay descuento. */
export function precioNutri(p: ProductoCarrusel | undefined, it: Pick<ProductoNutri, 'descuento' | 'presentacion' | 'precioFijo' | 'oferta'> & { pago?: string | null }, listaId: number): PrecioPieza {
  if (!p) return null
  // Pack, 3×2 o 2.ª unidad del ERP: la mecánica en grande (el pack se muestra aunque falte el precio de lista);
  // el medio de pago va pegado al precio (abajo de la pastilla), nunca suelto
  return precioDesdeBase(it, detalleBase(p.erp, p.granel, listaId, it.presentacion))
}

export const rutaPlaca = (id: number, n: number) => `/render/carrusel/${id}?placa=${n}`
// Historia: la misma placa en 1080×1920 («formato» y «pagina» dan el nombre del archivo: historia-2.jpg)
export const rutaHistoria = (id: number, n: number) => `/render/carrusel/${id}?formato=historia&pagina=${n}&placa=${n}`

export function planDePlacas(c: CarruselCargado) {
  return placasDe(c.carrusel.estilo, c.datos, formaDe(c.tema)).map((p, i) => ({ ...p, numero: i + 1, ruta: rutaPlaca(c.carrusel.id, i + 1) }))
}

export const formatosDe = (c: CarruselCargado) => limpiarFormatosCarrusel(c.carrusel.formatos, undefined, c.carrusel.estilo, formaDe(c.tema), esUna(c.carrusel.estilo, c.datos))

/** Para el texto del posteo de una sola imagen: la forma del diseño y el precio que sale en la imagen. */
export function posteoUnaDe(c: CarruselCargado) {
  if (!esUna(c.carrusel.estilo, c.datos)) return undefined
  const it = productoUna(c.carrusel.estilo, c.datos)
  return { forma: formaDe(c.tema), precio: it ? precioNutri(it.id != null ? c.productos.get(it.id) : undefined, it, c.carrusel.listaId) : null }
}

/** Todo lo que se exporta como imagen: las placas del carrusel y, si está marcada, su versión historia. */
export function placasExportar(c: CarruselCargado): { numero: number; nombre: string; ruta: string; grupo: 'feed' | 'historia' }[] {
  const f = formatosDe(c)
  const plan = planDePlacas(c)
  return [
    ...(f.carrusel ? plan.map((p) => ({ numero: p.numero, nombre: p.nombre, ruta: p.ruta, grupo: 'feed' as const })) : []),
    ...(f.historia ? plan.map((p) => ({ numero: p.numero, nombre: p.nombre, ruta: rutaHistoria(c.carrusel.id, p.numero), grupo: 'historia' as const })) : []),
  ]
}

/** El HTML final de una placa (o de su versión historia), con el diseño de la pieza aplicado. */
export function htmlDePlaca(c0: Omit<CarruselCargado, 'diseno' | 'disenoVersion'>, numero: number, historia = false): string | null {
  const c = { ...c0, datos: conEntradas(c0.carrusel.estilo, c0.datos, c0.tema.ajustes.entradas) }
  const placas = placasDe(c.carrusel.estilo, c.datos, formaDe(c.tema))
  const placa = placas[numero - 1]
  if (!placa) return null
  const ctx: ContextoPlaca = {
    estilo: c.carrusel.estilo,
    datos: c.datos as DatosCarrusel,
    placa,
    indice: numero - 1,
    productos: c.productos,
    semilla: c.carrusel.id * 7919,
    precio: (it) => precioNutri(it.id != null ? c.productos.get(it.id) : undefined, it, c.carrusel.listaId),
    // Sin cierre (sin QR), el pie de las placas lleva el link de la oferta en lugar de la tienda
    contacto: c.datos.extremos?.cierre === false && (c.contacto as ContactoPieza).enlace ? { ...c.contacto, web: (c.contacto as ContactoPieza).enlace! } : c.contacto,
    qr: qrContacto(c.contacto),
    tema: c.tema,
    marca: c.marca ?? null,
  }
  // Lo sumado a mano en el diseño (textos con {tienda}, {whatsapp}…, y el QR) usa el contacto y el QR de la pieza
  const contexto = { ...(c.contacto as ContactoPieza), qr: ctx.qr }
  // Catálogo de marca: su propio dibujo en el feed y en la historia (los adornos de las placas de productos van también en la imagen sola)
  if (c.carrusel.estilo === 'catalogo') {
    const lugar = placa.clave === 'una' ? 'producto' : lugarDePlaca('catalogo', placa.clave)
    return aplicarTema(htmlCatalogo(ctx, historia ? 1920 : 1350), c.tema, lugar, { contexto, historiaPropia: historia })
  }
  // Una sola imagen: su propio dibujo en el feed y en la historia (sin envoltura)
  if (placa.clave === 'una') return aplicarTema(htmlUna({ ...ctx, contacto: c.contacto }, historia ? 1920 : 1350), c.tema, 'una', { contexto, historiaPropia: historia })
  // Diseño nuevo con IA (Destacados con distribución propia): la historia es la envoltura de siempre
  const plantilla = c.carrusel.estilo === 'hojas' ? c.tema.ajustes.plantilla : undefined
  // Los adornos de la biblioteca y lo hecho a mano: los del tipo de placa (en la historia, adentro de la placa del medio)
  const tipoHojas = c.carrusel.estilo === 'hojas' ? (c.datos as DatosHojas).placas[Number(placa.clave.split('-')[1])]?.tipo : undefined
  const lugar = lugarDePlaca(c.carrusel.estilo, placa.clave, tipoHojas)
  // «Hojas y letra grande» tiene historia propia para las placas de producto (cartel arriba): no lleva los adornos
  // de la biblioteca (no tiene la placa adentro), pero sí lo hecho a mano (en proporción)
  if (historia && !plantilla && c.carrusel.estilo === 'hojas' && tieneHistoriaPropia(placa.clave)) {
    return aplicarTema(historiaHojas(ctx), { ...c.tema, adornosEn: () => '' }, lugar, { contexto, historiaPropia: true })
  }
  const html = plantilla ? hojasIA(ctx, plantilla) : htmlPlaca(ctx)
  return aplicarTema(historia ? envolverHistoria(html, c.carrusel.estilo, c.contacto, c.tema) : html, c.tema, lugar, { contexto })
}
