import { describe, expect, it } from 'vitest'
import { CATALOGO, chipsPortada, elegirParaCatalogo, entranEnCatalogo, gruposCatalogo, grillaCatalogo, MAS, nombreDeMarca, ordenarCatalogo, partirParejo, placasCatalogo } from '../catalogo'
import { cambiarUna, datosCatalogo, esUna, idsDe, limpiarDatos, placasDe, type DatosCatalogo } from '../tipos'
import { posteoCarrusel } from '../posteo'

const prods = (cats: [string, number][]) => {
  let id = 1
  return cats.flatMap(([c, n]) => Array.from({ length: n }, () => ({ id: id++, categoria: c })))
}
const contacto = { web: 'tiendaonline.saboryaroma.com', whatsapp: '370 462-1563', instagram: '@saboryaroma__' }

describe('catálogo de marca', () => {
  it('escribe lindo el nombre de la marca', () => {
    expect(nombreDeMarca('CACHAFAZ')).toBe('Cachafaz')
    expect(nombreDeMarca('LA SERENISIMA')).toBe('La Serenisima')
    expect(nombreDeMarca('3 CORAZONES')).toBe('3 Corazones')
    expect(nombreDeMarca('Granix')).toBe('Granix')
    expect(nombreDeMarca(null)).toBe('la marca')
  })

  it('parte parejo de a 6 y elige la grilla', () => {
    expect(partirParejo(7, 6)).toEqual([4, 3])
    expect(partirParejo(12, 6)).toEqual([6, 6])
    expect(partirParejo(13, 6)).toEqual([5, 4, 4])
    expect(grillaCatalogo(2)).toEqual([2, 1])
    expect(grillaCatalogo(3)).toEqual([3, 1])
    expect(grillaCatalogo(4)).toEqual([2, 2])
    expect(grillaCatalogo(5)).toEqual([3, 2])
    expect(grillaCatalogo(6)).toEqual([3, 2])
  })

  it('agrupa por categoría con sus tandas y «(sigue)»', () => {
    const p = prods([['Golosinas', 7], ['Galletitas', 6], ['Untables', 3]])
    const placas = placasCatalogo(p, [{ categoria: 'Untables', titulo: 'Para untar' }])
    expect(placas.map((x) => [x.titulo, x.ids.length, x.parte])).toEqual([['Golosinas', 4, 1], ['Golosinas', 3, 2], ['Galletitas', 6, 1], ['Para untar', 3, 1]])
  })

  it('si no entran en 8 placas, las categorías chicas van a «Y mucho más»', () => {
    const p = prods([['A', 12], ['B', 12], ['C', 6], ['D', 6], ['E', 2], ['F', 1], ['G', 1]])
    const g = gruposCatalogo(p)
    // Se juntan solo las necesarias (F y G): 2 + 2 + 1 + 1 + 1 + 1 = 8 placas
    expect(g.map((x) => x.categoria)).toEqual(['A', 'B', 'C', 'D', 'E', MAS])
    expect(g.at(-1)!.ids).toHaveLength(2)
    const placas = placasCatalogo(p, [])
    expect(placas).toHaveLength(8)
    expect(placas.at(-1)!.titulo).toBe('Y mucho más')
    expect(chipsPortada(p, [])).toEqual(['A', 'B', 'C', 'D', 'E', 'y mucho más'])
    // Una categoría enorme (La Serenísima: 79 lácteos) nunca se junta en «Y mucho más»
    const g2 = gruposCatalogo(prods([['Lácteos', 44], ['Untables', 3], ['Bebidas', 1]]))
    expect(g2.map((x) => x.categoria)).toEqual(['Lácteos', MAS])
    const grande = Array.from({ length: 88 }, (_, i) => ({ id: i + 1, nombre: `P${i}`, categoria: i < 79 ? 'Lácteos' : i < 87 ? 'Untables' : 'Bebidas', stock: 100 - i }))
    const r = elegirParaCatalogo(grande)
    expect(entranEnCatalogo(r.elegidos)).toBe(r.elegidos.length)
    expect(placasCatalogo(r.elegidos.map((p) => ({ id: p.id, categoria: p.categoria })), [])[0].titulo).toBe('Lácteos')
    // Con el tope de 48 productos nunca pasa de 8 placas
    expect(placasCatalogo(prods([['A', 40], ['B', 8]]), []).length).toBeLessThanOrEqual(CATALOGO.placas)
  })

  it('elige los de más stock hasta el tope y los ordena por categoría', () => {
    const lista = Array.from({ length: 50 }, (_, i) => ({ id: i + 1, nombre: `P${String(i).padStart(2, '0')}`, categoria: i % 3 ? 'Galletitas' : i % 2 ? null : 'Chocolates', stock: i }))
    const { elegidos, afuera } = elegirParaCatalogo(lista)
    // 32 galletitas (6 placas) + 16 de dos categorías chicas no entran en 8 placas: quedan afuera los de menos stock
    expect(entranEnCatalogo(elegidos)).toBe(elegidos.length)
    expect(elegidos.length).toBeGreaterThanOrEqual(40)
    expect(afuera).toBe(50 - elegidos.length)
    expect(elegidos.some((p) => p.id === 50)).toBe(true)
    expect(elegidos.some((p) => p.id === 1 || p.id === 2)).toBe(false)
    expect(elegidos[0].categoria).toBe('Galletitas')
    expect(elegidos.at(-1)!.categoria).toBeNull()
    expect(ordenarCatalogo([{ nombre: 'b', categoria: 'X' }, { nombre: 'a', categoria: 'X' }]).map((x) => x.nombre)).toEqual(['a', 'b'])
  })

  it('hasta 6 productos sale en una imagen; más, carrusel con portada y cierre', () => {
    const chico = datosCatalogo(138, prods([['A', 5]]))
    expect(esUna('catalogo', chico)).toBe(true)
    expect(placasDe('catalogo', chico)).toEqual([{ clave: 'una', nombre: 'Imagen' }])
    const grande = datosCatalogo(138, prods([['Golosinas', 7], ['Galletitas', 6], ['Untables', 3]]))
    expect(esUna('catalogo', grande)).toBe(false)
    expect(placasDe('catalogo', grande).map((p) => p.nombre)).toEqual(['Portada', 'Golosinas 1', 'Golosinas 2', 'Galletitas', 'Untables', 'Cierre'])
    expect(idsDe('catalogo', grande)).toHaveLength(16)
    // Pasarlo a una imagen deja los primeros 6
    const una = cambiarUna('catalogo', grande, true) as DatosCatalogo
    expect(una.productos).toHaveLength(6)
  })

  it('limpia lo que llega: sin repetidos, modelo conocido, tope de 48', () => {
    const d = limpiarDatos('catalogo', {
      marcaId: 138, nombreMarca: '  Cachafaz  ', portada: { modelo: 'otro', kicker: null, titulo: 'Hola / Mundo', chips: false },
      productos: [{ id: 1, nombre: null, categoria: 'A' }, { id: 1, nombre: 'x', categoria: 'A' }, ...prods([['B', 60]]).map((p) => ({ ...p, id: p.id + 10, nombre: null }))],
      titulos: [{ categoria: 'A', titulo: 'Uno' }, { categoria: 'A', titulo: 'Dos' }, { categoria: 'B', titulo: '' }],
      una: { activa: false, titulo: null },
    }) as DatosCatalogo
    expect(d.marcaId).toBe(138)
    expect(d.nombreMarca).toBe('Cachafaz')
    expect(d.portada.modelo).toBe('distribuidores')
    expect(d.portada.chips).toBe(false)
    expect(d.productos).toHaveLength(CATALOGO.productos - 1)
    expect(d.titulos).toEqual([{ categoria: 'A', titulo: 'Dos' }])
  })

  it('arma el texto del posteo con la marca, las categorías y los mayoristas', () => {
    const d = datosCatalogo(138, prods([['Golosinas y Chocolates', 7], ['Galletitas y Tostadas', 6]]))
    const info = Object.fromEntries(d.productos.map((p) => [p.id, { nombre: 'Alfajor', marca: 'CACHAFAZ' }]))
    const t = posteoCarrusel('catalogo', d, info, { ...contacto, enlace: 'tiendaonline.saboryaroma.com/l/ab3k9x' }, ['#SaborYAroma'])
    expect(t).toContain('Somos distribuidores de Cachafaz')
    expect(t).toContain('✔️ Golosinas y chocolates\n✔️ Galletitas y tostadas\n13 productos para elegir.')
    expect(t).toContain('https://tiendaonline.saboryaroma.com/l/ab3k9x')
    expect(t).toContain('Mayoristas: consultá precios por WhatsApp 370 462-1563')
    expect(t).toContain('#Cachafaz')
  })
})
