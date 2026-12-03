import { describe, expect, it } from 'vitest'
import { lugarDePlaca } from '@/lib/disenos/adornos-reglas'
import { claveBase, datosIniciales, limpiarDatos, numeroTanda, placasDe, repartoNutri, repartoParejo, tandas, type DatosHojas, type DatosLanzamiento, type DatosNutriofertas, type DatosRecetas } from '../tipos'
import { textosGrupo } from '../textos'
import type { EstiloCarrusel } from '@/lib/db/esquema'

const ids = (n: number) => Array.from({ length: n }, (_, i) => i + 1)
const suma = (xs: number[]) => xs.reduce((a, b) => a + b, 0)

describe('hasta 20 productos y nunca más de 10 imágenes (lo que acepta Instagram por la API)', () => {
  it('NutriOfertas: de a uno hasta 8; con más, los primeros de a 3 (y uno de a 2 si hace falta)', () => {
    expect(repartoNutri(1)).toEqual([1])
    expect(repartoNutri(8)).toEqual([1, 1, 1, 1, 1, 1, 1, 1])
    expect(repartoNutri(9)).toEqual([2, 1, 1, 1, 1, 1, 1, 1])
    expect(repartoNutri(10)).toEqual([3, 1, 1, 1, 1, 1, 1, 1])
    expect(repartoNutri(19)).toEqual([3, 3, 3, 3, 3, 2, 1, 1])
    expect(repartoNutri(20)).toEqual([3, 3, 3, 3, 3, 3, 1, 1])
    for (let n = 1; n <= 20; n++) {
      const r = repartoNutri(n)
      expect(suma(r)).toBe(n)
      expect(r.length).toBeLessThanOrEqual(8)
      expect(Math.max(...r)).toBeLessThanOrEqual(3)
    }
  })
  it('placas parejas: Lanzamiento de a 6 y Recetas de a 5', () => {
    expect(repartoParejo(6, 6)).toEqual([6])
    expect(repartoParejo(7, 6)).toEqual([4, 3])
    expect(repartoParejo(20, 6)).toEqual([5, 5, 5, 5])
    expect(repartoParejo(20, 5)).toEqual([5, 5, 5, 5])
    expect(repartoParejo(6, 5)).toEqual([3, 3])
    expect(repartoParejo(0, 5)).toEqual([1])
    expect(tandas([3, 3, 1])).toEqual([{ desde: 0, cuantos: 3 }, { desde: 3, cuantos: 3 }, { desde: 6, cuantos: 1 }])
    expect([numeroTanda('productos'), numeroTanda('productos-2'), numeroTanda('ingredientes-4'), numeroTanda('producto-3')]).toEqual([0, 1, 3, 0])
    expect([claveBase('productos-2'), claveBase('ingredientes-3'), claveBase('producto-3'), claveBase('cierre')]).toEqual(['productos', 'ingredientes', 'producto-3', 'cierre'])
  })
  it('con 20 productos ningún estilo pasa de 10 placas', () => {
    for (const estilo of ['nutriofertas', 'lanzamiento', 'recetas', 'hojas'] as EstiloCarrusel[]) {
      const d = limpiarDatos(estilo, datosIniciales(estilo, ids(20)))
      expect(placasDe(estilo, d).length, estilo).toBeLessThanOrEqual(10)
    }
    const n = datosIniciales('nutriofertas', ids(20)) as DatosNutriofertas
    expect(n.productos).toHaveLength(20)
    expect(placasDe('nutriofertas', n).map((p) => p.nombre)).toEqual(['Portada', 'Trío 1', 'Trío 2', 'Trío 3', 'Trío 4', 'Trío 5', 'Trío 6', 'Producto 7', 'Producto 8', 'Cierre'])
    const l = datosIniciales('lanzamiento', ids(20)) as DatosLanzamiento
    expect(placasDe('lanzamiento', l).map((p) => p.clave)).toEqual(['portada', 'productos', 'productos-2', 'productos-3', 'productos-4', 'comoComprar', 'porQue', 'cierre'])
    const r = datosIniciales('recetas', ids(20)) as DatosRecetas
    expect(placasDe('recetas', r).map((p) => p.clave)).toEqual(['portada', 'ingredientes', 'ingredientes-2', 'ingredientes-3', 'ingredientes-4', 'preparacion', 'porQue', 'cierre'])
    const h = datosIniciales('hojas', ids(20)) as DatosHojas
    expect(placasDe('hojas', h)).toHaveLength(10)
  })
  it('NutriOfertas guarda un título por placa (los que faltan salen solos)', () => {
    const d = limpiarDatos('nutriofertas', { ...datosIniciales('nutriofertas', ids(12)), grupos: [{ titulo: 'Para tu / desayuno', linea: 'x', raro: 1 }] }) as DatosNutriofertas
    expect(d.grupos).toHaveLength(8)
    expect(d.grupos[0]).toEqual({ titulo: 'Para tu / desayuno', linea: 'x' })
    expect(d.grupos[1]).toEqual({ titulo: null, linea: null })
    // Carruseles guardados antes (sin «grupos»)
    const viejo = limpiarDatos('nutriofertas', { productos: [{ id: 1 }, { id: 2 }] }) as DatosNutriofertas
    expect(viejo.grupos).toEqual([{ titulo: null, linea: null }, { titulo: null, linea: null }])
  })
  it('textos de la placa de grupo: título y línea de lo común, nombres sin lo repetido', () => {
    const p = (sabor: string) => ({ nombre: `Galletitas Integrales ${sabor} Boccone 145 g`, marca: 'BOCCONE' })
    const t = textosGrupo([{ nombre: null }, { nombre: 'Cacao' }], [p('Chía Limón'), p('Cacao y Maní')], { titulo: null, linea: null })
    expect(t.titulo).toContain('Galletitas integrales')
    expect(t.nombres).toEqual(['Chía limón', 'Cacao'])
    expect(t.automaticos[1]).toBe('Cacao y maní')
    expect(textosGrupo([{ nombre: null }], [p('Avena')], { titulo: 'Mi título', linea: '' }).linea).toBe('')
  })
  it('las placas repetidas llevan los adornos de la primera', () => {
    expect(lugarDePlaca('lanzamiento', 'productos-3')).toBe('productos')
    expect(lugarDePlaca('recetas', 'ingredientes-2')).toBe('ingredientes')
    expect(lugarDePlaca('nutriofertas', 'producto-4')).toBe('producto')
  })
})
