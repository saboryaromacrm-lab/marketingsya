import Link from 'next/link'
import { Cabecera } from '@/components/Cabecera'
import { Aviso } from '@/components/Aviso'
import { leerConfig } from '@/lib/configuracion'
import { estadoIA } from '@/lib/ia/claude'
import { disponibilidad } from '@/lib/ia/disponibilidad'
import { aprox, costoEstimado } from '@/lib/ia/precios'
import { abrirCharla, leerEtiquetas, leerGuardadas, listarCharlas } from '@/lib/mensajes/bandeja'
import { conexionMensajes } from '@/lib/mensajes/datos'
import { leerFiltrosBandeja } from '@/lib/mensajes/reglas'
import { Bandeja } from './Bandeja'

export const dynamic = 'force-dynamic'
// Lo que muestra cambia solo (llegan mensajes): siempre al día al volver
export const unstable_dynamicStaleTime = 0
export const metadata = { title: 'Mensajes' }

export default async function Mensajes({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const f = leerFiltrosBandeja(await searchParams)
  // Primero la charla abierta: abrirla la marca como leída y la lista ya sale sin su número
  const charla = f.c ? await abrirCharla(f.c) : null
  const [lista, etiquetas, guardadas, conexion, ia, config] = await Promise.all([listarCharlas(f), leerEtiquetas(), leerGuardadas(), conexionMensajes(), estadoIA(), leerConfig()])
  return (
    <div className="contenido contenido-bandeja">
      <Cabecera titulo="Mensajes" subtitulo="Los mensajes directos y los comentarios de Instagram y Facebook, en un solo lugar." />
      {!conexion.conectadoEn && (
        <Aviso tono="ambar" dato="Los mensajes todavía no están conectados:" accion={<Link prefetch={false} className="btn btn-chico" href="/configuracion/meta#mensajes">Conectar</Link>}>
          seguí los pasos de Configuración › Meta › Mensajes.
        </Aviso>
      )}
      <Bandeja
        filtros={f}
        lista={lista}
        charla={charla}
        etiquetas={etiquetas}
        guardadas={guardadas}
        listaId={config.piezas.listaId}
        ia={disponibilidad(ia, aprox(costoEstimado(config.ia.modelo, 'respuesta')))}
      />
    </div>
  )
}
