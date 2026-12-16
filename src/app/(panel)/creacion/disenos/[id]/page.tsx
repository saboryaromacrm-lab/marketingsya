import { notFound } from 'next/navigation'
import { cargarDiseno } from '@/lib/disenos/datos'
import { infoPrueba, placasDeMuestra, productosDePrueba } from '@/lib/disenos/muestra'
import { leerConfig } from '@/lib/configuracion'
import { asegurarRevision, revisionesDe } from '@/lib/disenos/revision'
import { estadoIA } from '@/lib/ia/claude'
import { disponibilidad } from '@/lib/ia/disponibilidad'
import { aprox, costoEstimado } from '@/lib/ia/precios'
import { capturaDeDiseno } from '@/lib/disenos/captura'
import { EditorDiseno } from './EditorDiseno'
import { listarAdornos } from '@/lib/disenos/adornos'
import { qrContacto } from '@/lib/piezas/qr'

export const dynamic = 'force-dynamic'
export const unstable_dynamicStaleTime = 0
export const metadata = { title: 'Diseño' }

export default async function PaginaDiseno({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id)
  if (!Number.isInteger(id) || id <= 0) notFound()
  const d = await cargarDiseno(id)
  if (!d) notFound()
  const ids = await productosDePrueba(d.diseno.base)
  // La versión actual se revisa sola si nunca se revisó (los originales y las copias de antes de esta prueba)
  const previa = await revisionesDe(id, d.diseno.version)
  if (!previa.revision || previa.revision.estado === 'en_cola' || previa.revision.estado === 'corriendo') {
    await asegurarRevision(id, d.diseno.version, previa.revision)
  }
  const revisiones = await revisionesDe(id, d.diseno.version)
  const [productos, placas, config, adornos] = await Promise.all([infoPrueba(ids), placasDeMuestra(d.diseno.base, d.diseno.variante, ids, d.actual.forma), leerConfig(), listarAdornos()])
  const conPlantilla = !!d.actual.plantilla
  const ia = disponibilidad(await estadoIA(config), aprox(costoEstimado(config.ia.modelo, conPlantilla ? 'retoqueIA' : 'retoque')))
  // Si salió de una captura: se muestra al lado para compararla mientras se aprueba
  const cap = await capturaDeDiseno(id)
  return (
    <EditorDiseno
      diseno={{ id: d.diseno.id, base: d.diseno.base, variante: d.diseno.variante, nombre: d.diseno.nombre, origen: d.diseno.origen, oculto: d.diseno.oculto, deEntrada: d.diseno.deEntrada, version: d.diseno.version }}
      versiones={d.versiones.map((v) => ({ ...v, creadoEn: v.creadoEn.toISOString() }))}
      actual={d.actual}
      usos={d.usos}
      productosIniciales={productos}
      placasIniciales={placas}
      listaId={config.piezas.listaId}
      revisiones={revisiones}
      ia={ia}
      biblioteca={adornos.map(({ disenos: _d, peso: _p, ...a }) => a)}
      contexto={{ web: config.contacto.web, whatsapp: config.contacto.whatsapp, instagram: config.contacto.instagram, qr: qrContacto(config.contacto) }}
      slogans={config.ia.slogans}
      captura={cap && { id: cap.id, imagenes: cap.archivos.length, modo: cap.modo, explicacion: cap.explicacion, avisos: cap.avisos }}
    />
  )
}
