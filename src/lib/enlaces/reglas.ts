// El link directo de cada pieza a la tienda (05/12/2026, pedido de Lucas: «la oferta crea un link directo para
// ir a la oferta y comprar online, agregalo al contenido»). Reglas puras, con pruebas en `__tests__/enlaces.test.ts`.
//
// - Las piezas armadas con ofertas del ERP llevan de entrada a la página de la tienda con SOLO esas ofertas
//   (`/tienda?ofertas=25,31`). Lucas puede cambiarlo a toda la tienda o a la página de un producto.
// - El link que se muestra es el **medible** del ERP (`tiendaonline.saboryaroma.com/l/ab3k9x`: corto, y el ERP
//   cuenta visitas, carritos y pedidos). Si todavía no se pudo crear (ERP sin la clave), va el directo largo.
// - Las piezas sin oferta siguen como siempre (la tienda, sin link propio).
import type { ContactoPieza } from '@/lib/configuracion-tipos'

// «marca» (15/12/2026): el catálogo de marca lleva a la tienda con solo esa marca (`/tienda?marca=138`)
export const DESTINOS = ['oferta', 'tienda', 'producto', 'marca'] as const
export type DestinoEnlace = (typeof DESTINOS)[number]

export type EnlacePieza = {
  destino: DestinoEnlace
  ofertas: number[] // ids de las ofertas del ERP de la pieza (se guardan aunque el destino cambie)
  productoId: number | null // para «producto»
  marcaId: number | null // para «marca» (se guarda aunque el destino cambie, para poder volver)
  ruta: string // camino en la tienda: '/tienda?ofertas=25,31', '/producto/mani-pelado-123' o '/'
  codigo: string | null // link medible del ERP (`/l/<codigo>`), creado para esta ruta
  codigoDe: string | null // la ruta para la que se creó el código (si la ruta cambió, hace falta otro)
  error: string | null // por qué no se pudo crear el medible (se muestra en el editor)
}

export const NOMBRE_DESTINO: Record<DestinoEnlace, string> = { oferta: 'La oferta', tienda: 'Toda la tienda', producto: 'Un producto', marca: 'La marca' }

/** Hasta 8 ofertas por link: el QR tiene lugar y la página de la tienda no se vuelve un listado. */
export const MAX_OFERTAS = 8

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
/** La misma dirección del producto que arma la tienda (`saboryaroma-web/src/lib/rutas.ts`). */
export function rutaProducto(p: { id: number; nombre: string }): string {
  const slug = norm(p.nombre).replace(/[^a-z0-9]+/g, '-').slice(0, 80).replace(/^-+|-+$/g, '')
  return `/producto/${slug || 'producto'}-${p.id}`
}

/** Ids de ofertas sin repetir, enteros positivos, en orden y como mucho `MAX_OFERTAS`. */
export function limpiarOfertas(v: unknown): number[] {
  if (!Array.isArray(v)) return []
  const ids = v.map(Number).filter((x) => Number.isInteger(x) && x > 0)
  return [...new Set(ids)].sort((a, b) => a - b).slice(0, MAX_OFERTAS)
}

/** El camino en la tienda según el destino. Sin ofertas, producto ni marca, la portada. */
export function rutaDestino(destino: DestinoEnlace, ofertas: number[], producto: { id: number; nombre: string } | null, marcaId: number | null = null): string {
  if (destino === 'oferta' && ofertas.length) return `/tienda?ofertas=${ofertas.join(',')}`
  if (destino === 'marca' && marcaId) return `/tienda?marca=${marcaId}`
  if (destino === 'producto' && producto) return rutaProducto(producto)
  return '/'
}

/** Un enlace nuevo (sin código: el medible se pide aparte, al ERP). */
export function enlaceNuevo(destino: DestinoEnlace, ofertas: number[], producto: { id: number; nombre: string } | null, marcaId: number | null = null): EnlacePieza {
  const o = limpiarOfertas(ofertas)
  return { destino, ofertas: o, productoId: producto?.id ?? null, marcaId, ruta: rutaDestino(destino, o, producto, marcaId), codigo: null, codigoDe: null, error: null }
}

/** Lo que viene de la base o de la pantalla, siempre dentro de lo permitido. null = la pieza no tiene link. */
export function limpiarEnlace(v: unknown): EnlacePieza | null {
  if (!v || typeof v !== 'object') return null
  const x = v as Record<string, unknown>
  const destino = DESTINOS.includes(x.destino as DestinoEnlace) ? (x.destino as DestinoEnlace) : 'oferta'
  const ruta = typeof x.ruta === 'string' && /^\/[^\s]{0,200}$/.test(x.ruta) && !x.ruta.startsWith('//') ? x.ruta : '/'
  const codigo = typeof x.codigo === 'string' && /^[a-z0-9]{4,12}$/.test(x.codigo) ? x.codigo : null
  return {
    destino,
    ofertas: limpiarOfertas(x.ofertas),
    productoId: Number.isInteger(x.productoId) && (x.productoId as number) > 0 ? (x.productoId as number) : null,
    marcaId: Number.isInteger(x.marcaId) && (x.marcaId as number) > 0 ? (x.marcaId as number) : null,
    ruta,
    codigo,
    codigoDe: codigo && typeof x.codigoDe === 'string' ? x.codigoDe : null,
    error: typeof x.error === 'string' ? x.error.slice(0, 200) : null,
  }
}

/** ¿El código medible sirve para la ruta de ahora? (si Lucas cambió a dónde lleva, hace falta otro). */
export const codigoVigente = (e: EnlacePieza) => (e.codigo && e.codigoDe === e.ruta ? e.codigo : null)

/**
 * Lo que se ve en la pieza, sin https: el medible si está, si no el directo. «Toda la tienda» sin medible no
 * cambia nada (null: queda la tienda de siempre).
 */
export function textoEnlace(web: string, e: EnlacePieza | null): string | null {
  if (!e) return null
  const codigo = codigoVigente(e)
  if (codigo) return `${web}/l/${codigo}`
  if (e.ruta === '/') return null
  return `${web}${e.ruta}`
}

/** El contacto de la pieza con su link (las plantillas, el QR y el texto del posteo lo toman de acá). */
export function conEnlace<C extends ContactoPieza>(contacto: C, e: EnlacePieza | null): C {
  const enlace = textoEnlace(contacto.web, e)
  return enlace && e ? { ...contacto, enlace, enlaceDestino: e.destino } : contacto
}

/** La dirección completa del destino, sin pasar por el medible (para las pautas, que suman sus UTM). */
export const urlDestino = (web: string, e: EnlacePieza | null) => `https://${web}${e?.ruta && e.ruta !== '/' ? e.ruta : ''}`

/**
 * Si el texto del posteo lo escribió Lucas y el link cambió, se cambia el link viejo por el nuevo
 * (sin tocar nada más). Si el viejo no estaba, el texto queda igual.
 */
export function reemplazarEnlace(texto: string | null, viejo: string | null, nuevo: string | null): string | null {
  if (texto == null || !viejo || viejo === nuevo) return texto
  const v = `https://${viejo}`
  if (!texto.includes(v)) return texto
  return nuevo ? texto.split(v).join(`https://${nuevo}`) : texto.split('\n').filter((l) => !l.includes(v)).join('\n')
}

/** Nombre del link en el ERP (Web › Links medibles), para reconocerlo: «Marketing · Carrusel 129 · NutriOfertas». */
export const nombreLink = (tipo: 'Carrusel' | 'Promo', id: number, titulo: string) => `Marketing · ${tipo} ${id} · ${titulo}`.slice(0, 80)
