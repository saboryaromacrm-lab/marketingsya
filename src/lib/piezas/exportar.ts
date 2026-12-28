import 'server-only'
import { and, eq, inArray, sql } from 'drizzle-orm'
import { db, esquema } from '@/lib/db'
import { cola, COLA_RENDER } from '@/lib/cola'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { borrarMedia, guardarMedia, rutaSegura } from '@/lib/media'
import { grabarVideo } from '@/lib/render/video'
import { renderizarJpeg } from '@/lib/render/navegador'
import { firmaDeRuta, rutaCanonica } from '@/lib/render/firma'
import { armarZip } from '@/lib/render/zip'
import { esNavegadorCerrado, ESPERA_REINTENTO_MS, mensajeRender, REINTENTOS_NAVEGADOR, retomarAlArrancar } from '@/lib/render/reintento'
import { esperarSalvoApagado, estaApagando } from '@/lib/apagado'

const { exportaciones } = esquema

// Chromium abre las placas pidiéndoselas al propio servidor
const base = () => `http://127.0.0.1:${process.env.PORT || 3000}`

/** Crea la exportación y la pone en la cola. Devuelve su id. */
export async function encolarExportacion(tipo: 'prueba' | 'carrusel' | 'promo' | 'video' | 'diseno' | 'subida', placas: string[], referenciaId: number | null = null, huella: string | null = null, formato: string | null = null) {
  // Lo exportado queda fijo en la versión de su diseño: si después se retoca el diseño, esta pieza no cambia
  if ((tipo === 'carrusel' || tipo === 'promo') && referenciaId != null) {
    const { congelarVersion } = await import('@/lib/disenos/datos')
    await congelarVersion(tipo, referenciaId)
  }
  const [{ id }] = await db.insert(exportaciones).values({ tipo, referenciaId, placas, estado: 'en_cola', huella, formato }).returning({ id: exportaciones.id })
  try {
    await (await cola()).send(COLA_RENDER, { id })
  } catch (e) {
    await db.update(exportaciones).set({ estado: 'error', error: 'No se pudo poner en la cola de tareas.' }).where(eq(exportaciones.id, id))
    throw e
  }
  return id
}

export async function ejecutarExportacion(id: number) {
  // Si el servidor se está apagando no se empieza: queda en espera y la toma el servidor nuevo
  if (estaApagando()) {
    await dejarParaElServidorNuevo(id)
    return
  }
  // Se toma de forma atómica: si la cola la trae dos veces (por ejemplo, retomada después de un reinicio), se arma una sola vez
  const [exp] = await db
    .update(exportaciones)
    .set({ estado: 'corriendo', avance: 5, error: null, intentos: sql`${exportaciones.intentos} + 1` })
    .where(and(eq(exportaciones.id, id), eq(exportaciones.estado, 'en_cola')))
    .returning()
  if (!exp) return
  for (let reintento = 0; ; reintento++) {
    try {
      await armar(exp)
      return
    } catch (e) {
      console.error(`[exportacion ${id}]`, e)
      const mensaje = e instanceof Error ? e.message : String(e)
      // Se apagó el servidor (Playwright cierra Chromium al recibir SIGTERM): no es un error, lo sigue el servidor nuevo
      if (estaApagando()) {
        await dejarParaElServidorNuevo(id)
        return
      }
      // Se cerró el navegador (falta de memoria, por ejemplo): se vuelve a abrir y se reintenta
      if (esNavegadorCerrado(mensaje) && reintento < REINTENTOS_NAVEGADOR) {
        console.log(`[exportacion ${id}] se cerró el navegador; reintento ${reintento + 1} de ${REINTENTOS_NAVEGADOR} en ${ESPERA_REINTENTO_MS / 1000} s`)
        await db.update(exportaciones).set({ avance: 5 }).where(eq(exportaciones.id, id))
        await esperarSalvoApagado(ESPERA_REINTENTO_MS)
        if (estaApagando()) {
          await dejarParaElServidorNuevo(id)
          return
        }
        continue
      }
      await db.update(exportaciones).set({ estado: 'error', error: mensajeRender(mensaje, reintento), terminadoEn: new Date() }).where(eq(exportaciones.id, id))
      return
    }
  }
}

/** Vuelve a «en cola» y se pide de nuevo para dentro de 20 s (para entonces este servidor ya se apagó). */
async function dejarParaElServidorNuevo(id: number) {
  await db.update(exportaciones).set({ estado: 'en_cola', avance: 0 }).where(and(eq(exportaciones.id, id), inArray(exportaciones.estado, ['en_cola', 'corriendo'])))
  await (await cola()).send(COLA_RENDER, { id }, { startAfter: 20 }).catch(() => {})
}

/**
 * Al arrancar el servidor: lo que quedó a medias por un reinicio se retoma solo si se pidió hace menos de 15 minutos
 * (y no se empezó ya 3 veces); lo demás queda con error, como antes.
 */
export async function recuperarExportaciones() {
  const colgadas = await db.select({ id: exportaciones.id, creadoEn: exportaciones.creadoEn, intentos: exportaciones.intentos }).from(exportaciones).where(inArray(exportaciones.estado, ['en_cola', 'corriendo']))
  const retomar = colgadas.filter((e) => retomarAlArrancar(e))
  const viejas = colgadas.filter((e) => !retomarAlArrancar(e))
  if (viejas.length) {
    await db
      .update(exportaciones)
      .set({ estado: 'error', error: 'Se interrumpió porque se reinició el servidor. Volvé a exportar.', terminadoEn: new Date() })
      .where(inArray(exportaciones.id, viejas.map((e) => e.id)))
  }
  if (!retomar.length) return
  await db.update(exportaciones).set({ estado: 'en_cola', avance: 0 }).where(inArray(exportaciones.id, retomar.map((e) => e.id)))
  const boss = await cola()
  for (const e of retomar) await boss.send(COLA_RENDER, { id: e.id })
  console.log(`[exportaciones] retomadas después del reinicio: ${retomar.map((e) => e.id).join(', ')}`)
}

/**
 * Anota el avance sin esperar. Drizzle solo manda el pedido cuando se lo espera (o se le pone `.catch`): con `void`
 * solo, el avance nunca se guardaba y la barra quedaba en 5 % hasta el final. Solo mientras corre: así un avance que
 * llega tarde no pisa el «terminado».
 */
export function avanzar(id: number, avance: number) {
  db.update(exportaciones).set({ avance }).where(and(eq(exportaciones.id, id), eq(exportaciones.estado, 'corriendo'))).catch(() => {})
}

/** Arma la exportación entera (imágenes, video de la marca o video propio). Si falla, tira el error. */
async function armar(exp: typeof exportaciones.$inferSelect) {
  const id = exp.id
  const secreto = process.env.SESION_SECRETO ?? ''
  // Video propio (Mis videos con la marca encima): clips + apertura + cierre + capas, con ffmpeg
  if (exp.tipo === 'video') {
    const { ejecutarVideoPropio } = await import('@/lib/video/propios/armar')
    await ejecutarVideoPropio(exp)
    return
  }
  // Subida propia: las fotos y los videos que subió Lucas, acomodados a la medida de cada lugar
  if (exp.tipo === 'subida') {
    const { armarSubida } = await import('@/lib/subidas/armar')
    await armarSubida(exp)
    return
  }
  if (exp.formato) {
    await ejecutarVideo(exp, secreto)
    return
  }
  const urls = exp.placas.map((ruta) => {
    const u = new URL(ruta, base())
    // La firma cubre la ruta y sus parámetros: no se puede reusar cambiando, por ejemplo, los productos
    u.searchParams.set('firma', firmaDeRuta(rutaCanonica(u.pathname, u.searchParams), secreto))
    return u.toString()
  })
  const jpegs = await renderizarJpeg(urls, {
    alAvanzar: (n) => avanzar(id, 5 + Math.round((n / urls.length) * 85)),
  })
  const carpeta = `piezas/${id}`
  // «historia-1.jpg», «feed-2.jpg»… si la placa dice su formato; si no, «placa-3.jpg»
  const nombres = exp.placas.map((ruta, i) => {
    const q = new URL(ruta, base()).searchParams
    const f = q.get('formato')?.replace(/[^a-z]/g, '')
    return f ? `${f}-${q.get('pagina')?.replace(/\D/g, '') || i + 1}.jpg` : `placa-${i + 1}.jpg`
  })
  for (let i = 0; i < jpegs.length; i++) await guardarMedia(`${carpeta}/${nombres[i]}`, jpegs[i])
  const zip = `${carpeta}/${exp.tipo}-${id}.zip`
  await guardarMedia(zip, armarZip(jpegs.map((datos, i) => ({ nombre: nombres[i], datos }))))
  await db
    .update(exportaciones)
    .set({ estado: 'ok', avance: 100, archivos: nombres.map((n) => `${carpeta}/${n}`), zip, terminadoEn: new Date() })
    .where(eq(exportaciones.id, id))
}

/** Un video: se graba cuadro por cuadro y queda el MP4 y su portada (el .zip para descargar es el mismo MP4). */
async function ejecutarVideo(exp: typeof exportaciones.$inferSelect, secreto: string) {
  const u = new URL(exp.placas[0], base())
  u.searchParams.set('firma', firmaDeRuta(rutaCanonica(u.pathname, u.searchParams), secreto, 1800))
  const musicaId = Number(u.searchParams.get('musica')) || null
  const [tema] = musicaId ? await db.select({ archivo: esquema.musica.archivo }).from(esquema.musica).where(eq(esquema.musica.id, musicaId)) : []
  const carpeta = `piezas/${exp.id}`
  const video = `${carpeta}/${exp.formato}.mp4`, portada = `${carpeta}/${exp.formato}-portada.jpg`
  const destino = rutaSegura(video), destinoPortada = rutaSegura(portada)
  if (!destino || !destinoPortada) throw new Error('ruta inválida')
  await mkdir(path.dirname(destino), { recursive: true })
  await grabarVideo(u.toString(), {
    salida: destino,
    portada: destinoPortada,
    segundoPortada: Number(u.searchParams.get('portada') ?? 0.8),
    musica: tema ? rutaSegura(tema.archivo) : null,
    alAvanzar: (pct) => avanzar(exp.id, 5 + Math.round(pct * 90)),
  })
  await db.update(exportaciones).set({ estado: 'ok', avance: 100, archivos: [video, portada], zip: video, terminadoEn: new Date() }).where(eq(exportaciones.id, exp.id))
}

/** Borra exportaciones viejas de un tipo (archivos y filas), dejando las últimas `dejar`. */
export async function limpiarExportaciones(tipo: string, dejar: number) {
  const filas = await db.select({ id: exportaciones.id, archivos: exportaciones.archivos, zip: exportaciones.zip }).from(exportaciones).where(eq(exportaciones.tipo, tipo))
  const viejas = filas.sort((a, b) => b.id - a.id).slice(dejar)
  for (const v of viejas) for (const a of [...v.archivos, v.zip]) await borrarMedia(a)
  if (viejas.length) await db.delete(exportaciones).where(inArray(exportaciones.id, viejas.map((v) => v.id)))
}
