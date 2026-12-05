import { describe, expect, it } from 'vitest'
import {
  aclaracionMedios, aplicaALista, cartelOferta, conAclaracion, elegirOferta, filaDesdeOferta, idsConOferta, limpiarRespuesta, nutriDesdeOferta, ofertasPorProducto,
  precioUnitario, textoDias, vigenciaPromo, vistaOferta, type OfertaErp,
} from '../reglas'
import { precioPromo } from '@/lib/promos/calculo'

// Productos de prueba con la forma del catálogo del ERP. Minorista = lista 3.
const precio = (p: number) => ({ listaId: 3, lista: 'Minorista', modalidad: 'minorista', precio: p, unidades: 1, precioFormato: p, unidadesMinimas: 0, codigoBarras: '' })
const envasado = { precios: [precio(2000)], presentaciones: [] }
const granel = {
  precios: [precio(8000)],
  presentaciones: [
    { id: 40, tamano: '1 kg', kg: 1, codigoBarras: '', precios: [precio(8200)], stock: {} },
    { id: 41, tamano: '250 g', kg: 0.25, codigoBarras: '', precios: [precio(2300)], stock: {} },
  ],
}
const sucursales = [{ id: 1, nombre: 'Distribuidora' }, { id: 2, nombre: 'Express 1' }, { id: 4, nombre: 'Express 3' }, { id: 5, nombre: 'Fontana' }]

const of = (o: Partial<OfertaErp>): OfertaErp => ({
  id: 1, nombre: 'Oferta', tipo: 'porcentaje', porcentaje: 25, precio: 0, lleva: 0, paga: 0, desde: null, hasta: '2026-12-16T02:59:00.000Z',
  dias: '', sucursales: [], listas: [], mediosPago: [], medios: '', porVencer: false, productos: [{ productoId: 10, presentacionId: null }], vencimientos: [], ...o,
})

describe('ofertas del ERP: lo que responde', () => {
  it('se valida y lo raro se descarta', () => {
    const r = limpiarRespuesta({ ofertas: [
      { ...of({ id: 7 }), extra: 'x' },
      { ...of({ id: 8 }), tipo: 'combo' },
      { ...of({ id: 9 }), productos: [] },
      { ...of({ id: 10 }), dias: 'abc', sucursales: [1, 'x', -2], hasta: 'no es fecha', vencimientos: [{ productoId: 10, sucursalId: 5, fecha: '2026-12-15', cantidad: '4' }, { productoId: 10 }] },
      null, 'basura',
    ] })
    expect(r.map((o) => o.id)).toEqual([7, 10])
    expect(r[1]).toMatchObject({ dias: '', sucursales: [1], hasta: null, vencimientos: [{ productoId: 10, presentacionId: null, sucursalId: 5, fecha: '2026-12-15', cantidad: 4 }] })
    expect(limpiarRespuesta(null)).toEqual([])
    expect(limpiarRespuesta({ ofertas: 'x' })).toEqual([])
  })
})

describe('ofertas del ERP: qué se muestra', () => {
  it('solo las de la lista de las piezas; las de vencimiento, con la casilla', () => {
    const ofertas = [of({ id: 1 }), of({ id: 2, listas: [1], productos: [{ productoId: 11, presentacionId: null }] }), of({ id: 3, porVencer: true, productos: [{ productoId: 12, presentacionId: null }, { productoId: 10, presentacionId: null }] })]
    expect([...ofertasPorProducto(ofertas, 3, false).keys()]).toEqual([10])
    expect([...ofertasPorProducto(ofertas, 3, true).keys()].sort()).toEqual([10, 12])
    expect(ofertasPorProducto(ofertas, 3, true).get(10)!.map((x) => x.oferta.id)).toEqual([1, 3])
    expect(idsConOferta(ofertas, 3)).toEqual({ comunes: [10], vencimiento: [12, 10], todas: [10, 12] })
    expect(aplicaALista(of({ listas: [1, 3] }), 3)).toBe(true)
  })
  it('carteles', () => {
    expect(cartelOferta(of({}))).toBe('25 % OFF')
    expect(cartelOferta(of({ porcentaje: 12.5 }))).toBe('12,5 % OFF')
    expect(cartelOferta(of({ tipo: 'nxm', lleva: 3, paga: 2 }))).toBe('3×2')
    expect(cartelOferta(of({ tipo: 'precio_fijo', precio: 1990 }))).toBe('Precio especial')
    expect(cartelOferta(of({ tipo: 'segunda_unidad', porcentaje: 50 }))).toBe('2.ª unidad 50 % OFF')
    expect(cartelOferta(of({ tipo: 'pack', lleva: 3, precio: 5000 }))).toBe('3 x $ 5.000')
  })
  it('días de la semana', () => {
    expect(textoDias('')).toBe('')
    expect(textoDias('1111111')).toBe('')
    expect(textoDias('0000011')).toBe('sáb. y dom.')
    expect(textoDias('1010100')).toBe('lun., mié. y vie.')
  })
  it('precio por unidad de cada mecánica', () => {
    expect(precioUnitario(of({}), 2000)).toBe(1500)
    expect(precioUnitario(of({ tipo: 'precio_fijo', precio: 1990 }), 2000)).toBe(1990)
    expect(precioUnitario(of({ tipo: 'nxm', lleva: 3, paga: 2 }), 3000)).toBe(2000)
    expect(precioUnitario(of({ tipo: 'segunda_unidad', porcentaje: 50 }), 2000)).toBe(1500)
    expect(precioUnitario(of({ tipo: 'pack', lleva: 3, precio: 5000 }), null)).toBe(1666.67)
    expect(precioUnitario(of({}), null)).toBeNull()
  })
  it('tarjeta: cartel, línea con fecha y sucursales, precio con el antes', () => {
    const v = vistaOferta({ oferta: of({ sucursales: [5] }), presentacionId: null }, 10, envasado, false, 3, sucursales, '2026-12-03')
    expect(v).toEqual({ cartel: '25 % OFF', linea: 'hasta 15/12 · Fontana', vencimiento: false, precio: 1500, antes: 2000, unidad: 'c/u' })
    const t = vistaOferta({ oferta: of({ tipo: 'nxm', lleva: 3, paga: 2, hasta: null, dias: '0000011' }), presentacionId: null }, 10, envasado, false, 3, sucursales, '2026-12-03')
    expect(t).toMatchObject({ cartel: '3×2', linea: 'sáb. y dom. · sin fecha de fin · las 4 sucursales', precio: null, antes: null })
  })
  it('tarjeta de vencimiento: cuándo vence, dónde y hasta agotar stock', () => {
    const o = of({ porVencer: true, tipo: 'precio_fijo', precio: 1200, vencimientos: [
      { productoId: 10, presentacionId: null, sucursalId: 5, fecha: '2026-12-15', cantidad: 4 },
      { productoId: 10, presentacionId: null, sucursalId: 2, fecha: '2026-12-20', cantidad: 2 },
      { productoId: 99, presentacionId: null, sucursalId: 1, fecha: '2026-12-04', cantidad: 2 },
    ] })
    expect(vistaOferta({ oferta: o, presentacionId: null }, 10, envasado, false, 3, sucursales, '2026-12-03')).toMatchObject({
      cartel: 'Precio especial', linea: 'Vence en 12 días · Fontana, Express 1 · hasta agotar stock', vencimiento: true, precio: 1200, antes: 2000,
    })
    expect(vistaOferta({ oferta: o, presentacionId: null }, 10, envasado, false, 3, sucursales, '2026-12-14').linea).toMatch(/^Vence mañana/)
  })
  it('granel: la oferta de un fraccionado muestra su medida y su precio', () => {
    const v = vistaOferta({ oferta: of({ porcentaje: 10 }), presentacionId: 41 }, 10, granel, true, 3, sucursales, '2026-12-03')
    expect(v).toMatchObject({ cartel: '10 % OFF', precio: 2070, antes: 2300, unidad: 'x250 g' })
  })
  it('con varias, la de precio más bajo; a igualdad, la del producto suelto', () => {
    const a = { oferta: of({ id: 1, porcentaje: 10 }), presentacionId: null }
    const b = { oferta: of({ id: 2, porcentaje: 30 }), presentacionId: null }
    expect(elegirOferta([a, b], envasado, false, 3)!.oferta.id).toBe(2)
    const kg = { oferta: of({ id: 3, porcentaje: 10 }), presentacionId: 40 }
    const suelto = { oferta: of({ id: 4, tipo: 'precio_fijo', precio: 7380 }), presentacionId: null }
    expect(elegirOferta([kg, suelto], granel, true, 3)!.oferta.id).toBe(4)
    expect(elegirOferta(undefined, envasado, false, 3)).toBeNull()
  })
})

describe('ofertas del ERP: solo con un medio de pago', () => {
  const efectivo = { mediosPago: ['efectivo'], medios: 'efectivo' }
  it('la tarjeta y la línea de NutriOfertas lo aclaran', () => {
    expect(vistaOferta({ oferta: of({ ...efectivo, tipo: 'pack', lleva: 6, precio: 12000 }), presentacionId: null }, 10, envasado, false, 3, sucursales, '2026-12-03').linea)
      .toBe('hasta 15/12 · las 4 sucursales · solo efectivo')
    expect(nutriDesdeOferta({ oferta: of({ ...efectivo, tipo: 'pack', lleva: 6, precio: 12000 }), presentacionId: null }, envasado)).toMatchObject({ pago: 'Pagando en efectivo', linea: null })
    expect(nutriDesdeOferta({ oferta: of({ mediosPago: ['efectivo', 'transferencia'], medios: 'efectivo o transferencia', porVencer: true }), presentacionId: null }, envasado))
      .toMatchObject({ pago: 'Pagando en efectivo o transferencia', linea: 'Hasta agotar stock' })
  })
  it('Promo: una línea en el posteo antes del cierre, por medio', () => {
    const a = aclaracionMedios([
      { oferta: of({ ...efectivo }), nombre: 'Tostadas Riera' },
      { oferta: of({}), nombre: 'Avena' },
      { oferta: of({ ...efectivo }), nombre: 'Tostado de arroz' },
    ])
    expect(a).toBe('💵 Pagando en efectivo: tostadas riera y tostado de arroz.')
    expect(conAclaracion('🧡 PROMO\nx.\n🛒 tienda\n#tags', a)).toBe('🧡 PROMO\nx.\n💵 Pagando en efectivo: tostadas riera y tostado de arroz.\n🛒 tienda\n#tags')
    expect(aclaracionMedios([{ oferta: of({}), nombre: 'Avena' }])).toBeNull()
  })
  it('lo que manda el ERP se valida', () => {
    const [o] = limpiarRespuesta({ ofertas: [{ ...of({}), mediosPago: ['efectivo', 3, '<x>'], medios: 'efectivo' }] })
    expect(o.mediosPago).toEqual(['efectivo'])
    expect(limpiarRespuesta({ ofertas: [{ ...of({}), mediosPago: undefined, medios: undefined }] })[0]).toMatchObject({ mediosPago: [], medios: '' })
  })
})

describe('ofertas del ERP: al crear la pieza', () => {
  it('NutriOfertas: % como descuento, precio especial fijo, pack / 3×2 / 2.ª unidad como mecánica, vencimiento con «Hasta agotar stock»', () => {
    expect(nutriDesdeOferta({ oferta: of({}), presentacionId: null }, envasado)).toEqual({ descuento: 25, precioFijo: null, oferta: null, pago: null, linea: null, presentacion: null })
    expect(nutriDesdeOferta({ oferta: of({ tipo: 'precio_fijo', precio: 1990 }), presentacionId: null }, envasado)).toMatchObject({ descuento: 0, precioFijo: 1990 })
    expect(nutriDesdeOferta({ oferta: of({ tipo: 'nxm', lleva: 3, paga: 2 }), presentacionId: null }, envasado)).toMatchObject({ oferta: { tipo: 'nxm', lleva: 3, paga: 2 }, linea: null })
    expect(nutriDesdeOferta({ oferta: of({ tipo: 'segunda_unidad', porcentaje: 50 }), presentacionId: null }, envasado)).toMatchObject({ oferta: { tipo: 'segunda', porcentaje: 50 }, linea: null })
    expect(nutriDesdeOferta({ oferta: of({ porVencer: true }), presentacionId: 41 }, granel)).toEqual({ descuento: 25, precioFijo: null, oferta: null, pago: null, linea: 'Hasta agotar stock', presentacion: '250 g' })
    expect(nutriDesdeOferta({ oferta: of({ porVencer: true, tipo: 'pack', lleva: 2, precio: 3000 }), presentacionId: null }, envasado)).toMatchObject({ oferta: { tipo: 'pack', lleva: 2, precio: 3000 }, linea: 'Hasta agotar stock' })
  })
  it('Promo: % como «-25%»; 3×2, 2.ª unidad, pack y precio especial como precio del ERP', () => {
    expect(filaDesdeOferta({ oferta: of({}), presentacionId: null }, envasado, false, 3)).toEqual({ descuento: 25, cantidadMinima: null, precioFijo: null, origen: 'manual', presentacion: null })
    const nxm = filaDesdeOferta({ oferta: of({ tipo: 'nxm', lleva: 3, paga: 2 }), presentacionId: null }, envasado, false, 3)
    expect(nxm).toEqual({ descuento: null, cantidadMinima: 3, precioFijo: 1333.33, origen: 'erp', presentacion: null })
    // «3 × $ 4.000»: lo que pagás por las 3
    expect(Math.round(precioPromo(2000, nxm)! * 3)).toBe(4000)
    expect(filaDesdeOferta({ oferta: of({ tipo: 'segunda_unidad', porcentaje: 50 }), presentacionId: null }, envasado, false, 3)).toMatchObject({ cantidadMinima: 2, precioFijo: 1500, origen: 'erp' })
    expect(filaDesdeOferta({ oferta: of({ tipo: 'pack', lleva: 3, precio: 5000 }), presentacionId: null }, envasado, false, 3)).toMatchObject({ cantidadMinima: 3, precioFijo: 1666.67 })
    expect(filaDesdeOferta({ oferta: of({ tipo: 'precio_fijo', precio: 1990 }), presentacionId: 41 }, granel, true, 3)).toEqual({ descuento: null, cantidadMinima: null, precioFijo: 1990, origen: 'erp', presentacion: '250 g' })
    // Sin precio base no se puede calcular el 3×2: queda sin descuento
    expect(filaDesdeOferta({ oferta: of({ tipo: 'nxm', lleva: 3, paga: 2 }), presentacionId: null }, { precios: [], presentaciones: [] }, false, 3)).toMatchObject({ origen: 'manual', descuento: 0 })
  })
  it('vigencia de la promo: hasta que termina la primera oferta', () => {
    // 2026-12-16T02:59Z es el 15/12 a la noche en Formosa
    expect(vigenciaPromo([of({}), of({ hasta: '2026-12-20T12:00:00.000Z' })], '2026-12-03', '2026-12-10')).toEqual({ desde: '2026-12-03', hasta: '2026-12-15' })
    expect(vigenciaPromo([of({ hasta: null })], '2026-12-03', '2026-12-10')).toEqual({ desde: '2026-12-03', hasta: '2026-12-10' })
  })
})
