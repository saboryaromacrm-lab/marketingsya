import { describe, expect, it } from 'vitest'
import { adentroDelRecuadro, cajaDelLogo } from '../logos-reglas'

// Imagen RGBA de prueba: fondo, recuadro opcional y rectángulos pintados
function imagen(ancho: number, alto: number, fondo: [number, number, number, number]) {
  const px = new Uint8Array(ancho * alto * 4)
  for (let i = 0; i < ancho * alto; i++) px.set(fondo, i * 4)
  const pintar = (x0: number, y0: number, w: number, h: number, c: [number, number, number, number]) => {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) px.set(c, (y * ancho + x) * 4)
  }
  const recuadro = (grosor: number, c: [number, number, number, number]) => {
    pintar(0, 0, ancho, grosor, c); pintar(0, alto - grosor, ancho, grosor, c)
    pintar(0, 0, grosor, alto, c); pintar(ancho - grosor, 0, grosor, alto, c)
  }
  return { px, pintar, recuadro }
}
const BLANCO: [number, number, number, number] = [255, 255, 255, 255]
const GRIS: [number, number, number, number] = [190, 190, 190, 255]
const NEGRO: [number, number, number, number] = [20, 20, 20, 255]

describe('logo con recuadro', () => {
  it('saca el recuadro y el blanco (como el de Cuarto Creciente)', () => {
    const { px, pintar, recuadro } = imagen(200, 200, BLANCO)
    recuadro(2, GRIS)
    pintar(30, 75, 140, 50, NEGRO)
    const c = adentroDelRecuadro(px, 200, 200, 4)!
    expect(c).not.toBeNull()
    // La caja abraza al logo con un poco de aire (3 %)
    expect(c.left).toBeLessThanOrEqual(30)
    expect(c.left).toBeGreaterThanOrEqual(24)
    expect(c.left + c.width).toBeGreaterThanOrEqual(170)
    expect(c.left + c.width).toBeLessThanOrEqual(176)
    expect(c.top).toBeLessThanOrEqual(75)
    expect(c.top + c.height).toBeGreaterThanOrEqual(125)
  })

  it('también con fondo transparente adentro y un renglón vacío antes de la línea', () => {
    const { px, pintar } = imagen(220, 160, [0, 0, 0, 0])
    // La línea empieza en el píxel 1 (el recorte anterior dejó un renglón suavizado)
    pintar(1, 1, 218, 3, GRIS); pintar(1, 156, 218, 3, GRIS); pintar(1, 1, 3, 158, GRIS); pintar(216, 1, 3, 158, GRIS)
    pintar(60, 50, 100, 60, NEGRO)
    const c = adentroDelRecuadro(px, 220, 160, 4)
    expect(c).toMatchObject({ left: 57, top: 47, width: 106, height: 66 })
  })

  it('no toca un logo sin recuadro', () => {
    const { px, pintar } = imagen(200, 100, BLANCO)
    pintar(0, 20, 200, 60, NEGRO)
    expect(adentroDelRecuadro(px, 200, 100, 4)).toBeNull()
  })

  it('no toca un logo con fondo de color (la «línea» es todo el logo)', () => {
    const { px, pintar } = imagen(200, 120, BLANCO)
    pintar(0, 0, 200, 120, [11, 59, 46, 255])
    pintar(40, 40, 120, 40, BLANCO)
    expect(adentroDelRecuadro(px, 200, 120, 4)).toBeNull()
  })

  it('no toca un recuadro que es parte del dibujo (sin aire entre la línea y el logo)', () => {
    const { px, pintar, recuadro } = imagen(200, 200, BLANCO)
    recuadro(2, GRIS)
    pintar(3, 60, 194, 80, NEGRO)
    expect(adentroDelRecuadro(px, 200, 200, 4)).toBeNull()
  })

  it('un recuadro vacío o una imagen chica no se tocan', () => {
    const a = imagen(200, 200, BLANCO)
    a.recuadro(2, GRIS)
    expect(adentroDelRecuadro(a.px, 200, 200, 4)).toBeNull()
    const b = imagen(30, 30, BLANCO)
    b.recuadro(1, GRIS)
    b.pintar(10, 10, 10, 10, NEGRO)
    expect(adentroDelRecuadro(b.px, 30, 30, 4)).toBeNull()
  })
})

describe('logo con blanco alrededor', () => {
  it('saca el cuadrado blanco (como el de Natuzen)', () => {
    const { px, pintar } = imagen(200, 200, BLANCO)
    pintar(40, 80, 120, 30, NEGRO)
    expect(cajaDelLogo(px, 200, 200, 4)).toEqual({ left: 36, top: 76, width: 128, height: 38 })
  })

  it('con recuadro, usa la regla del recuadro', () => {
    const { px, pintar, recuadro } = imagen(200, 200, BLANCO)
    recuadro(2, GRIS)
    pintar(30, 75, 140, 50, NEGRO)
    expect(cajaDelLogo(px, 200, 200, 4)).toEqual(adentroDelRecuadro(px, 200, 200, 4))
  })

  it('un logo que ya llega al borde o un logo blanco sobre transparente quedan como vienen', () => {
    const a = imagen(200, 100, BLANCO)
    a.pintar(2, 2, 196, 96, NEGRO)
    expect(cajaDelLogo(a.px, 200, 100, 4)).toBeNull()
    const b = imagen(200, 100, [0, 0, 0, 0])
    b.pintar(20, 20, 160, 60, BLANCO)
    expect(cajaDelLogo(b.px, 200, 100, 4)).toBeNull()
  })
})
