// Textos que se arman solos a partir del catálogo. Funciones puras: se usan en el servidor
// (placas) y en el editor (sugerencias), y se prueban sin base ni navegador.

import type { ContactoPieza } from '@/lib/configuracion-tipos'
import { separarMedida } from '@/lib/promos/calculo'

const sinTildes = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Títulos con renglones marcados por «/»: «Pasta de / maní natural» → ['Pasta de', 'maní natural']. */
export const renglones = (t: string | null | undefined, max = 4) =>
  String(t ?? '').split('/').map((x) => x.trim()).filter(Boolean).slice(0, max)

/** El texto sin las barras, para el posteo o para mostrar en una línea. */
export const enUnaLinea = (t: string | null | undefined) => renglones(t, 9).join(' ')

/** Saca la marca del nombre («Pasta de Maní Natural Entrenuts» → «Pasta de Maní Natural»). */
export function sinMarca(nombre: string, marca: string | null | undefined): string {
  if (!marca) return nombre.trim()
  const m = sinTildes(marca).split(/\s+/).filter(Boolean)
  const palabras = nombre.split(/\s+/).filter(Boolean)
  // Saca la secuencia de palabras de la marca donde aparezca entera
  for (let i = 0; i + m.length <= palabras.length; i++) {
    if (m.every((w, k) => sinTildes(palabras[i + k]) === w)) {
      return [...palabras.slice(0, i), ...palabras.slice(i + m.length)].join(' ').trim() || nombre.trim()
    }
  }
  return nombre.trim()
}

/** Minúscula como en los carruseles aprobados («Pasta de maní natural»), sin tocar siglas (MCT) ni la primera palabra. */
export function comoOracion(t: string): string {
  return t
    .split(/\s+/)
    .map((w, i) => (i > 0 && /^[A-ZÁÉÍÓÚÑ][a-záéíóúñü]+$/.test(w) ? w.toLowerCase() : w))
    .join(' ')
}

/** Parte un nombre en 2 renglones parejos (o 1 si es corto). */
export function partirEnDos(t: string): string {
  const p = t.split(/\s+/).filter(Boolean)
  if (p.length < 2 || t.length <= 11) return t
  let mejor = 1
  let dif = Infinity
  for (let i = 1; i < p.length; i++) {
    const a = p.slice(0, i).join(' ').length
    const b = p.slice(i).join(' ').length
    if (Math.abs(a - b) < dif) { dif = Math.abs(a - b); mejor = i }
  }
  return `${p.slice(0, mejor).join(' ')} / ${p.slice(mejor).join(' ')}`
}

export type ProductoTexto = { nombre: string; marca?: string | null; granel?: boolean; categoria?: string | null; presentaciones?: { tamano: string; kg: number | null }[] }

/** Nombre grande de la placa: sin medida ni marca, en minúscula de oración y en 2 renglones. */
export function nombreEnPlaca(p: ProductoTexto): string {
  return partirEnDos(comoOracion(sinMarca(separarMedida(p.nombre).nombre, p.marca)))
}

/** Nombre corto en una línea («Pasta de maní natural»), para ingredientes y «por qué te hace bien». */
export const nombreCorto = (p: ProductoTexto) => comoOracion(sinMarca(separarMedida(p.nombre).nombre, p.marca))

/** Línea chica debajo del nombre: «Entrenuts · 370 g» o «A granel · 90 g, 250 g y 1 kg». */
export function lineaChica(p: ProductoTexto): string {
  if (p.granel) {
    const tams = [...(p.presentaciones ?? [])].sort((a, b) => (a.kg ?? 0) - (b.kg ?? 0)).map((x) => x.tamano)
    if (!tams.length) return 'A granel'
    const lista = tams.length > 1 ? `${tams.slice(0, -1).join(', ')} y ${tams[tams.length - 1]}` : tams[0]
    return `A granel · ${lista}`
  }
  const tam = separarMedida(p.nombre).tam?.replace(/^x/, '') ?? null
  return [p.marca ? comoOracion(p.marca.charAt(0) + p.marca.slice(1).toLowerCase()) : null, tam].filter(Boolean).join(' · ')
}

/** La línea chica de las placas: el uso que eligió Lucas en «Buscar cualidades» o, si no hay, la automática. */
export const lineaPieza = (p: ProductoTexto & { uso?: string | null }) => p.uso || lineaChica(p)

/** Etiqueta washi del estilo Lanzamiento, a partir de la categoría: «Frutos Secos y Semillas» → «frutos secos». */
export function etiquetaDeCategoria(categoria: string | null | undefined): string {
  if (!categoria) return 'natural'
  return categoria.split(/,| y /i)[0].trim().toLowerCase()
}

// Frase sugerida por categoría (se reemplaza por la que escriba Lucas, que queda guardada en el producto)
const FRASES: [RegExp, string][] = [
  [/frutos secos|semillas/, 'Para picar, para la granola o para cocinar.'],
  [/cereal|grano|legumbre/, 'Para tus desayunos y comidas de todos los días.'],
  [/untable|dulce/, 'Ideal para tus desayunos y meriendas.'],
  [/l[aá]cteo/, 'Rico, fresco y para toda la familia.'],
  [/endulzante/, 'Endulzá sin culpa.'],
  [/suplemento/, 'Un aliado natural para tu día.'],
  [/bebida|infusi|yerba|t[eé]/, 'Para acompañar cada momento.'],
  [/harina|panific|galleti/, 'Para cocinar rico y sano.'],
  [/aceite|condimento|especia/, 'El toque natural para tus comidas.'],
]
export function fraseSugerida(categoria: string | null | undefined): string {
  const c = sinTildes(categoria ?? '')
  return FRASES.find(([re]) => re.test(c))?.[1] ?? 'Lo que hace bien, conviene.'
}

// Frase grande del estilo «Hojas y letra grande»: 3 renglones, el del medio va enorme y en naranja
const FRASES_GRANDES: [RegExp, string][] = [
  [/frutos secos|semillas/, 'Un puñado / de energía / natural'],
  [/cereal|grano|legumbre|granola/, 'Desayunos / que rinden / todo el día'],
  [/untable|dulce/, 'Para untar / sin culpa / en cada desayuno'],
  [/l[aá]cteo/, 'Frescura / para toda / la familia'],
  [/endulzante/, 'Endulzá / sin culpa / tu día'],
  [/suplemento/, 'Un aliado / natural / para tu día'],
  [/bebida|infusi|yerba|t[eé]/, 'Para / acompañar / cada momento'],
  [/harina|panific|galleti/, 'Cociná / rico y sano / todos los días'],
  [/aceite|condimento|especia/, 'El toque / natural / de tus comidas'],
  [/pasta|fideo|arroz/, 'Comidas / ricas / y sanas'],
]
export function fraseGrande(categoria: string | null | undefined): string {
  const c = sinTildes(categoria ?? '')
  return FRASES_GRANDES.find(([re]) => re.test(c))?.[1] ?? 'Lo que / hace bien, / conviene.'
}

/** Las palabras con que empiezan todos los nombres («Pasta de maní»), o '' si no comparten ninguna. */
export function comienzoComun(nombres: string[]): string {
  if (nombres.length < 2) return ''
  const partes = nombres.map((n) => n.split(/\s+/).filter(Boolean))
  const comun: string[] = []
  for (let i = 0; i < partes[0].length; i++) {
    const w = sinTildes(partes[0][i])
    if (partes.every((p) => p[i] && sinTildes(p[i]) === w)) comun.push(partes[0][i])
    else break
  }
  // Nunca todo el nombre de alguno (quedaría vacío) ni una palabra suelta de enlace
  if (partes.some((p) => p.length <= comun.length)) comun.length = Math.min(...partes.map((p) => p.length)) - 1
  while (comun.length && /^(de|del|con|y|en|sin|la|el|los|las)$/i.test(comun[comun.length - 1])) comun.pop()
  return comun.join(' ')
}

/** Lo que queda del nombre después del comienzo común, con mayúscula: «Pasta de maní con coco» → «Con coco». */
export function sinComienzo(nombre: string, comienzo: string): string {
  if (!comienzo) return nombre
  const resto = nombre.split(/\s+/).slice(comienzo.split(/\s+/).length).join(' ')
  return resto ? resto.charAt(0).toUpperCase() + resto.slice(1) : nombre
}

/** Título de entrada de una placa de tres en Hojas: «Pasta de maní / para cada gusto», o «Elegí / tu favorito». */
export function tituloTrio(nombres: string[]): string {
  const c = comienzoComun(nombres)
  return c ? `${c} / para cada gusto` : 'Elegí / tu favorito'
}

/** Línea de abajo del trío: lo que comparten («Entrenuts · 370 g»), si comparten algo. */
export function lineaTrio(productos: ProductoTexto[]): string {
  const lineas = productos.map((p) => lineaChica(p).split(' · '))
  if (!lineas.length) return ''
  return lineas[0].filter((x, i) => lineas.every((l) => l[i] === x)).join(' · ')
}

/** Texto del ingrediente en Recetas: «de avena instantánea». */
/** Textos de una placa con 2 o 3 productos (NutriOfertas): título y línea de lo que tienen en común (o los escritos)
 *  y cada nombre sin la parte que ya dice el título. Los usan la placa y el editor. */
export function textosGrupo(items: { nombre: string | null }[], productos: (ProductoTexto | undefined)[], grupo: { titulo: string | null; linea: string | null }) {
  const cortos = productos.map((p) => (p ? nombreCorto(p) : 'Producto'))
  const comun = comienzoComun(cortos)
  return {
    titulo: grupo.titulo || tituloTrio(cortos),
    linea: grupo.linea ?? lineaTrio(productos.filter((p): p is ProductoTexto => !!p)),
    nombres: items.map((it, i) => it.nombre || sinComienzo(cortos[i], comun)),
    automaticos: items.map((_, i) => sinComienzo(cortos[i], comun)),
  }
}

export const textoIngrediente = (p: ProductoTexto) => `de ${nombreCorto(p).toLowerCase()}`

// ---------------------------------------------------------------------------
// Texto del posteo (lo que va debajo del carrusel en Instagram)
// ---------------------------------------------------------------------------
export type ContactoTexto = ContactoPieza
// Con link de la oferta va primero (en Facebook se toca; en Instagram queda escrito)
const lineaEnlace = (k: ContactoTexto, varios: boolean) => (k.enlace ? `👉 ${varios ? 'Compralas' : 'Comprala'} acá: https://${k.enlace}\n` : '')
const cierre = (k: ContactoTexto, varios = true) => `${lineaEnlace(k, varios)}🛒 ${k.web} · Sin mínimo de compra\n📲 WhatsApp ${k.whatsapp} · ${k.instagram}`

const enumerar = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}` : xs[0] ?? '')

export function textoPosteo(estilo: 'lanzamiento' | 'nutriofertas' | 'recetas' | 'hojas' | 'promo', d: { titulo: string; bajada?: string; productos: string[]; contacto: ContactoTexto; hashtags?: string[] }): string {
  const CIERRE = cierre(d.contacto, d.productos.length !== 1)
  const tags = (extra: string) => [...(d.hashtags ?? ['#SaborYAroma', '#Formosa', '#VidaSana']), extra].join(' ')
  if (estilo === 'promo') {
    return `🧡 ${d.titulo} en Sabor y Aroma${d.bajada ? ` · ${d.bajada}` : ''}${d.productos.length ? `\n${enumerar(d.productos.map((x) => x.toLowerCase()))}.` : ''}\n${CIERRE}\n${tags('#Promociones')}`
  }
  const productos = enumerar(d.productos.map((x) => x.toLowerCase()))
  if (estilo === 'nutriofertas') {
    return `🧡 NutriOfertas de la semana en Sabor y Aroma${productos ? `: ${productos}` : ''}, a precios bajos que nutren.\n${CIERRE}\n${tags('#NutriOfertas')}`
  }
  if (estilo === 'hojas') {
    const t = d.titulo.charAt(0).toUpperCase() + d.titulo.slice(1)
    return `🌿 ${t} en Sabor y Aroma${productos ? `: ${productos}` : ''}.\n${CIERRE}\n${tags('#VidaSaludable')}`
  }
  if (estilo === 'recetas') {
    return `🥣 ${d.titulo}${d.bajada ? ` · ${d.bajada}` : ''}\n${productos ? `Ingredientes: ${productos}. ` : ''}Conseguí todo en un solo lugar.\n${CIERRE}\n${tags('#RecetasSaludables')}`
  }
  return `🌿 ${d.titulo}${d.bajada ? `\n${d.bajada}` : ''}${productos ? `\n${productos.charAt(0).toUpperCase()}${productos.slice(1)} y mucho más.` : ''}\n${CIERRE}\n${tags('#Dietética')}`
}

/**
 * Texto del posteo de una sola imagen (12/12/2026): corto. El producto con el título, el precio o la oferta,
 * el medio de pago, el link (o la tienda), el WhatsApp y los hashtags.
 */
export function textoPosteoUna(d: {
  titulo: string
  nombre: string
  precio: { texto: string; unidad: string; antes: string | null; detalle?: string | null; pago?: string | null } | null
  oferta: boolean
  contacto: ContactoTexto
  hashtags?: string[]
}): string {
  const titulo = d.titulo.charAt(0).toUpperCase() + d.titulo.slice(1)
  const cabeza = /[!?.]$/.test(titulo) ? `${titulo} ${d.nombre.charAt(0).toUpperCase()}${d.nombre.slice(1)}.` : `${titulo}: ${d.nombre}.`
  const p = d.precio
  const precio = p ? `\n💲 ${p.texto}${p.unidad ? ` ${p.unidad}` : ''}${p.detalle ? ` (${p.detalle})` : ''}${p.antes ? ` · antes ${p.antes}` : ''}` : ''
  const pago = p?.pago ? `\n💵 ${p.pago.charAt(0).toUpperCase()}${p.pago.slice(1)}` : ''
  const tags = [...(d.hashtags ?? ['#SaborYAroma', '#Formosa', '#VidaSana']), d.oferta ? '#Ofertas' : '#VidaSaludable'].join(' ')
  return `${d.oferta ? '🧡' : '🌿'} ${cabeza}${precio}${pago}\n${cierre(d.contacto, false)}\n${tags}`
}

/**
 * Texto del posteo del catálogo de marca (15/12/2026): quiénes somos de esa marca, las categorías, el link a la marca
 * en la tienda (o la tienda), los mayoristas por WhatsApp y el hashtag de la marca.
 */
export function textoPosteoCatalogo(d: { marca: string; modelo: 'distribuidores' | 'encontra'; categorias: string[]; cantidad: number; contacto: ContactoTexto; hashtags?: string[] }): string {
  const k = d.contacto
  const cabeza = d.modelo === 'encontra' ? `🌿 Encontrá toda la línea ${d.marca} en Sabor y Aroma.` : `🌿 Somos distribuidores de ${d.marca}: toda la línea en Sabor y Aroma.`
  // Una categoría por renglón (sus nombres ya llevan «y»: «Galletitas y tostadas»)
  const cats = d.categorias.map((c) => c.charAt(0).toUpperCase() + c.slice(1).toLowerCase())
  const lista = cats.length ? `\n${cats.map((c) => `✔️ ${c}`).join('\n')}${d.cantidad > 1 ? `\n${d.cantidad} productos para elegir.` : ''}` : ''
  const enlace = k.enlace ? `👉 Mirá toda la línea acá: https://${k.enlace}\n` : ''
  const tag = `#${d.marca.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]/g, '')}`
  const tags = [...(d.hashtags ?? ['#SaborYAroma', '#Formosa', '#VidaSana']), ...(tag.length > 1 ? [tag] : [])].join(' ')
  return `${cabeza}${lista}\n${enlace}🛒 ${k.web} · Sin mínimo de compra\n🏪 Mayoristas: consultá precios por WhatsApp ${k.whatsapp}\n📲 ${k.instagram}\n${tags}`
}
