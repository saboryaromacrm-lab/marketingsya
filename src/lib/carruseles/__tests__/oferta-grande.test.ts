// La oferta en grande (pack, 3×2, 2.ª unidad) y sacar portada y cierre (05/12/2026, pedido de Lucas).
import { describe, expect, it } from 'vitest'
import { limpiarMecanica, limpiarPago, mecanicaDeLinea, pagoDeLinea, precioMecanica, renglonDetalle, textoMecanica } from '../mecanica'
import { datosIniciales, limpiarDatos, placasDe, type DatosHojas, type DatosNutriofertas } from '../tipos'
import { mecanicaDe } from '@/lib/ofertas-erp/reglas'

const base = { precio: 2625, unidad: 'c/u' }

describe('la mecánica en grande', () => {
  it('pack: «6 x $ 12.000», el antes de las 6 a precio de lista y cuánto sale cada uno', () => {
    expect(precioMecanica({ tipo: 'pack', lleva: 6, paga: 0, porcentaje: 0, precio: 12000 }, base))
      .toEqual({ texto: '6 x $ 12.000', unidad: '', antes: '$ 15.750', detalle: '$ 2.000 c/u', sello: '6 x / $ 12.000' })
    // Sin precio de lista igual se muestra; sin «antes» si el pack no es más barato
    expect(precioMecanica({ tipo: 'pack', lleva: 2, paga: 0, porcentaje: 0, precio: 6000 }, null)).toMatchObject({ texto: '2 x $ 6.000', antes: null, detalle: '$ 3.000 c/u' })
    expect(precioMecanica({ tipo: 'pack', lleva: 2, paga: 0, porcentaje: 0, precio: 6000 }, base).antes).toBeNull()
  })
  it('3×2 y 2.ª unidad', () => {
    expect(precioMecanica({ tipo: 'nxm', lleva: 3, paga: 2, porcentaje: 0, precio: 0 }, { precio: 1500, unidad: 'c/u' }))
      .toEqual({ texto: '3x2', unidad: '', antes: null, detalle: 'Llevá 3, pagá 2 · $ 1.000 c/u', sello: '3x2' })
    expect(precioMecanica({ tipo: 'segunda', lleva: 2, paga: 0, porcentaje: 50, precio: 0 }, { precio: 1630, unidad: 'x500 g' }))
      .toEqual({ texto: '2.ª al 50 %', unidad: '', antes: null, detalle: '$ 1.630 x500 g · la 2.ª a $ 815', sello: '2.ª al / 50 %' })
  })
  it('las ofertas del ERP pasan como mecánica; lo raro se descarta', () => {
    const o = { id: 1, nombre: '', porcentaje: 0, precio: 0, lleva: 0, paga: 0, desde: null, hasta: null, dias: '', sucursales: [], listas: [], mediosPago: [], medios: '', porVencer: false, productos: [], vencimientos: [] }
    expect(mecanicaDe({ ...o, tipo: 'pack', lleva: 6, precio: 12000 })).toEqual({ tipo: 'pack', lleva: 6, paga: 0, porcentaje: 0, precio: 12000 })
    expect(mecanicaDe({ ...o, tipo: 'nxm', lleva: 3, paga: 2 })).toMatchObject({ tipo: 'nxm' })
    expect(mecanicaDe({ ...o, tipo: 'segunda_unidad', porcentaje: 50 })).toMatchObject({ tipo: 'segunda', porcentaje: 50 })
    expect(mecanicaDe({ ...o, tipo: 'porcentaje', porcentaje: 20 })).toBeNull()
    expect(limpiarMecanica({ tipo: 'nxm', lleva: 2, paga: 3 })).toBeNull()
    expect(limpiarMecanica({ tipo: 'pack', lleva: 6, precio: -1 })).toBeNull()
    expect(limpiarMecanica('x')).toBeNull()
  })
  it('las piezas viejas con la mecánica en la línea chica se arreglan solas', () => {
    expect(mecanicaDeLinea('6 por $ 12.000 · Pagando en efectivo')).toEqual({ oferta: { tipo: 'pack', lleva: 6, paga: 0, porcentaje: 0, precio: 12000 }, linea: 'Pagando en efectivo' })
    expect(mecanicaDeLinea('Llevá 3, pagá 2').oferta).toMatchObject({ tipo: 'nxm', lleva: 3, paga: 2 })
    expect(mecanicaDeLinea('Hasta agotar stock · 2.ª unidad al 50 %')).toMatchObject({ oferta: { tipo: 'segunda', porcentaje: 50 }, linea: 'Hasta agotar stock' })
    expect(mecanicaDeLinea('Riera · 200 g')).toEqual({ oferta: null, linea: 'Riera · 200 g' })
    expect(textoMecanica({ tipo: 'pack', lleva: 6, paga: 0, porcentaje: 0, precio: 12000 })).toBe('6 por $ 12.000')
    const d = limpiarDatos('nutriofertas', { ...datosIniciales('nutriofertas', [5]), productos: [{ id: 5, linea: '6 por $ 12.000 · Pagando en efectivo', descuento: 0 }] }) as DatosNutriofertas
    // «Pagando en efectivo» pasa a ser el medio de pago y la línea vuelve a la automática
    expect(d.productos[0]).toMatchObject({ oferta: { tipo: 'pack', lleva: 6, precio: 12000 }, pago: 'Pagando en efectivo', linea: null })
    // Ya con la mecánica guardada, la línea no se toca
    const h = limpiarDatos('hojas', { ...datosIniciales('hojas', [5]), placas: [{ tipo: 'uno', productos: [{ id: 5, linea: 'Llevá 3, pagá 2', oferta: { tipo: 'pack', lleva: 2, precio: 100 } }] }] }) as DatosHojas
    expect(h.placas[0].productos[0]).toMatchObject({ oferta: { tipo: 'pack', lleva: 2 }, linea: 'Llevá 3, pagá 2' })
  })
})

describe('el medio de pago, pegado al precio', () => {
  it('sale de la línea chica (piezas viejas) y va abajo de la pastilla', () => {
    expect(pagoDeLinea('Pagando en efectivo · Hasta agotar stock')).toEqual({ pago: 'Pagando en efectivo', linea: 'Hasta agotar stock' })
    expect(pagoDeLinea('Pagando con transferencia')).toEqual({ pago: 'Pagando con transferencia', linea: null })
    expect(pagoDeLinea('Riera · 200 g')).toEqual({ pago: null, linea: 'Riera · 200 g' })
    expect(limpiarPago('  Pagando   en efectivo ')).toBe('Pagando en efectivo')
    expect(limpiarPago('')).toBeNull()
    expect(limpiarPago(3)).toBeNull()
    expect(renglonDetalle({ detalle: '$ 2.000 c/u', pago: 'Pagando en efectivo' })).toBe('$ 2.000 c/u · <span style="text-transform: uppercase; letter-spacing: .03em;">Pagando en efectivo</span>')
    expect(renglonDetalle({ detalle: null, pago: '<b>x</b>' })).toContain('&lt;b&gt;')
    expect(renglonDetalle({ detalle: '$ 1 c/u' })).toBe('$ 1 c/u')
    expect(renglonDetalle(null)).toBe('')
    // Ya guardado, quitarlo (null) no lo vuelve a traer de la línea; uno escrito a mano en la línea sí pasa
    const n = limpiarDatos('nutriofertas', { ...datosIniciales('nutriofertas', [5]), productos: [{ id: 5, linea: 'Riera', pago: null }] }) as DatosNutriofertas
    expect(n.productos[0]).toMatchObject({ pago: null, linea: 'Riera' })
    const h = limpiarDatos('hojas', { ...datosIniciales('hojas', [5]), placas: [{ tipo: 'uno', productos: [{ id: 5, linea: 'Pagando en efectivo' }] }] }) as DatosHojas
    expect(h.placas[0].productos[0]).toMatchObject({ pago: 'Pagando en efectivo', linea: null })
  })
})

describe('sacar portada y cierre', () => {
  it('lo sacado no está en las placas; las piezas viejas tienen las dos', () => {
    const d = datosIniciales('nutriofertas', [1, 2])
    expect(placasDe('nutriofertas', d).map((p) => p.clave)).toEqual(['portada', 'producto-0', 'producto-1', 'cierre'])
    const sin = limpiarDatos('nutriofertas', { ...d, extremos: { portada: false, cierre: false } })
    expect(placasDe('nutriofertas', sin).map((p) => p.clave)).toEqual(['producto-0', 'producto-1'])
    const { extremos: _e, ...viejo } = d
    expect(limpiarDatos('nutriofertas', viejo).extremos).toEqual({ portada: true, cierre: true })
    const h = limpiarDatos('hojas', { ...datosIniciales('hojas', [1]), extremos: { portada: false, cierre: true } })
    expect(placasDe('hojas', h).map((p) => p.clave)).toEqual(['producto-0', 'cierre'])
  })
  it('nunca queda sin placas', () => {
    const l = limpiarDatos('lanzamiento', { ...datosIniciales('lanzamiento', [1]), extremos: { portada: false, cierre: false }, placas: { productos: false, comoComprar: false, porQue: false } })
    expect(placasDe('lanzamiento', l).map((p) => p.clave)).toEqual(['portada'])
  })
})

describe('el medio de pago en el flyer de promos', () => {
  it('junto a la unidad de cada precio, o una vez al lado de la fecha si todas las filas lo comparten', async () => {
    const { pagoCorto, htmlFlyer } = await import('@/lib/promos/flyer')
    const { pagoComun } = await import('@/lib/promos/flyer')
    const { temaDe } = await import('@/lib/disenos/reglas')
    expect(pagoCorto('Pagando en efectivo')).toBe('en efectivo')
    expect(pagoComun([{ pago: 'Pagando en efectivo' }, { pago: 'Pagando en efectivo' }])).toBe('Pagando en efectivo')
    expect(pagoComun([{ pago: 'Pagando en efectivo' }, { pago: null }])).toBeNull()
    expect(pagoComun([])).toBeNull()
    const item = { nombre: 'Tostadas', tam: null, foto: null, precio: '$ 4.887', unidad: 'c/u', antes: null, pago: 'Pagando en efectivo' }
    const contacto = { web: 'tiendaonline.saboryaroma.com', whatsapp: '370 462-1563', instagram: '@saboryaroma__' }
    const html = htmlFlyer({ titulo: 'Promo', vigencia: 'HOY', diseno: '1', formato: 'feed', pagina: 1, paginas: 1, contacto, tema: temaDe('promo'), bloques: [{ tipo: 'producto', nombre: 'Tostadas', tam: null, oferta: '-10%', item }] })
    expect(html).toContain('c/u · en efectivo')
  })
})
