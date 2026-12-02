import { describe, expect, it } from 'vitest'
import {
  colorearConMarca, coloresPermitidos, limpiarCss, limpiarDeclaraciones, limpiarPlaca, limpiarPlantilla, llenarPlaca, type ContenidoIA,
} from '../plantilla-ia'
import { aplicarNuevo, esquemaNuevo, medidaCaptura } from '../captura-reglas'
import { aplicarRetoque, describirPerillas, esquemaRetoque } from '../retoque-reglas'
import { describirCambios, limpiarAjustes, temaDe } from '../reglas'
import { PLANTILLA_EJEMPLO } from './plantilla-ejemplo'

const contenido = (p: Partial<ContenidoIA> = {}): ContenidoIA => ({
  textos: {}, fotos: [], precios: [], nombres: [], qr: '<img class="qr-ia">', pie: '<div class="pie-ia"></div>', pieBlanco: '', web: 'tienda.com',
  whatsapp: '370 462-1563', instagram: '@saboryaroma__', textoFijo: (k) => `fijo-${k}`, ...p,
})

describe('limpiar lo que escribe la IA', () => {
  it('saca scripts, eventos, enlaces, imágenes y lo que no es de la lista', () => {
    const malo = `<script>alert(1)</script><img src=x onerror=alert(1)><a href="javascript:alert(1)">{{titulo1}}</a>
      <div onclick="alert(1)" style="background: url(javascript:alert(1)); color: red">{{titulo2}}</div>
      <svg><foreignObject><div>hola</div></foreignObject><script>x()</script><circle cx="5" cy="5" r="4" fill="#123456" onload="x()"/></svg>
      <iframe src="https://malo.com"></iframe><style>body{display:none}</style><object data="x"></object>`
    const r = limpiarPlaca('portada', malo)
    expect(r.html).not.toMatch(/script|onerror|onclick|onload|javascript|iframe|<img|<a |foreignObject|<style|object|alert/i)
    expect(r.html).toContain('{{titulo1}}')
    expect(r.html).toContain('<circle')
    // El color del círculo se lleva a uno de la marca
    expect(r.html).not.toContain('#123456')
  })

  it('no deja texto propio (ni el de la captura): solo los lugares {{…}}', () => {
    const r = limpiarPlaca('uno', '<div>Café Martínez 2x1 {{nombre}}</div><div>¿Querés? {{precio}}</div><div>{{foto}}</div>')
    expect(r.html).not.toMatch(/Caf|Mart|2x1|Quer/)
    expect(r.html).toContain('{{nombre}}')
    expect(r.faltan).toEqual([])
  })

  it('los lugares que no son de esa placa se sacan, y avisa los que faltan', () => {
    const r = limpiarPlaca('portada', '<div>{{titulo1}}</div><div>{{precio}}</div><div>{{inventado}}</div>')
    expect(r.html).not.toContain('{{precio}}')
    expect(r.html).not.toContain('{{inventado}}')
    expect(limpiarPlaca('uno', '<div>{{foto}}</div>').faltan).toEqual(['nombre', 'precio'])
    expect(limpiarPlaca('cierre', '<div>{{qr}}</div>').faltan).toEqual(['web', 'whatsapp'])
  })

  it('a cada caja con texto le agrega el ajuste, y en las placas con foto que no tape el producto', () => {
    const r = limpiarPlaca('uno', '<div style="width: 900px">{{frase1}}</div><div class="n">{{nombre}}</div><div>{{foto}}</div><div>{{precio}}</div>')
    expect(r.html).toMatch(/<div style="width: 900px" data-ajustar="44" class="una" data-evitar="#foto-0" data-evitar-min="40">\{\{frase1\}\}/)
    expect(r.html).toMatch(/<div class="n" data-ajustar="24" data-lineas="2" data-evitar="#foto-0" data-evitar-min="22">\{\{nombre\}\}/)
  })

  it('CSS: sin @reglas, imágenes de afuera ni posiciones fijas; letras y colores nuestros', () => {
    const css = limpiarCss(`@import url(https://malo.com/x.css); @font-face { font-family: X; src: url(https://malo.com/f.woff2) }
      .a { color: red; position: fixed; font-family: Arial, Helvetica; background: url(https://malo.com/a.png) }
      .b { background: url('/piezas/papel.svg'); font-size: 120px } </style><script>alert(1)</script> .c { color: #00f }
      @media (max-width: 10px) { .d { color: blue } }`)
    expect(css).not.toMatch(/import|font-face|malo|script|alert|media|fixed|Arial/i)
    expect(css).toContain('position: absolute')
    expect(css).toContain('Nunito, sans-serif')
    expect(css).toContain("url('/piezas/papel.svg')")
    expect(css).toContain('calc(120px * var(--et, 1))')
    expect(css).not.toContain('.a { color: red')
  })

  it('los colores van al más parecido de la marca, con su transparencia', () => {
    const permitidos = coloresPermitidos()
    for (const c of ['#ff0000', 'rgb(10, 200, 30)', 'hsl(200, 80%, 40%)', 'navy', '#abc']) {
      const x = colorearConMarca(c)
      expect(permitidos).toContain(x)
    }
    expect(colorearConMarca('rgba(11, 59, 46, 0.16)')).toBe('rgba(11, 59, 46, 0.16)')
    expect(colorearConMarca('#0b3b2e80')).toBe('rgba(11, 59, 46, 0.5)')
    expect(limpiarDeclaraciones('color: #0B3B2E; --otra: 1; --precio: 60px; behavior: url(x)')).toBe('color: #0b3b2e; --precio: 60px')
  })

  it('limpiar dos veces da lo mismo (lo guardado se vuelve a limpiar al leerlo)', () => {
    const una = limpiarPlantilla(PLANTILLA_EJEMPLO).plantilla
    expect(limpiarPlantilla(una).plantilla).toEqual(una)
  })

  it('la plantilla de ejemplo pasa entera y con sus textos fijos', () => {
    const r = limpiarPlantilla(PLANTILLA_EJEMPLO)
    expect(r.problemas).toEqual([])
    expect(r.plantilla?.textos.map((t) => t.clave)).toEqual(['sello'])
    expect(r.plantilla?.placas.trio).toContain('{{#productos}}')
    // Sin el precio en «uno» no se acepta
    const sinPrecio = limpiarPlantilla({ ...PLANTILLA_EJEMPLO, placas: { ...PLANTILLA_EJEMPLO.placas, uno: '<div>{{foto}}</div><div>{{nombre}}</div>' } })
    expect(sinPrecio.plantilla).toBeNull()
    expect(sinPrecio.problemas.join()).toMatch(/Un producto: faltan \{\{precio\}\}/)
    // Un texto fijo sin definir se avisa (no frena)
    const sinTexto = limpiarPlantilla({ ...PLANTILLA_EJEMPLO, textos: [] })
    expect(sinTexto.plantilla).not.toBeNull()
    expect(sinTexto.problemas.join()).toMatch(/«sello» no está definido/)
  })
})

describe('llenar los lugares', () => {
  it('el trío repite su bloque por producto; los textos se escapan', () => {
    const { plantilla } = limpiarPlantilla(PLANTILLA_EJEMPLO)
    const html = llenarPlaca(plantilla!.placas.trio, contenido({
      textos: { titulo1: 'Pasta de maní', titulo2: 'para cada gusto', linea: 'Marca · 500 g' },
      nombres: ['Con coco', '<b>Clásica</b>', 'Crocante'], fotos: ['<img id="foto-0">', '<img id="foto-1">', '<img id="foto-2">'], precios: ['P0', 'P1', 'P2'],
    }))
    expect(html.match(/class="prod3"/g)).toHaveLength(3)
    expect(html).toContain('&lt;b&gt;Clásica&lt;/b&gt;')
    expect(html).toContain('<img id="foto-2">')
    expect(html).toMatch(/P0[\s\S]*P1[\s\S]*P2/)
    expect(html).not.toMatch(/\{\{/)
  })
  it('el cierre lleva QR, tienda, WhatsApp, Instagram y logo', () => {
    const { plantilla } = limpiarPlantilla(PLANTILLA_EJEMPLO)
    const html = llenarPlaca(plantilla!.placas.cierre, contenido({ textos: { titulo1: 'Pedí', titulo2: 'por WhatsApp', bajada: '' } }))
    expect(html).toContain('qr-ia')
    expect(html).toContain('tienda.com')
    expect(html).toContain('WhatsApp 370 462-1563')
    expect(html).toContain('/marca/circular-verde.svg')
  })
})

describe('diseño nuevo desde una captura', () => {
  it('la captura se achica a ~1,15 megapíxeles, nunca se agranda', () => {
    expect(medidaCaptura(1080, 1350)).toEqual({ ancho: 959, alto: 1199 })
    expect(medidaCaptura(800, 600)).toEqual({ ancho: 800, alto: 600 })
    expect(medidaCaptura(1170, 2532).alto).toBeLessThanOrEqual(1568)
  })
  it('el esquema pide nombre, letra, fondo, css, las 4 placas y los textos', () => {
    const e = esquemaNuevo() as { required: string[]; properties: { placas: { required: string[] }; letra: { enum: string[] } } }
    expect(e.required.join()).toBe('nombre,explicacion,letra,mayusculas,fondo,css,placas,textos')
    expect(e.properties.placas.required).toEqual(['portada', 'uno', 'trio', 'cierre'])
    expect(e.properties.letra.enum).toContain('barlow')
  })
  it('lo que devuelve la IA se vuelve un diseño de Destacados con su distribución', () => {
    const r = aplicarNuevo(PLANTILLA_EJEMPLO)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.diseno.nombre).toBe('Pregunta en cinta')
    expect(r.diseno.ajustes.letra).toBe('fraunces')
    expect(r.diseno.ajustes.textos.sello).toBe('Elegidos')
    // Pasa por limpiarAjustes sin perder nada
    const a = limpiarAjustes('hojas', JSON.parse(JSON.stringify(r.diseno.ajustes)))
    expect(a.plantilla).toEqual(r.diseno.ajustes.plantilla)
    expect(temaDe('hojas', a).texto('sello')).toBe('Elegidos')
    const mal = aplicarNuevo({ ...PLANTILLA_EJEMPLO, placas: { ...PLANTILLA_EJEMPLO.placas, cierre: '<div>{{qr}}</div>' } })
    expect(mal.ok).toBe(false)
  })
})

describe('retoques de un diseño de la IA', () => {
  const r = aplicarNuevo(PLANTILLA_EJEMPLO)
  const a = r.ok ? r.diseno.ajustes : limpiarAjustes('hojas', {})
  it('la IA ve la distribución y puede devolverla cambiada (sin fondo ni adornos de la base)', () => {
    expect(describirPerillas('hojas', a)).toContain('plantilla: este diseño lo armó la IA')
    const e = esquemaRetoque('hojas', a) as { properties: Record<string, unknown>; required: string[] }
    expect(e.required).toContain('plantilla')
    expect(e.properties.fondo).toBeUndefined()
    expect(e.properties.adornos).toBeUndefined()
  })
  it('una distribución nueva que sirve se aplica; una incompleta deja la de antes y avisa', () => {
    const nueva = { ...PLANTILLA_EJEMPLO, fondo: '#F6EFDF' }
    const ok = aplicarRetoque('hojas', a, { plantilla: nueva, explicacion: 'Fondo crema liso.' })
    expect(ok.ajustes.plantilla?.fondo).toBe('#f6efdf')
    expect(ok.cambios).toContain('distribución')
    const mal = aplicarRetoque('hojas', a, { plantilla: { ...nueva, placas: { ...nueva.placas, uno: '<div>{{foto}}</div>' } } })
    expect(mal.ajustes.plantilla).toEqual(a.plantilla)
    expect(mal.noSePuede).toMatch(/quedó la de antes/)
    expect(describirCambios('hojas', a, aplicarRetoque('hojas', a, { plantilla: null }).ajustes)).toBe('sin cambios')
  })
})
