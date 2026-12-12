// «Una sola imagen» (12/12/2026, pedido de Lucas): un producto en una placa, sin portada ni cierre.
import { describe, expect, it } from 'vitest'
import { precioDesdeBase } from '../mecanica'
import { textoPosteoUna } from '../textos'
import { cambiarUna, datosIniciales, esUna, limpiarDatos, placasDe, productosParaUna, productoUna, type DatosHojas, type DatosLanzamiento, type DatosNutriofertas } from '../tipos'
import { conOferta, etiquetaLanzamiento, muestraPrecio, TITULO_OFERTA_HOJAS, tituloUna, tituloUnaAuto } from '../una'
import { altoBloque, lugarFoto } from '../plantilla-una'
import { limpiarFormatosCarrusel } from '@/lib/video/tipos'

const contacto = { web: 'tiendaonline.saboryaroma.com', whatsapp: '370 462-1563', instagram: '@saboryaroma__' }

describe('pasar a una sola imagen', () => {
  it('las piezas viejas siguen como carrusel', () => {
    for (const estilo of ['hojas', 'nutriofertas', 'lanzamiento'] as const) {
      const d = limpiarDatos(estilo, { ...datosIniciales(estilo, [1, 2, 3]), una: undefined })
      expect(esUna(estilo, d)).toBe(false)
      expect(placasDe(estilo, d).length).toBeGreaterThan(1)
    }
    expect(esUna('recetas', datosIniciales('recetas', [1]))).toBe(false)
  })

  it('Hojas y NutriOfertas quedan con el producto elegido y una sola placa', () => {
    const h = cambiarUna('hojas', datosIniciales('hojas', [1, 2, 3]), true, 2) as DatosHojas
    expect(esUna('hojas', h)).toBe(true)
    expect(placasDe('hojas', h)).toEqual([{ clave: 'una', nombre: 'Imagen' }])
    expect(productoUna('hojas', h)?.id).toBe(2)
    expect(h.placas).toHaveLength(1)
    const n = cambiarUna('nutriofertas', datosIniciales('nutriofertas', [4, 5]), true) as DatosNutriofertas
    expect(n.productos.map((x) => x.id)).toEqual([4])
    expect(placasDe('nutriofertas', n, 'fiesta')).toEqual([{ clave: 'una', nombre: 'Imagen' }])
  })

  it('limpiar una pieza de una imagen nunca deja más de un producto', () => {
    const h = limpiarDatos('hojas', { ...datosIniciales('hojas', [1, 2, 3, 4]), una: { activa: true, titulo: null } }) as DatosHojas
    expect(h.placas.flatMap((p) => p.productos)).toHaveLength(1)
    expect(h.placas[0].tipo).toBe('uno')
    const n = limpiarDatos('nutriofertas', { ...datosIniciales('nutriofertas', [1, 2]), una: { activa: true, titulo: null } }) as DatosNutriofertas
    expect(n.productos).toHaveLength(1)
  })

  it('Lanzamiento guarda el producto aparte: al volver a carrusel sigue todo', () => {
    const base = datosIniciales('lanzamiento', [7, 8, 9]) as DatosLanzamiento
    expect(productosParaUna('lanzamiento', base)).toEqual(expect.arrayContaining([7, 8, 9]))
    const l = cambiarUna('lanzamiento', base, true, 8) as DatosLanzamiento
    expect(productoUna('lanzamiento', l)?.id).toBe(8)
    expect(l.una.conPrecio).toBe(false)
    expect(muestraPrecio('lanzamiento', l)).toBe(false)
    const vuelta = cambiarUna('lanzamiento', l, false) as DatosLanzamiento
    expect(esUna('lanzamiento', vuelta)).toBe(false)
    expect(vuelta.productos.items.map((x) => x.id)).toEqual(base.productos.items.map((x) => x.id))
    // Recetas no cambia
    const r = datosIniciales('recetas', [1])
    expect(cambiarUna('recetas', r, true)).toBe(r)
  })

  it('sin videos: la foto de feed y la historia', () => {
    const f = limpiarFormatosCarrusel({ carrusel: true, historia: true, reel: true, historiaVideo: true, videoFeed: true }, undefined, 'nutriofertas', 'hojas', true)
    expect(f).toEqual({ carrusel: true, historia: true, reel: false, historiaVideo: false, videoFeed: false })
    expect(limpiarFormatosCarrusel({ carrusel: false, historia: false, reel: true }, undefined, 'lanzamiento', null, true).carrusel).toBe(true)
  })
})

describe('el título', () => {
  it('Hojas: la frase propia, «La oferta de la semana» con oferta, o la frase de la categoría', () => {
    const h = cambiarUna('hojas', datosIniciales('hojas', [1]), true) as DatosHojas
    h.conPrecio = true
    expect(tituloUnaAuto('hojas', null, h, { fraseGrande: 'Para / acompañar / cada momento' })).toBe('Para / acompañar / cada momento')
    h.placas[0].productos[0].descuento = 10
    expect(tituloUnaAuto('hojas', null, h, undefined)).toBe(TITULO_OFERTA_HOJAS)
    h.placas[0].frase = 'Mi / frase / propia'
    expect(tituloUnaAuto('hojas', null, h, undefined)).toBe('Mi / frase / propia')
    h.una.titulo = 'Lo / que / escribí'
    expect(tituloUna('hojas', null, h, undefined)).toBe('Lo / que / escribí')
    h.una.titulo = '   '
    expect(tituloUna('hojas', null, h, undefined)).toBe('Mi / frase / propia')
  })

  it('NutriOfertas según el diseño y Lanzamiento según precio y oferta', () => {
    const n = cambiarUna('nutriofertas', datosIniciales('nutriofertas', [1]), true) as DatosNutriofertas
    n.portada.titulo = 'Ahorrá / y festejá'
    expect(tituloUnaAuto('nutriofertas', 'fiesta', n, undefined)).toBe('Ahorrá / y festejá')
    expect(tituloUnaAuto('nutriofertas', 'hojas', n, undefined, 'NutriOferta')).toBe('NutriOferta / de la semana')
    const l = cambiarUna('lanzamiento', datosIniciales('lanzamiento', [1]), true) as DatosLanzamiento
    expect(tituloUnaAuto('lanzamiento', null, l, undefined)).toBe('¡Llegó a / la tienda!')
    l.una.conPrecio = true
    l.una.producto.descuento = 15
    expect(tituloUnaAuto('lanzamiento', null, l, undefined)).toBe('¡Llegó / en oferta!')
    l.portada.titulo = 'Feliz / Navidad'
    expect(tituloUnaAuto('lanzamiento', null, l, undefined)).toBe('Feliz / Navidad')
    expect(etiquetaLanzamiento(l)).toBe('Nuevo')
  })

  it('con oferta: descuento, precio especial o mecánica', () => {
    expect(conOferta(null)).toBe(false)
    expect(conOferta({ descuento: 0, precioFijo: null, oferta: null })).toBe(false)
    expect(conOferta({ descuento: 10, precioFijo: null, oferta: null })).toBe(true)
    expect(conOferta({ descuento: 0, precioFijo: 1500, oferta: null })).toBe(true)
    expect(conOferta({ descuento: 0, precioFijo: null, oferta: { tipo: 'nxm', lleva: 3, paga: 2, porcentaje: 0, precio: 0 } })).toBe(true)
  })
})

describe('precio y texto del posteo', () => {
  it('el precio sale igual en la pieza, el editor y el posteo', () => {
    expect(precioDesdeBase({ descuento: 25, pago: 'pagando en efectivo' }, { precio: 2000, unidad: 'c/u' }))
      .toEqual({ texto: '$ 1.500', unidad: 'c/u', antes: '$ 2.000', pago: 'pagando en efectivo' })
    expect(precioDesdeBase({ descuento: 0, precioFijo: 900 }, { precio: 1000, unidad: 'el kg' })).toEqual({ texto: '$ 900', unidad: 'el kg', antes: '$ 1.000' })
    expect(precioDesdeBase({ descuento: 0 }, null)).toBeNull()
    expect(precioDesdeBase({ descuento: 0, oferta: { tipo: 'pack', lleva: 3, paga: 0, porcentaje: 0, precio: 3000 } }, null)).toMatchObject({ texto: '3 x $ 3.000', detalle: '$ 1.000 c/u' })
  })

  it('corto: producto, precio, medio de pago, link o tienda, WhatsApp y hashtags', () => {
    const t = textoPosteoUna({ titulo: 'La oferta de la semana', nombre: 'pasta de maní', precio: { texto: '3x2', unidad: '', antes: null, detalle: 'Llevá 3, pagá 2 · $ 1.000 c/u', pago: 'pagando en efectivo' }, oferta: true, contacto: { ...contacto, enlace: 'tiendaonline.saboryaroma.com/l/abc' } })
    expect(t).toContain('🧡 La oferta de la semana: pasta de maní.')
    expect(t).toContain('💲 3x2 (Llevá 3, pagá 2 · $ 1.000 c/u)')
    expect(t).toContain('💵 Pagando en efectivo')
    expect(t).toContain('👉 Comprala acá: https://tiendaonline.saboryaroma.com/l/abc')
    expect(t).toContain('WhatsApp 370 462-1563')
    expect(t).toMatch(/#Ofertas$/)
    const sin = textoPosteoUna({ titulo: '¡Llegó a la tienda!', nombre: 'fruta escurrida', precio: null, oferta: false, contacto })
    expect(sin.startsWith('🌿 ¡Llegó a la tienda! Fruta escurrida.')).toBe(true)
    expect(sin).not.toContain('💲')
    expect(sin).toMatch(/#VidaSaludable$/)
  })
})

describe('la foto nunca tapa el nombre', () => {
  it('con nombre largo y oferta, la foto se achica; con poco abajo, crece hasta el tope', () => {
    const corto = altoBloque({ nombre: 'Fruta escurrida', fs: 54, letra: 0.58, linea: true, lineaFs: 30, precio: 0, detalle: false })
    const largo = altoBloque({ nombre: 'Café instantáneo clásico espuma instantáneo dp', fs: 54, letra: 0.58, linea: true, lineaFs: 30, precio: 88, detalle: true })
    expect(largo).toBeGreaterThan(corto + 150)
    const a = lugarFoto(1350, corto, { arriba: 400, minimo: 440, max: 600, tope: 340 })
    const b = lugarFoto(1350, largo, { arriba: 400, minimo: 440, max: 600, tope: 340 })
    expect(a.tam).toBe(600)
    expect(b.tam).toBeLessThan(a.tam)
    // Termina arriba de lo de abajo (la tienda va en 1170)
    expect(b.top + b.tam).toBeLessThanOrEqual(1170 - 26 - largo)
    expect(b.top).toBeGreaterThanOrEqual(340)
  })
})
