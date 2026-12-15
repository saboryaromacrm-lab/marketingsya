import { describe, expect, it } from 'vitest'
import { ajustesIniciales, aplicarTema, cambiarLetras, CURSIVA_MAX, BASES_DISENO, cssTitulos, DEF_BASES, describirCambios, esBaseDiseno, limpiarAjustes, reemplazosDe, temaDe, tipoDeBase } from '../reglas'

describe('ajustes', () => {
  it('los iniciales de cada base no cambian nada', () => {
    for (const b of BASES_DISENO) {
      expect(reemplazosDe(temaDe(b))).toEqual([])
      expect(limpiarAjustes(b, ajustesIniciales(b))).toEqual(ajustesIniciales(b))
    }
  })
  it('letra de la marca (15/12/2026): lo nuevo sale con Anton y Roboto Condensed; lo guardado de antes no cambia', () => {
    for (const b of BASES_DISENO) {
      expect(ajustesIniciales(b)).toMatchObject({ letra: 'anton', letraTextos: 'roboto' })
      const viejo = limpiarAjustes(b, {})
      expect(viejo.letraTextos).toBe('nunito')
      expect(viejo.letra).toBe(DEF_BASES[b].letra)
    }
    const html = `<html><head><style>
@font-face { font-family: Nunito; src: url('/fuentes/nunito-latin.woff2') format('woff2'); font-weight: 200 1000; font-style: normal; }
@font-face { font-family: Nunito; src: url('/fuentes/nunito-latin-italica.woff2') format('woff2'); font-style: italic; }
@font-face { font-family: Fraunces; src: url('/fuentes/fraunces-latin.woff2') format('woff2'); font-weight: 100 900; font-style: normal; }
@font-face { font-family: Fraunces; src: url('/fuentes/fraunces-latin-italica.woff2') format('woff2'); font-style: italic; }
@font-face { font-family: "Barlow Condensed"; src: url('/fuentes/barlow-condensed-800.woff2') format('woff2'); }
</style></head><body></body></html>`
    expect(cambiarLetras(html, { letra: 'fraunces', letraTextos: 'nunito' })).toBe(html)
    const r = cambiarLetras(html, { letra: 'anton', letraTextos: 'roboto' })
    expect(r).toContain("font-family: Nunito; src: url('/fuentes/roboto-condensed-latin.woff2')")
    expect(r).toContain("font-family: Nunito; src: url('/fuentes/roboto-condensed-latin-italica.woff2')")
    expect(r).toContain("font-family: Fraunces; src: url('/fuentes/anton-latin.woff2')")
    expect(r).toContain("font-family: Fraunces; src: url('/fuentes/fraunces-latin-italica.woff2')") // la cursiva de los detalles queda
    expect(r).toContain(`font-family: "Barlow Condensed"; src: url('/fuentes/anton-latin.woff2')`)
    expect(r).toContain('size-adjust: 84%')
    expect(r).toMatch(/\.precio b, \.pastilla b \{ font-family: Titulos/)
    // la cursiva es para detalles chicos: lo más grande que el tope pasa a derecha (el AJUSTE lo lee de este meta)
    expect(r).toContain(`<meta name="cursiva-max" content="${CURSIVA_MAX}">`)
    expect(CURSIVA_MAX).toBeGreaterThanOrEqual(60) // «NutriOferta» (52 px) y «de la semana» (60 px) quedan en cursiva
    expect(r).toMatch(/font-family: Fraunces; src: url\('\/fuentes\/anton-latin\.woff2'\)[^}]*font-style: normal/)
    expect(cambiarLetras(html, { letra: 'fraunces', letraTextos: 'nunito' })).not.toContain('cursiva-max')
    expect(cssTitulos(temaDe('hojas', ajustesIniciales('hojas')))).toContain("url('/fuentes/anton-latin.woff2')")
  })
  it('descarta lo que no es de la marca o está fuera de rango', () => {
    const a = limpiarAjustes('nutriofertas', { destacado: 'fucsia', principal: 'oliva', fondo: 'rojo', letra: 'comic', escalaTitulo: 9, escalaPrecio: 0.1, adornos: { hojas: false, otro: false }, textos: { kicker: '  Súper   oferta ', nada: 'x' } })
    expect(a.destacado).toBe('naranja')
    expect(a.principal).toBe('oliva')
    expect(a.fondo).toBe('durazno')
    expect(a.letra).toBe('fraunces')
    expect(a.escalaTitulo).toBe(1.3)
    expect(a.escalaPrecio).toBe(0.8)
    expect(a.adornos).toEqual({ hojas: false, puntos: true, pincel: true, sello: true })
    expect(a.textos.kicker).toBe('Súper oferta')
    expect('nada' in a.textos).toBe(false)
  })
  it('sin precio en la base, la escala del precio queda en 1', () => {
    expect(limpiarAjustes('lanzamiento', { escalaPrecio: 1.3 }).escalaPrecio).toBe(1)
  })
  it('un texto vacío vuelve al de siempre y los largos se cortan', () => {
    const def = DEF_BASES.promo.textos.find((t) => t.clave === 'rotuloPrecio')!
    expect(limpiarAjustes('promo', { textos: { rotuloPrecio: '   ' } }).textos.rotuloPrecio).toBe(def.defecto)
    expect(limpiarAjustes('promo', { textos: { rotuloPrecio: 'x'.repeat(200) } }).textos.rotuloPrecio).toHaveLength(def.max)
  })
  it('bases y tipos', () => {
    expect(esBaseDiseno('promo')).toBe(true)
    expect(esBaseDiseno('otra')).toBe(false)
    expect(tipoDeBase('recetas')).toBe('carrusel')
    expect(tipoDeBase('promo')).toBe('promo')
  })
})

describe('tema', () => {
  it('escalas, adornos y textos', () => {
    const t = temaDe('nutriofertas', { escalaTitulo: 1.1, escalaPrecio: 1.2, adornos: { sello: false }, textos: { kicker: 'Oferta sana' } })
    expect(t.t(100)).toBe(110)
    expect(t.p(50)).toBe(60)
    expect(t.adorno('sello')).toBe(false)
    expect(t.adorno('hojas')).toBe(true)
    expect(t.texto('kicker')).toBe('Oferta sana')
    expect(t.texto('rotuloPrecio')).toBe('Precio NutriOferta')
    expect(t.color('destacado')).toBe('#ff8f00')
  })
  it('la letra elegida va en la familia Titulos', () => {
    expect(cssTitulos(temaDe('promo', { letra: 'barlow' }))).toContain('barlow-condensed-800.woff2')
    expect(cssTitulos(temaDe('promo'))).toContain("font-family: Titulos")
  })
})

describe('aplicarTema', () => {
  const html = '<html><head></head><body style="color:#FF8F00;background:#137a52"><i style="color:#ff8f00aa"></i><b style="fill:#FFD7A3"></b><img src="/piezas/pincel-verde.svg"></body></html>'
  it('sin cambios devuelve lo mismo', () => {
    expect(aplicarTema(html, temaDe('nutriofertas'))).toBe(html)
  })
  it('intercambia colores de una sola pasada (naranja ↔ verde no se deshace)', () => {
    const r = aplicarTema(html, temaDe('nutriofertas', { destacado: 'verde', principal: 'naranja' }))
    expect(r).toContain('color:#137a52;background:#ff8f00')
    // un color más largo que empieza igual no se toca
    expect(r).toContain('#ff8f00aa')
  })
  it('el fondo cambia sus colores y el trazo de pincel que le va', () => {
    const r = aplicarTema(html, temaDe('nutriofertas', { fondo: 'lima' }))
    expect(r).toContain('fill:#CDE3BC')
    expect(r).toContain('/piezas/pincel-lima.svg')
  })
  it('el papel de Lanzamiento lleva el color elegido encima de la textura', () => {
    const r = aplicarTema(`<div style="background-color: #F6EFDF; background-image: url('/piezas/papel.svg');">`, temaDe('lanzamiento', { fondo: 'verdeClaro' }))
    expect(r).toBe(`<div style="background-color: #E8F0DC; background-image: linear-gradient(#E8F0DCd9, #E8F0DCd9), url('/piezas/papel.svg');">`)
  })
  it('el fondo liso del flyer no reemplaza colores (el blanco es también el de las letras)', () => {
    expect(reemplazosDe(temaDe('promo', { fondo: 'crema' }))).toEqual([])
    expect(temaDe('promo', { fondo: 'crema' }).fondo[0]).toBe('#FBF4E6')
  })
  it('mayúsculas por CSS en los títulos', () => {
    expect(aplicarTema(html, temaDe('recetas', { mayusculas: true }))).toMatch(/text-transform: uppercase; }<\/style><\/head>/)
  })
})

describe('describirCambios', () => {
  it('dice qué cambió', () => {
    const a = ajustesIniciales('recetas')
    const b = limpiarAjustes('recetas', { ...a, fondo: 'crema', letra: 'barlow', escalaTitulo: 1.1, adornos: { ...a.adornos, sello: false }, textos: { ...a.textos, historia: 'Hoy cocinamos' } })
    expect(describirCambios('recetas', a, b)).toBe('fondo crema, letra Barlow Condensed, título al 110 %, sin sellos redondos, 1 texto fijo')
    expect(describirCambios('recetas', a, a)).toBe('sin cambios')
  })
})
