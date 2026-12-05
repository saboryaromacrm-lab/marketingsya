// La oferta en grande (pack, 3×2, 2.ª unidad) y sacar portada y cierre (05/12/2026, pedido de Lucas).
import { describe, expect, it } from 'vitest'
import { limpiarMecanica, mecanicaDeLinea, precioMecanica, textoMecanica } from '../mecanica'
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
    expect(d.productos[0]).toMatchObject({ oferta: { tipo: 'pack', lleva: 6, precio: 12000 }, linea: 'Pagando en efectivo' })
    // Ya con la mecánica guardada, la línea no se toca
    const h = limpiarDatos('hojas', { ...datosIniciales('hojas', [5]), placas: [{ tipo: 'uno', productos: [{ id: 5, linea: 'Llevá 3, pagá 2', oferta: { tipo: 'pack', lleva: 2, precio: 100 } }] }] }) as DatosHojas
    expect(h.placas[0].productos[0]).toMatchObject({ oferta: { tipo: 'pack', lleva: 2 }, linea: 'Llevá 3, pagá 2' })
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
