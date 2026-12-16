import { describe, expect, it } from 'vitest'
import { conEntradas } from '@/lib/carruseles/entradas'
import { datosIniciales } from '@/lib/carruseles/tipos'
import {
  alinear, cambiosLibre, cssCambios, datosAjuste, fotosParaBorrar, fotosUsadas, htmlSumado, imantar, insertarLibre, limpiarEntradas, limpiarLibre, limpiarSumado,
  moverCapa, nombreParte, partesLibre, QR_MINIMO, repartir, TAM_MINIMO, textoConVariables, usaQR, type LugarLibre, type Paleta,
} from '../libre-reglas'
import { ENTRADAS } from '../entradas'
import { marcarLugaresIA } from '../plantilla-ia'
import { aplicarTema, limpiarAjustes, temaDe } from '../reglas'

const P: Paleta = { destacado: '#ff8f00', principal: '#0b3b2e', oscuro: '#0b3b2e', verde: '#137a52', oliva: '#6E9A35', naranja: '#ff8f00', blanco: '#ffffff', crema: '#FBF5E6' }
const vacio = (): LugarLibre => ({ cambios: {}, copias: [], sumados: [] })
const PLACA = '<html><head><title>x</title></head><body><div class="placa"><h1 data-el="titulo">Hola</h1><img data-el="logo" src="/marca/x.svg"></div><script>(async () => {})()</script></body></html>'

describe('limpiar lo hecho a mano', () => {
  it('solo los lugares de la base, y los lugares sin nada no se guardan', () => {
    const l = limpiarLibre(['portada', 'cierre'], {
      portada: { cambios: { titulo: { dx: 20 } }, copias: [], sumados: [] },
      cierre: { cambios: {}, copias: [], sumados: [] },
      inventado: { cambios: { titulo: { dx: 5 } } },
    })
    expect(Object.keys(l)).toEqual(['portada'])
    expect(limpiarLibre(['portada'], 'cualquier cosa')).toEqual({})
  })

  it('los números quedan dentro de los límites y lo que no cambia nada no se guarda', () => {
    const l = limpiarLibre(['portada'], { portada: { cambios: {
      titulo: { dx: 99999, dy: -99999, escala: 50, giro: 720, opacidad: 0, z: 1000 },
      nada: { dx: 0, escala: 1, opacidad: 1 },
      'MAL clave': { dx: 3 },
    } } })
    expect(l.portada.cambios.titulo).toEqual({ dx: 1600, dy: -2200, escala: 4, giro: 180, opacidad: 0.1, z: 50 })
    expect(Object.keys(l.portada.cambios)).toEqual(['titulo'])
  })

  it('el logo no se gira ni se pinta, y el QR no se achica de más (reglas del manual y que escanee)', () => {
    const l = limpiarLibre(['cierre'], { cierre: { cambios: {
      logo: { giro: 30, color: 'naranja', letra: 'cursiva', dx: 10 },
      qr: { escala: 0.2, giro: 10 },
    } } })
    expect(l.cierre.cambios.logo).toEqual({ dx: 10 })
    expect(l.cierre.cambios.qr).toEqual({ escala: 0.6 })
  })

  it('colores: los de la marca o uno elegido en hex; nada de CSS de afuera', () => {
    const l = limpiarLibre(['portada'], { portada: { cambios: {
      titulo: { color: 'naranja' }, bajada: { color: '#12ab34' }, texto: { color: 'red; background: url(x)' },
    } } })
    expect(l.portada.cambios.titulo.color).toBe('naranja')
    expect(l.portada.cambios.bajada.color).toBe('#12ab34')
    expect(l.portada.cambios.texto).toBeUndefined()
  })

  it('las copias: hasta 6, con id propio y de una parte de la plantilla; sus cambios solo si la copia existe', () => {
    const copias = Array.from({ length: 9 }, (_, i) => ({ id: `c${i + 1}`, de: 'titulo' }))
    const l = limpiarLibre(['portada'], { portada: { copias: [...copias, { id: 'c1', de: 'titulo' }, { id: 'c99', de: 'c1' }], cambios: { c2: { dy: 40 }, c50: { dy: 10 } } } })
    expect(l.portada.copias).toHaveLength(6)
    expect(l.portada.cambios).toEqual({ c2: { dy: 40 } })
  })

  it('los sumados: letra nunca más chica que la mínima, QR nunca más chico que el mínimo, logo sin giro', () => {
    expect(limpiarSumado({ id: 'a1', tipo: 'texto', texto: 'Hola', tam: 6 })).toMatchObject({ tam: TAM_MINIMO })
    expect(limpiarSumado({ id: 'a2', tipo: 'qr', ancho: 50, giro: 20 })).toMatchObject({ ancho: QR_MINIMO, giro: 0 })
    expect(limpiarSumado({ id: 'a3', tipo: 'logo', logo: 'inventado', giro: 45 })).toMatchObject({ logo: 'circular-verde', giro: 0 })
    expect(limpiarSumado({ id: 'a4', tipo: 'texto', texto: '   ' })).toBeNull()
    expect(limpiarSumado({ id: 'A MAL', tipo: 'texto', texto: 'x' })).toBeNull()
    expect(limpiarSumado({ id: 'a5', tipo: 'forma', forma: 'estrella' })).toBeNull()
    expect(limpiarSumado({ id: 'a6', tipo: 'forma', forma: 'flecha', texto: 'no va' })).toMatchObject({ texto: '' })
  })

  it('fotos sumadas: solo las nuestras (subidas al diseño o del catálogo), nunca de afuera', () => {
    const foto = (src: string) => limpiarSumado({ id: 'f1', tipo: 'foto', src })
    expect(foto('/media/disenos/fotos/abc123.webp')).not.toBeNull()
    expect(foto('/media/erp/productos/1545-x.webp?v=3')).not.toBeNull()
    expect(foto('/media/propias/productos/9-cuadrada.webp')).not.toBeNull()
    expect(foto('https://otro.com/a.webp')).toBeNull()
    expect(foto('/media/erp/../privado/capturas/1.jpg')).toBeNull()
    expect(foto('/media/privado/capturas/1.jpg')).toBeNull()
    expect(foto('/media/disenos/fotos/a.webp" onerror="x')).toBeNull()
  })

  it('hasta 12 sumados por lugar, sin ids repetidos', () => {
    const muchos = Array.from({ length: 20 }, (_, i) => ({ id: `s${i % 15}`, tipo: 'texto', texto: `t${i}` }))
    const l = limpiarLibre(['portada'], { portada: { sumados: muchos } })
    expect(l.portada.sumados).toHaveLength(12)
    expect(new Set(l.portada.sumados.map((s) => s.id)).size).toBe(12)
  })

  it('limpiar dos veces da lo mismo, y los ajustes del diseño lo guardan', () => {
    const crudo = { portada: { cambios: { titulo: { dx: 12.4, escala: 1.23456, color: 'verde' } }, copias: [{ id: 'c1', de: 'bajada' }], sumados: [{ id: 'q1', tipo: 'qr', x: 0.8, y: 0.8 }] } }
    const una = limpiarLibre(['portada'], crudo)
    expect(limpiarLibre(['portada'], una)).toEqual(una)
    const a = limpiarAjustes('hojas', { libre: crudo, entradas: { 'portada.titulo': 'Lo / nuevo', 'otra.cosa': 'no' } })
    expect(a.libre).toEqual(una)
    expect(a.entradas).toEqual({ 'portada.titulo': 'Lo / nuevo' })
  })

  it('textos de entrada: solo las rutas conocidas y con su largo máximo', () => {
    expect(limpiarEntradas([{ ruta: 'a.b', max: 5 }], { 'a.b': '  123456789 ', 'c.d': 'x' })).toEqual({ 'a.b': '12345' })
  })
})

describe('dibujar lo hecho a mano', () => {
  it('el CSS de los cambios: corrimiento, tamaño, giro, oculto, color y letra', () => {
    const l = { ...vacio(), cambios: { titulo: { dx: 10, dy: 20, escala: 1.5, giro: 5, color: 'naranja', letra: 'cursiva' as const }, sello: { oculto: true } } }
    const css = cssCambios(l, P)
    expect(css).toContain('[data-el="titulo"] { translate: 10px 20px !important; scale: 1.5 !important; rotate: 5deg !important;')
    expect(css).toContain('.placa[data-espejo] [data-el="titulo"] { translate: -10px 20px !important; scale: 1.5 !important; rotate: -5deg !important; }')
    expect(css).toContain('[data-el="sello"], [data-el="sello"] * { visibility: hidden !important; }')
    expect(css).toContain('color: #ff8f00 !important;')
    expect(css).toContain('font-style: italic !important;')
    expect(cssCambios(vacio(), P)).toBe('')
  })

  it('en la historia propia (1080×1920) lo que se corrió para abajo va en proporción', () => {
    const l = { ...vacio(), cambios: { titulo: { dy: 135 } } }
    expect(cssCambios(l, P, 1920 / 1350)).toContain('translate: 0px 192px')
  })

  it('los textos sumados escapan lo que escribe Lucas y ponen la tienda y el WhatsApp de la pieza', () => {
    const ctx = { web: 'tienda.ejemplo.com', whatsapp: '370 462-1563', instagram: '@saboryaroma__', enlace: 'tienda.ejemplo.com/l/abc' }
    expect(textoConVariables('<b>Hola & chau / {whatsapp}', ctx)).toBe('&lt;b&gt;Hola &amp; chau<br>370 462-1563')
    expect(textoConVariables('Comprá en {link}', ctx)).toBe('Comprá en tienda.ejemplo.com/l/abc')
    expect(textoConVariables('Comprá en {link}', { ...ctx, enlace: null })).toBe('Comprá en tienda.ejemplo.com')
  })

  it('un sumado va en su lugar, y en la placa espejada del otro lado', () => {
    const s = limpiarSumado({ id: 't1', tipo: 'texto', texto: 'Hola', x: 0.2, y: 0.3, giro: 10 })!
    expect(htmlSumado(s, P)).toContain('left: 20%; top: 30%;')
    const espejado = htmlSumado(s, P, undefined, true)
    expect(espejado).toContain('left: 80%;')
    expect(espejado).toContain('rotate(-10deg)')
  })

  it('el QR sumado usa el de la pieza; sin QR, un lugar marcado', () => {
    const q = limpiarSumado({ id: 'q1', tipo: 'qr' })!
    expect(htmlSumado(q, P, { web: 'x', whatsapp: '', instagram: '', qr: 'data:image/png;base64,AAA' })).toContain('<img src="data:image/png;base64,AAA"')
    expect(htmlSumado(q, P)).toContain('>QR</div>')
    expect(usaQR({ cierre: { ...vacio(), sumados: [q] } })).toBe(true)
    expect(usaQR({ cierre: vacio() })).toBe(false)
  })

  it('el script del ajuste recibe las copias, la alineación y lo que se movió', () => {
    expect(datosAjuste(vacio())).toBeNull()
    expect(datosAjuste({ cambios: { titulo: { alinear: 'left' }, foto: { dx: 4 }, sello: { oculto: true } }, copias: [{ id: 'c1', de: 'sello' }], sumados: [] }))
      .toEqual({ copias: [{ id: 'c1', de: 'sello' }], alinear: { titulo: 'left' }, mover: ['foto'] })
  })

  it('se mete en la placa: el CSS en el head y los sumados adentro de la placa, antes del script', () => {
    const l: LugarLibre = { cambios: { titulo: { dx: 5 } }, copias: [], sumados: [limpiarSumado({ id: 't1', tipo: 'texto', texto: 'Nuevo' })!] }
    const html = insertarLibre(PLACA, partesLibre(l, P))
    expect(html).toMatch(/<style id="libre-css">[^<]*translate: 5px 0px[^<]*<\/style><script type="application\/json" id="libre-datos">/)
    expect(html).toMatch(/<div id="libre-sumados" style="display: contents;"><div data-el="t1" data-sumado="texto"[\s\S]*<\/div><\/div><script>\(async/)
    expect(html.indexOf('libre-sumados')).toBeLessThan(html.lastIndexOf('</div><script>'))
    // Los datos del ajuste no pueden cerrar la etiqueta
    const raro = insertarLibre(PLACA, partesLibre({ cambios: {}, copias: [{ id: 'c1', de: 'titulo' }], sumados: [] }, P))
    expect(raro).not.toContain('</script></script>')
  })

  it('aplicarTema lo pone solo en su tipo de placa', () => {
    const tema = temaDe('hojas', limpiarAjustes('hojas', { libre: { portada: { cambios: { titulo: { oculto: true } } } } }))
    expect(aplicarTema(PLACA, tema, 'portada')).toContain('id="libre-css"')
    expect(aplicarTema(PLACA, tema, 'cierre')).not.toContain('id="libre-css"')
    expect(aplicarTema(PLACA, tema)).not.toContain('id="libre-css"')
  })
})

describe('herramientas de la pantalla', () => {
  const placa = { w: 1080, h: 1350 }
  it('imán: se pega al centro de la placa y al borde de otra parte, con su guía', () => {
    const r = imantar({ x: 437, y: 100, w: 200, h: 50 }, [], placa)
    expect(r.dx).toBe(3)
    expect(r.guias).toContainEqual(expect.objectContaining({ eje: 'x', pos: 540 }))
    const otra = imantar({ x: 100, y: 305, w: 100, h: 50 }, [{ x: 400, y: 300, w: 100, h: 80 }], placa)
    expect(otra.dy).toBe(-5)
    expect(imantar({ x: 100, y: 100, w: 30, h: 30 }, [], placa).guias).toEqual([])
  })

  it('alinear varias entre ellas, y una sola con la placa', () => {
    const cajas = [{ x: 10, y: 0, w: 100, h: 10 }, { x: 50, y: 40, w: 200, h: 10 }]
    expect(alinear(cajas, 'izquierda', placa)).toEqual([{ dx: 0, dy: 0 }, { dx: -40, dy: 0 }])
    expect(alinear(cajas, 'abajo', placa)).toEqual([{ dx: 0, dy: 40 }, { dx: 0, dy: 0 }])
    expect(alinear([{ x: 0, y: 0, w: 80, h: 10 }], 'centro', placa)).toEqual([{ dx: 500, dy: 0 }])
  })

  it('repartir deja el mismo espacio sin mover la primera ni la última', () => {
    const r = repartir([{ x: 0, y: 0, w: 100, h: 1 }, { x: 900, y: 0, w: 100, h: 1 }, { x: 150, y: 0, w: 100, h: 1 }], 'x')
    expect(r).toEqual([{ dx: 0, dy: 0 }, { dx: 0, dy: 0 }, { dx: 300, dy: 0 }])
    expect(repartir([{ x: 0, y: 0, w: 1, h: 1 }, { x: 9, y: 0, w: 1, h: 1 }], 'x')).toEqual([{ dx: 0, dy: 0 }, { dx: 0, dy: 0 }])
  })

  it('capas: al frente, al fondo y subir una (también cuando empatan)', () => {
    const capas = [{ clave: 'a', z: 0, orden: 0 }, { clave: 'b', z: 0, orden: 1 }, { clave: 'c', z: 0, orden: 2 }]
    expect(moverCapa(capas, 'a', 'frente')).toEqual({ a: 1 })
    expect(moverCapa(capas, 'c', 'fondo')).toEqual({ c: -1 })
    expect(moverCapa(capas, 'a', 'subir')).toEqual({ b: 1, a: 2, c: 3 })
    expect(moverCapa([{ clave: 'a', z: 1, orden: 0 }, { clave: 'b', z: 3, orden: 1 }], 'a', 'subir')).toEqual({ a: 3, b: 1 })
    expect(moverCapa(capas, 'c', 'subir')).toEqual({})
  })

  it('nombres de las partes y nota de la versión', () => {
    expect(nombreParte('foto-2')).toBe('Foto 2')
    expect(nombreParte('qr-texto')).toBe('Texto del QR')
    expect(nombreParte('producto-1-3')).toBe('Producto · 1 3')
    const antes = { portada: { cambios: { titulo: { dx: 4 } }, copias: [], sumados: [] } }
    const despues = limpiarLibre(['portada'], { portada: { cambios: { titulo: { dx: 30 }, sello: { oculto: true } }, sumados: [{ id: 't1', tipo: 'texto', texto: 'x' }] } })
    expect(cambiosLibre([{ clave: 'portada', nombre: 'Portada' }], antes, despues)).toBe('edición a mano: Portada (movió 1, ocultó 1, sumó texto)')
    expect(cambiosLibre([{ clave: 'portada', nombre: 'Portada' }], despues, despues)).toBeNull()
  })
})

describe('textos de entrada y diseños de la IA', () => {
  it('el texto de entrada del diseño va donde la pieza tiene el de siempre; lo que escribió Lucas queda', () => {
    const datos = datosIniciales('hojas', [])
    const ruta = ENTRADAS.hojas![0].ruta // portada.titulo
    const conDiseno = conEntradas('hojas', datos, { [ruta]: 'Lo / más / rico' })
    expect(conDiseno.portada.titulo).toBe('Lo / más / rico')
    expect(datos.portada.titulo).not.toBe('Lo / más / rico') // no toca los datos de la pieza
    const propio = { ...datos, portada: { ...datos.portada, titulo: 'Mi título' } } as typeof datos
    expect(conEntradas('hojas', propio, { [ruta]: 'Lo / más / rico' }).portada.titulo).toBe('Mi título')
  })

  it('marca las partes de los diseños de la IA por sus lugares (también los de cada producto)', () => {
    const html = '<div class="a"><h1>{{titulo-1}}</h1><p><span>{{t:pie}}</span></p>{{#productos}}<div class="p"><b>{{nombre}}</b></div>{{/productos}}<img src="{{foto}}"></div>'
    const m = marcarLugaresIA(html)
    expect(m).toContain('<h1 data-el="titulo-1">')
    expect(m).toMatch(/<span data-el="texto-pie" data-texto-fijo="pie">/)
    expect(m).toContain('<b data-el="nombre-§">')
    expect(marcarLugaresIA(m)).toBe(m)
  })
})

describe('limpieza de las fotos subidas al editor', () => {
  it('borra solo las que no usa ninguna versión y tienen más de 7 días', () => {
    const ajustes = JSON.stringify({ libre: { portada: { sumados: [{ tipo: 'foto', src: '/media/disenos/fotos/aaa.webp?v=2' }, { tipo: 'foto', src: '/media/erp/productos/1.webp' }] } } })
    const usadas = fotosUsadas(ajustes)
    expect([...usadas]).toEqual(['aaa.webp'])
    const ahora = Date.UTC(2026, 11, 16)
    const dia = 24 * 3600_000
    const archivos = [
      { nombre: 'aaa.webp', modificado: ahora - 30 * dia }, // la usa una versión
      { nombre: 'bbb.webp', modificado: ahora - 8 * dia }, // sin usar y vieja
      { nombre: 'ccc.webp', modificado: ahora - 2 * dia }, // sin usar pero reciente (puede estar en el editor sin guardar)
      { nombre: 'raro.txt', modificado: ahora - 30 * dia }, // no es nuestra
    ]
    expect(fotosParaBorrar(archivos, usadas, ahora)).toEqual(['bbb.webp'])
  })
})
