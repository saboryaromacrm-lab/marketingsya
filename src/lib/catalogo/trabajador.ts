import 'server-only'
import { inArray } from 'drizzle-orm'
import { db, esquema } from '@/lib/db'
import { cola, COLA_IA, COLA_MENSAJES, COLA_PUBLICAR, COLA_RENDER, COLA_SINCRONIZAR } from '@/lib/cola'
import { ejecutarCaptura, limpiarCapturas, recuperarCapturas } from '@/lib/disenos/captura'
import { limpiarFotosLibre } from '@/lib/disenos/fotos-libre'
import { ejecutarCualidades, ejecutarCualidadesMarca, recuperarCualidades } from '@/lib/cualidades/buscar'
import { ejecutarRevision, type TrabajoRevision } from '@/lib/disenos/revision'
import { ejecutarExportacion, recuperarExportaciones } from '@/lib/piezas/exportar'
import { escucharApagado } from '@/lib/apagado'
import { ejecutarSincronizacion } from './sincronizar'
import { ejecutarPublicacion, recuperarAlArrancar, revisarVencidas } from '@/lib/publicaciones/motor'
import { sincronizarPautas } from '@/lib/pautas/motor'
import { limpiarBiblioteca, procesarVideo, recuperarVideos } from '@/lib/video/propios/biblioteca'
import { limpiarMiniaturas } from '@/lib/miniaturas-servidor'
import { limpiarSubidas, procesarArchivoSubida, recuperarSubidas } from '@/lib/subidas/datos'
import { completarMensajes, importarMensajes, recuperarMensajes } from '@/lib/mensajes/datos'

// Arranca con el servidor (ver src/instrumentation.ts) y atiende la cola de sincronización.
export async function arrancarTrabajador() {
  // Al apagarse (por ejemplo, al instalar una versión nueva), lo que se estaba armando queda para el servidor nuevo
  escucharApagado()
  // Si el servidor se reinició en medio de una sincronización, esa quedó colgada:
  // se marca con error para que el botón vuelva a funcionar.
  await db
    .update(esquema.sincronizaciones)
    .set({ estado: 'error', error: 'Se interrumpió porque se reinició el servidor. Volvé a sincronizar.', etapa: null, terminadaEn: new Date() })
    .where(inArray(esquema.sincronizaciones.estado, ['en_cola', 'corriendo']))
  // Las piezas que se estaban armando: si se pidieron hace poco se retoman solas (ver render/reintento); si no, quedan con error
  await recuperarExportaciones().catch((e) => console.error('[exportaciones] recuperar', e))

  await recuperarAlArrancar()
  await recuperarCapturas().catch((e) => console.error('[captura] recuperar', e))
  await recuperarCualidades().catch((e) => console.error('[cualidades] recuperar', e))

  const boss = await cola()
  await boss.work<{ id: number }>(COLA_SINCRONIZAR, async ([trabajo]) => {
    await ejecutarSincronizacion(trabajo.data.id)
  })
  // Una sola cola para todo lo pesado (de a uno por vez): armar piezas y videos, comprimir los videos que sube Lucas
  // y la prueba de desbordes de los diseños
  await boss.work<{ id?: number; video?: number; subidaArchivo?: number; revision?: TrabajoRevision }>(COLA_RENDER, async ([trabajo]) => {
    if (trabajo.data.video) await procesarVideo(trabajo.data.video)
    else if (trabajo.data.subidaArchivo) await procesarArchivoSubida(trabajo.data.subidaArchivo)
    else if (trabajo.data.revision) await ejecutarRevision(trabajo.data.revision)
    else if (trabajo.data.id) await ejecutarExportacion(trabajo.data.id)
  })
  await recuperarVideos().catch((e) => console.error('[videos] recuperar', e))
  await recuperarSubidas().catch((e) => console.error('[subidas] recuperar', e))
  // Diseños desde una captura (la IA tarda hasta un par de minutos) y cualidades de los productos (buscan en internet):
  // cola propia, así no frenan las exportaciones
  await boss.work<{ captura?: number; cualidades?: number; cualidadesMarca?: { marca: number; productos: number[] } }>(COLA_IA, async ([trabajo]) => {
    if (trabajo.data.cualidades) await ejecutarCualidades(trabajo.data.cualidades)
    else if (trabajo.data.cualidadesMarca) await ejecutarCualidadesMarca(Number(trabajo.data.cualidadesMarca.marca), (trabajo.data.cualidadesMarca.productos ?? []).map(Number).filter(Number.isInteger))
    else if (trabajo.data.captura) await ejecutarCaptura(trabajo.data.captura)
  })
  await boss.work<{ id: number }>(COLA_PUBLICAR, async ([trabajo]) => {
    await ejecutarPublicacion(trabajo.data.id)
  })
  // Mensajes: bajar lo que llegó (fotos, audios, perfiles y posteos) e importar los últimos 30 días al conectar.
  // De a dos: mientras importa, lo que llega se sigue completando. Primero se libera lo que cortó un reinicio
  await recuperarMensajes().catch((e) => console.error('[mensajes] recuperar', e))
  await boss.work<{ tipo: 'completar' | 'importar' }>(COLA_MENSAJES, { localConcurrency: 2 }, async ([trabajo]) => {
    if (trabajo.data.tipo === 'importar') await importarMensajes()
    else await completarMensajes()
  })
  // Cada 20 segundos se fija si hay algo programado (o un reintento) que ya tiene que salir
  const revisar = () => revisarVencidas().catch((e) => console.error('[publicar] revisión', e))
  setInterval(revisar, 20_000).unref()
  void revisar()
  // Cada 15 minutos se piden a Meta el estado y los resultados de las pautas vivas (así Inicio avisa los rechazos)
  setInterval(() => void sincronizarPautas(false).catch((e) => console.error('[pautas] sincronización', e)), 15 * 60_000).unref()
  // Cada hora: se borran los videos sin usar de más de 90 días (y las subidas que quedaron a medias)
  setInterval(() => void limpiarBiblioteca().catch((e) => console.error('[videos] limpieza', e)), 60 * 60_000).unref()
  // Y las miniaturas de imágenes que ya no existen
  setInterval(() => void limpiarMiniaturas().catch((e) => console.error('[miniaturas] limpieza', e)), 60 * 60_000).unref()
  // Y las capturas que no dieron un diseño (a los 7 días)
  setInterval(() => void limpiarCapturas().catch((e) => console.error('[captura] limpieza', e)), 60 * 60_000).unref()
  // Y las fotos subidas al editor a mano que no usa ninguna versión de ningún diseño (a los 7 días)
  setInterval(() => void limpiarFotosLibre().catch((e) => console.error('[disenos] limpieza de fotos', e)), 60 * 60_000).unref()
  // Y las subidas propias que quedaron a medias (lo que está listo no se toca: es el registro)
  setInterval(() => void limpiarSubidas().catch((e) => console.error('[subidas] limpieza', e)), 60 * 60_000).unref()
  void limpiarBiblioteca().catch((e) => console.error('[videos] limpieza', e))
  console.log('[cola] atendiendo la sincronización del catálogo, el armado de piezas, las publicaciones, las pautas y los mensajes')
}
