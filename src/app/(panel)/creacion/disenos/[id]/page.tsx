import { notFound } from 'next/navigation'
import { cargarDiseno } from '@/lib/disenos/datos'
import { infoPrueba, placasDeMuestra, productosDePrueba } from '@/lib/disenos/muestra'
import { leerConfig } from '@/lib/configuracion'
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
  const [productos, placas, config] = await Promise.all([infoPrueba(ids), placasDeMuestra(d.diseno.base, d.diseno.variante, ids), leerConfig()])
  return (
    <EditorDiseno
      diseno={{ id: d.diseno.id, base: d.diseno.base, variante: d.diseno.variante, nombre: d.diseno.nombre, origen: d.diseno.origen, oculto: d.diseno.oculto, deEntrada: d.diseno.deEntrada, version: d.diseno.version }}
      versiones={d.versiones.map((v) => ({ ...v, creadoEn: v.creadoEn.toISOString() }))}
      actual={d.actual}
      usos={d.usos}
      productosIniciales={productos}
      placasIniciales={placas}
      listaId={config.piezas.listaId}
    />
  )
}
