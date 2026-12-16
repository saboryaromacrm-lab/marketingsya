import { describe, expect, it } from 'vitest'
import {
  colocadoNuevo, copiarAOtros, esDeUnColor, htmlColocados, insertarAdornos, limpiarColocados, limpiarSvg, lugarDePlaca, nombreDeArchivo,
  type Colocado,
} from '../adornos-reglas'
import { aplicarTema, describirCambios, limpiarAjustes, temaDe } from '../reglas'
import { aplicarRetoque } from '../retoque-reglas'
import { analizar, type Medicion } from '@/lib/piezas/desbordes'

const rama = { id: 1, nombre: 'Rama de hojas', src: '/piezas/adornos/rama-hojas.svg', prop: 2, pintable: true }
const puesto = (p: Partial<Colocado> = {}): Colocado => ({ ...colocadoNuevo(rama), ...p })

describe('adornos puestos en un diseño', () => {
  it('se limpian: solo lugares de la base, imágenes nuestras, números dentro de los límites y hasta 4', () => {
    const c = limpiarColocados('nutriofertas', {
      portada: [puesto({ x: 3, giro: 900, opacidad: 0, ancho: 99999 }), { ...puesto(), src: 'https://malo.com/x.png' }, { ...puesto(), src: '/media/adornos/../../etc/passwd.png' }],
      producto: Array.from({ length: 6 }, () => puesto()),
      inventado: [puesto()],
      cierre: 'nada',
    })
    expect(Object.keys(c)).toEqual(['portada', 'producto'])
    expect(c.portada).toHaveLength(1)
    expect(c.portada[0]).toMatchObject({ x: 1.25, giro: 180, opacidad: 0.1, ancho: 1620 })
    expect(c.producto).toHaveLength(4)
    // Uno que no se pinta, siempre con su color
    expect(limpiarColocados('promo', { feed: [{ ...puesto({ color: 'naranja' }), pintable: false, src: '/media/adornos/a1b2.webp' }] }).feed[0].color).toBe('original')
  })

  it('el lugar de cada placa: los productos juntos; en Destacados, «uno» o «trio»', () => {
    expect(lugarDePlaca('nutriofertas', 'producto-3')).toBe('producto')
    expect(lugarDePlaca('hojas', 'producto-1', 'trio')).toBe('trio')
    expect(lugarDePlaca('recetas', 'porQue')).toBe('porQue')
  })

  it('se dibujan como cajas: pintados con máscara (el destacado elegido) o con su imagen', () => {
    const html = htmlColocados([puesto({ color: 'destacado', capa: 'adelante', giro: -12 }), { ...puesto(), pintable: false, color: 'original', src: '/media/adornos/x.webp' }], (c) => (c === 'destacado' ? '#137a52' : null), 'portada')
    expect(html).toContain('data-adorno="portada:0" data-capa="adelante"')
    expect(html).toContain('background: #137a52; -webkit-mask: url(\'/piezas/adornos/rama-hojas.svg\')')
    expect(html).toContain('rotate(-12deg)')
    expect(html).toContain("background: url('/media/adornos/x.webp') center / 100% 100% no-repeat")
    expect(html).not.toContain('<img')
  })

  it('van adentro de la placa (antes del script) o, en el flyer, en el cuerpo', () => {
    const placa = '<body><div class="placa"><div>hola</div></div><script>(async () => {})()</script></body>'
    expect(insertarAdornos(placa, '<i></i>')).toBe('<body><div class="placa"><div>hola</div><i></i></div><script>(async () => {})()</script></body>')
    const flyer = '<body class="d1"><div>cabeza</div><script>(async () => {})()</script></body>'
    expect(insertarAdornos(flyer, '<i></i>')).toBe('<body class="d1"><div>cabeza</div><i></i><script>(async () => {})()</script></body>')
    expect(insertarAdornos(placa, '')).toBe(placa)
  })

  it('el color va después del cambio de colores: un naranja fijo no se vuelve verde', () => {
    const a = limpiarAjustes('nutriofertas', { destacado: 'verde', principal: 'naranja', colocados: { portada: [puesto({ color: 'naranja' }), puesto({ color: 'destacado' })] } })
    const html = aplicarTema('<html><head></head><body><div class="placa" style="color: #ff8f00"></div><script>(async () => {})()</script></body></html>', temaDe('nutriofertas', a), 'portada')
    expect(html).toContain('color: #137a52') // el de la plantilla sí cambia
    expect(html).toContain('background: #ff8f00; -webkit-mask') // el adorno naranja queda naranja
    expect(html).toContain('background: #137a52; -webkit-mask') // «como el destacado» sigue al elegido
    // Sin lugar (videos), sin adornos
    expect(aplicarTema('<div class="placa"></div><script>(async () => {})()</script>', temaDe('nutriofertas', a))).not.toContain('data-adorno')
  })

  it('copiar a las otras placas respeta el tope de 4', () => {
    const llenos = Array.from({ length: 4 }, () => puesto())
    const r = copiarAOtros('nutriofertas', { portada: [puesto()], cierre: llenos }, 'portada', puesto({ x: 0.1 }))
    expect(r.copiados).toBe(2) // placas de producto y la imagen sola
    expect(r.llenos).toBe(1)
    expect(r.colocados.producto?.[0].x).toBe(0.1)
    expect(r.colocados.una?.[0].x).toBe(0.1)
    expect(r.colocados.cierre).toHaveLength(4)
  })

  it('las versiones dicen dónde cambiaron y el retoque con IA no los mueve', () => {
    const antes = limpiarAjustes('recetas', {})
    const despues = limpiarAjustes('recetas', { colocados: { portada: [puesto()] } })
    expect(describirCambios('recetas', antes, despues)).toBe('adornos (portada)')
    // Los diseños de antes (sin adornos) quedan iguales
    expect('colocados' in antes).toBe(false)
    const r = aplicarRetoque('recetas', despues, { letra: 'barlow', colocados: {} } as never)
    expect(r.ajustes.colocados).toEqual(despues.colocados)
  })
})

describe('al subir un adorno', () => {
  it('de un solo color (con transparencia) se puede pintar; varios colores o sin transparencia, no', () => {
    const px = (colores: number[][]) => Uint8Array.from(colores.flat())
    const transparente = [0, 0, 0, 0]
    expect(esDeUnColor(px([[19, 122, 82, 255], [20, 120, 80, 200], transparente, transparente]))).toBe(true)
    expect(esDeUnColor(px([[19, 122, 82, 255], [255, 143, 0, 255], transparente, transparente]))).toBe(false)
    expect(esDeUnColor(px(Array.from({ length: 40 }, () => [19, 122, 82, 255])))).toBe(false)
    expect(esDeUnColor(px([transparente]))).toBe(false)
  })
  it('el SVG pierde scripts, eventos y enlaces de afuera (los internos quedan)', () => {
    const s = limpiarSvg(`<!DOCTYPE svg [<!ENTITY x SYSTEM "file:///etc/passwd">]><svg onload="alert(1)"><script>alert(1)</script>
      <image href="https://malo.com/a.png"/><image href="data:image/png;base64,AAA"/><use xlink:href="#hoja"/><foreignObject><div/></foreignObject>
      <path style="fill: url(https://malo.com/p)" d="M0 0"/><path fill="url(#grad)"/></svg>`)
    expect(s).not.toMatch(/ENTITY|onload|script|malo\.com|foreignObject/)
    expect(s).toContain('xlink:href="#hoja"')
    expect(s).toContain('data:image/png;base64,AAA')
    expect(s).toContain('url(#grad)')
  })
  it('el nombre sale del archivo', () => {
    expect(nombreDeArchivo('hoja-de-olivo_2.png')).toBe('Hoja de olivo 2')
    expect(nombreDeArchivo('.png')).toBe('Adorno')
  })
})

describe('prueba de desbordes con adornos', () => {
  const m = (capa: 'detras' | 'adelante', x: number): Medicion => ({
    ancho: 1080, alto: 1350, textos: [], todo: '',
    fotos: [{ caja: { x: 100, y: 100, w: 500, h: 500 }, producto: { x: 200, y: 200, w: 300, h: 300 }, rota: false, esProducto: true }],
    adornos: [{ caja: { x, y: 200, w: 300, h: 300 }, capa }],
  })
  it('avisa si uno puesto adelante tapa más de un cuarto del producto', () => {
    expect(analizar(m('adelante', 300)).map((p) => p.tipo)).toEqual(['adorno-tapa'])
    expect(analizar(m('detras', 300))).toEqual([])
    expect(analizar(m('adelante', 460))).toEqual([]) // tapa menos de un cuarto
  })
})
