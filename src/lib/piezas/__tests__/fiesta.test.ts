// «Ahorrá y festejá» (09/12/2026): flyer de Promos y NutriOfertas con la cabeza de dos renglones, panel crema,
// casilleros en zigzag (foto a la izquierda, nombre y precio a la derecha) y sin videos.
import { describe, expect, it } from 'vitest'
import { lugaresFiesta, partirPrecio, renglonesFiesta, htmlFiesta } from '../fiesta'
import { datosIniciales, datosParaForma, placasDe, repartoNutriDe, sinPortada, TITULO_NUTRI, type DatosNutriofertas } from '@/lib/carruseles/tipos'
import { htmlPlaca, type ContextoPlaca, type ProductoPieza } from '@/lib/carruseles/plantillas'
import { defDe, formaDe, formaSinVideo, temaDe, TITULO_FIESTA } from '@/lib/disenos/reglas'
import { notaOferta, vigenciaChica } from '@/lib/promos/flyer'
import { limpiarFormatosCarrusel, sinVideos } from '@/lib/video/tipos'

const contacto = { web: 'tiendaonline.saboryaroma.com', whatsapp: '370 462-1563', instagram: '@saboryaroma__' }

describe('reglas de la forma', () => {
  it('existe en NutriOfertas y Promos, sin videos', () => {
    expect(formaDe(temaDe('nutriofertas', { forma: 'fiesta' }))).toBe('fiesta')
    expect(formaDe(temaDe('promo', { forma: 'fiesta' }))).toBe('fiesta')
    expect(defDe('promo', undefined, 'fiesta').grupoFondo).toBe('panel')
    expect(formaSinVideo('fiesta')).toBe(true)
    expect(formaSinVideo('hojas')).toBe(false)
    expect(sinVideos('nutriofertas', 'fiesta')).toBe(true)
    expect(sinVideos('nutriofertas', null)).toBe(false)
    const f = limpiarFormatosCarrusel({ carrusel: true, historia: true, reel: true, videoFeed: true }, undefined, 'nutriofertas', 'fiesta')
    expect(f).toEqual({ carrusel: true, historia: true, reel: false, historiaVideo: false, videoFeed: false })
  })

  it('el título se parte en «/» y si no, después de la primera palabra', () => {
    expect(renglonesFiesta(TITULO_FIESTA)).toEqual(['Ahorrá', 'y festejá'])
    expect(renglonesFiesta('Semana  /  del ahorro')).toEqual(['Semana', 'del ahorro'])
    expect(renglonesFiesta('Ofertas de verano')).toEqual(['Ofertas', 'de verano'])
    expect(renglonesFiesta('Ofertas')).toEqual(['Ofertas', ''])
  })

  it('parte el precio en lo de antes del «$» y el número', () => {
    expect(partirPrecio('$ 2.100')).toEqual(['', '2.100'])
    expect(partirPrecio('3 × $ 5.000')).toEqual(['3 ×', '5.000'])
    expect(partirPrecio('Consultá')).toBeNull()
  })

  it('cantidad mínima y vigencia', () => {
    expect(notaOferta('X6 -15%')).toBe('Llevando 6 o más')
    expect(notaOferta('-10%')).toBeNull()
    expect(vigenciaChica('DEL 10/12 AL 17/12')).toBe('Del 10/12 al 17/12')
  })
})

describe('casilleros', () => {
  it('zigzag: el de la derecha más abajo, dentro del panel', () => {
    for (const alto of [1920, 1350] as const) {
      const n = alto === 1920 ? 6 : 4
      const l = lugaresFiesta(n, alto)
      expect(l).toHaveLength(n)
      for (let i = 1; i < n; i += 2) {
        expect(l[i].x).toBeGreaterThan(l[i - 1].x)
        expect(l[i].y).toBeGreaterThan(l[i - 1].y)
      }
      for (const c of l) expect(c.x + c.w).toBeLessThanOrEqual(1080 - 36)
    }
  })

  it('el último suelto va al medio y uno solo va más grande', () => {
    const tres = lugaresFiesta(3, 1350)
    expect(tres[2].x).toBeGreaterThan(tres[0].x)
    expect(tres[2].x).toBeLessThan(tres[1].x)
    const uno = lugaresFiesta(1, 1350)
    expect(uno[0].foto).toBeGreaterThan(lugaresFiesta(2, 1350)[0].foto)
    expect(lugaresFiesta(0, 1350)).toEqual([])
  })

  it('arma la placa con título, subtítulo, «Precio regular» solo con descuento, y la tienda', () => {
    const tema = temaDe('promo', { forma: 'fiesta' })
    const html = htmlFiesta({
      alto: 1350, titulo: TITULO_FIESTA, tema, contacto, abajo: 'Hasta agotar stock',
      celdas: [
        { nombre: 'Tostadas integrales x 200 g', foto: '/media/1.webp', precio: { texto: '$ 1.304', unidad: 'c/u', antes: '$ 1.630', desde: false, nota: null, pago: null } },
        { nombre: 'Sal marina', foto: '/media/2.webp', precio: { texto: '$ 1.817', unidad: 'c/u', antes: null, desde: false, nota: null, pago: null } },
      ],
    })
    expect(html).toContain('Ahorrá')
    expect(html).toContain('y festejá')
    expect(html).toContain('Sabor y Aroma')
    expect(html.match(/Precio regular/g)).toHaveLength(1)
    expect(html).toContain('tiendaonline.saboryaroma.com')
    expect(html).toContain('370 462-1563')
  })
})

describe('NutriOfertas', () => {
  const prod = (id: number): ProductoPieza => ({ id, nombre: `Producto ${id} 200 g`, marca: 'MARCA', foto: `/media/${id}.webp`, granel: false, categoria: 'Frutos Secos y Semillas', presentaciones: [], frase: null })

  it('placas de 4 parejas, sin portada, con cierre', () => {
    expect(repartoNutriDe(4, 'fiesta')).toEqual([4])
    expect(repartoNutriDe(6, 'fiesta')).toEqual([3, 3])
    expect(repartoNutriDe(9, 'fiesta')).toEqual([3, 3, 3])
    expect(repartoNutriDe(20, 'fiesta')).toEqual([4, 4, 4, 4, 4])
    expect(sinPortada('nutriofertas', 'fiesta')).toBe(true)
    expect(sinPortada('nutriofertas', null)).toBe(false)
    const d = datosIniciales('nutriofertas', [1, 2, 3, 4, 5, 6, 7, 8, 9]) as DatosNutriofertas
    const placas = placasDe('nutriofertas', d, 'fiesta')
    expect(placas.map((p) => p.clave)).toEqual(['producto-0', 'producto-1', 'producto-2', 'cierre'])
    expect(placasDe('nutriofertas', { ...d, extremos: { portada: true, cierre: false } }, 'fiesta')).toHaveLength(3)
    expect(placasDe('nutriofertas', d)[0].clave).toBe('portada')
  })

  it('el título de entrada pasa a «Ahorrá / y festejá» solo si no lo cambió', () => {
    const d = datosIniciales('nutriofertas', [1]) as DatosNutriofertas
    expect(d.portada.titulo).toBe(TITULO_NUTRI)
    expect(datosParaForma('nutriofertas', d, 'fiesta').portada.titulo).toBe(TITULO_FIESTA)
    expect(datosParaForma('nutriofertas', d, null).portada.titulo).toBe(TITULO_NUTRI)
    const propio = { ...d, portada: { ...d.portada, titulo: 'Semana / del ahorro' } }
    expect(datosParaForma('nutriofertas', propio, 'fiesta').portada.titulo).toBe('Semana / del ahorro')
  })

  it('cada placa repite la cabeza con sus productos', () => {
    const d = datosParaForma('nutriofertas', datosIniciales('nutriofertas', [1, 2, 3, 4, 5]) as DatosNutriofertas, 'fiesta')
    const tema = temaDe('nutriofertas', { forma: 'fiesta' })
    const placas = placasDe('nutriofertas', d, 'fiesta')
    const ctx = (n: number): ContextoPlaca => ({
      estilo: 'nutriofertas', datos: d, placa: placas[n], indice: n, productos: new Map([1, 2, 3, 4, 5].map((i) => [i, prod(i)])), semilla: 1, contacto,
      qr: 'data:image/svg+xml,qr', tema, precio: () => ({ texto: '$ 1.000', unidad: 'c/u', antes: null }),
    })
    const a = htmlPlaca(ctx(0))
    expect(a).toContain('Ahorrá')
    expect(a).toContain('/media/1.webp')
    expect(a).toContain('/media/3.webp')
    expect(a).not.toContain('/media/4.webp')
    const b = htmlPlaca(ctx(1))
    expect(b).toContain('Ahorrá')
    expect(b).toContain('/media/4.webp')
    expect(htmlPlaca(ctx(2))).toContain('data:image/svg+xml,qr')
  })
})
