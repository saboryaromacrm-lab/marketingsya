import { describe, expect, it } from 'vitest'
import { analizar, cantidadProblemas, leerRevision, LETRA_MINIMA, recorte, revisarContactoPieza, sumarPlaca, type Medicion, type TextoMedido } from '../desbordes'

const texto = (el: number, t: string, x: number, y: number, w: number, h: number, o: Partial<TextoMedido> = {}): TextoMedido =>
  ({ el, texto: t, lineas: [{ x, y, w, h }], fuente: 40, cortado: false, conFondo: false, ...o })
const placa = (textos: TextoMedido[], o: Partial<Medicion> = {}): Medicion => ({ ancho: 1080, alto: 1350, textos, fotos: [], todo: textos.map((t) => t.texto).join('\n'), ...o })

describe('prueba de desbordes', () => {
  it('una placa prolija no tiene problemas', () => {
    expect(analizar(placa([texto(0, 'Título', 60, 60, 600, 120), texto(1, 'Nombre', 60, 300, 500, 60)]))).toEqual([])
  })
  it('texto cortado por su caja, y fuera de la placa (gana «afuera»)', () => {
    const p = analizar(placa([texto(0, 'Citrato de magnesio con vitaminas C y D', 60, 300, 700, 60, { cortado: true }), texto(1, 'Se va', 1000, 1300, 200, 60, { cortado: true })]))
    expect(p.map((x) => x.tipo)).toEqual(['cortado', 'afuera'])
    expect(p[0].mensaje).toBe('«Citrato de magnesio con vitamin…» no entra y queda cortado')
    expect(p[1].caja).toEqual({ x: 1000, y: 1300, w: 200, h: 60 })
  })
  it('letra muy chica para el celular', () => {
    const p = analizar(placa([texto(0, 'c/u', 60, 60, 30, 20, { fuente: LETRA_MINIMA - 2 }), texto(1, 'ok', 60, 200, 30, 20, { fuente: LETRA_MINIMA })]))
    expect(p).toHaveLength(1)
    expect(p[0]).toMatchObject({ tipo: 'chica', mensaje: `«c/u» tiene la letra muy chica para el celular (${LETRA_MINIMA - 2} px)` })
  })
  it('textos encimados: se avisa una vez por par; renglones de interlineado apretado no cuentan', () => {
    const encimados = analizar(placa([texto(0, 'Precio', 100, 100, 300, 80), texto(1, 'Antes', 150, 110, 300, 80), { ...texto(1, 'otro pedazo', 150, 120, 200, 80) }]))
    expect(encimados.filter((x) => x.tipo === 'encima')).toHaveLength(1)
    // Dos renglones de 180 de alto separados 135 (interlineado 0,9 con letra de 150): las cajas se pisan, las letras no
    expect(analizar(placa([texto(0, 'productos', 60, 400, 600, 180), texto(1, 'que te', 60, 535, 400, 180)]))).toEqual([])
  })
  it('texto sobre el producto de la foto (no sobre el fondo blanco de la foto, ni si tiene su propio fondo)', () => {
    const foto = { caja: { x: 500, y: 300, w: 500, h: 500 }, producto: { x: 650, y: 350, w: 200, h: 400 }, rota: false, esProducto: true }
    const sobre = analizar(placa([texto(0, 'Nombre largo', 600, 500, 300, 60)], { fotos: [foto] }))
    expect(sobre.map((x) => x.tipo)).toEqual(['sobre-foto'])
    expect(analizar(placa([texto(0, 'Al costado', 510, 310, 120, 40)], { fotos: [foto] }))).toEqual([])
    expect(analizar(placa([texto(0, 'golosinas', 600, 500, 300, 60, { conFondo: true })], { fotos: [foto] }))).toEqual([])
  })
  it('fotos que no cargan', () => {
    const p = analizar(placa([], { fotos: [{ caja: { x: 0, y: 0, w: 10, h: 10 }, producto: null, rota: true, esProducto: true }] }))
    expect(p[0]).toMatchObject({ tipo: 'foto-rota', mensaje: 'Una foto de producto no carga' })
  })
  it('contacto de toda la pieza: la tienda (aunque vaya partida o en mayúscula) y el WhatsApp en alguna placa', () => {
    const c = { web: 'tiendaonline.saboryaroma.com', whatsapp: '370 462-1563' }
    expect(revisarContactoPieza([placa([], { todo: 'TIENDAONLINE.\nSABORYAROMA.COM' }), placa([], { todo: 'WhatsApp 3704621563' })], c)).toEqual([])
    expect(revisarContactoPieza([placa([], { todo: 'nada' })], c).map((x) => x.tipo)).toEqual(['sin-tienda', 'sin-whatsapp'])
    expect(revisarContactoPieza([], c)).toEqual([])
  })
  it('juntar resultados: la misma placa con el mismo aviso no se repite', () => {
    const p = { tipo: 'cortado' as const, mensaje: '«A» no entra y queda cortado', caja: null }
    let placas = sumarPlaca([], { nombre: 'Producto 1', ruta: '/r?productos=1', formato: 'feed', problemas: [p] })
    placas = sumarPlaca(placas, { nombre: 'Producto 1', ruta: '/r?productos=2', formato: 'feed', problemas: [p] })
    placas = sumarPlaca(placas, { nombre: 'Producto 1', ruta: '/r?productos=3', formato: 'feed', problemas: [] })
    expect(placas).toHaveLength(1)
    placas = sumarPlaca(placas, { nombre: 'Producto 1', ruta: '/r?productos=4', formato: 'feed', problemas: [p, { ...p, mensaje: 'otro' }] })
    expect(placas).toHaveLength(2)
    expect(placas[1].problemas.map((x) => x.mensaje)).toEqual(['otro'])
    expect(cantidadProblemas({ placas, generales: [] })).toBe(2)
  })
  it('lectura de lo guardado y recorte de los textos largos', () => {
    expect(leerRevision(null)).toBeNull()
    expect(leerRevision({ estado: 'raro', pedido: 'x' })).toBeNull()
    expect(leerRevision({ estado: 'ok', pedido: '2026-12-02T10:00:00Z', placas: 'no' })).toMatchObject({ estado: 'ok', placas: [], generales: [], hechas: 0 })
    expect(recorte('corto')).toBe('corto')
    expect(recorte('x'.repeat(40))).toHaveLength(32)
  })
})
