import { describe, expect, it } from 'vitest'
import {
  claveDe, colgada, confianzaDe, cualidadesDelErp, esOficial, esPromesaSalud, limpiarCualidades, limpiarFuentesMarca,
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
