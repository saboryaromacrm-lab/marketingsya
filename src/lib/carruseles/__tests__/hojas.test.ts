import { describe, expect, it } from 'vitest'
import { comienzoComun, fraseGrande, lineaTrio, sinComienzo, tituloTrio, textoPosteo } from '../textos'
import { datosIniciales, idsDe, limpiarDatos, placasDe, placasHojasIniciales, type DatosHojas } from '../tipos'
import { cantidadHojas, hojas, historiaHojas, tieneHistoriaPropia } from '../plantilla-hojas'
import type { ContextoPlaca, ProductoPieza } from '../plantillas'
import { posteoCarrusel } from '../posteo'
import { aplicarTema, temaDe } from '@/lib/disenos/reglas'
import { limpiarFormatosCarrusel, sinVideos } from '@/lib/video/tipos'

const mani = (sabor: string, id: number): ProductoPieza => ({ id, nombre: `Pasta de Maní ${sabor} Entrenuts 370 g`, marca: 'ENTRENUTS', foto: `/media/${id}.webp`, granel: false, categoria: 'Untables y Dulces', presentaciones: [], frase: null })
const almendras: ProductoPieza = { id: 9, nombre: 'Almendras Guara', marca: null, foto: '/media/9.webp', granel: true, categoria: 'Frutos Secos y Semillas', presentaciones: [{ tamano: '1 kg', kg: 1 }], frase: null }

describe('Hojas y letra grande: contenido', () => {
  it('una placa por producto hasta 8; con más, las primeras se juntan de a tres (hasta 10 imágenes)', () => {
    expect(placasHojasIniciales([1, 2, 3]).map((p) => p.tipo)).toEqual(['uno', 'uno', 'uno'])
    const diez = placasHojasIniciales([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    expect(diez.map((p) => p.tipo)).toEqual(['trio', 'uno', 'uno', 'uno', 'uno', 'uno', 'uno', 'uno'])
    expect(diez.flatMap((p) => p.productos.map((x) => x.id))).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    const veinte = placasHojasIniciales(Array.from({ length: 20 }, (_, i) => i + 1))
    expect(veinte.map((p) => p.productos.length)).toEqual([3, 3, 3, 3, 3, 3, 1, 1])
    expect(placasHojasIniciales(Array.from({ length: 30 }, (_, i) => i + 1)).flatMap((p) => p.productos)).toHaveLength(24)
    expect(placasHojasIniciales([])).toHaveLength(1)
  })
  it('limpieza: «uno» con un producto, «trio» hasta 3, hasta 8 placas y tipos desconocidos a «uno»', () => {
    const d = limpiarDatos('hojas', {
      conPrecio: false,
      placas: [
        { tipo: 'uno', productos: [{ id: 1 }, { id: 2 }] },
        { tipo: 'trio', productos: [{ id: 3 }, { id: 4 }, { id: 5 }, { id: 6 }] },
        { tipo: 'raro', productos: [] },
        ...Array.from({ length: 8 }, () => ({ tipo: 'uno', productos: [{ id: 7 }] })),
      ],
    }) as DatosHojas
    expect(d.conPrecio).toBe(false)
    expect(d.placas).toHaveLength(8)
    expect(d.placas[0].productos.map((x) => x.id)).toEqual([1])
    expect(d.placas[1].productos.map((x) => x.id)).toEqual([3, 4, 5])
    expect(d.placas[2]).toMatchObject({ tipo: 'uno', productos: [{ id: null }] })
    expect(placasDe('hojas', d).map((p) => p.nombre)).toEqual(['Portada', 'Producto 1', 'Trío 2', 'Producto 3', 'Producto 4', 'Producto 5', 'Producto 6', 'Producto 7', 'Producto 8', 'Cierre'])
    expect(idsDe('hojas', d)).toEqual([1, 3, 4, 5, 7])
  })
  it('textos que salen solos: frase grande, título y línea del trío, nombres sin lo repetido', () => {
    expect(fraseGrande('Frutos Secos y Semillas')).toBe('Un puñado / de energía / natural')
    expect(fraseGrande(null)).toBe('Lo que / hace bien, / conviene.')
    const nombres = ['Pasta de maní protein cookie & cream', 'Pasta de maní protein salted caramel', 'Pasta de maní con coco']
    expect(comienzoComun(nombres)).toBe('Pasta de maní')
    expect(tituloTrio(nombres)).toBe('Pasta de maní / para cada gusto')
    expect(sinComienzo(nombres[2], 'Pasta de maní')).toBe('Con coco')
    expect(comienzoComun(['Avena', 'Chía'])).toBe('')
    expect(tituloTrio(['Avena', 'Chía'])).toBe('Elegí / tu favorito')
    // Nunca todo el nombre de alguno ni termina en «de»
    expect(comienzoComun(['Pasta de maní', 'Pasta de maní con coco'])).toBe('Pasta')
    expect(lineaTrio([mani('Natural', 1), mani('Con Coco', 2)])).toBe('Entrenuts · 370 g')
    expect(lineaTrio([mani('Natural', 1), almendras])).toBe('')
  })
  it('texto del posteo con el número y los productos', () => {
    const d = datosIniciales('hojas', [1, 2]) as DatosHojas
    const t = posteoCarrusel('hojas', d, { 1: mani('Natural', 1), 2: almendras }, { web: 'tienda.com', whatsapp: '370', instagram: '@sya' }, ['#SaborYAroma'])
    expect(t).toContain('2 productos que te hacen bien en Sabor y Aroma: pasta de maní natural y almendras guara.')
    expect(textoPosteo('hojas', { titulo: 'elegidos', productos: [], contacto: { web: 'w', whatsapp: '1', instagram: '@i' } })).toContain('Elegidos en Sabor y Aroma.')
  })
  it('no lleva videos: los formatos de video se apagan', () => {
    expect(sinVideos('hojas')).toBe(true)
    expect(sinVideos('nutriofertas')).toBe(false)
    expect(limpiarFormatosCarrusel({ carrusel: false, historia: false, reel: true }, undefined, 'hojas')).toEqual({ carrusel: true, historia: false, reel: false, historiaVideo: false, videoFeed: false })
    expect(limpiarFormatosCarrusel({ carrusel: false, historia: true, reel: true }, undefined, 'hojas')).toMatchObject({ carrusel: false, historia: true, reel: false })
    expect(limpiarFormatosCarrusel({ reel: true }, undefined, 'nutriofertas').reel).toBe(true)
  })
})

describe('Hojas y letra grande: placas', () => {
  const productos = new Map<number, ProductoPieza>([[1, mani('Natural', 1)], [2, mani('Con Coco', 2)], [3, mani('Crunchy', 3)], [9, almendras]])
  const d = datosIniciales('hojas', []) as DatosHojas
  const item = (id: number, descuento = 0) => ({ id, nombre: null, linea: null, descuento, frase: null, presentacion: null })
  d.placas = [
    { tipo: 'uno', frase: 'Estas galletas / no paran / de salir', titulo: null, linea: null, productos: [item(1, 10)] },
    { tipo: 'trio', frase: null, titulo: null, linea: null, productos: [item(1), item(2), item(3)] },
    { tipo: 'uno', frase: null, titulo: null, linea: null, productos: [item(9)] },
  ]
  const ctx = (datos: DatosHojas, n: number, tema = temaDe('hojas')): ContextoPlaca => ({
    estilo: 'hojas', datos, placa: placasDe('hojas', datos)[n], indice: n, productos, semilla: 7, contacto: { web: 'tiendaonline.saboryaroma.com', whatsapp: '370 462-1563', instagram: '@saboryaroma__' },
    qr: 'data:image/svg+xml,qr', tema, precio: (x) => ({ texto: '$ 1.000', unidad: 'c/u', antes: x.descuento ? '$ 1.111' : null }),
  })
  it('portada: el número grande es la cantidad de productos; se puede sacar', () => {
    expect(cantidadHojas(d)).toBe(5)
    expect(hojas(ctx(d, 0))).toMatch(/>5<\/div>/)
    expect(hojas(ctx({ ...d, portada: { ...d.portada, numero: false } }, 0))).not.toMatch(/>5<\/div>/)
    expect(hojas(ctx(d, 0))).toContain('Deslizá y conocelos →')
  })
  it('placa de un producto: frase en 3 renglones (el del medio en naranja), precio con «antes»', () => {
    const h = hojas(ctx(d, 1))
    expect(h).toContain('Estas galletas')
    expect(h).toMatch(/color: #ff8f00;">no paran/)
    expect(h).toContain('antes <s>$ 1.111</s>')
    expect(h).toContain('Entrenuts · 370 g')
  })
  it('trío: título y línea en común, nombres sin lo repetido', () => {
    const h = hojas(ctx(d, 2))
    expect(h).toContain('Pasta de maní')
    expect(h).toContain('para cada gusto')
    expect(h).toContain('Con coco')
    expect(h).toContain('Entrenuts · 370 g')
  })
  it('sin precio: no sale ninguna pastilla de precio', () => {
    const sin = { ...d, conPrecio: false }
    for (const n of [1, 2, 3]) expect(hojas(ctx(sin, n))).not.toContain('class="precio"')
    expect(hojas(ctx(d, 3))).toContain('class="precio"')
  })
  it('cierre con QR, tienda, WhatsApp e Instagram', () => {
    const h = hojas(ctx(d, 4))
    expect(h).toContain('data:image/svg+xml,qr')
    expect(h).toContain('WhatsApp 370 462-1563 · @saboryaroma__')
    expect(h).toContain('Escaneá')
  })
  it('historia propia de 1080×1920 para las placas de producto, con el cartel', () => {
    expect(tieneHistoriaPropia('producto-0')).toBe(true)
    expect(tieneHistoriaPropia('portada')).toBe(false)
    const h = historiaHojas(ctx(d, 1))
    expect(h).toContain('content="1080x1920"')
    expect(h).toContain('Estas galletas no paran de salir')
    expect(historiaHojas(ctx(d, 2))).toContain('Pasta de maní para cada gusto')
  })
  it('el diseño: títulos en mayúscula de entrada, letra angosta, y el fondo se cambia con sus hojas', () => {
    const t = temaDe('hojas')
    expect(t.ajustes.mayusculas).toBe(true)
    expect(t.ajustes.letra).toBe('barlow')
    expect(aplicarTema(hojas(ctx(d, 1, t)), t)).toContain('text-transform: uppercase')
    const crema = temaDe('hojas', { fondo: 'crema', mayusculas: false })
    const h = aplicarTema(hojas(ctx(d, 1, crema)), crema)
    expect(h).not.toContain('#DBE8C9')
    expect(h).toContain('#F6EFDF')
    expect(h).toContain('#E9DFC4')
    expect(h).not.toContain('text-transform: uppercase; }</style>')
    expect(hojas(ctx(d, 1, temaDe('hojas', { adornos: { hojas: false } })))).not.toContain('<ellipse')
  })
})
