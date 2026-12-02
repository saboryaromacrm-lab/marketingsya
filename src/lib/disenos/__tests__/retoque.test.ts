import { describe, expect, it } from 'vitest'
import { aplicarRetoque, describirPerillas, esquemaRetoque, notaRetoque } from '../retoque-reglas'
import { ajustesIniciales } from '../reglas'

describe('retoques escritos', () => {
  const ini = ajustesIniciales('nutriofertas')
  it('la IA ve cada perilla con su valor y sus opciones', () => {
    const t = describirPerillas('nutriofertas', ini)
    expect(t).toContain('fondo: ahora durazno')
    expect(t).toContain('escalaTitulo')
    expect(t).toContain('escalaPrecio')
    expect(describirPerillas('lanzamiento', ajustesIniciales('lanzamiento'))).not.toContain('escalaPrecio')
  })
  it('el esquema pide todas las perillas, con los adornos y textos de esa base', () => {
    const e = esquemaRetoque('hojas') as { properties: Record<string, { enum?: string[]; properties?: Record<string, unknown> }>; required: string[] }
    expect(e.required).toContain('explicacion')
    expect(e.properties.destacado.enum).toEqual(['oscuro', 'verde', 'oliva', 'naranja'])
    expect(e.properties.fondo.enum).toContain('crema')
    expect(Object.keys(e.properties.adornos.properties!)).toContain('hojas')
    expect(Object.keys(e.properties.textos.properties!)).toContain('botonPortada')
  })
  it('se aplica sin salirse de la marca: colores, fondos y tamaños fuera de rango no pasan', () => {
    const r = aplicarRetoque('nutriofertas', ini, { escalaTitulo: 1.15, fondo: 'crema', destacado: 'fucsia' as never, escalaPrecio: 3, explicacion: 'Agrandé los títulos y puse el fondo crema.' })
    expect(r.ajustes.escalaTitulo).toBe(1.15)
    expect(r.ajustes.fondo).toBe('crema')
    expect(r.ajustes.destacado).toBe(ini.destacado)
    expect(r.ajustes.escalaPrecio).toBe(1.4)
    expect(r.cambios).toContain('título al 115 %')
    expect(r.explicacion).toBe('Agrandé los títulos y puse el fondo crema.')
    expect(r.noSePuede).toBe('')
  })
  it('lo que no viene queda igual; un texto vacío vuelve al de siempre', () => {
    const r = aplicarRetoque('hojas', ajustesIniciales('hojas'), { textos: { botonPortada: '' } as never, noSePuede: 'No puedo mover la foto.' })
    expect(r.ajustes).toEqual(ajustesIniciales('hojas'))
    expect(r.cambios).toBe('sin cambios')
    expect(r.noSePuede).toBe('No puedo mover la foto.')
  })
  it('la nota de la versión es la frase de Lucas', () => {
    expect(notaRetoque('  títulos   más grandes ')).toBe('«títulos más grandes»')
  })
})
