import { describe, expect, it } from 'vitest'
import {
  altSubida, argumentosAcomodar, bloqueoSubida, claseDe, cuentaArchivos, detalleFacebook, entraComoViene, estadoSubida, medidaDestino, necesitaAcomodo, pasoATexto, pasoDeTexto,
  pasosExportacion, planDestinosSubida, posterDe, problemaArchivo, problemasSubida, subidaCerrada, tituloInicial,
} from '../reglas'

const ambas = { instagram: true, facebook: true }

describe('archivos que se aceptan', () => {
  it('reconoce fotos y videos por la extensión o el tipo, y avisa las HEIC del iPhone', () => {
    expect(claseDe('IMG_1.JPG')).toBe('foto')
    expect(claseDe('gondola.webp')).toBe('foto')
    expect(claseDe('degustacion.MOV')).toBe('video')
    expect(claseDe('sin-extension', 'video/quicktime')).toBe('video')
    expect(claseDe('documento.pdf')).toBeNull()
    expect(problemaArchivo('carrusel', { nombre: 'IMG_4530.HEIC', tamano: 3e6 }, 0)).toMatch(/HEIC del iPhone/)
    expect(problemaArchivo('carrusel', { nombre: 'foto', tamano: 3e6, tipoMime: 'image/heif' }, 0)).toMatch(/HEIC/)
  })

  it('cada tipo acepta lo suyo, con su máximo y su peso', () => {
    expect(problemaArchivo('foto', { nombre: 'a.mp4', tamano: 1e6 }, 0)).toMatch(/va una foto/)
    expect(problemaArchivo('reel', { nombre: 'a.jpg', tamano: 1e6 }, 0)).toMatch(/va un video/)
    expect(problemaArchivo('foto', { nombre: 'b.jpg', tamano: 1e6 }, 1)).toMatch(/un solo archivo/)
    expect(problemaArchivo('carrusel', { nombre: 'b.jpg', tamano: 1e6 }, 10)).toMatch(/máximo/)
    expect(problemaArchivo('carrusel', { nombre: 'b.jpg', tamano: 21 * 1048576 }, 0)).toMatch(/20 MB/)
    expect(problemaArchivo('carrusel', { nombre: 'b.mov', tamano: 301 * 1048576 }, 0)).toMatch(/300 MB/)
    expect(problemaArchivo('historias', { nombre: 'b.mov', tamano: 200 * 1048576 }, 3)).toBeNull()
  })
})

describe('formas y acomodo', () => {
  it('feed en 4:5, cuadrado o como viene (solo la foto suelta, entre 4:5 y 1,91:1); reels e historias en 9:16', () => {
    expect(medidaDestino('carrusel', '4:5', null)).toEqual({ ancho: 1080, alto: 1350 })
    expect(medidaDestino('carrusel', '1:1', null)).toEqual({ ancho: 1080, alto: 1080 })
    expect(medidaDestino('foto', 'original', { ancho: 1600, alto: 1200 })).toEqual({ ancho: 1080, alto: 810 })
    // Muy apaisada: queda en 1,91:1; muy alta: en 4:5
    expect(medidaDestino('foto', 'original', { ancho: 1800, alto: 700 })).toEqual({ ancho: 1080, alto: 566 })
    expect(medidaDestino('foto', 'original', { ancho: 1080, alto: 1920 })).toEqual({ ancho: 1080, alto: 1350 })
    expect(medidaDestino('carrusel', 'original', { ancho: 1600, alto: 1200 })).toEqual({ ancho: 1080, alto: 1350 })
    expect(medidaDestino('historias', '1:1', { ancho: 1600, alto: 1200 })).toEqual({ ancho: 1080, alto: 1920 })
    expect(entraComoViene({ ancho: 1600, alto: 1200 })).toBe(true)
    expect(entraComoViene({ ancho: 1080, alto: 1920 })).toBe(false)
  })

  it('pide acomodar solo lo que no tiene la forma (con un 3 % de margen)', () => {
    expect(necesitaAcomodo({ ancho: 1080, alto: 1350 }, { ancho: 1080, alto: 1350 })).toBe(false)
    expect(necesitaAcomodo({ ancho: 3024, alto: 4032 }, { ancho: 1080, alto: 1350 })).toBe(true) // 3:4 del iPhone
    expect(necesitaAcomodo({ ancho: 1080, alto: 1920 }, { ancho: 1080, alto: 1920 })).toBe(false)
    expect(necesitaAcomodo(null, { ancho: 1080, alto: 1920 })).toBe(false)
    const pasos = pasosExportacion('carrusel', '4:5', [
      { id: 1, ancho: 1800, alto: 700, acomodo: 'desenfoque' },
      { id: 2, ancho: 1600, alto: 2000, acomodo: 'blanco' },
    ])
    expect(pasos).toEqual([
      { archivoId: 1, ancho: 1080, alto: 1350, acomodo: 'desenfoque' },
      { archivoId: 2, ancho: 1080, alto: 1350, acomodo: 'justo' },
    ])
    expect(pasoDeTexto(pasoATexto(pasos[0]))).toEqual(pasos[0])
    expect(pasoDeTexto('subida:1:1080x1350:otro')).toBeNull()
    expect(posterDe('subidas/3/x9-0-ab.mp4')).toBe('subidas/3/x9-0-ab.jpg')
    expect(posterDe('subidas/3/x9-1-ab.jpg')).toBe('subidas/3/x9-1-ab.jpg')
  })

  it('arma ffmpeg: copia si ya tiene la medida, y si no recorta, pone fondo blanco o desenfocado; sin sonido suma silencio', () => {
    const base = { entrada: 'e.mp4', salida: 's.mp4', W: 1080, H: 1920 }
    const copia = argumentosAcomodar({ ...base, ancho: 1080, alto: 1920, conAudio: true, acomodo: 'justo' })
    expect(copia).toContain('copy')
    expect(copia).not.toContain('anullsrc=r=44100:cl=stereo')
    const mudo = argumentosAcomodar({ ...base, ancho: 1080, alto: 1920, conAudio: false, acomodo: 'justo' })
    expect(mudo).toContain('anullsrc=r=44100:cl=stereo')
    expect(mudo.join(' ')).toContain('-map 1:a:0')
    const blanco = argumentosAcomodar({ ...base, ancho: 1920, alto: 1080, conAudio: true, acomodo: 'blanco' }).join(' ')
    expect(blanco).toContain('pad=1080:1920')
    expect(blanco).toContain('libx264')
    const desenfoque = argumentosAcomodar({ ...base, ancho: 1920, alto: 1080, conAudio: true, acomodo: 'desenfoque' }).join(' ')
    expect(desenfoque).toContain('boxblur')
    expect(desenfoque).toContain('overlay')
    const recorte = argumentosAcomodar({ ...base, ancho: 1920, alto: 1080, conAudio: true, acomodo: 'recortar' }).join(' ')
    expect(recorte).toContain('crop=1080:1920')
  })
})

describe('antes de publicar', () => {
  const lista = (n: number, clase: 'foto' | 'video' = 'foto', extra: Record<string, unknown> = {}) => Array.from({ length: n }, (_, i) => ({ nombre: `a${i}`, clase, estado: 'lista', duracion: clase === 'video' ? 20 : null, ...extra }))
  it('pide archivos, espera a que terminen y frena los que fallaron', () => {
    expect(problemasSubida('carrusel', '4:5', [])).toEqual(['Subí los archivos.'])
    expect(problemasSubida('reel', '4:5', [])).toEqual(['Subí el video.'])
    expect(problemasSubida('carrusel', '4:5', [...lista(2), { nombre: 'v', clase: 'video', estado: 'preparando' }])[0]).toMatch(/Esperá/)
    expect(problemasSubida('carrusel', '4:5', [...lista(2), { nombre: 'v', clase: 'video', estado: 'error', error: 'x' }])[0]).toMatch(/Sacá «v»/)
    expect(problemasSubida('carrusel', '4:5', lista(3))).toEqual([])
  })
  it('respeta lo que pide Instagram: carrusel de 2 a 10, videos de 3 a 60 s en carrusel e historias, reels hasta 3 min', () => {
    expect(problemasSubida('carrusel', '4:5', lista(1))[0]).toMatch(/por lo menos 2/)
    expect(problemasSubida('carrusel', '4:5', lista(11))[0]).toMatch(/sacá 1/)
    expect(problemasSubida('historias', '4:5', lista(1, 'video', { duracion: 75 }))[0]).toMatch(/hasta 60 s/)
    expect(problemasSubida('reel', '4:5', lista(1, 'video', { duracion: 150 }))).toEqual([])
    expect(problemasSubida('reel', '4:5', lista(1, 'video', { duracion: 2 }))[0]).toMatch(/3 segundos/)
    expect(problemasSubida('foto', '4:5', lista(1, 'video'))[0]).toMatch(/no van videos/)
    expect(problemasSubida('carrusel', 'original', lista(2))[0]).toMatch(/solo para la foto suelta/)
  })
  it('cuenta los archivos', () => {
    expect(cuentaArchivos(['foto', 'foto', 'video', 'foto'])).toBe('3 fotos y 1 video')
    expect(cuentaArchivos(['video'])).toBe('1 video')
  })
})

describe('destinos', () => {
  it('carrusel mezclado: Instagram entero; en Facebook las fotos juntas y cada video aparte', () => {
    expect(planDestinosSubida('carrusel', ['foto', 'video', 'foto', 'video'], ambas)).toEqual([
      { red: 'instagram', ubicacion: 'feed', placas: [0, 1, 2, 3] },
      { red: 'facebook', ubicacion: 'feed', placas: [0, 2] },
      { red: 'facebook', ubicacion: 'feed', placas: [1] },
      { red: 'facebook', ubicacion: 'feed', placas: [3] },
    ])
    expect(planDestinosSubida('carrusel', ['video', 'video'], { instagram: false, facebook: true })).toEqual([
      { red: 'facebook', ubicacion: 'feed', placas: [0] },
      { red: 'facebook', ubicacion: 'feed', placas: [1] },
    ])
    expect(detalleFacebook('carrusel', ['foto', 'video', 'foto'])).toMatch(/las 2 fotos y el video aparte/)
  })
  it('foto suelta, reel e historias', () => {
    expect(planDestinosSubida('foto', ['foto'], ambas)).toEqual([{ red: 'instagram', ubicacion: 'feed', placas: [0] }, { red: 'facebook', ubicacion: 'feed', placas: [0] }])
    expect(planDestinosSubida('reel', ['video'], { instagram: true, facebook: false })).toEqual([{ red: 'instagram', ubicacion: 'reel', placas: [0] }])
    expect(planDestinosSubida('historias', ['foto', 'video'], ambas).map((f) => `${f.red}:${f.placas[0]}`)).toEqual(['instagram:0', 'instagram:1', 'facebook:0', 'facebook:1'])
    expect(planDestinosSubida('carrusel', ['foto'], { instagram: false, facebook: false })).toEqual([])
  })
})

describe('registro', () => {
  it('estado: publicada si algo salió, programada si algo está por salir', () => {
    expect(estadoSubida([])).toBe('borrador')
    expect(estadoSubida([{ estado: 'cancelada' }, { estado: 'error' }])).toBe('borrador')
    expect(estadoSubida([{ estado: 'programada' }])).toBe('programada')
    expect(estadoSubida([{ estado: 'programada' }, { estado: 'parcial' }])).toBe('publicada')
  })
  it('queda cerrada (no se cambia ni se borra) si algo salió, pudo haber salido o está programado', () => {
    expect(subidaCerrada([])).toBe(false)
    expect(subidaCerrada([{ estado: 'error', destinos: [{ estado: 'error', dudoso: false }] }, { estado: 'cancelada', destinos: [{ estado: 'cancelado', dudoso: false }] }])).toBe(false)
    expect(subidaCerrada([{ estado: 'programada', destinos: [{ estado: 'pendiente', dudoso: false }] }])).toBe(true)
    expect(subidaCerrada([{ estado: 'error', destinos: [{ estado: 'error', dudoso: true }] }])).toBe(true)
    expect(subidaCerrada([{ estado: 'parcial', destinos: [{ estado: 'ok', dudoso: false }, { estado: 'error', dudoso: false }] }])).toBe(true)
  })
  it('no se borra lo que salió (ni lo dudoso) ni lo programado; lo que falló o se canceló, sí', () => {
    expect(bloqueoSubida([], false)).toBeNull()
    expect(bloqueoSubida([{ estado: 'cancelada', destinos: [{ estado: 'cancelado', dudoso: false }] }, { estado: 'error', destinos: [{ estado: 'error', dudoso: false }] }], false)).toBeNull()
    expect(bloqueoSubida([{ estado: 'publicada', destinos: [{ estado: 'ok', dudoso: false }] }], false)?.motivo).toMatch(/queda en el registro/)
    expect(bloqueoSubida([{ estado: 'error', destinos: [{ estado: 'error', dudoso: true }] }], false)?.motivo).toMatch(/queda en el registro/)
    expect(bloqueoSubida([{ estado: 'programada', destinos: [{ estado: 'pendiente', dudoso: false }] }], false)?.enlace).toBe('/publicaciones')
    expect(bloqueoSubida([], true)?.motivo).toMatch(/esperá/)
  })
  it('título y texto alternativo de entrada', () => {
    expect(tituloInicial('2026-12-28')).toBe('Subida 28/12')
    expect(altSubida('carrusel', ['Avena', 'Pasta de maní', 'Avena'])).toBe('Carrusel de fotos de Sabor y Aroma con Avena y Pasta de maní.')
    expect(altSubida('foto', [])).toBe('Foto de Sabor y Aroma.')
  })
})
