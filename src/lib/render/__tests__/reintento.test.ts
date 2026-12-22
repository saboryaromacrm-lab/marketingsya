import { describe, expect, it } from 'vitest'
import { esNavegadorCerrado, MAX_INTENTOS_EXPORTACION, mensajeRender, minusculaInicial, retomarAlArrancar } from '../reintento'

describe('reintento del navegador', () => {
  it('reconoce cuando se cerró el navegador', () => {
    // El error que vio Lucas el 22/12/2026, cuando Dokploy reinició la plataforma en medio de una publicación
    expect(esNavegadorCerrado('browserType.launch: Target page, context or browser has been closed')).toBe(true)
    expect(esNavegadorCerrado('page.goto: Target page, context or browser has been closed\nCall log: …')).toBe(true)
    expect(esNavegadorCerrado('browser.newContext: Browser has been closed.')).toBe(true)
    expect(esNavegadorCerrado('Protocol error (Target.createTarget): Target closed')).toBe(true)
    expect(esNavegadorCerrado('browserType.launch: Failed to launch: spawn ENOMEM')).toBe(true)
    expect(esNavegadorCerrado('browserType.launch: Timeout 60000ms exceeded.')).toBe(true)
    // Los nuestros: una llamada sin tiempo límite que quedó trabada, o se cayó en medio del turno
    expect(esNavegadorCerrado('El navegador no respondió en 20 s')).toBe(true)
    expect(esNavegadorCerrado('browser has disconnected')).toBe(true)
    // Lo que no es del navegador no se reintenta: reintentar no lo arregla
    expect(esNavegadorCerrado('La placa respondió 500')).toBe(false)
    expect(esNavegadorCerrado('La placa /render/carrusel/3 se redirigió a /ingresar')).toBe(false)
    expect(esNavegadorCerrado('page.goto: Timeout 30000ms exceeded.')).toBe(false)
  })

  it('explica el error en castellano', () => {
    expect(mensajeRender('browserType.launch: Target page, context or browser has been closed')).toBe('Se cerró el navegador que arma las imágenes (el servidor se reinició o se quedó sin memoria)')
    expect(mensajeRender('page.goto: Target page, context or browser has been closed', 1)).toBe('Se cerró el navegador que arma las imágenes (el servidor se reinició o se quedó sin memoria), también en el reintento')
    expect(mensajeRender('page.goto: Target page, context or browser has been closed', 2)).toMatch(/también en los 2 reintentos$/)
    expect(mensajeRender('El navegador no respondió en 20 s', 2)).toBe('El navegador que arma las imágenes se trabó y se cerró, también en los 2 reintentos')
    expect(mensajeRender('page.goto: Timeout 30000ms exceeded.\nCall log:\n  - navigating')).toBe('Una placa tardó más de 30 s en cargar')
    expect(mensajeRender('page.goto: net::ERR_CONNECTION_REFUSED at http://127.0.0.1:3000/render')).toBe('El navegador no pudo abrir la placa: el servidor no respondía')
    expect(mensajeRender('La placa respondió 500\notra línea')).toBe('La placa respondió 500')
  })

  it('al arrancar, retoma solo lo reciente y no más de 3 veces', () => {
    const ahora = Date.parse('2026-12-22T14:41:00Z')
    const hace = (min: number) => new Date(ahora - min * 60_000)
    expect(retomarAlArrancar({ creadoEn: hace(1), intentos: 1 }, ahora)).toBe(true)
    expect(retomarAlArrancar({ creadoEn: hace(0), intentos: 0 }, ahora)).toBe(true)
    expect(retomarAlArrancar({ creadoEn: hace(14), intentos: 2 }, ahora)).toBe(true)
    // Vieja: la publicación ya dejó de esperarla
    expect(retomarAlArrancar({ creadoEn: hace(16), intentos: 1 }, ahora)).toBe(false)
    // Ya se empezó 3 veces: puede ser la que tumba el servidor
    expect(retomarAlArrancar({ creadoEn: hace(1), intentos: MAX_INTENTOS_EXPORTACION }, ahora)).toBe(false)
  })

  it('pone en minúscula la primera letra para meterlo en otro mensaje', () => {
    expect(minusculaInicial('Se cerró el navegador')).toBe('se cerró el navegador')
    expect(minusculaInicial('Él')).toBe('él')
    expect(minusculaInicial('')).toBe('')
  })
})
