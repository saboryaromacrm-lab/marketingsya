// Cambiar de estilo sin perder el precio (16/12/2026, pedido de Lucas).
import { describe, expect, it } from 'vitest'
import { cambiarUna, conDetalles, datosIniciales, detallesDe, muestraPrecios, tieneOfertas, type DatosHojas, type DatosLanzamiento, type DatosNutriofertas } from '../tipos'

const oferta = { tipo: 'pack' as const, lleva: 6, paga: 6, porcentaje: 0, precio: 12000 }

function nutriConOferta() {
  const d = cambiarUna('nutriofertas', datosIniciales('nutriofertas', [7]), true, 7) as DatosNutriofertas
  d.productos[0] = { ...d.productos[0], oferta, pago: 'Pagando en efectivo', nombre: 'Mix propio', linea: 'Hasta agotar stock', presentacion: '3' }
  return d
}

describe('cambiar de estilo', () => {
  it('NutriOfertas → Hojas → NutriOfertas conserva oferta, pago, nombre y línea', () => {
    const n = nutriConOferta()
    const det = detallesDe('nutriofertas', n)
    expect(tieneOfertas(det)).toBe(true)
    const h = conDetalles('hojas', cambiarUna('hojas', datosIniciales('hojas', [7]), true, 7), det, muestraPrecios('nutriofertas', n)) as DatosHojas
    const p = h.placas[0].productos[0]
    expect(p.oferta).toEqual(oferta)
    expect(p.pago).toBe('Pagando en efectivo')
    expect(p.nombre).toBe('Mix propio')
    expect(p.linea).toBe('Hasta agotar stock')
    expect(p.presentacion).toBe('3')
    expect(h.conPrecio).toBe(true)
    const vuelta = conDetalles('nutriofertas', datosIniciales('nutriofertas', [7]), detallesDe('hojas', h), true) as DatosNutriofertas
    expect(vuelta.productos[0].oferta).toEqual(oferta)
    expect(vuelta.productos[0].pago).toBe('Pagando en efectivo')
  })

  it('a la imagen de Lanzamiento le prende «Con precio»', () => {
    const det = detallesDe('nutriofertas', nutriConOferta())
    const l = conDetalles('lanzamiento', cambiarUna('lanzamiento', datosIniciales('lanzamiento', [7]), true, 7), det, true) as DatosLanzamiento
    expect(l.una.conPrecio).toBe(true)
    expect(l.una.producto.oferta).toEqual(oferta)
    expect(muestraPrecios('lanzamiento', l)).toBe(true)
  })

  it('sin precio ni oferta no prende nada y Recetas no cambia', () => {
    const h = datosIniciales('hojas', [1, 2]) as DatosHojas
    h.conPrecio = false
    const det = detallesDe('hojas', h)
    expect(tieneOfertas(det)).toBe(false)
    expect(muestraPrecios('hojas', h)).toBe(false)
    const h2 = conDetalles('hojas', datosIniciales('hojas', [1, 2]) as DatosHojas, det, false)
    expect(h2.conPrecio).toBe((datosIniciales('hojas', [1, 2]) as DatosHojas).conPrecio)
    const r = datosIniciales('recetas', [7])
    expect(conDetalles('recetas', r, detallesDe('nutriofertas', nutriConOferta()), true)).toEqual(r)
  })

  it('no pisa lo del estilo nuevo con valores vacíos', () => {
    const n = datosIniciales('nutriofertas', [7]) as DatosNutriofertas
    n.productos[0] = { ...n.productos[0], descuento: 0, pago: null, oferta: null }
    expect(detallesDe('nutriofertas', n).get(7) ?? {}).not.toHaveProperty('descuento')
  })
})
