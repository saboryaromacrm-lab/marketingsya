import { Cabecera } from '@/components/Cabecera'
import { leerConfig } from '@/lib/configuracion'
import { capturasRecientes } from '@/lib/disenos/captura'
import { listarDisenos } from '@/lib/disenos/datos'
import { DEF_BASES } from '@/lib/disenos/reglas'
import { estadoIA } from '@/lib/ia/claude'
import { disponibilidad } from '@/lib/ia/disponibilidad'
import { aprox, costoEstimado } from '@/lib/ia/precios'
import { MenuCreacion } from '../../MenuCreacion'
import { Importar } from './Importar'

export const dynamic = 'force-dynamic'
export const unstable_dynamicStaleTime = 0
export const metadata = { title: 'Importar captura' }

export default async function PaginaImportar({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const q = await searchParams
  const [config, disenos, recientes] = await Promise.all([leerConfig(), listarDisenos(), capturasRecientes()])
  const estado = await estadoIA(config)
  const nombres = new Map(disenos.map((d) => [d.id, d.nombre]))
  return (
    <>
      <Cabecera titulo="Creación" subtitulo="Subí una captura de una pieza que te guste y la IA arma un diseño parecido con la marca de Sabor y Aroma."
        miga={[{ texto: 'Creación', href: '/creacion' }, { texto: 'Diseños', href: '/creacion/disenos' }, { texto: 'Importar captura' }]} />
      <div className="dos-columnas">
        <MenuCreacion />
        <div className="columna-principal">
          <Importar
            disenos={disenos.map((d) => ({ id: d.id, nombre: d.nombre, base: DEF_BASES[d.base].nombre, oculto: d.oculto }))}
            inicial={Number(q.diseno) || null}
            costos={{
              ajustar: disponibilidad(estado, aprox(costoEstimado(config.ia.modelo, 'capturaAjuste'))),
              nuevo: disponibilidad(estado, aprox(costoEstimado(config.ia.modelo, 'capturaNuevo'))),
            }}
            recientes={recientes.map((c) => ({
              id: c.id, modo: c.modo, estado: c.estado, error: c.error, disenoId: c.disenoId, imagenes: c.archivos.length,
              nombre: c.disenoId ? nombres.get(c.disenoId) ?? null : null, creado: c.creadoEn.toISOString(),
            }))}
          />
        </div>
      </div>
    </>
  )
}
