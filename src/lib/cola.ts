import 'server-only'
import { PgBoss } from 'pg-boss'
import { entorno } from '@/lib/entorno'

// Cola de tareas guardada en el mismo PostgreSQL (esquema «pgboss»).
// Sirve para lo que tarda: sincronizar, renderizar piezas, publicar.

export const COLA_SINCRONIZAR = 'sincronizar-catalogo'
export const COLA_RENDER = 'renderizar-piezas'
export const COLA_PUBLICAR = 'publicar-meta'
// Pedidos largos a la IA (diseños desde una captura): aparte del render, para no frenar las exportaciones
export const COLA_IA = 'ia-disenos'
// Centro de mensajes: completar lo que llega (bajar fotos y audios, perfiles, posteos) e importar los últimos 30 días.
// De a uno por tipo («stately» con la clave del tipo): una ráfaga de avisos deja un solo trabajo en espera.
export const COLA_MENSAJES = 'mensajes'

const global = globalThis as unknown as { cola?: Promise<PgBoss> }

async function crear(): Promise<PgBoss> {
  const boss = new PgBoss({ connectionString: entorno.databaseUrl, max: 2, schema: 'pgboss', application_name: 'marketing-cola' })
  boss.on('error', (e) => console.error('[cola]', e))
  await boss.start()
  // Sin reintentos automáticos: si falla, Lucas ve el error y vuelve a apretar el botón.
  // 20 minutos de margen: la primera vez copia más de 2.000 fotos.
  if (!(await boss.getQueue(COLA_SINCRONIZAR))) {
    await boss.createQueue(COLA_SINCRONIZAR, { retryLimit: 0, expireInSeconds: 20 * 60 })
  }
  if (!(await boss.getQueue(COLA_RENDER))) {
    await boss.createQueue(COLA_RENDER, { retryLimit: 0, expireInSeconds: 10 * 60 })
  }
  // Los reintentos de las publicaciones los maneja la plataforma (por destino), no la cola
  if (!(await boss.getQueue(COLA_PUBLICAR))) {
    await boss.createQueue(COLA_PUBLICAR, { retryLimit: 0, expireInSeconds: 10 * 60 })
  }
  if (!(await boss.getQueue(COLA_IA))) {
    await boss.createQueue(COLA_IA, { retryLimit: 0, expireInSeconds: 10 * 60 })
  }
  if (!(await boss.getQueue(COLA_MENSAJES))) {
    await boss.createQueue(COLA_MENSAJES, { policy: 'stately', retryLimit: 0, expireInSeconds: 30 * 60, deleteAfterSeconds: 24 * 3600 })
  }
  return boss
}

export function cola(): Promise<PgBoss> {
  return (global.cola ??= crear().catch((e) => {
    global.cola = undefined
    throw e
  }))
}
