// Reintento del navegador que arma las piezas (22/12/2026). Reglas puras, con pruebas en __tests__/reintento.test.ts.
//
// Chromium se puede cerrar de golpe: cuando el servidor se reinicia (Dokploy instala una versión nueva) o cuando se
// queda sin memoria. Si pasa mientras se arma una pieza, se vuelve a abrir y se reintenta; si el servidor se está
// apagando, la exportación queda en espera y el servidor nuevo la retoma.

/** Cuántas veces se reintenta una exportación si se cerró el navegador (además de la primera). */
export const REINTENTOS_NAVEGADOR = 2
/** Espera entre un intento y el siguiente: si fue falta de memoria, da tiempo a que se libere. */
export const ESPERA_REINTENTO_MS = 30_000
/** Al arrancar, solo se retoma lo que se pidió hace poco (lo mismo que espera una publicación por sus imágenes). */
export const RETOMAR_HASTA_MS = 15 * 60_000
/** Y no más de 3 veces en total: si una pieza tumba el servidor, no lo hace reiniciar sin fin. */
export const MAX_INTENTOS_EXPORTACION = 3

/** El error es porque el navegador se cerró (o no llegó a abrir) mientras se usaba. */
export function esNavegadorCerrado(mensaje: string): boolean {
  return /target page, context or browser has been closed|browser has been closed|browser has disconnected|target closed|browser closed|browsertype\.launch|websocket error|connection closed|navegador no respondió/i.test(mensaje)
}

/** El error en castellano, explicando qué pasó (lo que no se reconoce queda como vino). */
export function mensajeRender(mensaje: string, reintentos = 0): string {
  const primero = mensaje.split('\n')[0].trim()
  if (esNavegadorCerrado(primero)) {
    const tambien = reintentos > 0 ? `, también ${reintentos === 1 ? 'en el reintento' : `en los ${reintentos} reintentos`}` : ''
    if (/navegador no respondió/i.test(primero)) return `El navegador que arma las imágenes se trabó y se cerró${tambien}`
    return `Se cerró el navegador que arma las imágenes (el servidor se reinició o se quedó sin memoria)${tambien}`
  }
  const t = primero.match(/timeout (\d+)ms exceeded/i)
  if (t) return `Una placa tardó más de ${Math.round(Number(t[1]) / 1000)} s en cargar`
  if (/net::ERR_CONNECTION_REFUSED/i.test(primero)) return 'El navegador no pudo abrir la placa: el servidor no respondía'
  return primero
}

/** Al arrancar el servidor: ¿una exportación que quedó a medias se retoma sola o se marca con error? */
export function retomarAlArrancar(e: { creadoEn: Date; intentos: number }, ahora = Date.now()): boolean {
  return ahora - e.creadoEn.getTime() < RETOMAR_HASTA_MS && e.intentos < MAX_INTENTOS_EXPORTACION
}

/** «Se cerró…» → «se cerró…», para meterlo entre paréntesis en otro mensaje. */
export function minusculaInicial(t: string): string {
  return t.charAt(0).toLocaleLowerCase('es-AR') + t.slice(1)
}
