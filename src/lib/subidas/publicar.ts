import 'server-only'
import { stat } from 'node:fs/promises'
import { and, desc, eq, inArray } from 'drizzle-orm'
import { db, esquema } from '@/lib/db'
import { leerConfig } from '@/lib/configuracion'
import { estadoMeta } from '@/lib/meta/conexion'
import { rutaSegura } from '@/lib/media'
import { huellaDe } from '@/lib/piezas/huella'
import { encolarExportacion } from '@/lib/piezas/exportar'
import { despachar } from '@/lib/publicaciones/motor'
import { problemaDeHora, problemasDelTexto, type RedesElegidas } from '@/lib/publicaciones/reglas'
import { archivosDeSubida } from './datos'
import { pasoATexto, pasosExportacion, planDestinosSubida, problemasSubida } from './reglas'

// Publicar una subida: se revisa todo de nuevo (la pantalla puede estar vieja), se preparan los archivos a la medida de
// cada lugar (en la cola) y queda la publicación con sus destinos. El motor de siempre la publica a su hora.

const { subidas, publicaciones, publicacionDestinos, exportaciones } = esquema

export type NuevaPublicacionSubida = { id: number; texto: string; alt: string | null; redes: RedesElegidas; compartirFeed?: boolean; cuando: Date | null }

/** La exportación con los archivos acomodados: si ya hay una igual (terminada o en camino), se reusa. */
async function exportacionSubida(id: number, placas: string[], huella: string, formato: string | null): Promise<number> {
  const [x] = await db
    .select()
    .from(exportaciones)
    .where(and(eq(exportaciones.tipo, 'subida'), eq(exportaciones.referenciaId, id), eq(exportaciones.huella, huella), inArray(exportaciones.estado, ['ok', 'en_cola', 'corriendo'])))
    .orderBy(desc(exportaciones.id))
    .limit(1)
  if (x) {
    const enteros = x.estado !== 'ok' || (await Promise.all(x.archivos.map((a) => stat(rutaSegura(a) ?? '').then(() => true, () => false)))).every(Boolean)
    if (enteros) return x.id
  }
  return encolarExportacion('subida', placas, id, huella, formato)
}

export async function crearPublicacionSubida(n: NuevaPublicacionSubida): Promise<{ id: number } | { error: string }> {
  const [s] = await db.select().from(subidas).where(eq(subidas.id, n.id))
  if (!s) return { error: 'Esa subida ya no existe.' }
  const [meta, config, archivos] = await Promise.all([estadoMeta(), leerConfig(), archivosDeSubida(n.id)])
  if (!meta.conectada || !meta.cuentas) return { error: 'Meta no está conectado: cargá el token en Configuración › Meta.' }
  const problemas = problemasSubida(s.tipo, s.forma, archivos.map((a) => ({ nombre: a.nombre, clase: a.clase, estado: a.estado, error: a.error, duracion: a.duracion })))
  if (problemas.length) return { error: problemas[0] }
  const redes = { instagram: !!n.redes?.instagram, facebook: !!n.redes?.facebook }
  const filas = planDestinosSubida(s.tipo, archivos.map((a) => a.clase), redes)
  if (!filas.length) return { error: 'Elegí dónde publicarlo.' }
  if (redes.instagram && !meta.cuentas.instagramId) return { error: 'La página no tiene un Instagram de empresa vinculado: sacá Instagram o vinculalo en Meta.' }
  const conTexto = s.tipo !== 'historias'
  const texto = typeof n.texto === 'string' ? n.texto.trim() : ''
  if (conTexto) {
    const p = problemasDelTexto(texto)
    if (p.length) return { error: p[0] }
  }
  const hora = problemaDeHora(n.cuando)
  if (hora) return { error: hora }

  const placas = pasosExportacion(s.tipo, s.forma, archivos).map(pasoATexto)
  const formato = s.tipo === 'reel' ? 'reel' : null
  let exportacionId: number
  try {
    exportacionId = await exportacionSubida(n.id, placas, huellaDe([...placas, ...archivos.map((a) => a.archivo ?? '')]), formato)
  } catch {
    return { error: 'No se pudieron preparar los archivos. Probá de nuevo.' }
  }
  const conAlt = config.meta.textoAlt && (s.tipo === 'foto' || s.tipo === 'carrusel') && archivos.some((a) => a.clase === 'foto')
  const alt = conAlt && typeof n.alt === 'string' && n.alt.trim() ? n.alt.trim().slice(0, 1000) : null
  const id = await db.transaction(async (tx) => {
    const [{ id }] = await tx
      .insert(publicaciones)
      .values({
        tipo: 'subida', referenciaId: s.id, titulo: s.titulo, texto: conTexto ? texto : '', textoAlt: alt, exportacionId,
        formato: s.tipo === 'reel' ? 'reel' : 'imagenes', opciones: s.tipo === 'reel' ? { compartirFeed: n.compartirFeed !== false } : null,
        programadaPara: n.cuando ?? new Date(), estado: 'programada',
      })
      .returning({ id: publicaciones.id })
    await tx.insert(publicacionDestinos).values(filas.map((f) => ({ ...f, publicacionId: id })))
    // Lo escrito acá queda también en la subida (la próxima vez arranca igual)
    await tx.update(subidas).set({ ...(conTexto ? { texto } : {}), ...(alt ? { textoAlt: alt } : {}), actualizadoEn: new Date() }).where(eq(subidas.id, s.id))
    return id
  })
  if (!n.cuando) await despachar(id)
  return { id }
}
