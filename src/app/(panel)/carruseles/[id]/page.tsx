import { notFound } from 'next/navigation'
import { cargarCarrusel, planDePlacas } from '@/lib/carruseles/datos'
import { idsDe } from '@/lib/carruseles/tipos'
import { listasDisponibles, ultimaExportacion } from '@/lib/promos/editor'
import { leerConfig } from '@/lib/configuracion'
import { estadoIA } from '@/lib/ia/claude'
import { aprox, costoEstimado } from '@/lib/ia/precios'
import { disponibilidad } from '@/lib/ia/disponibilidad'
import { cantidadElegidosCarrusel, infoProductosCarrusel } from '../acciones'
import { EditorCarrusel } from './EditorCarrusel'
import { vistaEnlace } from '@/app/(panel)/creacion/enlace/acciones'
import { vistaCualidades } from '@/app/(panel)/creacion/cualidades/acciones'
import { listarMusica } from '@/lib/video/musica'
import { disenoDePieza } from '@/lib/disenos/datos'
import { ANIMACION_INICIAL, limpiarAnimacion, limpiarFormatosCarrusel } from '@/lib/video/tipos'

export const metadata = { title: 'Carrusel' }
// Siempre al día al volver: lo que muestra cambia solo o desde otra pantalla (no se reusa lo visto, ver staleTimes en next.config)
export const unstable_dynamicStaleTime = 0

export default async function PaginaCarrusel({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id)
  if (!Number.isInteger(id) || id <= 0) notFound()
  const c = await cargarCarrusel(id)
  if (!c) notFound()
  const config = await leerConfig()
  const [info, listas, exportacion, elegidos, estado, musica, diseno, enlace, cualidades] = await Promise.all([
    infoProductosCarrusel(idsDe(c.carrusel.estilo, c.datos), c.carrusel.listaId), listasDisponibles(), ultimaExportacion(c.carrusel.exportacionId), cantidadElegidosCarrusel(), estadoIA(config), listarMusica(), disenoDePieza('carrusel', id),
    vistaEnlace('carrusel', id, idsDe(c.carrusel.estilo, c.datos)),
    vistaCualidades(idsDe(c.carrusel.estilo, c.datos)),
  ])
  return (
    <EditorCarrusel
      id={id}
      inicial={{ titulo: c.carrusel.titulo, estilo: c.carrusel.estilo, listaId: c.carrusel.listaId, datos: c.datos, textoPosteo: c.carrusel.textoPosteo, formatos: limpiarFormatosCarrusel(c.carrusel.formatos, undefined, c.carrusel.estilo), animacion: limpiarAnimacion(c.carrusel.animacion, { ...ANIMACION_INICIAL, ...config.creacion.animacion }) }}
      infoInicial={info}
      placasIniciales={planDePlacas(c).map(({ numero, nombre, ruta }) => ({ numero, nombre, ruta }))}
      listas={listas}
      exportacionInicial={exportacion}
      elegidos={elegidos}
      contacto={enlace.contacto}
      enlace={enlace}
      hashtags={config.ia.hashtags}
      ia={disponibilidad(estado, aprox(costoEstimado(config.ia.modelo, 'texto')))}
      musica={musica}
      diseno={diseno}
      cualidades={cualidades}
    />
  )
}
