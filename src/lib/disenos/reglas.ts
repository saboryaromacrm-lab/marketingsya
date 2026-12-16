// Diseños (Creación › Diseños): el «tema» con que se dibuja cada pieza. Puro, sin base de datos.
// Cada diseño parte de una base (los 3 estilos de carrusel y el flyer de promos) y le cambia
// colores (siempre de la paleta de marca), fondo, letra de títulos, tamaños, adornos y textos fijos.
// Los colores se cambian al final, sobre el HTML ya armado (aplicarTema): las plantillas siguen
// escribiendo los colores de los diseños aprobados y acá se reemplazan por los elegidos.

import type { EstiloCarrusel } from '@/lib/db/esquema'
import { leerPlantilla, type PlantillaIA } from './plantilla-ia'
import { cambiosAdornos, htmlColocados, insertarAdornos, limpiarColocados, LUGARES, type ColorAdorno, type Colocados } from './adornos-reglas'
import { cambiosLibre, insertarLibre, limpiarEntradas, limpiarLibre, partesLibre, type ContextoLibre, type Libre, type Paleta } from './libre-reglas'
import { ENTRADAS } from './entradas'

export type BaseDiseno = EstiloCarrusel | 'promo'
export const BASES_DISENO: BaseDiseno[] = ['nutriofertas', 'lanzamiento', 'recetas', 'hojas', 'catalogo', 'promo']
export const esBaseDiseno = (x: unknown): x is BaseDiseno => typeof x === 'string' && (BASES_DISENO as string[]).includes(x)
export const tipoDeBase = (b: BaseDiseno): 'carrusel' | 'promo' => (b === 'promo' ? 'promo' : 'carrusel')

// Paleta de los carruseles aprobados (nunca la del ERP; sin fucsia)
export const COLORES = { oscuro: '#0b3b2e', verde: '#137a52', oliva: '#6E9A35', naranja: '#ff8f00' } as const
export type ColorMarca = keyof typeof COLORES
export const NOMBRE_COLOR: Record<ColorMarca, string> = { naranja: 'Naranja', verde: 'Verde', oliva: 'Verde oliva', oscuro: 'Verde oscuro' }
const esColor = (x: unknown): x is ColorMarca => typeof x === 'string' && x in COLORES

export type Letra = 'anton' | 'fraunces' | 'barlow' | 'nunito'
export const LETRAS: Record<Letra, { nombre: string; normal: string; italica: string; pesos: string; ajuste?: string }> = {
  // Letra de la marca desde el 15/12/2026 (pedido de Lucas). Un solo grosor; la cursiva de los detalles sigue en Fraunces.
  // Anton es más alta que las otras (mayúscula de 0,86 em contra 0,70): al 84 % queda del alto para el que se armaron
  // las plantillas y su renglón se acomoda como el de la cursiva (si no, un título con una parte en cursiva no entra)
  anton: { nombre: 'Anton', normal: '/fuentes/anton-latin.woff2', italica: '/fuentes/fraunces-latin-italica.woff2', pesos: '100 1000', ajuste: 'size-adjust: 84%;' },
  fraunces: { nombre: 'Fraunces', normal: '/fuentes/fraunces-latin.woff2', italica: '/fuentes/fraunces-latin-italica.woff2', pesos: '100 900' },
  // Un solo grosor (800), derecho también cuando se pide cursiva: no se inventa una cursiva deformada
  barlow: { nombre: 'Barlow Condensed', normal: '/fuentes/barlow-condensed-800.woff2', italica: '/fuentes/barlow-condensed-800.woff2', pesos: '100 1000' },
  nunito: { nombre: 'Nunito', normal: '/fuentes/nunito-latin.woff2', italica: '/fuentes/nunito-latin-italica.woff2', pesos: '200 1000' },
}
const esLetra = (x: unknown): x is Letra => typeof x === 'string' && x in LETRAS

// Fondos: cada grupo reemplaza los colores de fondo de su base (en el mismo orden)
type OpcionFondo = { nombre: string; colores: string[]; pincel?: 'verde' | 'lima' }
type GrupoFondo = 'ondas' | 'papel' | 'liso' | 'hojas'
export const FONDOS: Record<GrupoFondo, Record<string, OpcionFondo>> = {
  // Ondas (NutriOfertas y Recetas): onda grande, onda chica y el fondo de la historia
  ondas: {
    durazno: { nombre: 'Durazno', colores: ['#FFD7A3', '#FFE9CC', '#FFF1DC'], pincel: 'verde' },
    lima: { nombre: 'Lima', colores: ['#CDE3BC', '#E2EFD6', '#EAF3E1'], pincel: 'lima' },
    verdeClaro: { nombre: 'Verde claro', colores: ['#D5E5C2', '#E4EED6', '#E8F1DD'], pincel: 'verde' },
    crema: { nombre: 'Crema', colores: ['#F3E2C4', '#F8EDDA', '#FBF3E6'], pincel: 'verde' },
  },
  // Papel (Lanzamiento)
  papel: {
    crema: { nombre: 'Papel crema', colores: ['#F6EFDF'] },
    blanco: { nombre: 'Blanco cálido', colores: ['#FFFDF7'] },
    verdeClaro: { nombre: 'Verde claro', colores: ['#E8F0DC'] },
    durazno: { nombre: 'Durazno', colores: ['#FCEBD5'] },
  },
  // Hojas y letra grande: el fondo y el color de las ramas de hojas
  hojas: {
    verdeClaro: { nombre: 'Verde claro', colores: ['#DBE8C9', '#CFE1B9'] },
    crema: { nombre: 'Crema', colores: ['#F6EFDF', '#E9DFC4'] },
    durazno: { nombre: 'Durazno', colores: ['#FCE6CB', '#F6D6AE'] },
    blanco: { nombre: 'Blanco cálido', colores: ['#FFFDF7', '#E6EFD9'] },
  },
  // Liso (Promos): lo usa el flyer directamente
  liso: {
    blanco: { nombre: 'Blanco', colores: ['#FFFFFF'] },
    crema: { nombre: 'Crema', colores: ['#FBF4E6'] },
    verdeClaro: { nombre: 'Verde claro', colores: ['#EEF5E6'] },
    durazno: { nombre: 'Durazno', colores: ['#FFF3E3'] },
  },
}

export type DefTexto = { clave: string; nombre: string; defecto: string; max: number }
export type DefBase = {
  nombre: string
  grupoFondo: GrupoFondo
  fondo: string
  letra: Letra
  mayusculas?: boolean // títulos en mayúscula de entrada
  // Qué color de los diseños aprobados reemplaza cada perilla
  roles: { destacado: ColorMarca; principal: ColorMarca }
  conPrecio: boolean
  adornos: { clave: string; nombre: string }[]
  textos: DefTexto[]
}

const QR_TITULO: DefTexto = { clave: 'qrTitulo', nombre: 'Cierre: título junto al QR («/» corta el renglón)', defecto: 'Escaneá / y comprá', max: 40 }
const HISTORIA = (defecto: string): DefTexto => ({ clave: 'historia', nombre: 'Historia: título de la franja de arriba', defecto, max: 40 })

export const DEF_BASES: Record<BaseDiseno, DefBase> = {
  nutriofertas: {
    nombre: 'NutriOfertas',
    grupoFondo: 'ondas', fondo: 'durazno', letra: 'fraunces',
    roles: { destacado: 'naranja', principal: 'verde' },
    conPrecio: true,
    adornos: [{ clave: 'hojas', nombre: 'Hojas' }, { clave: 'puntos', nombre: 'Puntos y arcos' }, { clave: 'pincel', nombre: 'Trazo de pincel' }, { clave: 'sello', nombre: 'Sellos redondos' }],
    textos: [
      { clave: 'kicker', nombre: 'Arriba del nombre del producto', defecto: 'NutriOferta', max: 24 },
      { clave: 'rotuloPrecio', nombre: 'Arriba del precio', defecto: 'Precio NutriOferta', max: 28 },
      { clave: 'selloOferta', nombre: 'Sello de los productos', defecto: 'Oferta', max: 16 },
      { clave: 'botonCierre', nombre: 'Cierre: botón', defecto: 'Ver las NutriOfertas →', max: 30 },
      { clave: 'selloCierre', nombre: 'Cierre: sello («/» corta el renglón)', defecto: 'Sin / mínimo de / compra', max: 30 },
      QR_TITULO,
      { clave: 'qrTexto', nombre: 'Cierre: texto junto al QR', defecto: 'Pedís online y lo retirás o te lo llevamos.', max: 60 },
      { clave: 'pieCierre', nombre: 'Cierre: renglón de abajo', defecto: 'Envíos a todo Formosa Capital', max: 50 },
      HISTORIA('NutriOfertas de la semana'),
    ],
  },
  recetas: {
    nombre: 'Recetas',
    grupoFondo: 'ondas', fondo: 'lima', letra: 'fraunces',
    roles: { destacado: 'verde', principal: 'oliva' },
    conPrecio: false,
    adornos: [{ clave: 'hojas', nombre: 'Hojas' }, { clave: 'puntos', nombre: 'Puntos y arcos' }, { clave: 'pincel', nombre: 'Trazo de pincel' }, { clave: 'sello', nombre: 'Sellos redondos' }],
    textos: [
      { clave: 'botonCierre', nombre: 'Cierre: botón', defecto: 'Ir a la tienda →', max: 30 },
      { clave: 'selloCierre', nombre: 'Cierre: sello («/» corta el renglón)', defecto: 'Sin / mínimo de / compra', max: 30 },
      QR_TITULO,
      { clave: 'qrTexto', nombre: 'Cierre: texto junto al QR', defecto: 'Pedís online y lo retirás o te lo llevamos.', max: 60 },
      { clave: 'pieCierre', nombre: 'Cierre: renglón de abajo', defecto: 'Envíos a todo Formosa Capital', max: 50 },
      HISTORIA('Receta de la semana'),
    ],
  },
  lanzamiento: {
    nombre: 'Lanzamiento',
    grupoFondo: 'papel', fondo: 'crema', letra: 'fraunces',
    roles: { destacado: 'naranja', principal: 'verde' },
    conPrecio: false,
    adornos: [{ clave: 'ramita', nombre: 'Ramita de olivo y acuarelas' }, { clave: 'marcos', nombre: 'Marcos de las fotos' }],
    textos: [
      QR_TITULO,
      { clave: 'qrTexto', nombre: 'Cierre: texto junto al QR', defecto: 'desde tu celular, cuando quieras.', max: 60 },
      { clave: 'botonQr', nombre: 'Cierre: botón', defecto: 'Ir a la tienda', max: 24 },
      { clave: 'entraA', nombre: 'Cierre: arriba de la tienda', defecto: 'Entrá a', max: 20 },
      HISTORIA('Novedades en Sabor y Aroma'),
    ],
  },
  hojas: {
    nombre: 'Hojas y letra grande',
    grupoFondo: 'hojas', fondo: 'verdeClaro', letra: 'barlow', mayusculas: true,
    roles: { destacado: 'naranja', principal: 'oscuro' },
    conPrecio: true,
    adornos: [{ clave: 'hojas', nombre: 'Ramas de hojas' }],
    textos: [
      { clave: 'botonPortada', nombre: 'Portada: botón de abajo', defecto: 'Deslizá y conocelos →', max: 30 },
      { clave: 'qrTitulo', nombre: 'Cierre: título junto al QR («/» corta el renglón)', defecto: 'Escaneá / y comprá', max: 40 },
      { clave: 'qrTexto', nombre: 'Cierre: texto junto al QR', defecto: 'Pedís online y lo retirás o te lo llevamos. Envíos a todo Formosa Capital.', max: 90 },
      HISTORIA('Elegidos de la semana'),
    ],
  },
  // Catálogo de marca (15/12/2026): papel crema, títulos en la letra angosta en mayúscula, sin precio
  catalogo: {
    nombre: 'Catálogo de marca',
    grupoFondo: 'papel', fondo: 'crema', letra: 'barlow', mayusculas: true,
    roles: { destacado: 'naranja', principal: 'verde' },
    conPrecio: false,
    adornos: [{ clave: 'ramas', nombre: 'Ramas de hojas' }, { clave: 'olivo', nombre: 'Ramitas de olivo junto al logo de la portada' }],
    textos: [
      { clave: 'catalogo', nombre: 'Placas de productos: antes del nombre de la marca', defecto: 'Catálogo', max: 24 },
      { clave: 'publico', nombre: 'Portada: renglón de abajo', defecto: 'Minorista y mayorista · Formosa', max: 50 },
      { clave: 'pieProductos', nombre: 'Placas de productos: al lado de la tienda', defecto: 'Minorista y mayorista', max: 30 },
      { clave: 'online', nombre: 'Cierre: título de la tarjeta del QR', defecto: 'Comprá online', max: 24 },
      { clave: 'sinMinimo', nombre: 'Cierre: abajo del QR', defecto: 'Sin mínimo de compra', max: 40 },
      { clave: 'mayoristas', nombre: 'Cierre: título de la tarjeta naranja', defecto: 'Mayoristas', max: 24 },
      { clave: 'consulta', nombre: 'Cierre: texto de la tarjeta naranja («/» corta el renglón)', defecto: 'consultá precios / por WhatsApp', max: 50 },
      { clave: 'negocios', nombre: 'Cierre: abajo del WhatsApp', defecto: 'Pedidos para negocios, kioscos y dietéticas', max: 60 },
      { clave: 'distribuidores', nombre: 'Cierre: renglón de abajo, antes del logo', defecto: 'Somos distribuidores de', max: 40 },
    ],
  },
  promo: {
    nombre: 'Promos',
    grupoFondo: 'liso', fondo: 'blanco', letra: 'nunito',
    roles: { destacado: 'naranja', principal: 'verde' },
    conPrecio: true,
    adornos: [{ clave: 'hojas', nombre: 'Hojas y rayitas del encabezado' }],
    textos: [
      { clave: 'rotuloPrecio', nombre: 'Arriba del precio', defecto: 'PRECIO PROMO', max: 20 },
      { clave: 'videoTexto', nombre: 'Video: texto de la portada', defecto: 'Precios especiales en Sabor y Aroma', max: 50 },
      { clave: 'videoBoton', nombre: 'Video: botón de la portada', defecto: 'Ver promos →', max: 24 },
      { clave: 'videoCierre', nombre: 'Video: título del cierre', defecto: '¡Aprovechalas!', max: 30 },
    ],
  },
}

/**
 * La definición que vale para un diseño: la de su base o, si es un diseño nuevo de la IA (Destacados con
 * distribución propia), con sus textos fijos y sin los adornos ni los fondos de Hojas (los pone la IA).
 */
export function defDe(base: BaseDiseno, plantilla?: PlantillaIA | null, forma?: string | null): DefBase {
  const d = (forma && DEF_FORMAS[`${base}:${forma}`]) || DEF_BASES[base]
  if (!plantilla) return d
  return { ...d, nombre: 'Diseño nuevo con IA', adornos: [], textos: [...plantilla.textos, HISTORIA('Elegidos de la semana')] }
}

// ---------------------------------------------------------------------------
// Formas (distribuciones) de una base. Desde el 04/12/2026 Hojas y Lanzamiento son los diseños principales:
// NutriOfertas y los flyers de Promos tienen la forma «hojas» (letra angosta, ramas, foto grande) y Recetas la
// forma «papel» (la de Lanzamiento). La forma la fija el diseño (no es una perilla): las copias la heredan y
// la de entrada de cada base es la que tenían los diseños aprobados (los diseños de antes no la guardan).
// ---------------------------------------------------------------------------
export const FORMAS: Partial<Record<BaseDiseno, { nombre: string; formas: Record<string, string> }>> = {
  nutriofertas: { nombre: 'ondas', formas: { hojas: 'Hojas y letra grande' } },
  recetas: { nombre: 'ondas', formas: { papel: 'Papel y ramita (como Lanzamiento)' } },
  promo: { nombre: 'clásico', formas: { hojas: 'Hojas y letra grande' } },
}
/** Formas que no llevan videos («Ahorrá y festejá» no tenía; se borró el 15/12/2026). */
export const FORMAS_SIN_VIDEO: string[] = []
export const formaSinVideo = (forma: string | null | undefined) => !!forma && FORMAS_SIN_VIDEO.includes(forma)
export const esForma = (base: BaseDiseno, x: unknown): x is string => typeof x === 'string' && !!FORMAS[base]?.formas[x]
/** La forma del diseño, o null si es la de los diseños aprobados de la base. */
export const formaDe = (t: Tema | Ajustes) => ('ajustes' in t ? t.ajustes.forma : t.forma) ?? null

const DEF_FORMAS: Record<string, DefBase> = {
  'nutriofertas:hojas': {
    nombre: 'NutriOfertas',
    grupoFondo: 'hojas', fondo: 'durazno', letra: 'barlow', mayusculas: true,
    roles: { destacado: 'naranja', principal: 'oscuro' },
    conPrecio: true,
    adornos: [{ clave: 'hojas', nombre: 'Ramas de hojas' }, { clave: 'sello', nombre: 'Sello del descuento' }],
    textos: [
      { clave: 'kicker', nombre: 'Arriba del nombre del producto (cursiva)', defecto: 'NutriOferta', max: 24 },
      { clave: 'rotuloPrecio', nombre: 'Arriba del precio', defecto: 'Precio NutriOferta', max: 28 },
      { clave: 'selloOferta', nombre: 'Sello de los productos sin descuento', defecto: 'Oferta', max: 16 },
      { clave: 'botonPortada', nombre: 'Portada: botón de abajo (si el contenido no trae otro)', defecto: 'Deslizá y aprovechá →', max: 30 },
      QR_TITULO,
      { clave: 'qrTexto', nombre: 'Cierre: texto junto al QR', defecto: 'Pedís online y lo retirás o te lo llevamos.', max: 90 },
      HISTORIA('NutriOfertas de la semana'),
    ],
  },
  'recetas:papel': {
    nombre: 'Recetas',
    grupoFondo: 'papel', fondo: 'crema', letra: 'fraunces',
    roles: { destacado: 'naranja', principal: 'verde' },
    conPrecio: false,
    adornos: [{ clave: 'ramita', nombre: 'Ramita de olivo y acuarelas' }, { clave: 'marcos', nombre: 'Marcos de las fotos' }],
    textos: [
      { clave: 'kicker', nombre: 'Portada: arriba del título (cursiva)', defecto: 'Receta de la semana', max: 30 },
      { clave: 'pieCorto', nombre: 'Portada: abajo, junto a la flecha', defecto: 'Deslizá para ver cómo', max: 30 },
      QR_TITULO,
      { clave: 'qrTexto', nombre: 'Cierre: texto junto al QR', defecto: 'desde tu celular, cuando quieras.', max: 60 },
      { clave: 'botonQr', nombre: 'Cierre: botón', defecto: 'Ir a la tienda', max: 24 },
      { clave: 'entraA', nombre: 'Cierre: arriba de la tienda', defecto: 'Entrá a', max: 20 },
      { clave: 'pieRecetas', nombre: 'Placa de los pasos: renglón de abajo', defecto: 'Todo lo conseguís en Sabor y Aroma', max: 50 },
      HISTORIA('Receta de la semana'),
    ],
  },
  'promo:hojas': {
    nombre: 'Promos',
    grupoFondo: 'hojas', fondo: 'verdeClaro', letra: 'barlow', mayusculas: true,
    roles: { destacado: 'naranja', principal: 'oscuro' },
    conPrecio: true,
    adornos: [{ clave: 'hojas', nombre: 'Ramas de hojas' }],
    textos: [
      { clave: 'rotuloPrecio', nombre: 'Uno por producto: arriba del precio', defecto: 'PRECIO PROMO', max: 20 },
      { clave: 'videoTexto', nombre: 'Video: texto de la portada', defecto: 'Precios especiales en Sabor y Aroma', max: 50 },
      { clave: 'videoBoton', nombre: 'Video: botón de la portada', defecto: 'Ver promos →', max: 24 },
      { clave: 'videoCierre', nombre: 'Video: título del cierre', defecto: '¡Aprovechalas!', max: 30 },
    ],
  },
}

export const ESCALA = { titulo: { min: 0.8, max: 1.3 }, precio: { min: 0.8, max: 1.4 } }

export type Ajustes = {
  destacado: ColorMarca
  principal: ColorMarca
  fondo: string
  letra: Letra
  mayusculas: boolean
  escalaTitulo: number
  escalaPrecio: number
  adornos: Record<string, boolean>
  textos: Record<string, string>
  /** Solo los diseños nuevos con IA (base Destacados): la distribución que escribió la IA, ya limpia. */
  plantilla?: PlantillaIA
  /** Adornos de la biblioteca puestos en cada tipo de placa (ver adornos-reglas.ts). */
  colocados?: Colocados
  /** La distribución, si no es la de los diseños aprobados de la base (ver FORMAS). */
  forma?: string
  /** Letra de los textos: Roboto Condensed desde el 15/12/2026; las versiones de antes siguen con Nunito (no es una perilla). */
  letraTextos: LetraTextos
  /** Editor a mano (16/12/2026): lo movido, ocultado, cambiado y sumado en cada tipo de placa (ver libre-reglas.ts). */
  libre?: Libre
  /** Textos de entrada de los títulos que escribe cada pieza (si la pieza no los cambió, van estos). Ver entradas.ts. */
  entradas?: Record<string, string>
}
export type LetraTextos = 'roboto' | 'nunito'

export function ajustesIniciales(base: BaseDiseno, plantilla?: PlantillaIA | null, forma?: string | null): Ajustes {
  const d = defDe(base, plantilla, forma)
  return {
    destacado: d.roles.destacado,
    principal: d.roles.principal,
    fondo: d.fondo,
    // Los diseños nuevos salen con la letra de la marca (15/12/2026); d.letra es la de los aprobados de antes
    letra: 'anton',
    mayusculas: d.mayusculas ?? false,
    escalaTitulo: 1,
    escalaPrecio: 1,
    adornos: Object.fromEntries(d.adornos.map((a) => [a.clave, true])),
    textos: Object.fromEntries(d.textos.map((t) => [t.clave, t.defecto])),
    ...(plantilla ? { plantilla } : {}),
    ...(forma && !plantilla ? { forma } : {}),
    letraTextos: 'roboto',
  }
}

const escala = (v: unknown, r: { min: number; max: number }) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.round(Math.min(r.max, Math.max(r.min, v)) * 100) / 100 : 1

/** Toma solo lo conocido, con el tipo y el largo correctos; lo que falta o no sirve queda como el diseño aprobado. */
export function limpiarAjustes(base: BaseDiseno, valor: unknown): Ajustes {
  const v = valor && typeof valor === 'object' ? (valor as Record<string, unknown>) : {}
  const plantilla = base === 'hojas' ? leerPlantilla(v.plantilla) : null
  const forma = !plantilla && esForma(base, v.forma) ? v.forma : null
  const d = defDe(base, plantilla, forma)
  const ini = ajustesIniciales(base, plantilla, forma)
  const ad = v.adornos && typeof v.adornos === 'object' ? (v.adornos as Record<string, unknown>) : {}
  const tx = v.textos && typeof v.textos === 'object' ? (v.textos as Record<string, unknown>) : {}
  return {
    destacado: esColor(v.destacado) ? v.destacado : ini.destacado,
    principal: esColor(v.principal) ? v.principal : ini.principal,
    fondo: typeof v.fondo === 'string' && v.fondo in FONDOS[d.grupoFondo] ? v.fondo : ini.fondo,
    letra: esLetra(v.letra) ? v.letra : d.letra,
    mayusculas: typeof v.mayusculas === 'boolean' ? v.mayusculas : ini.mayusculas,
    escalaTitulo: escala(v.escalaTitulo, ESCALA.titulo),
    escalaPrecio: d.conPrecio ? escala(v.escalaPrecio, ESCALA.precio) : 1,
    adornos: Object.fromEntries(d.adornos.map((a) => [a.clave, typeof ad[a.clave] === 'boolean' ? (ad[a.clave] as boolean) : true])),
    textos: Object.fromEntries(d.textos.map((t) => {
      const x = typeof tx[t.clave] === 'string' ? (tx[t.clave] as string).replace(/\s+/g, ' ').trim().slice(0, t.max) : ''
      return [t.clave, x || t.defecto]
    })),
    ...(plantilla ? { plantilla } : {}),
    ...(forma ? { forma } : {}),
    ...conColocados(limpiarColocados(base, v.colocados)),
    // Sin el campo es una versión de antes del 15/12/2026: queda con Nunito, como se exportó
    letraTextos: v.letraTextos === 'roboto' ? 'roboto' : 'nunito',
    ...conLibre(limpiarLibre(LUGARES[base].map((l) => l.clave), v.libre)),
    ...conEntradas(limpiarEntradas(ENTRADAS[base] ?? [], v.entradas)),
  }
}

// Sin nada hecho a mano, los campos no van (así los diseños de antes quedan iguales)
const conLibre = (l: Libre) => (Object.keys(l).length ? { libre: l } : {})
const conEntradas = (x: Record<string, string>) => (Object.keys(x).length ? { entradas: x } : {})

/** Los colores con que se pintan los textos y formas del editor a mano (los de la marca, ya con el diseño elegido). */
export function paletaDe(a: Pick<Ajustes, 'destacado' | 'principal'>): Paleta {
  return { ...COLORES, destacado: COLORES[a.destacado], principal: COLORES[a.principal], blanco: '#ffffff', crema: '#FBF5E6' }
}

// Sin adornos puestos, el campo no va (así los diseños de antes quedan iguales)
const conColocados = (c: Colocados) => (Object.keys(c).length ? { colocados: c } : {})

export type Tema = {
  base: BaseDiseno
  ajustes: Ajustes
  /** Colores de fondo elegidos (en el orden de su grupo). */
  fondo: string[]
  /** Tamaño de un título, con la escala elegida. */
  t: (px: number) => number
  /** Tamaño de un precio, con la escala elegida. */
  p: (px: number) => number
  adorno: (clave: string) => boolean
  texto: (clave: string) => string
  color: (rol: 'destacado' | 'principal') => string
  /** HTML de los adornos de la biblioteca puestos en ese tipo de placa (vacío si no hay). */
  adornosEn: (lugar: string) => string
}

export function temaDe(base: BaseDiseno, ajustes?: unknown): Tema {
  const a = limpiarAjustes(base, ajustes)
  const d = defDe(base, a.plantilla, a.forma)
  return {
    base,
    ajustes: a,
    fondo: FONDOS[d.grupoFondo][a.fondo].colores,
    t: (px) => Math.round(px * a.escalaTitulo),
    p: (px) => Math.round(px * a.escalaPrecio),
    adorno: (k) => a.adornos[k] !== false,
    texto: (k) => a.textos[k] ?? d.textos.find((t) => t.clave === k)?.defecto ?? '',
    color: (rol) => COLORES[a[rol]],
    adornosEn: (lugar) => htmlColocados(a.colocados?.[lugar] ?? [], (c) => colorDeAdorno(c, a), lugar),
  }
}

/** El color con que se pinta un adorno de un solo color (los colores ya elegidos: van después del cambio de colores). */
function colorDeAdorno(c: ColorAdorno, a: Ajustes): string | null {
  if (c === 'original') return null
  if (c === 'blanco') return '#ffffff'
  if (c === 'destacado') return COLORES[a.destacado]
  return COLORES[c]
}

/** La familia «Titulos» que usan todas las plantillas para los títulos, con la letra elegida. */
export function cssTitulos(tema: Tema): string {
  const l = LETRAS[tema.ajustes.letra]
  return `@font-face { font-family: Titulos; src: url('${l.normal}') format('woff2'); font-weight: ${l.pesos}; font-style: normal; ${l.ajuste ?? ''} }
@font-face { font-family: Titulos; src: url('${l.italica}') format('woff2'); font-weight: ${l.pesos}; font-style: italic; }`
}

// Textos de título que no llevan la familia en el atributo style (van por clase en el video, la historia y el flyer)
const SELECTOR_TITULOS = '[style*="Titulos"], .titulo, .linea, h1, h2, .kicker, .etiqueta, .sello-in b, .h-arriba b, .oferta, .pestana'
const PAPEL = "url('/piezas/papel.svg')"
const PINCEL = { verde: '/piezas/pincel-verde.svg', lima: '/piezas/pincel-lima.svg' }

/** Pares «color de los diseños aprobados → color elegido» (y el trazo de pincel que va con el fondo). */
export function reemplazosDe(tema: Tema): [string, string][] {
  const a = tema.ajustes
  const d = defDe(tema.base, null, a.forma)
  const pares: [string, string][] = []
  for (const rol of ['destacado', 'principal'] as const) {
    if (a[rol] !== d.roles[rol]) pares.push([COLORES[d.roles[rol]], COLORES[a[rol]]])
  }
  // El flyer pinta su fondo liso él mismo (un reemplazo de #FFFFFF cambiaría también las letras blancas)
  // Los diseños de la IA traen su propio fondo (sin la perilla «Fondo»)
  if (d.grupoFondo !== 'liso' && a.fondo !== d.fondo && !a.plantilla) {
    const de = FONDOS[d.grupoFondo][d.fondo]
    const a2 = FONDOS[d.grupoFondo][a.fondo]
    de.colores.forEach((c, i) => pares.push([c, a2.colores[i]]))
    if (de.pincel && a2.pincel && de.pincel !== a2.pincel) pares.push([PINCEL[de.pincel], PINCEL[a2.pincel]])
    // El papel con textura (Lanzamiento) es una imagen: el color elegido va encima, dejando ver un poco el grano
    if (d.grupoFondo === 'papel') pares.push([PAPEL, `linear-gradient(${a2.colores[0]}d9, ${a2.colores[0]}d9), ${PAPEL}`])
  }
  return pares
}

const escaparRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')

/**
 * Se aplica una sola vez, sobre el HTML terminado de la placa (o del video): cambia los colores
 * (todos a la vez, así un intercambio naranja ↔ verde no se deshace) y pasa los títulos a mayúscula si se pidió.
 */
export type OpcionesTema = {
  /** Contacto de la pieza (para los textos con {tienda}, {whatsapp}…) y su QR, para lo sumado a mano. */
  contexto?: ContextoLibre
  /** Historia con su propia distribución (1080×1920): los corrimientos del editor a mano van en proporción. */
  historiaPropia?: boolean
  /** La placa va con la foto del otro lado (lo movido a mano va en espejo). */
  espejo?: boolean
}

export function aplicarTema(html: string, tema: Tema, lugar?: string, opciones: OpcionesTema = {}): string {
  const pares = reemplazosDe(tema)
  let r = html
  if (pares.length) {
    const mapa = new Map(pares.map(([de, a]) => [de.toLowerCase(), a]))
    const patron = new RegExp(pares.map(([de]) => (de.startsWith('#') ? `${escaparRegex(de)}(?![0-9a-f])` : escaparRegex(de))).join('|'), 'gi')
    r = r.replace(patron, (m) => mapa.get(m.toLowerCase()) ?? m)
  }
  r = cambiarLetras(r, tema.ajustes)
  if (tema.ajustes.mayusculas) r = r.replace('</head>', `<style>${SELECTOR_TITULOS} { text-transform: uppercase; }</style></head>`)
  // Los adornos de la biblioteca van después del cambio de colores (ya traen el color elegido). Sin lugar
  // (videos, la historia propia de Destacados) no llevan.
  if (lugar) r = insertarAdornos(r, tema.adornosEn(lugar))
  // Lo hecho a mano en el diseño, al final (encima de todo lo anterior, con los colores ya elegidos)
  if (lugar && tema.ajustes.libre?.[lugar]) {
    r = insertarLibre(r, partesLibre(tema.ajustes.libre[lugar], paletaDe(tema.ajustes), {
      ctx: opciones.contexto, escalaY: opciones.historiaPropia ? 1920 / 1350 : 1, espejo: opciones.espejo ?? /<div class="placa"[^>]*data-espejo/.test(r),
    }))
  }
  return r
}

const ROBOTO = { normal: '/fuentes/roboto-condensed-latin.woff2', italica: '/fuentes/roboto-condensed-latin-italica.woff2' }

/**
 * Letra de la marca (15/12/2026): las plantillas siguen escribiendo Nunito, Fraunces y Barlow, y acá se cambia
 * de qué archivo sale cada una. Nunito → Roboto Condensed (textos); Barlow y Fraunces derecha → la letra de títulos
 * (Anton de entrada); la cursiva Fraunces queda (los detalles). Los precios van con la letra de títulos.
 */
export function cambiarLetras(html: string, a: Pick<Ajustes, 'letra' | 'letraTextos'>): string {
  if (a.letraTextos !== 'roboto') return html
  const l = LETRAS[a.letra]
  const r = html.replace(/@font-face\s*\{[^}]*\}/g, (bloque) => {
    const familia = /font-family\s*:\s*['"]?([^;'"}]+)/.exec(bloque)?.[1].trim().toLowerCase() ?? ''
    const italica = /font-style\s*:\s*italic/.test(bloque)
    const src = (url: string, ajuste = '') => bloque.replace(/url\(\s*['"]?[^)'"]+['"]?\s*\)/, `url('${url}')`).replace(/\}$/, `${ajuste} }`)
    if (familia === 'nunito') return src(italica ? ROBOTO.italica : ROBOTO.normal)
    if (familia === 'barlow' || familia === 'barlow condensed' || (familia === 'fraunces' && !italica)) return src(l.normal, l.ajuste)
    return bloque
  })
  // La derecha de Fraunces sale con la letra de títulos aunque la plantilla solo traiga la cursiva (la usa la regla de abajo)
  const derecha = `@font-face { font-family: Fraunces; src: url('${l.normal}') format('woff2'); font-weight: 100 1000; font-style: normal; ${l.ajuste ?? ''} }`
  return r.includes('</head>') ? r.replace('</head>', `<meta name="cursiva-max" content="${CURSIVA_MAX}"><style>${derecha}\n${CSS_LETRAS}</style></head>`) : r
}

/** La cursiva es para detalles chicos (15/12/2026): la que pasa de este tamaño (en px de la placa) va derecha. Lo hace AJUSTE. */
export const CURSIVA_MAX = 64

// Los precios grandes van con la letra de títulos. Los renglones de título que se recortan dejan ver la tilde
// de arriba (Anton es alta: «DÍA» perdía la tilde).
const CSS_LETRAS = `.precio b, .pastilla b { font-family: Titulos, Impact, sans-serif !important; font-style: normal !important; }
.una { overflow-x: clip !important; overflow-y: visible !important; }`

/** Renglón para el historial de versiones: qué cambió respecto de la anterior. */
export function describirCambios(base: BaseDiseno, antes: Ajustes, despues: Ajustes): string {
  const d = defDe(base, despues.plantilla, despues.forma)
  const c: string[] = []
  if (JSON.stringify(antes.plantilla ?? null) !== JSON.stringify(despues.plantilla ?? null)) c.push('distribución')
  if (antes.fondo !== despues.fondo) c.push(`fondo ${FONDOS[d.grupoFondo][despues.fondo].nombre.toLowerCase()}`)
  if (antes.destacado !== despues.destacado) c.push(`destacado ${NOMBRE_COLOR[despues.destacado].toLowerCase()}`)
  if (antes.principal !== despues.principal) c.push(`principal ${NOMBRE_COLOR[despues.principal].toLowerCase()}`)
  if (antes.letra !== despues.letra) c.push(`letra ${LETRAS[despues.letra].nombre}`)
  if (antes.mayusculas !== despues.mayusculas) c.push(despues.mayusculas ? 'títulos en mayúscula' : 'títulos como se escriben')
  if (antes.escalaTitulo !== despues.escalaTitulo) c.push(`título al ${Math.round(despues.escalaTitulo * 100)} %`)
  if (antes.escalaPrecio !== despues.escalaPrecio) c.push(`precio al ${Math.round(despues.escalaPrecio * 100)} %`)
  for (const a of d.adornos) if (antes.adornos[a.clave] !== despues.adornos[a.clave]) c.push(`${despues.adornos[a.clave] ? 'con' : 'sin'} ${a.nombre.toLowerCase()}`)
  const textos = d.textos.filter((t) => antes.textos[t.clave] !== despues.textos[t.clave]).length
  if (textos) c.push(textos === 1 ? '1 texto fijo' : `${textos} textos fijos`)
  const ad = cambiosAdornos(base, antes.colocados, despues.colocados)
  if (ad) c.push(ad)
  const libre = cambiosLibre(LUGARES[base], antes.libre, despues.libre)
  if (libre) c.push(libre)
  const entradas = (ENTRADAS[base] ?? []).filter((x) => (antes.entradas?.[x.ruta] ?? '') !== (despues.entradas?.[x.ruta] ?? '')).length
  if (entradas) c.push(entradas === 1 ? '1 texto de entrada' : `${entradas} textos de entrada`)
  return c.length ? c.join(', ') : 'sin cambios'
}
