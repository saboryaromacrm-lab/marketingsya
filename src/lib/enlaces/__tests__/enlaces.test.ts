// Link directo a la oferta (05/12/2026): reglas, plantillas, historia, flyer, video y texto del posteo.
import { describe, expect, it } from 'vitest'
import { codigoVigente, conEnlace, enlaceNuevo, limpiarEnlace, reemplazarEnlace, rutaDestino, rutaProducto, textoEnlace, urlDestino } from '../reglas'
import { partirEnlace } from '@/lib/piezas/enlace'
import { matrizQR } from '@/lib/piezas/qr'
import { textoPosteo } from '@/lib/carruseles/textos'
import { envolverHistoria } from '@/lib/carruseles/historia'
import { htmlFlyer } from '@/lib/promos/flyer'
import { enlaceTienda } from '@/lib/pautas/reglas'
import { temaDe } from '@/lib/disenos/reglas'

const WEB = 'tiendaonline.saboryaroma.com'
const contacto = { web: WEB, whatsapp: '370 462-1563', instagram: '@saboryaroma__' }
const conCodigo = (ruta: string) => ({ ...enlaceNuevo('oferta', [25, 31], null), ruta, codigo: 'ab3k9x', codigoDe: ruta })

describe('a dónde lleva', () => {
  it('ofertas, producto (como la tienda arma la dirección) o la tienda', () => {
    expect(rutaDestino('oferta', [31, 25], null)).toBe('/tienda?ofertas=31,25')
    expect(enlaceNuevo('oferta', [31, 25, 25], null).ruta).toBe('/tienda?ofertas=25,31')
    expect(rutaProducto({ id: 123, nombre: 'MANÍ Pelado x 500 G' })).toBe('/producto/mani-pelado-x-500-g-123')
    expect(rutaDestino('producto', [], { id: 7, nombre: '¡Avena!' })).toBe('/producto/avena-7')
    expect(rutaDestino('tienda', [25], null)).toBe('/')
    expect(rutaDestino('oferta', [], null)).toBe('/')
  })
  it('la marca (catálogo de marca): la tienda con solo esa marca', () => {
    expect(rutaDestino('marca', [], null, 138)).toBe('/tienda?marca=138')
    expect(rutaDestino('marca', [], null, null)).toBe('/')
    const e = enlaceNuevo('marca', [], null, 138)
    expect(e.ruta).toBe('/tienda?marca=138')
    expect(limpiarEnlace(e)).toEqual(e)
    expect(limpiarEnlace({ ...e, marcaId: -3 })!.marcaId).toBeNull()
  })
  it('lo que viene de la base siempre queda dentro de lo permitido', () => {
    expect(limpiarEnlace(null)).toBeNull()
    const e = limpiarEnlace({ destino: 'x', ofertas: [3, 'a', -1, 3], ruta: '//afuera.com', codigo: 'NO VALE', productoId: 2.5 })!
    expect(e).toMatchObject({ destino: 'oferta', ofertas: [3], ruta: '/', codigo: null, productoId: null })
    expect(limpiarEnlace({ ofertas: Array.from({ length: 20 }, (_, i) => i + 1) })!.ofertas).toHaveLength(8)
  })
})

describe('el link que se ve', () => {
  it('el medible si es de la ruta de ahora; si no, el directo; la tienda sola no cambia nada', () => {
    const e = conCodigo('/tienda?ofertas=25,31')
    expect(textoEnlace(WEB, e)).toBe(`${WEB}/l/ab3k9x`)
    // Cambió a dónde lleva: el código viejo ya no sirve y va el directo hasta que el ERP dé otro
    const cambiado = { ...e, ruta: '/producto/mani-1', destino: 'producto' as const }
    expect(codigoVigente(cambiado)).toBeNull()
    expect(textoEnlace(WEB, cambiado)).toBe(`${WEB}/producto/mani-1`)
    expect(textoEnlace(WEB, enlaceNuevo('tienda', [25], null))).toBeNull()
    expect(conEnlace(contacto, null)).toBe(contacto)
    expect(conEnlace(contacto, e)).toMatchObject({ enlace: `${WEB}/l/ab3k9x`, enlaceDestino: 'oferta' })
    expect(partirEnlace(`${WEB}/l/ab3k9x`)).toEqual([WEB, '/l/ab3k9x'])
  })
  it('el QR entra (hasta 8 ofertas en el link directo)', () => {
    const largo = `https://${WEB}${rutaDestino('oferta', [1001, 1002, 1003, 1004, 1005, 1006, 1007, 1008], null)}`
    expect(() => matrizQR(largo)).not.toThrow()
  })
  it('las pautas suman sus marcas a la página de la oferta (sin pasar por el medible)', () => {
    expect(urlDestino(WEB, conCodigo('/tienda?ofertas=25'))).toBe(`https://${WEB}/tienda?ofertas=25`)
    expect(enlaceTienda(`${WEB}/tienda?ofertas=25`, 'NutriOfertas', true)).toBe(`https://${WEB}/tienda?ofertas=25&utm_source=meta&utm_medium=pauta&utm_campaign=nutriofertas`)
  })
})

describe('texto del posteo', () => {
  const con = { ...contacto, enlace: `${WEB}/l/ab3k9x` }
  it('suma «Comprala / Compralas acá» antes de la tienda', () => {
    const t = textoPosteo('nutriofertas', { titulo: '', productos: ['Maní', 'Avena'], contacto: con })
    expect(t).toContain(`👉 Compralas acá: https://${WEB}/l/ab3k9x\n🛒 ${WEB}`)
    expect(textoPosteo('hojas', { titulo: 'Destacado', productos: ['Maní'], contacto: con })).toContain('👉 Comprala acá:')
    expect(textoPosteo('promo', { titulo: 'PROMO', productos: [], contacto })).not.toContain('👉')
  })
  it('si Lucas escribió el texto, cambia el link viejo por el nuevo y nada más', () => {
    const t = `Hola\n👉 Compralas acá: https://${WEB}/l/ab3k9x\nchau`
    expect(reemplazarEnlace(t, `${WEB}/l/ab3k9x`, `${WEB}/l/zz99kk`)).toBe(`Hola\n👉 Compralas acá: https://${WEB}/l/zz99kk\nchau`)
    expect(reemplazarEnlace(t, `${WEB}/l/ab3k9x`, null)).toBe('Hola\nchau')
    expect(reemplazarEnlace('sin link', `${WEB}/l/ab3k9x`, 'x')).toBe('sin link')
    expect(reemplazarEnlace(null, 'a', 'b')).toBeNull()
  })
})

describe('las piezas', () => {
  const placa = '<html><head><meta name="pieza-tamano" content="1080x1350"></head><body><div class="placa"></div></body></html>'
  it('historia: «La oferta en …» abajo, o la tienda de siempre', () => {
    expect(envolverHistoria(placa, 'nutriofertas', { ...contacto, enlace: `${WEB}/l/ab3k9x` }, temaDe('nutriofertas'))).toContain(`La oferta en ${WEB}<b>/l/ab3k9x</b>`)
    expect(envolverHistoria(placa, 'nutriofertas', contacto, temaDe('nutriofertas'))).toContain('sin mínimo de compra')
  })
  it('flyer: el link en el pie (en el diseño 1, en dos renglones)', () => {
    const base = { titulo: 'Promo', vigencia: 'HOY', formato: 'feed' as const, pagina: 1, paginas: 1, tema: temaDe('promo'), bloques: [] }
    const uno = htmlFlyer({ ...base, diseno: '1', contacto: { ...contacto, enlace: `${WEB}/l/ab3k9x` } })
    expect(uno).toContain('class="pie pie-enlace"')
    expect(uno).toContain('<b>/l/ab3k9x</b>')
    expect(htmlFlyer({ ...base, diseno: '2', contacto: { ...contacto, enlace: `${WEB}/l/ab3k9x` } })).toContain('<b>/l/ab3k9x</b>')
    expect(htmlFlyer({ ...base, diseno: '1', contacto })).not.toContain('class="pie pie-enlace"')
  })
})
