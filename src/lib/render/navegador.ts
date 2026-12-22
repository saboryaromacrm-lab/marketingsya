import 'server-only'
import type { Browser, BrowserContext } from 'playwright-core'
import { chromiumConPrioridadBaja, esChromium, pidDeChromium } from './prioridad'

// Un solo Chromium para toda la plataforma: se abre al primer render y se cierra
// solo después de 3 minutos sin uso, para no ocupar memoria (el servidor se comparte con el ERP).
// Los renders van de a uno: así la memoria queda acotada aunque se pidan varios a la vez.

const INACTIVIDAD_MS = 3 * 60_000
const global = globalThis as unknown as { navegador?: Promise<Browser>; actual?: Browser; cierre?: NodeJS.Timeout; turno?: Promise<unknown>; enUso?: number }
const pids = new WeakMap<Browser, number>()

async function abrir(): Promise<Browser> {
  const { chromium } = await import('playwright-core')
  // Con prioridad baja: si alguien navega la plataforma o usa el ERP mientras se arma una pieza, ellos van primero
  const ejecutable = await chromiumConPrioridadBaja(process.env.CHROMIUM_PATH || chromium.executablePath())
  const b = await chromium.launch({
    // En Docker corre como usuario sin privilegios: el sandbox de Chromium necesita permisos que el contenedor no da.
    chromiumSandbox: false,
    executablePath: ejecutable,
    args: ['--disable-dev-shm-usage', '--font-render-hinting=none'],
    // Abre en ~1 s; si se traba (por ejemplo, se cayó justo al arrancar), a los 60 s se corta y se reintenta (de entrada esperaba 3 min)
    timeout: 60_000,
  })
  const pid = await pidDeChromium()
  if (pid) pids.set(b, pid)
  global.actual = b
  // Solo si es el de ahora: uno viejo que termina de cerrarse no tiene que olvidar al nuevo
  b.on('disconnected', () => olvidar(b))
  return b
}

function olvidar(b: Browser) {
  if (global.actual !== b) return
  global.actual = undefined
  global.navegador = undefined
}

/** Cierra a la fuerza un navegador trabado y lo olvida: el próximo render abre otro. */
async function descartar(b: Browser) {
  olvidar(b)
  const pid = pids.get(b)
  if (pid && (await esChromium(pid))) { try { process.kill(pid, 'SIGKILL') } catch { /* ya no estaba */ } }
  b.close().catch(() => {})
}

/**
 * Para lo que en Playwright no tiene tiempo límite (abrir contexto o página, cerrar): si en 20 s no respondió, el
 * navegador quedó trabado (pasa si se cae justo en ese momento) y se descarta. Sin esto, el turno quedaba tomado y todo
 * lo que venía atrás esperaba para siempre.
 */
export async function aTiempo<T>(b: Browser, p: Promise<T>, ms = 20_000): Promise<T> {
  let reloj: NodeJS.Timeout | undefined
  const vencido = new Promise<never>((_, rechazar) => {
    reloj = setTimeout(() => { void descartar(b); rechazar(new Error(`El navegador no respondió en ${ms / 1000} s`)) }, ms)
  })
  try {
    return await Promise.race([p, vencido])
  } finally {
    clearTimeout(reloj)
  }
}

/** Contexto y página nuevos (con tiempo límite). */
export async function nuevaPagina(b: Browser, viewport: { width: number; height: number }) {
  const ctx = await aTiempo(b, b.newContext({ viewport, deviceScaleFactor: 1 }))
  try {
    return { ctx, page: await aTiempo(b, ctx.newPage()) }
  } catch (e) {
    void ctx.close().catch(() => {})
    throw e
  }
}

/** Cierra el contexto sin quedarse esperando (si no responde, se descarta el navegador). */
export const cerrarContexto = (b: Browser, ctx: BrowserContext) => aTiempo(b, ctx.close()).catch(() => {})

function programarCierre() {
  clearTimeout(global.cierre)
  global.cierre = setTimeout(async () => {
    // Nunca se cierra en medio de un render
    if (global.enUso) return
    const b = await global.navegador?.catch(() => undefined)
    if (b) { olvidar(b); await aTiempo(b, b.close()).catch(() => {}) }
  }, INACTIVIDAD_MS)
  global.cierre.unref()
}

/** Ejecuta algo con el navegador, de a uno por vez. */
export async function conNavegador<T>(fn: (b: Browser) => Promise<T>): Promise<T> {
  const anterior = global.turno ?? Promise.resolve()
  const actual = anterior.catch(() => {}).then(async () => {
    // El reloj de cierre del render anterior se frena: si no, cerraría el navegador en medio de este
    clearTimeout(global.cierre)
    global.enUso = (global.enUso ?? 0) + 1
    const abrirNuevo = () => abrir().catch((e) => { global.navegador = undefined; throw e })
    global.navegador ??= abrirNuevo()
    try {
      // Si se cerró justo al abrir (antes de escuchar «disconnected»), no se usa uno muerto: se abre otro
      if (!(await global.navegador).isConnected()) global.navegador = abrirNuevo()
      const b = await global.navegador
      // Si se cae en medio, se corta enseguida: alguna llamada de Playwright podría quedarse esperando
      let alCaer = () => {}
      const caido = new Promise<never>((_, rechazar) => { alCaer = () => rechazar(new Error('browser has disconnected')); b.once('disconnected', alCaer) })
      try {
        return await Promise.race([fn(b), caido])
      } finally {
        b.off('disconnected', alCaer)
      }
    } finally {
      global.enUso -= 1
      programarCierre()
    }
  })
  global.turno = actual
  return actual
}

export type OpcionesRender = { ancho?: number; alto?: number; calidad?: number; alAvanzar?: (hechas: number) => void }

/** Abre cada dirección y la guarda como JPEG: 1080×1350 o el tamaño que declare la placa. */
export function renderizarJpeg(urls: string[], o: OpcionesRender = {}): Promise<Buffer[]> {
  const ancho = o.ancho ?? 1080
  const alto = o.alto ?? 1350
  return conNavegador(async (b) => {
    const { ctx, page } = await nuevaPagina(b, { width: ancho, height: alto })
    try {
      const salida: Buffer[] = []
      for (const url of urls) {
        const res = await page.goto(url, { waitUntil: 'networkidle', timeout: 30_000 })
        if (!res?.ok()) throw new Error(`La placa respondió ${res?.status() ?? 'sin respuesta'}`)
        // Si la placa terminó en otra página (por ejemplo, el ingreso porque la firma no valió),
        // se corta: mejor un error claro que un JPEG de la pantalla equivocada.
        if (new URL(page.url()).pathname !== new URL(url).pathname) {
          throw new Error(`La placa ${new URL(url).pathname} se redirigió a ${new URL(page.url()).pathname}`)
        }
        // Que estén las fuentes y todas las fotos antes de sacar la «foto» de la placa
        // (hasta 20 s: una foto que nunca termina de cargar no traba el armado)
        await page.evaluate(async () => {
          const listas = Promise.all([document.fonts.ready, ...[...document.images].map((i) => (i.complete ? null : new Promise((r) => { i.onload = i.onerror = r })))])
          await Promise.race([listas, new Promise((r) => setTimeout(r, 20_000))])
        })
        // Si la placa achica textos para que entren, avisa con data-listo: se espera (hasta 5 s)
        await page.waitForSelector('html[data-listo]', { state: 'attached', timeout: 5_000 }).catch(() => {})
        // Una placa puede declarar su tamaño (por ejemplo, las historias de 1080×1920)
        const declarado = await page.evaluate(() => document.querySelector('meta[name="pieza-tamano"]')?.getAttribute('content') ?? null)
        const m = declarado?.match(/^(\d{3,4})x(\d{3,4})$/)
        const [w, h] = m ? [Number(m[1]), Number(m[2])] : [ancho, alto]
        if (w !== page.viewportSize()?.width || h !== page.viewportSize()?.height) await page.setViewportSize({ width: w, height: h })
        salida.push(await page.screenshot({ type: 'jpeg', quality: o.calidad ?? 90, clip: { x: 0, y: 0, width: w, height: h } }))
        o.alAvanzar?.(salida.length)
      }
      return salida
    } finally {
      await cerrarContexto(b, ctx)
    }
  })
}

/** Prueba de desbordes: abre cada dirección y la mide (textos, letra y fotos) sin sacar imagen. Ver lib/piezas/desbordes. */
export function medirPaginas(urls: string[], alAvanzar?: (hechas: number) => void): Promise<import('@/lib/piezas/desbordes').Medicion[]> {
  return conNavegador(async (b) => {
    const { MEDIR_EN_PAGINA } = await import('@/lib/piezas/desbordes')
    const { ctx, page } = await nuevaPagina(b, { width: 1080, height: 1350 })
    try {
      const salida: import('@/lib/piezas/desbordes').Medicion[] = []
      for (const url of urls) {
        const res = await page.goto(url, { waitUntil: 'networkidle', timeout: 30_000 })
        if (!res?.ok()) throw new Error(`La placa respondió ${res?.status() ?? 'sin respuesta'}`)
        if (new URL(page.url()).pathname !== new URL(url).pathname) throw new Error(`La placa ${new URL(url).pathname} se redirigió a ${new URL(page.url()).pathname}`)
        const declarado = await page.evaluate(() => document.querySelector('meta[name="pieza-tamano"]')?.getAttribute('content') ?? null)
        const m = declarado?.match(/^(\d{3,4})x(\d{3,4})$/)
        const [w, h] = m ? [Number(m[1]), Number(m[2])] : [1080, 1350]
        if (w !== page.viewportSize()?.width || h !== page.viewportSize()?.height) await page.setViewportSize({ width: w, height: h })
        await page.waitForSelector('html[data-listo]', { state: 'attached', timeout: 5_000 }).catch(() => {})
        salida.push((await page.evaluate(MEDIR_EN_PAGINA)) as import('@/lib/piezas/desbordes').Medicion)
        alAvanzar?.(salida.length)
      }
      return salida
    } finally {
      await cerrarContexto(b, ctx)
    }
  })
}
