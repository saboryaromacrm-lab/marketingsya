import { describe, expect, it } from 'vitest'
import {
  claveDe, colgada, confianzaDe, cualidadesDelErp, efectivas, eleccionValida, esOficial, marcaEligio, muestraMarca, esPromesaSalud, limpiarCualidades, limpiarFuentesMarca,
  limpiarPastillas, limpiarRespuestaIA, limpiarTexto, limpiarUrlMarca, limpiarUso, unirCualidades, type Cualidad,
} from '../reglas'

const marca = { web: 'https://molinosdelbosque.com.ar', instagram: 'https://www.instagram.com/molinosdelbosque', facebook: null }

describe('cualidades', () => {
  it('saca las promesas de salud', () => {
    expect(esPromesaSalud('Baja el colesterol')).toBe(true)
    expect(esPromesaSalud('Ayuda a la digestión')).toBe(true)
    expect(esPromesaSalud('Ideal para bajar de peso')).toBe(true)
    expect(esPromesaSalud('Sin TACC')).toBe(false)
    expect(esPromesaSalud('Ideal para el desayuno y la merienda')).toBe(false)
    expect(esPromesaSalud('Superalimento', ['superalimento'])).toBe(true)
  })

  it('deja los textos prolijos', () => {
    expect(limpiarTexto('  SIN TACC. ', 26)).toBe('Sin TACC')
    expect(limpiarTexto('«ideal para la vianda»', 50)).toBe('Ideal para la vianda')
    expect(limpiarTexto('x'.repeat(30), 26)).toBeNull()
    expect(limpiarTexto(3, 26)).toBeNull()
  })

  it('los sinónimos cuentan como uno', () => {
    expect(claveDe('Libre de gluten')).toBe('sin tacc')
    expect(claveDe('Apto celíacos')).toBe('sin tacc')
    expect(claveDe('Sin T.A.C.C.')).toBe('sin tacc')
    expect(claveDe('Sin azúcares agregados')).toBe('sin azucar')
  })

  it('la fuente oficial la decidimos nosotros por el dominio o la cuenta', () => {
    expect(esOficial('https://www.molinosdelbosque.com.ar/productos/light', marca)).toBe(true)
    expect(esOficial('https://instagram.com/molinosdelbosque/p/abc', marca)).toBe(true)
    expect(esOficial('https://instagram.com/otra/p/abc', marca)).toBe(false)
    expect(esOficial('https://articulo.mercadolibre.com.ar/MLA-1', marca)).toBe(false)
    expect(limpiarUrlMarca('@MolinosDelBosque', 'instagram')).toBe('https://www.instagram.com/molinosdelbosque')
    expect(limpiarUrlMarca('www.molinosdelbosque.com.ar/inicio')).toBe('https://molinosdelbosque.com.ar')
    expect(limpiarUrlMarca('https://www.mercadolibre.com.ar/tienda/x')).toBeNull()
  })

  it('dice de dónde salió y cuánto creerle', () => {
    const c = (x: Partial<Cualidad>): Cualidad => ({ texto: 'Sin TACC', tipo: 'sello', fuentes: [], ...x })
    expect(confianzaDe(c({ envase: true })).texto).toBe('del envase')
    expect(confianzaDe(c({ fuentes: [{ url: 'https://molinosdelbosque.com.ar/a', titulo: 'a' }] }), { ...marca, estado: 'listo', confirmadas: true }).texto).toBe('de la web oficial')
    expect(confianzaDe(c({ fuentes: [{ url: 'https://a.com/1', titulo: 'a' }, { url: 'https://www.b.com/2', titulo: 'b' }, { url: 'https://a.com/3', titulo: 'a' }] })).texto).toBe('en 2 sitios')
    expect(confianzaDe(c({ fuentes: [{ url: 'https://a.com/1', titulo: 'a' }] })).nivel).toBe('uno')
    expect(confianzaDe(c({ erp: true })).texto).toBe('del ERP')
    expect(confianzaDe(c({ mano: true })).nivel).toBe('mano')
  })

  it('lo del ERP sale del nombre y las etiquetas', () => {
    const t = cualidadesDelErp({ nombre: 'Tostada de Arroz Light Carilo x150g', etiquetas: ['SIN SAL'] }).map((c) => c.texto)
    expect(t).toEqual(['Sin sal agregada', 'Light'])
    expect(cualidadesDelErp({ nombre: 'Integral sin TACC', etiquetas: [] }).map((c) => c.texto)).toEqual(['Sin TACC', 'Integral'])
  })

  it('limpia lo que devuelve la IA: fuentes reales, sin promesas, envase solo con foto', () => {
    const vistas = new Set(['https://newgarden.com.ar/sin-sal.html', 'https://articulo.mercadolibre.com.ar/MLA-1'])
    const json = {
      cualidades: [
        { tipo: 'sello', texto: 'SIN TACC', fuentes: [{ url: 'https://newgarden.com.ar/sin-sal.html', titulo: 'New Garden' }, { url: 'https://inventada.com/x', titulo: 'x' }] },
        { tipo: 'sello', texto: 'Libre de gluten', fuentes: [{ url: 'https://articulo.mercadolibre.com.ar/MLA-1', titulo: 'ML' }] },
        { tipo: 'sello', texto: 'Baja el colesterol', fuentes: [{ url: 'https://newgarden.com.ar/sin-sal.html', titulo: 'x' }] },
        { tipo: 'sello', texto: 'Sin azúcar agregada', fuentes: [], envase: true },
        { tipo: 'uso', texto: 'Ideal para el desayuno', fuentes: [{ url: 'https://inventada.com/y', titulo: 'y' }] },
        { tipo: 'otro', texto: 'Rico' },
      ],
    }
    const conFoto = limpiarRespuestaIA(json, { urlsVistas: vistas, conFoto: true })
    expect(conFoto.descartadas).toBe(1)
    expect(conFoto.items.map((c) => c.texto)).toEqual(['Sin azúcar agregada', 'Sin TACC'])
    expect(conFoto.items[1].fuentes.map((f) => f.url)).toEqual(['https://newgarden.com.ar/sin-sal.html', 'https://articulo.mercadolibre.com.ar/MLA-1'])
    const sinFoto = limpiarRespuestaIA(json, { urlsVistas: vistas, conFoto: false })
    expect(sinFoto.items.map((c) => c.texto)).toEqual(['Sin TACC'])
    expect(limpiarRespuestaIA(null, { urlsVistas: vistas, conFoto: false }).items).toEqual([])
  })

  it('une las listas: el texto del ERP gana y lo más seguro va primero', () => {
    const ia: Cualidad[] = [
      { texto: 'Ideal para el desayuno', tipo: 'uso', fuentes: [{ url: 'https://a.com', titulo: 'a' }] },
      { texto: 'Gluten free', tipo: 'sello', fuentes: [{ url: 'https://a.com', titulo: 'a' }] },
      { texto: 'Vegano', tipo: 'sello', fuentes: [{ url: 'https://a.com', titulo: 'a' }, { url: 'https://b.com', titulo: 'b' }] },
    ]
    const u = unirCualidades(ia, [{ texto: 'Sin TACC', tipo: 'sello', fuentes: [], erp: true }])
    expect(u.map((c) => c.texto)).toEqual(['Sin TACC', 'Vegano', 'Ideal para el desayuno'])
    expect(u[0].fuentes).toHaveLength(1)
  })

  it('pastillas: hasta 3, sin repetir y sin promesas; el uso también se limpia', () => {
    expect(limpiarPastillas(['sin tacc', 'Libre de gluten', 'Light', 'Cura todo', 'Integral', 'Vegano'])).toEqual(['Sin tacc', 'Light', 'Integral'])
    expect(limpiarPastillas('x')).toEqual([])
    expect(limpiarUso('  ideal para la merienda. ')).toBe('Ideal para la merienda')
    expect(limpiarUso('Previene la diabetes')).toBeNull()
  })

  it('lo guardado se revisa al leerlo', () => {
    const c = limpiarCualidades({ estado: 'raro', items: [{ tipo: 'sello', texto: 'Sin TACC', fuentes: [{ url: 'javascript:alert(1)' }, { url: 'https://a.com', titulo: 'A' }] }, { tipo: 'sello', texto: 'Antioxidante' }] })
    expect(c?.estado).toBe('listo')
    expect(c?.items).toEqual([{ texto: 'Sin TACC', tipo: 'sello', fuentes: [{ url: 'https://a.com', titulo: 'A' }] }])
    expect(limpiarCualidades('x')).toBeNull()
    const m = limpiarFuentesMarca({ web: 'javascript:alert(1)', instagram: '@molinosdelbosque', confirmadas: 'si', nombreEnvase: 'Molinos del Bosque' })
    expect(m).toMatchObject({ web: null, instagram: 'https://www.instagram.com/molinosdelbosque', confirmadas: false, nombreEnvase: 'Molinos del Bosque' })
    expect(colgada(new Date(Date.now() - 11 * 60_000).toISOString())).toBe(true)
    expect(colgada(new Date().toISOString())).toBe(false)
  })
})

describe('cualidades de la marca', () => {
  const marca = { pastillas: ['Sin TACC', 'Sin conservantes'], uso: 'Ideal para el desayuno' }

  it('el producto lleva lo de la marca hasta que se cambia en el producto', () => {
    expect(efectivas({ propias: false, pastillas: [], uso: null }, marca)).toEqual({ ...marca, comoMarca: true })
    expect(efectivas({ propias: true, pastillas: ['Integral'], uso: null }, marca)).toEqual({ pastillas: ['Integral'], uso: null, comoMarca: false })
    // Sin marca (granel), siempre lo suyo
    expect(efectivas({ propias: false, pastillas: ['Sin sal agregada'], uso: null }, null)).toEqual({ pastillas: ['Sin sal agregada'], uso: null, comoMarca: false })
    expect(marcaEligio(marca)).toBe(true)
    expect(marcaEligio({ pastillas: [], uso: null })).toBe(false)
    expect(marcaEligio(null)).toBe(false)
  })

  it('solo se elige lo que está en las listas del producto o de la marca, hasta 3', () => {
    const delProducto: Cualidad[] = [{ texto: 'Integral', tipo: 'sello', fuentes: [], erp: true }]
    const deLaMarca: Cualidad[] = [
      { texto: 'Sin TACC', tipo: 'sello', fuentes: [], envase: true, envases: 3 },
      { texto: 'Sin conservantes', tipo: 'sello', fuentes: [], envase: true },
      { texto: 'Kosher', tipo: 'sello', fuentes: [], envase: true },
      { texto: 'Ideal para el desayuno', tipo: 'uso', fuentes: [], envase: true },
    ]
    expect(eleccionValida(['Sin TACC', 'Integral', 'Baja el colesterol', 'Inventada', 'Kosher', 'Sin conservantes'], 'Ideal para el desayuno', [delProducto, deLaMarca]))
      .toEqual({ pastillas: ['Sin TACC', 'Integral', 'Kosher'], uso: 'Ideal para el desayuno' })
    expect(eleccionValida(['Integral'], 'Para la vianda', [deLaMarca])).toEqual({ pastillas: [], uso: null })
  })

  it('«en N envases» con las fotos que se mandaron (nunca más)', () => {
    const urls = new Set(['https://www.molinosdelbosque.com.ar/productos'])
    const r = limpiarRespuestaIA({ cualidades: [
      { texto: 'Sin TACC', tipo: 'sello', envases: 7, fuentes: [] },
      { texto: 'Kosher', tipo: 'sello', envases: 1, fuentes: [] },
      { texto: 'Sin conservantes', tipo: 'sello', envases: 0, fuentes: [{ url: 'https://www.molinosdelbosque.com.ar/productos', titulo: 'Productos' }] },
      { texto: 'Vegano', tipo: 'sello', envases: 0, fuentes: [] },
    ] }, { urlsVistas: urls, conFoto: true, fotos: 3 })
    expect(r.items.map((c) => [c.texto, confianzaDe(c, { estado: 'listo', confirmadas: true, web: 'https://molinosdelbosque.com.ar' }).texto])).toEqual([
      ['Sin TACC', 'en 3 envases'], ['Kosher', 'del envase'], ['Sin conservantes', 'de la web oficial'],
    ])
    // Sin fotos, «envases» no cuenta
    expect(limpiarRespuestaIA({ cualidades: [{ texto: 'Sin TACC', tipo: 'sello', envases: 2, fuentes: [] }] }, { urlsVistas: urls, conFoto: false }).items).toEqual([])
    // Al leerlo de la base se conserva
    expect(limpiarCualidades({ estado: 'listo', items: [{ texto: 'Sin TACC', tipo: 'sello', fuentes: [], envase: true, envases: 3 }] })?.items[0].envases).toBe(3)
  })

  it('para la búsqueda de la marca van primero los envases de la pieza', () => {
    const todos = [{ id: 1, foto: true }, { id: 2, foto: false }, { id: 3, foto: true }, { id: 4, foto: true }, { id: 5, foto: true }]
    const m = muestraMarca([5, 2], todos)
    expect(m.fotos.map((x) => x.id)).toEqual([5, 1, 3])
    expect(m.nombres.map((x) => x.id)).toEqual([2, 5, 1, 3, 4])
  })
})
