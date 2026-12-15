// Contenido de cada estilo de carrusel. Los productos van por id (se leen del catálogo al dibujar);
// los textos con «/» marcan dónde corta el renglón. Los campos en null se arman solos desde el catálogo.

import type { EstiloCarrusel } from '@/lib/db/esquema'
import { TITULO_FIESTA } from '@/lib/disenos/reglas'
import { limpiarMecanica, limpiarPago, mecanicaDeLinea, pagoDeLinea, type MecanicaOferta } from './mecanica'
import { CATALOGO, esModelo, placasCatalogo, type ModeloPortada, type ProductoCatalogo } from './catalogo'

export type Id = number | null
// Portada y cierre se pueden sacar (05/12/2026, pedido de Lucas: «solo quiero publicar la del producto»):
// lo sacado no se exporta ni se publica. Sin cierre, el pie de las placas lleva el link de la oferta.
export type Extremos = { portada: boolean; cierre: boolean }
export type Variante = 'auto' | 'derecha'
// «Una sola imagen» (12/12/2026, pedido de Lucas): un solo producto en una placa bien armada (feed 1080×1350 e historia
// 1080×1920 propia), sin portada ni cierre ni videos. titulo null = sale solo (de la oferta o la frase de la categoría).
// En Lanzamiento el producto va aparte (`producto`) con precio opcional; en Hojas y NutriOfertas es el primero de la pieza.
export type Una = { activa: boolean; titulo: string | null }
export type UnaLanzamiento = Una & { conPrecio: boolean; producto: ProductoNutri }

export type DatosLanzamiento = {
  extremos: Extremos
  una: UnaLanzamiento
  placas: { productos: boolean; comoComprar: boolean; porQue: boolean }
  portada: { kicker: string; titulo: string; pastilla: string; pie: string; productos: Id[] }
  productos: { titulo: string; subtitulo: string; pie: string; items: { id: Id; etiqueta: string | null }[] }
  comoComprar: { titulo: string; foto: Id; pasos: { titulo: string; texto: string }[] }
  porQue: { titulo: string; sellos: string[]; items: { titulo: string; texto: string }[] }
  cierre: { titulo: string; pie: string }
}

// precioFijo: el «Precio especial» de una oferta del ERP (por unidad, con IVA); si está, manda sobre el descuento.
// oferta: pack, 3×2 o 2.ª unidad del ERP (desde el 05/12/2026): va en grande en el precio y en el sello; manda sobre los dos.
// pago: el medio de pago de la oferta («Pagando en efectivo»), abajo de la pastilla del precio (05/12/2026).
export type ProductoNutri = { id: Id; nombre: string | null; linea: string | null; descuento: number | null; frase: string | null; presentacion: string | null; precioFijo?: number | null; oferta?: MecanicaOferta | null; pago?: string | null }
export type DatosNutriofertas = {
  extremos: Extremos
  una: Una
  variante: Variante
  portada: { titulo: string; bajada: string; destacado: string; texto: string; boton: string; sello: string; producto: Id }
  productos: ProductoNutri[]
  // Títulos de las placas con 2 o 3 productos (por número de placa de producto; null = sale solo)
  grupos: { titulo: string | null; linea: string | null }[]
  cierre: { titulo: string; bajada: string }
}

export type DatosRecetas = {
  extremos: Extremos
  placas: { porQue: boolean }
  portada: { titulo: string; bajada: string; destacado: string; texto: string; boton: string; sello: string; producto: Id }
  ingredientes: { titulo: string; bajada: string; sello: string; items: { id: Id; cantidad: string; texto: string | null }[] }
  preparacion: { titulo: string; foto: Id; pasos: string[] }
  porQue: { titulo: string; sello: string; items: { id: Id; nombre: string | null; texto: string | null }[] }
  cierre: { titulo: string; bajada: string }
}

// «Hojas y letra grande»: portada con el número grande, placas de un producto («uno», frase de 3 renglones
// con el del medio grande) o de tres («trio», título y una línea abajo) y cierre con QR. Sin videos.
export type TipoPlacaHojas = 'uno' | 'trio'
export type PlacaHojas = { tipo: TipoPlacaHojas; frase: string | null; titulo: string | null; linea: string | null; productos: ProductoNutri[] }
export type DatosHojas = {
  extremos: Extremos
  una: Una
  conPrecio: boolean
  variante: Variante
  portada: { numero: boolean; titulo: string }
  placas: PlacaHojas[]
  cierre: { titulo: string; bajada: string }
}

// «Catálogo de marca» (15/12/2026): todos los productos de una marca agrupados por categoría, sin precio.
// portada: modelo «Somos distribuidores de» o «Encontrá toda la línea»; kicker y título en null = los del modelo.
// nombreMarca null = el de la marca escrito lindo («CACHAFAZ» → «Cachafaz»). titulos: el título propio de cada categoría.
export type DatosCatalogo = {
  extremos: Extremos
  una: Una
  marcaId: Id
  nombreMarca: string | null
  portada: { modelo: ModeloPortada; kicker: string | null; titulo: string | null; chips: boolean }
  productos: ProductoCatalogo[]
  titulos: { categoria: string; titulo: string }[]
  cierre: { titulo: string | null }
}

export type DatosCarrusel = DatosLanzamiento | DatosNutriofertas | DatosRecetas | DatosHojas | DatosCatalogo

// En este orden en los selectores: Hojas y Lanzamiento son los principales (pedido de Lucas, 04/12/2026)
export const ESTILOS: Record<EstiloCarrusel, { nombre: string; descripcion: string; principal?: boolean }> = {
  hojas: { nombre: 'Hojas y letra grande', descripcion: 'Hojas de fondo y títulos enormes. Uno o tres productos por placa, con precio o sin.', principal: true },
  lanzamiento: { nombre: 'Lanzamiento', descripcion: 'Papel y ramita de olivo. Para novedades y la tienda. Hasta 20 productos, sin precio.', principal: true },
  nutriofertas: { nombre: 'NutriOfertas', descripcion: 'Como Hojas, en durazno: un producto por placa con su precio grande y el descuento.' },
  recetas: { nombre: 'Recetas', descripcion: 'Como Lanzamiento: papel y ramita, ingredientes del catálogo, pasos y por qué hace bien.' },
  catalogo: { nombre: 'Catálogo de marca', descripcion: 'Todos los productos de una marca, por categoría y sin precio. «Somos distribuidores de…».' },
}

// Instagram, publicando por la API, acepta hasta 10 imágenes por carrusel: con la portada y el cierre quedan 8 placas
// de producto. Por eso hasta 20 productos: si no entran de a uno, se juntan solos de a 3 (y de a 2).
export const MAX = {
  nutriProductos: 20, nutriPlacas: 8, lanzamientoItems: 20, lanzamientoPorPlaca: 6, ingredientes: 20, ingredientesPorPlaca: 5,
  porQue: 4, pasos: 4, pasosMin: 2, hojasPlacas: 8, hojasTrio: 3,
}

/** Cuántos productos van en cada placa de NutriOfertas: de a uno si entran en 8 placas; si no, los primeros de a 3
 *  (y uno de a 2 si hace falta) hasta entrar. 20 → 6 de tres y 2 sueltos (8 placas, 10 imágenes con portada y cierre). */
export function repartoNutri(n: number): number[] {
  const total = Math.max(1, n)
  const sobran = Math.max(0, total - MAX.nutriPlacas)
  const trios = Math.floor(sobran / 2)
  const duos = sobran % 2
  const sueltos = total - trios * 3 - duos * 2
  return [...Array(trios).fill(3), ...Array(duos).fill(2), ...Array(Math.max(0, sueltos)).fill(1)]
}

/** NutriOfertas con «Ahorrá y festejá» (09/12/2026): de a 4 por placa, parejos, y sin portada (cada placa lleva la cabeza). */
export const POR_PLACA_FIESTA = 4
/** El reparto de NutriOfertas según la forma del diseño elegido. */
export const repartoNutriDe = (n: number, forma?: string | null) => (forma === 'fiesta' ? repartoParejo(n, POR_PLACA_FIESTA) : repartoNutri(n))
/** Si la forma del diseño saca la portada (la cabeza va en todas las placas). */
export const sinPortada = (estilo: EstiloCarrusel, forma?: string | null) => estilo === 'nutriofertas' && forma === 'fiesta'

/** Un carrusel nuevo según la forma de su diseño: con «Ahorrá y festejá», NutriOfertas lleva su título arriba. */
export function datosParaForma<T extends DatosCarrusel>(estilo: EstiloCarrusel, datos: T, forma: string | null | undefined): T {
  if (estilo !== 'nutriofertas' || forma !== 'fiesta') return datos
  const d = datos as DatosNutriofertas
  return (d.portada.titulo === TITULO_NUTRI ? { ...d, portada: { ...d.portada, titulo: TITULO_FIESTA } } : d) as T
}

/** Partir n elementos en placas de hasta «porPlaca», lo más parejo posible (7 de a 6 → 4 y 3; 20 de a 5 → 5, 5, 5 y 5). */
export function repartoParejo(n: number, porPlaca: number): number[] {
  const total = Math.max(1, n)
  const placas = Math.ceil(total / porPlaca)
  const base = Math.floor(total / placas)
  return Array.from({ length: placas }, (_, i) => base + (i < total % placas ? 1 : 0))
}

/** Desde dónde y cuántos toma cada placa de un reparto. */
export function tandas(reparto: number[]): { desde: number; cuantos: number }[] {
  let desde = 0
  return reparto.map((cuantos) => { const t = { desde, cuantos }; desde += cuantos; return t })
}

/** Número de tanda de una clave repetida: «productos» → 0, «productos-2» → 1, «ingredientes-3» → 2. */
export const numeroTanda = (clave: string) => { const m = /-(\d+)$/.exec(clave); return m && !clave.startsWith('producto-') ? Number(m[1]) - 1 : 0 }
/** La clave sin el número de tanda: «productos-2» → «productos». */
export const claveBase = (clave: string) => (clave.startsWith('producto-') ? clave : clave.replace(/-\d+$/, ''))

const productoVacio = (id: Id): ProductoNutri => ({ id, nombre: null, linea: null, descuento: 0, frase: null, presentacion: null, precioFijo: null, oferta: null, pago: null })

/** Placas de entrada de Hojas: una por producto (hasta 8); con más de 8, las primeras se juntan de a tres. */
export function placasHojasIniciales(ids: number[]): PlacaHojas[] {
  if (!ids.length) return [{ tipo: 'uno', frase: null, titulo: null, linea: null, productos: [productoVacio(null)] }]
  const placas: PlacaHojas[] = []
  let i = 0
  while (i < ids.length && placas.length < MAX.hojasPlacas) {
    const quedanPlacas = MAX.hojasPlacas - placas.length
    const tres = ids.length - i > quedanPlacas
    const grupo = ids.slice(i, i + (tres ? MAX.hojasTrio : 1))
    placas.push({ tipo: tres ? 'trio' : 'uno', frase: null, titulo: null, linea: null, productos: grupo.map(productoVacio) })
    i += grupo.length
  }
  return placas
}

const tomar = (ids: number[], i: number): Id => ids[i] ?? null
/** Título de entrada de la portada de NutriOfertas (con «Ahorrá y festejá» se cambia por el suyo). */
export const TITULO_NUTRI = 'Nutri / Ofertas'

/** Un catálogo de marca nuevo: los productos con su categoría (ya ordenados); hasta 6, una sola imagen. */
export function datosCatalogo(marcaId: number | null, productos: { id: number; categoria: string | null }[]): DatosCatalogo {
  const lista = productos.slice(0, CATALOGO.productos)
  return {
    extremos: { portada: true, cierre: true },
    una: { activa: lista.length > 0 && lista.length <= CATALOGO.una, titulo: null },
    marcaId,
    nombreMarca: null,
    portada: { modelo: 'distribuidores', kicker: null, titulo: null, chips: true },
    productos: lista.length ? lista.map((p) => ({ id: p.id, nombre: null, categoria: p.categoria?.trim() ?? '' })) : [{ id: null, nombre: null, categoria: '' }],
    titulos: [],
    cierre: { titulo: null },
  }
}

/** Contenido de entrada de un carrusel nuevo: los textos de los diseños aprobados y los productos elegidos. */
export function datosIniciales(estilo: EstiloCarrusel, ids: number[]): DatosCarrusel {
  // Sin la categoría a mano (la completa quien lo crea con datosCatalogo): todos en la misma
  if (estilo === 'catalogo') return { ...datosCatalogo(null, ids.map((id) => ({ id, categoria: '' }))), una: { activa: false, titulo: null } }
  if (estilo === 'lanzamiento') {
    return {
      extremos: { portada: true, cierre: true },
      una: { activa: false, titulo: null, conPrecio: false, producto: productoVacio(tomar(ids, 0)) },
      placas: { productos: true, comoComprar: true, porQue: true },
      portada: { kicker: '¡Novedad!', titulo: '¡Lanzamos / nuestra / tienda online!', pastilla: 'ahora Online', pie: 'deslizá y conocé más', productos: [tomar(ids, 0), tomar(ids, 1)] },
      productos: {
        titulo: 'Todo lo que / te hace bien',
        subtitulo: 'Frutos secos, semillas, lácteos y mucho más.',
        pie: 'y las mejores marcas, en un solo lugar',
        items: Array.from({ length: Math.min(MAX.lanzamientoItems, Math.max(ids.length, 1)) }, (_, i) => ({ id: tomar(ids, i), etiqueta: null })),
      },
      comoComprar: {
        titulo: 'Comprar es / así de fácil',
        foto: tomar(ids, ids.length > 2 ? 2 : 0),
        pasos: [
          { titulo: 'Entrá con tu WhatsApp', texto: 'Ingresás a la tienda online solo con tu número.' },
          { titulo: 'Elegí tus productos', texto: 'Sumá al carrito lo que quieras, sin mínimo de compra.' },
          { titulo: 'Lo retirás o te lo llevamos', texto: 'Coordinamos la entrega por WhatsApp. Envíos a todo Formosa Capital.' },
        ],
      },
      porQue: {
        titulo: '¿Por qué / Sabor y Aroma?',
        sellos: ['Precios / bajos', '100 % / natural', 'Sin mínimo / de compra'],
        items: [
          { titulo: 'Precios bajos que nutren:', texto: 'el mismo precio que en el local, con NutriOfertas todas las semanas.' },
          { titulo: 'Envíos a todo Formosa Capital.', texto: 'O lo retirás cuando quieras.' },
        ],
      },
      cierre: { titulo: 'Te esperamos en / nuestra tienda virtual', pie: 'Envíos a todo Formosa Capital · Sin mínimo de compra' },
    }
  }
  if (estilo === 'hojas') {
    return {
      extremos: { portada: true, cierre: true },
      una: { activa: false, titulo: null },
      conPrecio: true,
      variante: 'auto',
      portada: { numero: true, titulo: 'productos / que te / hacen bien' },
      placas: placasHojasIniciales(ids),
      cierre: { titulo: 'Pedilos / hoy', bajada: 'Sin mínimo de compra' },
    }
  }
  if (estilo === 'nutriofertas') {
    return {
      extremos: { portada: true, cierre: true },
      una: { activa: false, titulo: null },
      variante: 'auto',
      portada: { titulo: TITULO_NUTRI, bajada: 'de la semana', destacado: 'Sin mínimo', texto: 'Precios bajos que nutren, igual que en el local.', boton: 'Ver ofertas →', sello: 'Precios / bajos', producto: tomar(ids, 0) },
      productos: (ids.length ? ids.slice(0, MAX.nutriProductos) : [null]).map((id) => ({ id, nombre: null, linea: null, descuento: 0, frase: null, presentacion: null, precioFijo: null, oferta: null, pago: null })),
      grupos: [{ titulo: null, linea: null }],
      cierre: { titulo: 'Aprovechá las / NutriOfertas', bajada: 'Cambian todas las semanas' },
    }
  }
  return {
    extremos: { portada: true, cierre: true },
    placas: { porQue: true },
    portada: { titulo: 'Desayuno / saludable', bajada: 'idea de la semana', destacado: 'Fácil y rico', texto: 'Todo lo que necesitás, en un solo lugar.', boton: 'Deslizá y mirá →', sello: 'Natural', producto: tomar(ids, 0) },
    ingredientes: {
      titulo: 'Ingredientes',
      bajada: 'Para 1 bowl',
      sello: 'Todo en / la tienda',
      items: (ids.length ? ids.slice(0, MAX.ingredientes) : [null]).map((id) => ({ id, cantidad: '', texto: null })),
    },
    preparacion: { titulo: 'Preparación', foto: tomar(ids, 0), pasos: ['', '', ''] },
    porQue: { titulo: '¿Por qué te / hace bien?', sello: 'Natural', items: ids.slice(0, MAX.porQue).map((id) => ({ id, nombre: null, texto: null })) },
    cierre: { titulo: 'Conseguí todo / en un solo lugar', bajada: 'Ingredientes de esta receta' },
  }
}

// ---------------------------------------------------------------------------
// Limpieza de lo que llega del navegador: se arma desde los datos de entrada,
// tomando solo campos conocidos, con el tipo y el largo correctos.
// ---------------------------------------------------------------------------
const NUMEROS = new Set(['id', 'foto', 'producto', 'marcaId'])
const LARGO_TEXTO = 160

function limpiarValor(molde: unknown, valor: unknown, clave: string, maximos: Record<string, number>, ruta: string): unknown {
  if (Array.isArray(molde)) {
    const max = maximos[ruta] ?? molde.length
    const ejemplo = molde[0]
    const lista = Array.isArray(valor) ? valor.slice(0, max) : molde
    // Listas de ids (por ejemplo, los 2 productos de la portada): cada elemento se valida como id
    const claveItem = typeof ejemplo === 'number' ? 'id' : clave
    return lista.map((x) => limpiarValor(ejemplo ?? (typeof x === 'string' ? '' : null), x, claveItem, maximos, `${ruta}[]`))
  }
  if (molde !== null && typeof molde === 'object') {
    const v = valor && typeof valor === 'object' ? (valor as Record<string, unknown>) : {}
    return Object.fromEntries(Object.entries(molde).map(([k, m]) => [k, limpiarValor(m, v[k], k, maximos, ruta ? `${ruta}.${k}` : k)]))
  }
  if (typeof molde === 'boolean') return typeof valor === 'boolean' ? valor : molde
  if (NUMEROS.has(clave)) return Number.isInteger(valor) && (valor as number) > 0 ? valor : null
  if (clave === 'oferta') return limpiarMecanica(valor)
  if (clave === 'pago') return limpiarPago(valor)
  if (clave === 'precioFijo') return typeof valor === 'number' && Number.isFinite(valor) && valor > 0 ? Math.round(valor * 100) / 100 : null
  if (clave === 'descuento') return typeof valor === 'number' && valor >= 0 && valor <= 90 ? Math.round(valor * 100) / 100 : 0
  if (clave === 'variante') return valor === 'derecha' ? 'derecha' : 'auto'
  if (clave === 'tipo') return valor === 'trio' ? 'trio' : 'uno'
  if (clave === 'modelo') return esModelo(valor) ? valor : 'distribuidores'
  // Textos: los que van en null (se arman solos) aceptan null; los demás, texto
  if (valor === null || valor === undefined) return molde === null ? null : ''
  if (typeof valor !== 'string') return molde
  const t = valor.replace(/\s+/g, ' ').trim().slice(0, LARGO_TEXTO)
  return molde === null && !t ? null : t
}

const MAXIMOS: Record<EstiloCarrusel, Record<string, number>> = {
  lanzamiento: { 'portada.productos': 2, 'productos.items': MAX.lanzamientoItems, 'comoComprar.pasos': 3, 'porQue.sellos': 3, 'porQue.items': 2 },
  nutriofertas: { productos: MAX.nutriProductos, grupos: MAX.nutriPlacas },
  recetas: { 'ingredientes.items': MAX.ingredientes, 'preparacion.pasos': MAX.pasos, 'porQue.items': MAX.porQue },
  hojas: { placas: MAX.hojasPlacas, 'placas[].productos': MAX.hojasTrio },
  catalogo: { productos: CATALOGO.productos, titulos: 40 },
}

// Moldes con un elemento de ejemplo por lista (los datos de entrada con un producto)
const MOLDES: Record<EstiloCarrusel, DatosCarrusel> = {
  lanzamiento: datosIniciales('lanzamiento', [1, 2, 3]),
  nutriofertas: datosIniciales('nutriofertas', [1]),
  recetas: { ...(datosIniciales('recetas', [1]) as DatosRecetas), preparacion: { titulo: '', foto: null, pasos: [''] } },
  hojas: datosIniciales('hojas', [1]),
  catalogo: { ...datosCatalogo(1, [{ id: 1, categoria: '' }]), titulos: [{ categoria: '', titulo: '' }] },
}

/**
 * Piezas viejas (o línea escrita a mano): «6 por $ 12.000» en la línea chica pasa a ser la oferta del producto, y
 * «Pagando en efectivo» su medio de pago (va pegado al precio). Si la línea queda vacía, vuelve la automática.
 */
function conMecanica(it: ProductoNutri): ProductoNutri {
  let r = it
  if (!r.oferta) {
    const m = mecanicaDeLinea(r.linea)
    if (m.oferta) r = { ...r, oferta: m.oferta, linea: m.linea }
  }
  const p = pagoDeLinea(r.linea)
  if (p.pago) r = { ...r, pago: r.pago ?? p.pago, linea: p.linea }
  return r
}

export function limpiarDatos(estilo: EstiloCarrusel, valor: unknown): DatosCarrusel {
  const d = limpiarValor(MOLDES[estilo], valor, '', MAXIMOS[estilo], '') as DatosCarrusel
  // Listas que no pueden quedar vacías
  if (estilo === 'nutriofertas') {
    const n = d as DatosNutriofertas
    if (!n.productos.length) n.productos = [productoVacio(null)]
    n.productos = n.productos.map(conMecanica)
    // Un título por placa de producto (los que faltan, en null: salen solos)
    const placas = repartoNutri(n.productos.length).length
    n.grupos = Array.from({ length: placas }, (_, i) => n.grupos[i] ?? { titulo: null, linea: null })
  }
  if (estilo === 'recetas') {
    const r = d as DatosRecetas
    if (!r.ingredientes.items.length) r.ingredientes.items = [{ id: null, cantidad: '', texto: null }]
    while (r.preparacion.pasos.length < MAX.pasosMin) r.preparacion.pasos.push('')
  }
  if (estilo === 'hojas') {
    const h = d as DatosHojas
    if (!h.placas.length) h.placas = placasHojasIniciales([])
    // «uno» lleva un solo producto; «trio», de 1 a 3
    for (const p of h.placas) {
      if (!p.productos.length) p.productos = [productoVacio(null)]
      if (p.tipo === 'uno') p.productos = p.productos.slice(0, 1)
      p.productos = p.productos.map(conMecanica)
    }
  }
  if (estilo === 'catalogo') {
    const c = d as DatosCatalogo
    // Sin repetir productos; nunca vacío; un título por categoría (el último que llegó)
    const vistos = new Set<number>()
    c.productos = c.productos.filter((p) => p.id == null || (!vistos.has(p.id) && !!vistos.add(p.id)))
    if (!c.productos.length) c.productos = [{ id: null, nombre: null, categoria: '' }]
    c.titulos = [...new Map(c.titulos.filter((t) => t.titulo).map((t) => [t.categoria, t])).values()]
  }
  if (estilo === 'lanzamiento') {
    const l = d as DatosLanzamiento
    if (!l.productos.items.length) l.productos.items = [{ id: null, etiqueta: null }]
    l.una.producto = conMecanica(l.una.producto)
    // Piezas que se pasan a una imagen sin producto propio: el primero de la lista
    if (l.una.activa && l.una.producto.id == null) l.una.producto = { ...l.una.producto, id: l.productos.items[0]?.id ?? null }
  }
  return soloUno(estilo, d)
}

// ---------------------------------------------------------------------------
// Cambiar de estilo sin perder el precio (16/12/2026, pedido de Lucas: «al cambiar de estilo me elimina los precios
// de ofertas»). Cada producto lleva su oferta, medio de pago, precio especial, descuento, fraccionado, nombre y línea.
// ---------------------------------------------------------------------------
export type DetalleProducto = Partial<Pick<ProductoNutri, 'nombre' | 'linea' | 'descuento' | 'presentacion' | 'precioFijo' | 'oferta' | 'pago'>>
const CAMPOS_DETALLE = ['nombre', 'linea', 'descuento', 'presentacion', 'precioFijo', 'oferta', 'pago'] as const

/** Los productos con precio de la pieza (NutriOfertas, Hojas y la imagen de Lanzamiento). */
function productosConDetalle(estilo: EstiloCarrusel, d: DatosCarrusel): ProductoNutri[] {
  if (estilo === 'nutriofertas') return (d as DatosNutriofertas).productos
  if (estilo === 'hojas') return (d as DatosHojas).placas.flatMap((p) => p.productos)
  if (estilo === 'lanzamiento') return [(d as DatosLanzamiento).una.producto]
  return []
}

/** Lo propio de cada producto (solo lo que tiene valor), por id. */
export function detallesDe(estilo: EstiloCarrusel, d: DatosCarrusel): Map<number, DetalleProducto> {
  const r = new Map<number, DetalleProducto>()
  for (const p of productosConDetalle(estilo, d)) {
    if (p?.id == null) continue
    const x: DetalleProducto = {}
    for (const k of CAMPOS_DETALLE) {
      const v = p[k]
      if (v != null && v !== '' && !(k === 'descuento' && v === 0)) (x as Record<string, unknown>)[k] = v
    }
    if (Object.keys(x).length) r.set(p.id, { ...r.get(p.id), ...x })
  }
  return r
}

/** ¿La pieza muestra precio? (NutriOfertas siempre; Hojas y la imagen de Lanzamiento si tienen «Con precio»). */
export function muestraPrecios(estilo: EstiloCarrusel, d: DatosCarrusel): boolean {
  if (estilo === 'nutriofertas') return true
  if (estilo === 'hojas') return (d as DatosHojas).conPrecio
  if (estilo === 'lanzamiento') return (d as DatosLanzamiento).una.activa && (d as DatosLanzamiento).una.conPrecio
  return false
}

/** ¿Algún producto tiene oferta, precio especial, descuento o medio de pago? */
export const tieneOfertas = (detalles: Map<number, DetalleProducto>) =>
  [...detalles.values()].some((x) => x.oferta || x.precioFijo != null || (x.descuento ?? 0) > 0 || x.pago)

/** Le pone a cada producto del estilo nuevo lo que tenía en el anterior; si venía con precio, «Con precio» se prende. */
export function conDetalles<T extends DatosCarrusel>(estilo: EstiloCarrusel, d: T, detalles: Map<number, DetalleProducto>, conPrecio: boolean): T {
  const r = structuredClone(d) as T
  const poner = (p: ProductoNutri) => (p?.id != null && detalles.has(p.id) ? { ...p, ...detalles.get(p.id) } : p)
  if (estilo === 'nutriofertas') (r as DatosNutriofertas).productos = (r as DatosNutriofertas).productos.map(poner)
  if (estilo === 'hojas') {
    const h = r as DatosHojas
    h.placas = h.placas.map((pl) => ({ ...pl, productos: pl.productos.map(poner) }))
    if (conPrecio) h.conPrecio = true
  }
  if (estilo === 'lanzamiento') {
    const l = r as DatosLanzamiento
    l.una = { ...l.una, producto: poner(l.una.producto), ...(conPrecio ? { conPrecio: true } : {}) }
  }
  return r
}

/** ¿Es una pieza de una sola imagen? (Recetas no tiene). */
export const esUna = (estilo: EstiloCarrusel | null | undefined, d: unknown) =>
  estilo !== 'recetas' && !!d && typeof d === 'object' && (d as { una?: { activa?: unknown } }).una?.activa === true

/** Con una sola imagen queda un solo producto (en Hojas, una placa «uno»; en NutriOfertas, el primero). */
export function soloUno<T extends DatosCarrusel>(estilo: EstiloCarrusel, d: T): T {
  if (!esUna(estilo, d)) return d
  if (estilo === 'hojas') {
    const h = d as DatosHojas
    const p = h.placas[0]
    h.placas = [{ ...p, tipo: 'uno', productos: p.productos.slice(0, 1) }]
  }
  if (estilo === 'nutriofertas') {
    const n = d as DatosNutriofertas
    n.productos = n.productos.slice(0, 1)
    n.grupos = n.grupos.slice(0, 1)
  }
  // El catálogo en una imagen lleva hasta 6 productos
  if (estilo === 'catalogo') (d as DatosCatalogo).productos = (d as DatosCatalogo).productos.slice(0, CATALOGO.una)
  return d
}

/** El producto de la pieza de una sola imagen (con su descuento, oferta y medio de pago). */
export function productoUna(estilo: EstiloCarrusel, d: DatosCarrusel): ProductoNutri | null {
  if (estilo === 'hojas') return (d as DatosHojas).placas[0]?.productos[0] ?? null
  if (estilo === 'nutriofertas') return (d as DatosNutriofertas).productos[0] ?? null
  if (estilo === 'lanzamiento') return (d as DatosLanzamiento).una.producto
  // El catálogo en una imagen lleva varios productos (no uno con precio)
  return null
}

/**
 * Pasa la pieza a una sola imagen (o la vuelve a carrusel) dejando el producto `id` (si viene; si no, el primero).
 * Lo de afuera de la imagen no se borra en Lanzamiento (al volver a carrusel sigue todo); en Hojas y NutriOfertas queda ese producto solo.
 */
export function cambiarUna<T extends DatosCarrusel>(estilo: EstiloCarrusel, d: T, activa: boolean, id?: number | null): T {
  if (estilo === 'recetas') return d
  const r = structuredClone(d) as T & { una: Una }
  r.una = { ...r.una, activa }
  if (!activa) return r
  if (estilo === 'catalogo') {
    const c = r as unknown as DatosCatalogo
    c.productos = c.productos.slice(0, CATALOGO.una)
  } else if (estilo === 'hojas') {
    const h = r as unknown as DatosHojas
    const todos = h.placas.flatMap((p) => p.productos)
    const it = todos.find((x) => x.id === id) ?? todos[0] ?? productoVacio(null)
    h.placas = [{ tipo: 'uno', frase: h.placas.find((p) => p.productos.includes(it))?.frase ?? null, titulo: null, linea: null, productos: [it] }]
  } else if (estilo === 'nutriofertas') {
    const n = r as unknown as DatosNutriofertas
    const it = n.productos.find((x) => x.id === id) ?? n.productos[0] ?? productoVacio(null)
    n.productos = [it]
    n.grupos = [{ titulo: null, linea: null }]
  } else {
    const l = r as unknown as DatosLanzamiento
    const elegido = id ?? l.una.producto.id ?? l.productos.items[0]?.id ?? null
    if (elegido !== l.una.producto.id) l.una.producto = productoVacio(elegido)
  }
  return r
}

/** Los productos que se pueden elegir al pasar a una imagen (sin repetir, en orden). */
export function productosParaUna(estilo: EstiloCarrusel, d: DatosCarrusel): number[] {
  if (estilo === 'lanzamiento') {
    const l = d as DatosLanzamiento
    return [...new Set([...l.productos.items.map((x) => x.id), ...l.portada.productos].filter((x): x is number => x != null))]
  }
  if (estilo === 'recetas' || estilo === 'catalogo') return []
  return idsDe(estilo, d)
}

// ---------------------------------------------------------------------------
// Placas que salen, en orden
// ---------------------------------------------------------------------------
export type ClavePlaca = 'una' | 'portada' | 'productos' | 'comoComprar' | 'porQue' | 'cierre' | 'ingredientes' | 'preparacion' | `producto-${number}` | `productos-${number}` | `ingredientes-${number}`
export type PlacaCarrusel = { clave: ClavePlaca; nombre: string }

/** Las placas que salen. `forma`: la del diseño elegido (con «Ahorrá y festejá», NutriOfertas va de a 4 y sin portada). */
export function placasDe(estilo: EstiloCarrusel, d: DatosCarrusel, forma?: string | null): PlacaCarrusel[] {
  // Una sola imagen: una placa, sin portada ni cierre
  if (esUna(estilo, d)) return [{ clave: 'una', nombre: 'Imagen' }]
  const todas = todasLasPlacas(estilo, d, forma)
  const ex = d.extremos ?? { portada: true, cierre: true }
  const quedan = todas.filter((p) => (p.clave !== 'portada' || ex.portada) && (p.clave !== 'cierre' || ex.cierre))
  // Nunca sin placas (Lanzamiento con todo apagado): queda la portada
  return quedan.length ? quedan : todas.slice(0, 1)
}

/** Todas las placas posibles, con portada y cierre (placasDe saca las que Lucas apagó). */
function todasLasPlacas(estilo: EstiloCarrusel, d: DatosCarrusel, forma?: string | null): PlacaCarrusel[] {
  if (estilo === 'catalogo') {
    const c = d as DatosCatalogo
    const placas = placasCatalogo(c.productos, c.titulos)
    return [
      { clave: 'portada', nombre: 'Portada' },
      ...placas.map((p, k) => ({ clave: `producto-${k}` as const, nombre: `${p.titulo}${p.partes > 1 ? ` ${p.parte}` : ''}` })),
      { clave: 'cierre', nombre: 'Cierre' },
    ]
  }
  if (estilo === 'lanzamiento') {
    const l = d as DatosLanzamiento
    const tandasProductos = repartoParejo(l.productos.items.length, MAX.lanzamientoPorPlaca).length
    return [
      { clave: 'portada', nombre: 'Portada' },
      ...(l.placas.productos ? Array.from({ length: tandasProductos }, (_, i) => ({ clave: (i ? `productos-${i + 1}` : 'productos') as ClavePlaca, nombre: tandasProductos > 1 ? `Productos ${i + 1}` : 'Productos' })) : []),
      ...(l.placas.comoComprar ? [{ clave: 'comoComprar' as const, nombre: 'Cómo comprar' }] : []),
      ...(l.placas.porQue ? [{ clave: 'porQue' as const, nombre: '¿Por qué?' }] : []),
      { clave: 'cierre', nombre: 'Cierre' },
    ]
  }
  if (estilo === 'hojas') {
    const h = d as DatosHojas
    return [{ clave: 'portada', nombre: 'Portada' }, ...h.placas.map((p, k) => ({ clave: `producto-${k}` as const, nombre: p.tipo === 'trio' ? `Trío ${k + 1}` : `Producto ${k + 1}` })), { clave: 'cierre', nombre: 'Cierre' }]
  }
  if (estilo === 'nutriofertas') {
    const n = d as DatosNutriofertas
    if (sinPortada(estilo, forma)) {
      const r = repartoNutriDe(n.productos.length, forma)
      return [...r.map((_, k) => ({ clave: `producto-${k}` as const, nombre: r.length > 1 ? `Productos ${k + 1}` : 'Productos' })), { clave: 'cierre', nombre: 'Cierre' }]
    }
    return [{ clave: 'portada', nombre: 'Portada' }, ...repartoNutri(n.productos.length).map((cuantos, k) => ({ clave: `producto-${k}` as const, nombre: cuantos === 3 ? `Trío ${k + 1}` : cuantos === 2 ? `Dúo ${k + 1}` : `Producto ${k + 1}` })), { clave: 'cierre', nombre: 'Cierre' }]
  }
  const r = d as DatosRecetas
  const tandasIngredientes = repartoParejo(r.ingredientes.items.length, MAX.ingredientesPorPlaca).length
  return [
    { clave: 'portada', nombre: 'Portada' },
    ...Array.from({ length: tandasIngredientes }, (_, i) => ({ clave: (i ? `ingredientes-${i + 1}` : 'ingredientes') as ClavePlaca, nombre: tandasIngredientes > 1 ? `Ingredientes ${i + 1}` : 'Ingredientes' })),
    { clave: 'preparacion', nombre: 'Preparación' },
    ...(r.placas.porQue ? [{ clave: 'porQue' as const, nombre: '¿Por qué?' }] : []),
    { clave: 'cierre', nombre: 'Cierre' },
  ]
}

/** Todos los productos que usa el carrusel (para leerlos del catálogo de una vez). */
export function idsDe(estilo: EstiloCarrusel, d: DatosCarrusel): number[] {
  const ids: Id[] = []
  if (estilo === 'lanzamiento') {
    const l = d as DatosLanzamiento
    ids.push(...l.portada.productos, ...l.productos.items.map((x) => x.id), l.comoComprar.foto, l.una?.producto.id ?? null)
  } else if (estilo === 'catalogo') {
    ids.push(...(d as DatosCatalogo).productos.map((x) => x.id))
  } else if (estilo === 'hojas') {
    ids.push(...(d as DatosHojas).placas.flatMap((p) => p.productos.map((x) => x.id)))
  } else if (estilo === 'nutriofertas') {
    const n = d as DatosNutriofertas
    ids.push(n.portada.producto, ...n.productos.map((x) => x.id))
  } else {
    const r = d as DatosRecetas
    ids.push(r.portada.producto, r.preparacion.foto, ...r.ingredientes.items.map((x) => x.id), ...r.porQue.items.map((x) => x.id))
  }
  return [...new Set(ids.filter((x): x is number => x != null))]
}
