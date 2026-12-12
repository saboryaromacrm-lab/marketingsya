'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { asc, eq, inArray, sql } from 'drizzle-orm'
import { db, esquema } from '@/lib/db'
import type { EstiloCarrusel, FormatosCarrusel } from '@/lib/db/esquema'
import { leerConfig } from '@/lib/configuracion'
import { datosIniciales, datosParaForma, ESTILOS, type DatosHojas, type DatosLanzamiento, type DatosNutriofertas, type ProductoNutri } from '@/lib/carruseles/tipos'
import { hoyFormosa, sumarDias } from '@/lib/promos/fechas'
import { proximasFechas } from '@/lib/ia/fechas-especiales'
import { inicioPromo, type FilaEditor } from '@/lib/promos/editor'
import { disenoParaNueva } from '@/lib/disenos/datos'
import { filasDelErp } from '@/lib/promos/datos'
import { ANIMACION_INICIAL, limpiarFormatosCarrusel } from '@/lib/video/tipos'
import { ErrorIA } from '@/lib/ia/claude'
import * as asesor from '@/lib/ia/asesor'
import { fotoEfectiva } from '@/lib/catalogo/fotos-propias'
import { contextoOfertas, listaParaPiezas } from '@/lib/catalogo/lista-piezas'
import { leerOfertasErp } from '@/lib/ofertas-erp/leer'
import { aclaracionMedios, conAclaracion, textoMedios, elegirOferta, filaDesdeOferta, nutriDesdeOferta, ofertasPorProducto, TEXTO_VENCIMIENTO, vigenciaPromo, type OfertaDeProducto } from '@/lib/ofertas-erp/reglas'
import { textoPosteo } from '@/lib/carruseles/textos'
import { textoVigencia } from '@/lib/promos/fechas'
import type { ProductoNormalizado } from '@/lib/catalogo/tipos'
import { leerFiltrosLista, parametrosLista, tipoDe, TOPE_POR_TIPO, type FiltrosLista } from '@/lib/catalogo/lista-piezas-reglas'
import { aplicarSeleccion } from '@/lib/seleccion'
import { urlMedia } from '@/lib/media'
import { enlaceDeNueva } from '@/lib/enlaces/piezas'
import { conEnlace } from '@/lib/enlaces/reglas'

const { carruseles, promos, promoFilas, seleccion, productos } = esquema

export type TipoNueva = 'nutriofertas' | 'lanzamiento' | 'receta' | 'promo' | 'destacado' | 'fecha' | 'hojas'

type ConOferta = { oferta: OfertaDeProducto; erp: ProductoNormalizado; granel: boolean; nombre: string }

/**
 * La oferta vigente del ERP de cada producto elegido (la que se mostró en la lista), leída en vivo al crear la pieza.
 * Las de vencimiento solo si estaba tildado «Mostrar las de vencimiento». Si el ERP no responde, la pieza sale igual sin ofertas.
 */
async function ofertasDeElegidos(ids: number[], listaId: number, conVencimiento: boolean): Promise<Map<number, ConOferta>> {
  const r = new Map<number, ConOferta>()
  if (!ids.length) return r
  const { ofertas } = await leerOfertasErp(true)
  const porProducto = ofertasPorProducto(ofertas, listaId, conVencimiento)
  const conAlguna = ids.filter((id) => porProducto.has(id))
  if (!conAlguna.length) return r
  const filas = await db.select({ id: productos.id, erp: productos.erp, tipo: productos.tipo, nombre: sql<string>`coalesce(${productos.nombrePiezas}, ${productos.nombreSugerido})` }).from(productos).where(inArray(productos.id, conAlguna))
  for (const p of filas) {
    const granel = p.tipo === 'granel'
    const oferta = elegirOferta(porProducto.get(p.id), p.erp, granel, listaId)
    if (oferta) r.set(p.id, { oferta, erp: p.erp, granel, nombre: p.nombre })
  }
  return r
}

/** Los ids de las ofertas del ERP usadas (para el link directo de la pieza). */
const idsDeOfertas = (m: Map<number, ConOferta>) => [...new Set([...m.values()].map((x) => x.oferta.oferta.id))]

/** Pieza nueva desde el asistente: el tipo, los formatos y los productos elegidos (la oferta del ERP de cada uno pasa sola). */
export async function crearDesdeAsistente(tipo: TipoNueva, formatosIn: Record<string, boolean>, conVencimiento = false, unaImagen = false): Promise<{ error: string } | void> {
  const config = await leerConfig()
  const elegidos = (await db.select({ id: seleccion.productoId }).from(seleccion).orderBy(asc(seleccion.agregadoEn))).map((e) => e.id)
  if (!elegidos.length && tipo !== 'promo') return { error: 'Elegí al menos un producto en el catálogo (o que la IA los elija).' }
  const hoy = hoyFormosa()
  const animacion = { ...ANIMACION_INICIAL, ...config.creacion.animacion }
  const f = formatosIn && typeof formatosIn === 'object' ? formatosIn : {}
  let destino: string
  if (tipo === 'promo') {
    const erp = await filasDelErp()
    const enErp = new Set(erp.flatMap((x) => x.productos.map((p) => p.id)))
    const propios = elegidos.filter((id) => !enErp.has(id))
    const conOferta = await ofertasDeElegidos(propios, config.piezas.listaId, conVencimiento)
    const filas: FilaEditor[] = [
      ...propios.map((id): FilaEditor => {
        const x = conOferta.get(id)
        if (!x) return { tipo: 'producto', titulo: null, descuento: config.piezas.descuento, cantidadMinima: null, precioFijo: null, origen: 'manual', productos: [{ id }] }
        // La oferta del ERP: «-25%», o su precio («3 × $ 4.000», «Precio especial») como las promos del ERP
        const { presentacion, ...regla } = filaDesdeOferta(x.oferta, x.erp, x.granel, config.piezas.listaId)
        // Solo con un medio de pago: va pegado al precio de la fila en el flyer (05/12/2026)
        return { tipo: 'producto', titulo: null, ...regla, pago: textoMedios(x.oferta.oferta), productos: [{ id, ...(presentacion ? { presentacion } : {}) }] }
      }),
      ...erp.map((x): FilaEditor => ({ ...x, titulo: null, descuento: null, origen: 'erp' })),
    ]
    if (!filas.length) return { error: 'Elegí al menos un producto en el catálogo.' }
    // Vigencia: la de las ofertas del ERP (hasta que termina la primera); si son todas de vencimiento, «Hasta agotar stock» de título
    const usadas = [...conOferta.values()].map((x) => x.oferta.oferta)
    const vigencia = usadas.length ? vigenciaPromo(usadas, hoy, sumarDias(hoy, config.piezas.vigenciaDias)) : { desde: hoy, hasta: sumarDias(hoy, config.piezas.vigenciaDias) }
    const titulo = usadas.length && usadas.every((o) => o.porVencer) ? TEXTO_VENCIMIENTO.toUpperCase() : undefined
    // Ofertas «solo en efectivo»: el texto del posteo lo aclara (el automático con una línea más; Lucas lo puede cambiar)
    const aclaracion = aclaracionMedios([...conOferta.values()].map((x) => ({ oferta: x.oferta.oferta, nombre: x.nombre })))
    // Con «Ahorrá y festejá» va su título (abajo ya dice «Hasta agotar stock») y sin videos
    const inicio = await inicioPromo({ historia: !!f.historia, feed: !!f.feed, uno: !!f.uno, reel: !!f.reel, historiaVideo: !!f.historiaVideo, videoFeed: !!f.videoFeed }, titulo, true)
    const [{ id }] = await db.insert(promos).values({ ...vigencia, ...inicio, listaId: config.piezas.listaId, animacion }).returning({ id: promos.id })
    await db.insert(promoFilas).values(filas.map((x, orden) => ({ ...x, promoId: id, orden })))
    // El link directo a las ofertas (el ERP da el medible; si no, el directo)
    const guardado = await enlaceDeNueva('promo', id, idsDeOfertas(conOferta))
    if (aclaracion) {
      const nombres = (await db.select({ id: productos.id, nombre: sql<string>`coalesce(${productos.nombrePiezas}, ${productos.nombreSugerido})` }).from(productos).where(inArray(productos.id, filas.flatMap((x) => x.productos.map((p) => p.id)))))
      const porId = new Map(nombres.map((n) => [n.id, n.nombre]))
      const ids = [...new Set(filas.flatMap((x) => x.productos.map((p) => p.id)))]
      const posteo = conAclaracion(textoPosteo('promo', { titulo: inicio.titulo ?? 'PROMOCIONES', bajada: textoVigencia(vigencia.desde, vigencia.hasta).toLowerCase(), productos: ids.slice(0, 8).map((x) => porId.get(x)).filter((x): x is string => !!x), contacto: conEnlace(config.contacto, guardado?.enlace ?? null), hashtags: config.ia.hashtags }), aclaracion)
      await db.update(promos).set({ textoPosteo: posteo }).where(eq(promos.id, id))
    }
    destino = `/promos/${id}`
  } else {
    // Producto destacado: una sola imagen de Hojas con su precio (desde el 12/12/2026; antes una placa «uno» con portada y cierre)
    const estilo: EstiloCarrusel = tipo === 'receta' ? 'recetas' : tipo === 'lanzamiento' || tipo === 'fecha' ? 'lanzamiento' : tipo === 'hojas' || tipo === 'destacado' ? 'hojas' : 'nutriofertas'
    // Una sola imagen (12/12/2026): Producto destacado siempre; Destacados, Lanzamiento, NutriOfertas y Fecha especial si se eligió
    const una = tipo === 'destacado' || (unaImagen && estilo !== 'recetas')
    const ids = una ? elegidos.slice(0, 1) : elegidos
    const datos = datosIniciales(estilo, ids)
    if (una) (datos as DatosHojas).una = { ...(datos as DatosHojas).una, activa: true }
    let titulo = `${ESTILOS[estilo].nombre} ${hoy.slice(8, 10)}/${hoy.slice(5, 7)}`
    if (tipo === 'hojas') titulo = `Destacados ${hoy.slice(8, 10)}/${hoy.slice(5, 7)}`
    if (tipo === 'destacado') titulo = `Destacado ${hoy.slice(8, 10)}/${hoy.slice(5, 7)}`
    if (tipo === 'fecha') {
      const fecha = proximasFechas(hoy, 45)[0]
      if (fecha) {
        const d = datos as DatosLanzamiento
        const palabras = fecha.nombre.split(' ')
        const mitad = Math.ceil(palabras.length / 2)
        d.portada = { ...d.portada, kicker: '¡Se viene!', titulo: `${palabras.slice(0, mitad).join(' ')} / ${palabras.slice(mitad).join(' ')}`.replace(/ \/ $/, ''), pastilla: 'Pedí online' }
        titulo = fecha.nombre
      }
    }
    if (tipo === 'destacado') {
      const d = datos as DatosHojas
      d.conPrecio = true
      d.portada = { numero: false, titulo: 'Producto / destacado / de la semana' }
    }
    // El nombre (solo para Lucas) dice que es de una imagen: «NutriOfertas · imagen 12/12»
    if (una && tipo !== 'destacado') titulo = `${titulo.replace(/ \d\d\/\d\d$/, '')} · imagen ${hoy.slice(8, 10)}/${hoy.slice(5, 7)}`
    // NutriOfertas y Producto destacado: la oferta del ERP de cada producto pasa sola (%, precio especial, 3×2 en la línea chica)
    const conOfertaErp = <T extends ProductoNutri>(lista: T[], conOferta: Awaited<ReturnType<typeof ofertasDeElegidos>>) =>
      lista.map((it) => { const x = it.id != null ? conOferta.get(it.id) : undefined; return x ? { ...it, ...nutriDesdeOferta(x.oferta, x.erp) } : it })
    // Las ofertas del ERP de los elegidos: en NutriOfertas, Producto destacado y Destacados (en este, solo para el link)
    // (y en una sola imagen de Lanzamiento, por si se prende «Con precio»)
    const conOferta = estilo === 'nutriofertas' || estilo === 'hojas' || (una && estilo === 'lanzamiento') ? await ofertasDeElegidos(ids, config.piezas.listaId, conVencimiento) : new Map<number, ConOferta>()
    if (estilo === 'nutriofertas') {
      const d = datos as DatosNutriofertas
      d.productos = conOfertaErp(d.productos, conOferta)
    }
    if (tipo === 'destacado' || (una && estilo === 'hojas')) {
      const d = datos as DatosHojas
      d.placas = d.placas.map((p) => ({ ...p, productos: conOfertaErp(p.productos, conOferta) }))
    }
    if (una && estilo === 'lanzamiento') {
      const d = datos as DatosLanzamiento
      d.una = { ...d.una, producto: conOfertaErp([d.una.producto], conOferta)[0] }
    }
    // El diseño de entrada: con «Ahorrá y festejá», NutriOfertas lleva su título y no tiene videos
    const diseno = await disenoParaNueva(estilo)
    const formatos: FormatosCarrusel = limpiarFormatosCarrusel(f, undefined, estilo, diseno.forma, una)
    const [{ id }] = await db.insert(carruseles).values({ estilo, disenoId: diseno.id, titulo: titulo.slice(0, 80), listaId: config.piezas.listaId, datos: datosParaForma(estilo, datos, diseno.forma) as unknown as Record<string, unknown>, formatos, animacion }).returning({ id: carruseles.id })
    await enlaceDeNueva('carrusel', id, idsDeOfertas(conOferta))
    destino = `/carruseles/${id}`
  }
  await db.delete(seleccion)
  revalidatePath('/', 'layout')
  redirect(destino)
}

/** La IA elige productos para la pieza (sin repetir lo ya elegido) y los suma a la selección del catálogo. */
export async function elegirConIA(cuantos: number): Promise<{ ok: true; nombres: string[]; elegidos: ElegidoVista[] } | { error: string }> {
  try {
    const s = await asesor.generarSugerencias()
    const ids = s.ideas.map((x) => x.id).slice(0, Math.min(6, Math.max(1, cuantos)))
    if (!ids.length) return { error: 'La IA no encontró productos para sugerir.' }
    await db.insert(seleccion).values(ids.map((productoId) => ({ productoId }))).onConflictDoNothing()
    const filas = await db.select({ nombre: productos.nombreSugerido }).from(productos).where(inArray(productos.id, ids))
    return { ok: true, nombres: filas.map((f) => f.nombre), elegidos: await elegidosVista() }
  } catch (e) {
    if (e instanceof ErrorIA) return { error: e.message }
    console.error('[creacion ia]', e)
    return { error: 'Algo falló al pedirle productos a la IA.' }
  }
}

/** Saca un producto de la selección y devuelve cómo quedó (la pantalla se actualiza con eso, sin recargar). */
export async function sacarElegido(id: number): Promise<ElegidoVista[]> {
  await db.delete(seleccion).where(eq(seleccion.productoId, Number(id)))
  return elegidosVista()
}

export type ElegidoVista = { id: number; nombre: string; foto: string | null }
/** Los elegidos como los muestra el asistente (foto con su dirección pública). */
export async function elegidosVista(): Promise<ElegidoVista[]> {
  return (await elegidosConFoto()).map((e) => ({ id: e.id, nombre: e.nombre, foto: e.foto ? urlMedia(e.foto) : null }))
}

export async function elegidosConFoto() {
  return db.select({ id: productos.id, nombre: productos.nombreSugerido, foto: fotoEfectiva }).from(seleccion).innerJoin(productos, eq(productos.id, seleccion.productoId)).orderBy(asc(seleccion.agregadoEn))
}

// ---------------------------------------------------------------------------
// Lista de productos del paso «¿Qué productos?»
// ---------------------------------------------------------------------------
/** Una página de la lista con los filtros pedidos (se validan acá: pueden venir de la dirección de la página). */
export async function accionListaPiezas(f: FiltrosLista) {
  const config = await leerConfig()
  const limpio = leerFiltrosLista(Object.fromEntries(Object.entries(parametrosLista(f, 'nutriofertas')).filter(([k]) => k !== 'tipo')), 'nutriofertas')
  const { ofertas } = await leerOfertasErp()
  return listaParaPiezas(limpio, config.piezas.listaId, await contextoOfertas(ofertas, config.piezas.listaId, limpio.vencimiento))
}

/** Marcar o desmarcar un producto desde la lista, sin pasarse del tope del tipo de pieza. */
export async function accionMarcarParaPieza(id: number, marcar: boolean, tipo: string, una = false): Promise<{ ok: true; elegidos: ElegidoVista[] } | { error: string }> {
  if (marcar) {
    const tope = una ? 1 : TOPE_POR_TIPO[tipoDe(tipo)]
    // Con un solo producto, el nuevo reemplaza al que estaba
    if (tope === 1) await db.delete(seleccion)
    const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(seleccion)
    if (tope != null && n >= tope) return { error: `Ya elegiste ${tope}: es lo que entra en esta pieza. Sacá uno para sumar otro.` }
  }
  // Sin revalidar: revalidar en una acción hace que todas las páginas visitadas se pidan de nuevo
  await aplicarSeleccion([Number(id)], marcar)
  return { ok: true, elegidos: await elegidosVista() }
}
