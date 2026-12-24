import 'server-only'
// Buscar cualidades (22/12/2026): la IA más barata (Haiku) busca en internet y lee la foto del envase.
// Primero, una sola vez por marca, sus fuentes oficiales (web, Instagram y Facebook, y con qué nombre sale en el envase);
// después los sellos y los usos con sus fuentes: de toda la línea de la marca (24/12/2026) o de un producto.
// Va por la cola de la IA (de a uno).

import { readFile } from 'node:fs/promises'
import sharp from 'sharp'
import { and, eq, inArray, isNull, or, sql } from 'drizzle-orm'
import { db, esquema } from '@/lib/db'
import { cola, COLA_IA } from '@/lib/cola'
import { rutaSegura } from '@/lib/media'
import { leerConfig } from '@/lib/configuracion'
import { ErrorIA, estadoIA, investigarConClaude } from '@/lib/ia/claude'
import { disponibilidad } from '@/lib/ia/disponibilidad'
import { aprox, costoEstimado } from '@/lib/ia/precios'
import {
  colgada, cualidadesDelErp, limpiarCualidades, limpiarFuentesMarca, limpiarRespuestaIA, limpiarUrlMarca, limpiarTexto,
  muestraMarca, unirCualidades, type Cualidad, type CualidadesProducto, type FuentesMarca,
} from './reglas'

const { productos, marcas } = esquema
const MODELO = 'claude-haiku-5-5' as const

export const costoCualidades = () => aprox(costoEstimado(MODELO, 'cualidades'))
/** La de la marca (la primera vez también se buscan su web y sus redes). */
export const costoCualidadesMarca = (conFuentes: boolean) => aprox(costoEstimado(MODELO, 'cualidadesMarca') + (conFuentes ? 0 : costoEstimado(MODELO, 'fuentesMarca')))

/** La foto del envase en JPEG (la original que subió Lucas si está, que se lee mejor; si no, la del ERP). */
async function fotoEnvase(archivos: (string | null)[]): Promise<string | null> {
  for (const a of archivos) {
    const ruta = a ? rutaSegura(a) : null
    if (!ruta) continue
    try {
      const datos = await sharp(await readFile(ruta)).rotate().resize(1200, 1200, { fit: 'inside', withoutEnlargement: true }).flatten({ background: '#ffffff' }).jpeg({ quality: 85 }).toBuffer()
      return datos.toString('base64')
    } catch { /* sigue con la otra */ }
  }
  return null
}
const imagen = (data: string) => ({ type: 'image' as const, source: { type: 'base64' as const, media_type: 'image/jpeg' as const, data } })

const ESQUEMA_FUENTES = {
  type: 'object', additionalProperties: false, required: ['web', 'instagram', 'facebook', 'nombre_envase', 'fabricante'],
  properties: {
    web: { type: ['string', 'null'], description: 'Dirección de la web oficial de la marca o del fabricante (null si no tiene o no la encontraste)' },
    instagram: { type: ['string', 'null'], description: 'Cuenta oficial de Instagram (dirección completa o @cuenta)' },
    facebook: { type: ['string', 'null'], description: 'Página oficial de Facebook (dirección completa)' },
    nombre_envase: { type: ['string', 'null'], description: 'Con qué nombre aparece la marca en el envase, si es distinto del que te pasaron' },
    fabricante: { type: ['string', 'null'], description: 'Empresa que lo fabrica, si se sabe' },
  },
}

const SISTEMA_FUENTES = `Ayudás a Sabor y Aroma, una dietética y distribuidora de Formosa (Argentina), a encontrar las fuentes oficiales de las marcas que vende.
Te pasan el nombre de una marca como figura en su sistema, algunos de sus productos y, si hay, la foto de un envase.
Buscá en internet (hasta 2 búsquedas) la web oficial de la marca o de su fabricante y sus cuentas oficiales de Instagram y Facebook.
- Mirá el envase: muchas veces la marca comercial o el fabricante figuran con otro nombre (por ejemplo, en el sistema dice «CARILO» y el envase dice «Molinos del Bosque»). Buscá también por ese nombre.
- Solo cuentas y webs que sean de la marca o del fabricante. Nunca tiendas, supermercados, Mercado Libre ni revendedores.
- Si no encontrás algo, dejalo en null. No inventes direcciones.
Al terminar, usá la herramienta guardar_fuentes con lo que encontraste.`

/** Una vez por marca: busca su web y sus redes oficiales (quedan para que Lucas las confirme). */
async function buscarFuentesMarca(marcaId: number): Promise<number> {
  // La toma de forma atómica: si otro trabajo ya la está buscando o ya está, no se repite
  const [m] = await db.update(marcas)
    .set({ fuentes: { estado: 'buscando', confirmadas: false, buscadoEn: new Date().toISOString() } satisfies FuentesMarca })
    .where(and(eq(marcas.id, marcaId), or(isNull(marcas.fuentes), sql`${marcas.fuentes} ->> 'estado' = 'error'`)))
    .returning({ id: marcas.id, nombre: marcas.nombre })
  if (!m) return 0
  try {
    const muestra = await db.select({ nombre: productos.nombreErp, propia: productos.imagenPropiaArchivo, erp: productos.imagenArchivo })
      .from(productos).where(and(eq(productos.marcaId, marcaId), eq(productos.dadoDeBaja, false))).limit(6)
    const foto = await fotoEnvase(muestra.flatMap((x) => [x.propia, x.erp]))
    const r = await investigarConClaude<Record<string, unknown>>({
      tipo: 'fuentesMarca', modelo: MODELO, system: SISTEMA_FUENTES, busquedas: 2, maxTokens: 4000,
      contenido: [
        ...(foto ? [imagen(foto)] : []),
        { type: 'text', text: `Marca: «${m.nombre}».\nAlgunos productos: ${muestra.map((x) => `«${x.nombre}»`).join(', ') || '(sin productos)'}.${foto ? '\nLa imagen es el envase de uno de ellos.' : ''}` },
      ],
      herramienta: { nombre: 'guardar_fuentes', descripcion: 'Guarda las fuentes oficiales de la marca.', esquema: ESQUEMA_FUENTES },
    })
    const j = r.json ?? {}
    const fuentes = limpiarFuentesMarca({
      estado: 'listo', confirmadas: false, buscadoEn: new Date().toISOString(),
      web: j.web, instagram: j.instagram, facebook: j.facebook, nombreEnvase: j.nombre_envase, fabricante: j.fabricante,
    })
    await db.update(marcas).set({ fuentes }).where(eq(marcas.id, marcaId))
    return r.costo
  } catch (e) {
    const error = e instanceof ErrorIA ? e.message : 'No se pudieron buscar las fuentes de la marca.'
    if (!(e instanceof ErrorIA)) console.error('[cualidades] fuentes de la marca', e)
    await db.update(marcas).set({ fuentes: { estado: 'error', confirmadas: false, error, buscadoEn: new Date().toISOString() } }).where(eq(marcas.id, marcaId))
    return 0
  }
}

const ESQUEMA_CUALIDADES = {
  type: 'object', additionalProperties: false, required: ['cualidades'],
  properties: {
    cualidades: {
      type: 'array',
      items: {
        type: 'object', additionalProperties: false, required: ['texto', 'tipo', 'envase', 'fuentes'],
        properties: {
          texto: { type: 'string', description: 'Sello: hasta 26 letras («Sin TACC»). Uso: hasta 50 letras («Ideal para el desayuno»)' },
          tipo: { type: 'string', enum: ['sello', 'uso'] },
          envase: { type: 'boolean', description: 'true solo si se lee en la foto del envase que te pasaron' },
          fuentes: {
            type: 'array', description: 'Páginas donde lo encontraste, tal cual aparecieron en la búsqueda',
            items: { type: 'object', additionalProperties: false, required: ['url', 'titulo'], properties: { url: { type: 'string' }, titulo: { type: 'string' } } },
          },
        },
      },
    },
  },
}

function sistemaCualidades(prohibidas: string[]) {
  return `Ayudás a Sabor y Aroma, una dietética y distribuidora de Formosa (Argentina), a destacar las cualidades de sus productos en las piezas de Instagram.
Te pasan un producto (nombre, marca, código de barras, categoría) y, si hay, la foto de su envase. Buscá:
1. Sellos y atributos: «Sin TACC», «Sin sal agregada», «Sin azúcar agregada», «Integral», «Vegano», «Orgánico», «Kosher», «Fuente de fibra», «Sin conservantes», «Con semillas»…
2. Usos y momentos: «Ideal para el desayuno», «Para la vianda», «Con queso o mermelada», «Para picar»…

Dónde mirar, en este orden:
1. La foto del envase: lo que se lee ahí es lo más seguro (marcá envase = true). No adivines lo que no se lee bien.
2. La web y las redes oficiales de la marca o del fabricante (te las pasan si se conocen).
3. Otras páginas (tiendas, dietéticas, supermercados) solo para confirmar; un sello que sale en un solo sitio igual sirve, pero buscá que se repita.
Hacé como mucho 3 búsquedas (con el código de barras, y con el nombre y la marca). Si hay una web oficial conocida, podés abrir una página que haya salido en la búsqueda.

Reglas:
- Solo lo de ESTA variedad exacta (la «Light» no es la «Sin sal»; la de chocolate no es la original).
- Cada cosa con su fuente: la dirección tal cual salió en la búsqueda. Sin fuente y sin estar en el envase, no la pongas.
- Nada de promesas de salud ni de efectos en el cuerpo (bajar el colesterol, adelgazar, prevenir, curar, digestión, defensas, «antioxidante»…). Tampoco los sellos negros de advertencia («Exceso en…»).${prohibidas.length ? `\n- Nunca uses estas palabras: ${prohibidas.map((p) => `«${p}»`).join(', ')}.` : ''}
- Textos cortos, en español, como irían en una etiqueta. Hasta 8 sellos y 4 usos; si no hay nada confiable, devolvé la lista vacía.
Al terminar, usá la herramienta guardar_cualidades.`
}

/** Lo corre la cola de la IA: busca las cualidades de un producto y las deja guardadas (sin elegir ninguna). */
export async function ejecutarCualidades(productoId: number) {
  const [p] = await db.select({
    id: productos.id, nombre: sql<string>`coalesce(${productos.nombrePiezas}, ${productos.nombreSugerido})`, nombreErp: productos.nombreErp,
    marcaId: productos.marcaId, marca: marcas.nombre, fuentes: marcas.fuentes, categoria: productos.categoria, subcategoria: productos.subcategoria,
    etiquetas: productos.etiquetas, codigoBarras: productos.codigoBarras, propia: productos.imagenPropiaArchivo, erp: productos.imagenArchivo, cualidades: productos.cualidades,
  }).from(productos).leftJoin(marcas, eq(marcas.id, productos.marcaId)).where(eq(productos.id, productoId))
  const antes = limpiarCualidades(p?.cualidades)
  if (!p || antes?.estado !== 'buscando') return
  let costo = 0
  try {
    const config = await leerConfig()
    // Las fuentes de la marca, la primera vez
    if (p.marcaId != null && (!p.fuentes || limpiarFuentesMarca(p.fuentes)?.estado === 'error')) costo += await buscarFuentesMarca(p.marcaId)
    const [mf] = p.marcaId != null ? await db.select({ fuentes: marcas.fuentes }).from(marcas).where(eq(marcas.id, p.marcaId)) : []
    const fuentes = limpiarFuentesMarca(mf?.fuentes)
    const foto = await fotoEnvase([p.propia, p.erp])
    const oficiales = fuentes ? [fuentes.web, fuentes.instagram, fuentes.facebook].filter(Boolean) : []
    const texto = [
      `Producto: «${p.nombreErp}»${p.nombre !== p.nombreErp ? ` (en las piezas: «${p.nombre}»)` : ''}.`,
      p.marca ? `Marca en el sistema: «${p.marca}»${fuentes?.nombreEnvase ? `; en el envase: «${fuentes.nombreEnvase}»` : ''}${fuentes?.fabricante ? `; fabricante: ${fuentes.fabricante}` : ''}.` : 'Sin marca (producto a granel o fraccionado en la dietética).',
      p.codigoBarras ? `Código de barras: ${p.codigoBarras}.` : '',
      p.categoria ? `Categoría: ${p.categoria}${p.subcategoria ? ` › ${p.subcategoria}` : ''}.` : '',
      oficiales.length ? `Fuentes oficiales de la marca${fuentes?.confirmadas ? ' (confirmadas por el dueño)' : ' (encontradas antes, sin confirmar)'}: ${oficiales.join(' · ')}.` : '',
      foto ? 'La imagen es la foto del envase de este producto.' : 'No hay foto del envase.',
    ].filter(Boolean).join('\n')
    const r = await investigarConClaude({
      tipo: 'cualidades', modelo: MODELO, system: sistemaCualidades(config.ia.prohibidas), busquedas: 3, lecturas: oficiales.length ? 1 : 0, maxTokens: 6000,
      contenido: [...(foto ? [imagen(foto)] : []), { type: 'text', text: texto }],
      herramienta: { nombre: 'guardar_cualidades', descripcion: 'Guarda los sellos y usos encontrados, con sus fuentes.', esquema: ESQUEMA_CUALIDADES },
    })
    costo += r.costo
    const limpio = limpiarRespuestaIA(r.json, { urlsVistas: r.urls, conFoto: !!foto, prohibidas: config.ia.prohibidas })
    // Se suman lo del ERP (nombre y etiquetas) y lo que había escrito Lucas a mano
    const items = unirCualidades(limpio.items, cualidadesDelErp({ nombre: p.nombreErp, etiquetas: p.etiquetas }), (antes?.items ?? []).filter((c) => c.mano))
    await guardar(productoId, { estado: 'listo', pedidoEn: antes.pedidoEn, buscadoEn: new Date().toISOString(), items, descartadas: limpio.descartadas, costo })
  } catch (e) {
    const error = e instanceof ErrorIA ? e.message : 'No se pudo buscar. Probá de nuevo en un rato.'
    if (!(e instanceof ErrorIA)) console.error('[cualidades]', e)
    await guardar(productoId, { ...antes, estado: 'error', error, costo })
  }
}

const guardar = (id: number, c: CualidadesProducto) => db.update(productos).set({ cualidades: c }).where(eq(productos.id, id))

/**
 * Pide la búsqueda de los productos de una pieza: solo los que no tienen resultados (o todos los pedidos con «de nuevo»).
 * Lo ya encontrado y lo escrito a mano se ven mientras busca.
 */
export async function pedirCualidades(ids: number[], deNuevo = false): Promise<{ ok: true; pedidos: number } | { error: string }> {
  const unicos = [...new Set(ids)].slice(0, 30)
  if (!unicos.length) return { error: 'La pieza no tiene productos.' }
  const ia = disponibilidad(await estadoIA(), '')
  if (!ia.disponible) return { error: ia.motivo ?? 'La IA no está disponible.' }
  const filas = await db.select({ id: productos.id, cualidades: productos.cualidades }).from(productos).where(inArray(productos.id, unicos))
  const ahora = new Date().toISOString()
  let pedidos = 0
  for (const f of filas) {
    const c = limpiarCualidades(f.cualidades)
    if (c?.estado === 'buscando' && !colgada(c.pedidoEn)) continue
    if (!deNuevo && c?.estado === 'listo' && c.buscadoEn) continue
    await guardar(f.id, { estado: 'buscando', pedidoEn: ahora, buscadoEn: c?.buscadoEn ?? null, items: c?.items ?? [], descartadas: c?.descartadas ?? 0, costo: 0 })
    await (await cola()).send(COLA_IA, { cualidades: f.id })
    pedidos++
  }
  return { ok: true, pedidos }
}

/** Al arrancar el servidor: las búsquedas que quedaron a medias se marcan con error (no se vuelven a pagar solas). */
export async function recuperarCualidades() {
  await db.update(productos)
    .set({ cualidades: sql`jsonb_set(${productos.cualidades}, '{estado}', '"error"') || '{"error": "Se interrumpió porque se reinició el servidor. Probá de nuevo."}'::jsonb` })
    .where(sql`${productos.cualidades} ->> 'estado' = 'buscando'`)
  await db.update(marcas)
    .set({ fuentes: sql`jsonb_set(${marcas.fuentes}, '{estado}', '"error"')` })
    .where(sql`${marcas.fuentes} ->> 'estado' = 'buscando'`)
  await db.update(marcas)
    .set({ cualidades: sql`jsonb_set(${marcas.cualidades}, '{estado}', '"error"') || '{"error": "Se interrumpió porque se reinició el servidor. Probá de nuevo."}'::jsonb` })
    .where(sql`${marcas.cualidades} ->> 'estado' = 'buscando'`)
}

/** Lo que Lucas confirma o corrige de las fuentes de una marca. */
export async function confirmarFuentes(marcaId: number, v: { web?: unknown; instagram?: unknown; facebook?: unknown; nombreEnvase?: unknown }) {
  const [m] = await db.select({ fuentes: marcas.fuentes }).from(marcas).where(eq(marcas.id, marcaId))
  if (!m) return { error: 'Esa marca ya no existe.' }
  const antes = limpiarFuentesMarca(m.fuentes)
  const nuevas: FuentesMarca = {
    estado: 'listo', confirmadas: true, buscadoEn: antes?.buscadoEn ?? null, fabricante: antes?.fabricante ?? null,
    web: limpiarUrlMarca(v.web), instagram: limpiarUrlMarca(v.instagram, 'instagram'), facebook: limpiarUrlMarca(v.facebook, 'facebook'),
    nombreEnvase: limpiarTexto(v.nombreEnvase, 60),
  }
  await db.update(marcas).set({ fuentes: nuevas }).where(eq(marcas.id, marcaId))
  return { ok: true as const, fuentes: nuevas }
}

/** Una cualidad escrita a mano por Lucas (queda junto a las encontradas). */
export async function sumarAMano(productoId: number, texto: unknown, tipo: 'sello' | 'uso'): Promise<{ ok: true } | { error: string }> {
  const [f] = await db.select({ cualidades: productos.cualidades }).from(productos).where(eq(productos.id, productoId))
  if (!f) return { error: 'Ese producto ya no existe.' }
  const c = limpiarCualidades(f.cualidades) ?? { estado: 'listo' as const, pedidoEn: new Date().toISOString(), buscadoEn: null, items: [], descartadas: 0, costo: 0 }
  const nueva: Cualidad = { texto: String(texto ?? ''), tipo, fuentes: [], mano: true }
  const items = unirCualidades(c.items, [nueva])
  const limpias = limpiarCualidades({ ...c, items })
  if (!limpias || limpias.items.length === c.items.length) return { error: tipo === 'sello' ? 'Escribí un sello corto (hasta 26 letras), sin promesas de salud, que no esté ya.' : 'Escribí un uso corto (hasta 50 letras), sin promesas de salud, que no esté ya.' }
  await guardar(productoId, limpias)
  return { ok: true }
}

// ---------------------------------------------------------------------------
// Cualidades de toda la línea de una marca (24/12/2026, pedido de Lucas: «las cualidades las comparten todos los productos»)

const ESQUEMA_CUALIDADES_MARCA = {
  type: 'object', additionalProperties: false, required: ['cualidades'],
  properties: {
    cualidades: {
      type: 'array',
      items: {
        type: 'object', additionalProperties: false, required: ['texto', 'tipo', 'envases', 'fuentes'],
        properties: {
          texto: { type: 'string', description: 'Sello: hasta 26 letras («Sin TACC»). Uso: hasta 50 letras («Ideal para el desayuno»)' },
          tipo: { type: 'string', enum: ['sello', 'uso'] },
          envases: { type: 'integer', description: 'En cuántas de las fotos de envases que te pasaron se lee (0 si en ninguna)' },
          fuentes: {
            type: 'array', description: 'Páginas donde lo encontraste, tal cual aparecieron en la búsqueda',
            items: { type: 'object', additionalProperties: false, required: ['url', 'titulo'], properties: { url: { type: 'string' }, titulo: { type: 'string' } } },
          },
        },
      },
    },
  },
}

function sistemaCualidadesMarca(prohibidas: string[]) {
  return `Ayudás a Sabor y Aroma, una dietética y distribuidora de Formosa (Argentina), a destacar las cualidades de las marcas que vende en sus piezas de Instagram.
Te pasan una marca, la lista de sus productos que vende Sabor y Aroma y, si hay, fotos de algunos envases. Buscá lo que vale para TODA la línea de esa lista:
1. Sellos y atributos: «Sin TACC», «Sin conservantes», «Sin azúcar agregada», «Vegano», «Orgánico», «Kosher», «Fuente de fibra»…
2. Usos y momentos: «Ideal para el desayuno y la merienda», «Para la vianda», «Para picar»…

Dónde mirar, en este orden:
1. Las fotos de los envases: lo que se lee ahí es lo más seguro. En «envases» poné en cuántas de las fotos se lee (0 si en ninguna). No adivines lo que no se lee bien.
2. La web y las redes oficiales de la marca o del fabricante (te las pasan si se conocen).
3. Otras páginas (tiendas, dietéticas, supermercados) solo para confirmar.
Hacé como mucho 3 búsquedas (con el nombre de la marca, el del envase y el del fabricante). Si hay una web oficial conocida, podés abrir una página que haya salido en la búsqueda.

Reglas:
- Solo lo que vale para TODOS los productos de la lista. Si algo es solo de algunas variedades (la «Sin sal», la «Integral», la de chocolate), no lo pongas: eso se busca producto por producto.
- Cada cosa con su fuente: la dirección tal cual salió en la búsqueda, o que se lea en los envases. Sin fuente y sin estar en los envases, no la pongas.
- Nada de promesas de salud ni de efectos en el cuerpo (bajar el colesterol, adelgazar, prevenir, curar, digestión, defensas, «antioxidante»…). Tampoco los sellos negros de advertencia («Exceso en…»).${prohibidas.length ? `\n- Nunca uses estas palabras: ${prohibidas.map((p) => `«${p}»`).join(', ')}.` : ''}
- Textos cortos, en español, como irían en una etiqueta. Hasta 8 sellos y 4 usos; si no hay nada confiable, devolvé la lista vacía.
Al terminar, usá la herramienta guardar_cualidades.`
}

const guardarMarca = (id: number, c: CualidadesProducto) => db.update(marcas).set({ cualidades: c }).where(eq(marcas.id, id))

/** Lo corre la cola de la IA: busca lo que comparte toda la línea de la marca (mirando primero los envases de la pieza). */
export async function ejecutarCualidadesMarca(marcaId: number, deLaPieza: number[]) {
  const [m] = await db.select({ id: marcas.id, nombre: marcas.nombre, fuentes: marcas.fuentes, cualidades: marcas.cualidades }).from(marcas).where(eq(marcas.id, marcaId))
  const antes = limpiarCualidades(m?.cualidades)
  if (!m || antes?.estado !== 'buscando') return
  let costo = 0
  try {
    const config = await leerConfig()
    if (!m.fuentes || limpiarFuentesMarca(m.fuentes)?.estado === 'error') costo += await buscarFuentesMarca(marcaId)
    const [mf] = await db.select({ fuentes: marcas.fuentes }).from(marcas).where(eq(marcas.id, marcaId))
    const fuentes = limpiarFuentesMarca(mf?.fuentes)
    const lista = await db.select({ id: productos.id, nombre: productos.nombreErp, propia: productos.imagenPropiaArchivo, erp: productos.imagenArchivo })
      .from(productos).where(and(eq(productos.marcaId, marcaId), eq(productos.dadoDeBaja, false))).orderBy(sql`${productos.stockTotal} desc nulls last`, productos.id).limit(200)
    const muestra = muestraMarca(deLaPieza, lista.map((x) => ({ ...x, foto: !!(x.propia || x.erp) })))
    const fotos: string[] = []
    for (const x of muestra.fotos) { const f = await fotoEnvase([x.propia, x.erp]); if (f) fotos.push(f) }
    const oficiales = fuentes ? [fuentes.web, fuentes.instagram, fuentes.facebook].filter(Boolean) : []
    const texto = [
      `Marca en el sistema: «${m.nombre}»${fuentes?.nombreEnvase ? `; en el envase: «${fuentes.nombreEnvase}»` : ''}${fuentes?.fabricante ? `; fabricante: ${fuentes.fabricante}` : ''}.`,
      `Sus productos (${lista.length}${lista.length > muestra.nombres.length ? `; van los primeros ${muestra.nombres.length}` : ''}): ${muestra.nombres.map((x) => `«${x.nombre}»`).join(', ') || '(sin productos)'}.`,
      oficiales.length ? `Fuentes oficiales de la marca${fuentes?.confirmadas ? ' (confirmadas por el dueño)' : ' (encontradas antes, sin confirmar)'}: ${oficiales.join(' · ')}.` : '',
      fotos.length ? `Las ${fotos.length === 1 ? 'imagen es la foto del envase' : `${fotos.length} imágenes son fotos de envases`} de ${fotos.length === 1 ? 'uno de esos productos' : 'distintos productos de la lista'}.` : 'No hay fotos de envases.',
    ].filter(Boolean).join('\n')
    const r = await investigarConClaude({
      tipo: 'cualidadesMarca', modelo: MODELO, system: sistemaCualidadesMarca(config.ia.prohibidas), busquedas: 3, lecturas: oficiales.length ? 1 : 0, maxTokens: 6000,
      contenido: [...fotos.map(imagen), { type: 'text', text: texto }],
      herramienta: { nombre: 'guardar_cualidades', descripcion: 'Guarda los sellos y usos de toda la línea, con sus fuentes.', esquema: ESQUEMA_CUALIDADES_MARCA },
    })
    costo += r.costo
    const limpio = limpiarRespuestaIA(r.json, { urlsVistas: r.urls, conFoto: fotos.length > 0, fotos: fotos.length, prohibidas: config.ia.prohibidas })
    // Lo escrito a mano mientras buscaba también queda
    const [ahora] = await db.select({ cualidades: marcas.cualidades }).from(marcas).where(eq(marcas.id, marcaId))
    const items = unirCualidades(limpio.items, (limpiarCualidades(ahora?.cualidades)?.items ?? antes.items).filter((c) => c.mano))
    await guardarMarca(marcaId, { estado: 'listo', pedidoEn: antes.pedidoEn, buscadoEn: new Date().toISOString(), items, descartadas: limpio.descartadas, costo })
  } catch (e) {
    const error = e instanceof ErrorIA ? e.message : 'No se pudo buscar. Probá de nuevo en un rato.'
    if (!(e instanceof ErrorIA)) console.error('[cualidades] marca', e)
    await guardarMarca(marcaId, { ...antes, estado: 'error', error, costo })
  }
}

/** «Buscar cualidades de {marca}»: una vez (o de nuevo, con «Buscar de nuevo»). Lo escrito a mano se ve mientras busca. */
export async function pedirCualidadesMarca(marcaId: number, deLaPieza: number[], deNuevo = false): Promise<{ ok: true } | { error: string }> {
  const ia = disponibilidad(await estadoIA(), '')
  if (!ia.disponible) return { error: ia.motivo ?? 'La IA no está disponible.' }
  const [m] = await db.select({ cualidades: marcas.cualidades }).from(marcas).where(eq(marcas.id, marcaId))
  if (!m) return { error: 'Esa marca ya no existe.' }
  const c = limpiarCualidades(m.cualidades)
  if (c?.estado === 'buscando' && !colgada(c.pedidoEn)) return { ok: true }
  if (!deNuevo && c?.estado === 'listo' && c.buscadoEn) return { error: 'Esta marca ya tiene sus cualidades buscadas. Para buscar otra vez, usá «Buscar de nuevo».' }
  await guardarMarca(marcaId, { estado: 'buscando', pedidoEn: new Date().toISOString(), buscadoEn: c?.buscadoEn ?? null, items: c?.items ?? [], descartadas: c?.descartadas ?? 0, costo: 0 })
  await (await cola()).send(COLA_IA, { cualidadesMarca: { marca: marcaId, productos: deLaPieza.slice(0, 30) } })
  return { ok: true }
}

/** Una cualidad de la marca escrita a mano por Lucas (vale para todos sus productos, como las encontradas). */
export async function sumarAManoMarca(marcaId: number, texto: unknown, tipo: 'sello' | 'uso'): Promise<{ ok: true } | { error: string }> {
  const [m] = await db.select({ cualidades: marcas.cualidades }).from(marcas).where(eq(marcas.id, marcaId))
  if (!m) return { error: 'Esa marca ya no existe.' }
  const c = limpiarCualidades(m.cualidades) ?? { estado: 'listo' as const, pedidoEn: new Date().toISOString(), buscadoEn: null, items: [], descartadas: 0, costo: 0 }
  const nueva: Cualidad = { texto: String(texto ?? ''), tipo, fuentes: [], mano: true }
  const limpias = limpiarCualidades({ ...c, items: unirCualidades(c.items, [nueva]) })
  if (!limpias || limpias.items.length === c.items.length) return { error: tipo === 'sello' ? 'Escribí un sello corto (hasta 26 letras), sin promesas de salud, que no esté ya.' : 'Escribí un uso corto (hasta 50 letras), sin promesas de salud, que no esté ya.' }
  await guardarMarca(marcaId, limpias)
  return { ok: true }
}
