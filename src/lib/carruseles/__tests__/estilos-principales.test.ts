// Estilos principales (04/12/2026): NutriOfertas como Hojas, Recetas como Lanzamiento y los flyers de Promos como Hojas.
// Cada diseño nuevo lleva una «forma» que no se cambia desde la pantalla; los originales viejos quedan ocultos.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { datosIniciales, ESTILOS, placasDe, type DatosNutriofertas, type DatosRecetas } from '../tipos'
import { htmlPlaca, type ContextoPlaca, type ProductoPieza } from '../plantillas'
import { envolverHistoria } from '../historia'
import { defDe, formaDe, limpiarAjustes, temaDe } from '@/lib/disenos/reglas'
import { ALTO, claveCabeza, paginar } from '@/lib/promos/calculo'
import { dosRenglones, htmlFlyer, type DatosFlyer } from '@/lib/promos/flyer'
import { htmlVideo, type OpcionesVideo } from '@/lib/video/escenas'

const contacto = { web: 'tiendaonline.saboryaroma.com', whatsapp: '370 462-1563', instagram: '@saboryaroma__' }
const prod = (id: number, nombre: string, granel = false): ProductoPieza => ({ id, nombre, marca: 'MARCA', foto: `/media/${id}.webp`, granel, categoria: 'Frutos Secos y Semillas', presentaciones: granel ? [{ tamano: '1 kg', kg: 1 }] : [], frase: null })
const productos = new Map([1, 2, 3, 4].map((i) => [i, prod(i, `Producto ${i} 200 g`, i === 4)]))
const ctx = (estilo: ContextoPlaca['estilo'], datos: ContextoPlaca['datos'], n: number, tema = temaDe(estilo === 'recetas' ? 'recetas' : 'nutriofertas')): ContextoPlaca => ({
  estilo, datos, placa: placasDe(estilo, datos)[n], indice: n, productos, semilla: 3, contacto, qr: 'data:image/svg+xml,qr', tema,
  precio: (x) => ({ texto: '$ 1.000', unidad: 'c/u', antes: x.descuento ? '$ 1.250' : null }),
})

describe('forma de los diseños', () => {
  it('cada base tiene sus formas; una forma desconocida no se guarda', () => {
    expect(limpiarAjustes('nutriofertas', { forma: 'hojas' }).forma).toBe('hojas')
    expect(limpiarAjustes('recetas', { forma: 'papel' }).forma).toBe('papel')
    expect(limpiarAjustes('promo', { forma: 'hojas' }).forma).toBe('hojas')
    expect(limpiarAjustes('recetas', { forma: 'hojas' }).forma).toBeUndefined()
    expect(limpiarAjustes('lanzamiento', { forma: 'hojas' }).forma).toBeUndefined()
    expect(formaDe(temaDe('nutriofertas'))).toBeNull()
  })
  it('la forma trae sus valores de entrada: fondo, letra, adornos y textos', () => {
    const n = defDe('nutriofertas', null, 'hojas')
    expect(n.grupoFondo).toBe('hojas')
    expect(n.letra).toBe('barlow')
    expect(n.adornos.map((a) => a.clave)).toEqual(expect.arrayContaining(['hojas', 'sello']))
    const t = temaDe('nutriofertas', { forma: 'hojas' })
    expect(t.texto('kicker')).toBe('NutriOferta')
    expect(t.fondo[0]).toBe('#FCE6CB')
    expect(defDe('recetas', null, 'papel').grupoFondo).toBe('papel')
    expect(temaDe('promo', { forma: 'hojas' }).fondo[0]).toBe('#DBE8C9')
    // Sin forma, la base de siempre
    expect(defDe('nutriofertas').grupoFondo).not.toBe('hojas')
  })
})

describe('plantillas con la forma nueva', () => {
  const nutri = datosIniciales('nutriofertas', [1, 2, 3]) as DatosNutriofertas
  nutri.productos[0].descuento = 25
  const temaNutri = temaDe('nutriofertas', { forma: 'hojas' })
  it('NutriOfertas hojas: sello del descuento, «NutriOferta» y precio con «antes»', () => {
    const portada = htmlPlaca(ctx('nutriofertas', nutri, 0, temaNutri))
    expect(portada).toContain('hasta')
    expect(portada).toContain('25')
    const uno = htmlPlaca(ctx('nutriofertas', nutri, 1, temaNutri))
    expect(uno).toContain('NutriOferta')
    expect(uno).toContain('$ 1.250')
    expect(uno).toContain('-25')
    expect(uno).not.toContain('pincel')
    // El cierre lleva siempre tienda, WhatsApp e Instagram
    const cierre = htmlPlaca(ctx('nutriofertas', nutri, placasDe('nutriofertas', nutri).length - 1, temaNutri))
    for (const x of Object.values(contacto)) expect(cierre).toContain(x)
  })
  it('sin forma, NutriOfertas sigue con su plato y sus ondas (los diseños viejos no cambian)', () => {
    expect(htmlPlaca(ctx('nutriofertas', nutri, 1))).toContain('pincel')
  })
  it('Recetas papel: papel, ramita, cintas con la cantidad y pasos numerados', () => {
    const r = datosIniciales('recetas', [1, 2, 4]) as DatosRecetas
    r.ingredientes.items[0].cantidad = '1 taza'
    r.preparacion.pasos = ['Mezclá todo', 'Serví']
    const tema = temaDe('recetas', { forma: 'papel' })
    const placas = placasDe('recetas', r)
    const html = placas.map((_, i) => htmlPlaca(ctx('recetas', r, i, tema)))
    expect(html[0]).toContain('/piezas/papel.svg')
    expect(html[0]).toContain('/piezas/deco-lanzamiento.svg')
    expect(html[placas.findIndex((p) => p.clave === 'ingredientes')]).toContain('1 taza')
    expect(html[placas.findIndex((p) => p.clave === 'preparacion')]).toContain('En 2 pasos')
    for (const x of Object.values(contacto)) expect(html[html.length - 1]).toContain(x)
  })
  it('las historias toman el fondo de la forma', () => {
    const placa = '<html><head><meta name="pieza-tamano" content="1080x1350"></head><body><div class="placa"></div></body></html>'
    expect(envolverHistoria(placa, 'nutriofertas', contacto, temaNutri)).toContain('#FCE6CB')
    expect(envolverHistoria(placa, 'recetas', contacto, temaDe('recetas', { forma: 'papel' }))).toContain('papel.svg')
    expect(envolverHistoria(placa, 'nutriofertas', contacto, temaDe('nutriofertas'))).toContain('#FFF1DC')
  })
})

describe('flyer de promos con la forma hojas', () => {
  it('cabeza propia: más alta, y la paginación la tiene en cuenta', () => {
    expect(claveCabeza('1', 'hojas')).toBe('h1')
    expect(claveCabeza('2', 'hojas')).toBe('h2')
    expect(claveCabeza('2', null)).toBe('2')
    expect(ALTO.cabeza.h1).toBeGreaterThan(ALTO.cabeza['1'])
    const filas = Array.from({ length: 6 }, () => ({ tipo: 'producto' as const, productos: [{ id: 1 }] as never }))
    expect(paginar(filas, 'feed', 'h1').flat()).toHaveLength(6)
  })
  it('título en dos renglones parejos («/» manda)', () => {
    expect(dosRenglones('Ofertas de la semana')).toEqual(['Ofertas de', 'la semana'])
    expect(dosRenglones('Ofertas / de la semana')).toEqual(['Ofertas', 'de la semana'])
    expect(dosRenglones('PROMOCIONES')).toEqual(['PROMOCIONES'])
  })
  const base = (diseno: '1' | '2', tema = temaDe('promo', { forma: 'hojas' })): DatosFlyer => ({
    titulo: 'Ofertas de la semana', vigencia: 'DEL 04/12 AL 15/12', diseno, formato: 'feed', pagina: 1, paginas: 1, contacto, tema,
    bloques: [{ tipo: 'producto', nombre: 'Tostadas', tam: '200 g', oferta: 'PROMO', item: { nombre: 'Tostadas', tam: '200 g', foto: null, precio: '3 × $ 5.000', unidad: '', antes: null } }],
  })
  it('las dos variantes con su cabeza, pastilla de precio y el contacto en el pie', () => {
    const uno = htmlFlyer(base('1'))
    expect(uno).toContain('class="d1 hojas"')
    expect(uno).toContain('vigencia-h1')
    expect(uno).toContain('3 × $ 5.000')
    expect(uno).toContain('class="pastilla"')
    const dos = htmlFlyer(base('2'))
    expect(dos).toContain('class="cartel"')
    expect(dos).toContain('del 04/12 al 15/12')
    for (const h of [uno, dos]) for (const x of Object.values(contacto)) expect(h).toContain(x)
  })
  it('sin forma, el flyer de siempre', () => {
    const h = htmlFlyer(base('1', temaDe('promo')))
    expect(h).not.toContain('hojas')
    expect(h).toContain('class="cinta"')
  })
})

describe('videos con la forma nueva', () => {
  const o: OpcionesVideo = {
    tema: 'nutriofertas', ancho: 1080, alto: 1920, maximo: 15, ritmo: 'suave', variante: 'auto', semilla: 1, contacto, qr: 'data:,qr', vista: false,
    escenas: [{ tipo: 'portada', titulo: ['Nutri', 'ofertas'] }, { tipo: 'producto', etiqueta: 'NutriOferta', nombre: ['Maní'], linea: null, precio: { texto: '$ 1.000', unidad: 'c/u', antes: null }, frase: null, foto: '/media/1.webp' }, { tipo: 'cierre', titulo: ['Chau'], bajada: null }],
  }
  it('NutriOfertas y Promos hojas: ramas, sin olas ni cinta', () => {
    const n = htmlVideo({ ...o, diseno: temaDe('nutriofertas', { forma: 'hojas' }) }).html
    expect(n).toContain('<body class="hojas">')
    expect(n).not.toContain('class="olas"')
    const p = htmlVideo({ ...o, tema: 'promo', diseno: temaDe('promo', { forma: 'hojas' }) }).html
    expect(p).toContain('<body class="hojas">')
    expect(p).not.toContain('class="banda')
    expect(htmlVideo({ ...o, tema: 'promo' }).html).toContain('class="banda')
  })
  it('Recetas papel se ve como Lanzamiento (ramita que sigue)', () => {
    const r = htmlVideo({ ...o, tema: 'recetas', diseno: temaDe('recetas', { forma: 'papel' }) }).html
    expect(r).toContain('deco-lanzamiento.svg')
    expect(htmlVideo({ ...o, tema: 'recetas' }).html).not.toContain('deco-lanzamiento.svg')
  })
})

describe('orden y migración', () => {
  it('Hojas y Lanzamiento van primero y son los principales', () => {
    expect(Object.keys(ESTILOS).slice(0, 2)).toEqual(['hojas', 'lanzamiento'])
    expect(ESTILOS.hojas.principal && ESTILOS.lanzamiento.principal).toBe(true)
    expect(ESTILOS.nutriofertas.principal).toBeFalsy()
  })
  it('la migración crea los 4 originales con su forma y oculta los viejos sin borrarlos', () => {
    const sql = readFileSync(path.join(__dirname, '../../../../drizzle/0021_estilos_principales.sql'), 'utf8')
    for (const n of ['NutriOfertas hojas', 'Recetas lanzamiento', 'Promo hojas 1', 'Promo hojas 2']) expect(sql).toContain(n)
    expect(sql).toContain('{"forma":"hojas"}')
    expect(sql).toContain('{"forma":"papel"}')
    expect(sql).not.toMatch(/delete\s+from/i)
  })
})
