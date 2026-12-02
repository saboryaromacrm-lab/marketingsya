import { notFound } from 'next/navigation'
import { cargarDiseno } from '@/lib/disenos/datos'
import { infoPrueba, placasDeMuestra, productosDePrueba } from '@/lib/disenos/muestra'
import { leerConfig } from '@/lib/configuracion'
import { asegurarRevision, revisionesDe } from '@/lib/disenos/revision'
import { estadoIA } from '@/lib/ia/claude'
import { disponibilidad } from '@/lib/ia/disponibilidad'
import { aprox, costoEstimado } from '@/lib/ia/precios'
import { EditorDiseno } from './EditorDiseno'

export const dynamic = 'force-dynamic'
export const unstable_dynamicStaleTime = 0
export const metadata = { title: 'Diseño' }

export default async function PaginaDiseno({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id)
  if (!Number.isInteger(id) || id <= 0) notFound()
  const d = await cargarDiseno(id)
  if (!d) notFound()
  const ids = await productosDePrueba()
  // La versión actual se revisa sola si nunca se revisó (los originales y las copias de antes de esta prueba)
  const previa = await revisionesDe(id, d.diseno.version)
  if (!previa.revision || previa.revision.estado === 'en_cola' || previa.revision.estado === 'corriendo') {
    await asegurarRevision(id, d.diseno.version, previa.revision)
  }
  const revisiones = await revisionesDe(id, d.diseno.version)
  const [productos, placas, config] = await Promise.all([infoPrueba(ids), placasDeMuestra(d.diseno.base, d.diseno.variante, ids), leerConfig()])
  const ia = disponibilidad(await estadoIA(config), aprox(costoEstimado(config.ia.modelo, 'retoque')))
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
    />
  )
}
