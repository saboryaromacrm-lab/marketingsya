// Texto del posteo automático de un carrusel. Puro: lo usan el editor y la pantalla «Publicar» (mismo texto en las dos).
import { enUnaLinea, nombreCorto, textoPosteo, textoPosteoCatalogo, textoPosteoUna, type ContactoTexto, type ProductoTexto } from './textos'
import { esUna, productoUna, type DatosCarrusel, type DatosCatalogo, type DatosHojas, type DatosLanzamiento, type DatosNutriofertas, type DatosRecetas, type Id } from './tipos'
import type { EstiloCarrusel } from '@/lib/db/esquema'
import { conOferta, muestraPrecio, tituloUna } from './una'
import { chipsPortada, nombreDeMarca } from './catalogo'
import type { PrecioPieza } from './plantillas'

type ProductoPosteo = ProductoTexto & { fraseGrande?: string | null }

/**
 * `una`: para la pieza de una sola imagen, la forma del diseño (para el título) y el precio que sale en la imagen
 * (lo calcula quien llama: el servidor con el catálogo, el editor con los precios de lista que ya tiene).
 */
export function posteoCarrusel(estilo: EstiloCarrusel, datos: DatosCarrusel, info: Record<number, ProductoPosteo | undefined>, contacto: ContactoTexto, hashtags: string[], una?: { forma?: string | null; precio?: PrecioPieza }): string {
  if (estilo === 'catalogo') {
    const d = datos as DatosCatalogo
    const ids = d.productos.map((p) => p.id).filter((x): x is number => x != null)
    const marca = d.nombreMarca?.trim() || nombreDeMarca(ids.map((x) => info[x]?.marca).find((m) => !!m) ?? null)
    return textoPosteoCatalogo({ marca, modelo: d.portada.modelo, categorias: chipsPortada(d.productos, d.titulos).filter((c) => c !== 'y mucho más'), cantidad: ids.length, contacto, hashtags })
  }
  if (esUna(estilo, datos)) {
    const it = productoUna(estilo, datos)
    const p = it?.id != null ? info[it.id] : undefined
    const nombre = enUnaLinea(it?.nombre) || (p ? nombreCorto(p) : 'este producto')
    const precio = muestraPrecio(estilo, datos) ? una?.precio ?? null : null
    return textoPosteoUna({ titulo: enUnaLinea(tituloUna(estilo, una?.forma, datos, p)), nombre: nombre.toLowerCase(), precio, oferta: !!precio && conOferta(it), contacto, hashtags })
  }
  const nombre = (id: Id) => (id != null && info[id] ? nombreCorto(info[id]!) : null)
  const lista = (ids: Id[]) => [...new Set(ids.map(nombre).filter((x): x is string => !!x))]
  if (estilo === 'nutriofertas') {
    const d = datos as DatosNutriofertas
    return textoPosteo('nutriofertas', { titulo: enUnaLinea(d.portada.titulo), productos: lista(d.productos.map((p) => p.id)), contacto, hashtags })
  }
  if (estilo === 'recetas') {
    const d = datos as DatosRecetas
    return textoPosteo('recetas', { titulo: enUnaLinea(d.portada.titulo), bajada: d.ingredientes.bajada, productos: lista(d.ingredientes.items.map((p) => p.id)), contacto, hashtags })
  }
  if (estilo === 'hojas') {
    const d = datos as DatosHojas
    const ids = d.placas.flatMap((p) => p.productos.map((x) => x.id))
    const n = ids.filter((x) => x != null).length
    return textoPosteo('hojas', { titulo: `${d.portada.numero && n ? `${n} ` : ''}${enUnaLinea(d.portada.titulo)}`, productos: lista(ids), contacto, hashtags })
  }
  const d = datos as DatosLanzamiento
  return textoPosteo('lanzamiento', { titulo: enUnaLinea(d.portada.titulo), bajada: d.productos.subtitulo, productos: lista(d.productos.items.map((p) => p.id)).slice(0, 4), contacto, hashtags })
}
