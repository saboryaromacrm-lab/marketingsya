import { Cabecera } from '@/components/Cabecera'
import { leerConfig } from '@/lib/configuracion'
import { estadoIA } from '@/lib/ia/claude'
import { aprox, costoEstimado } from '@/lib/ia/precios'
import { disponibilidad } from '@/lib/ia/disponibilidad'
import { proximasFechas } from '@/lib/ia/fechas-especiales'
import { hoyFormosa } from '@/lib/promos/fechas'
import { urlMedia } from '@/lib/media'
import { elegidosConFoto, marcasParaCatalogo } from './acciones'
import { MenuCreacion } from './MenuCreacion'
import { Asistente } from './Asistente'
import { contextoOfertas, listaParaPiezas, opcionesListaPiezas } from '@/lib/catalogo/lista-piezas'
import { avisoSinOfertas, DIAS_NUEVOS, leerFiltrosLista, tipoDe } from '@/lib/catalogo/lista-piezas-reglas'
import { leerOfertasErp } from '@/lib/ofertas-erp/leer'
import { listasDisponibles } from '@/lib/promos/editor'
import { disenoParaNueva } from '@/lib/disenos/datos'
import { formaSinVideo } from '@/lib/disenos/reglas'

export const dynamic = 'force-dynamic'
// Siempre al día al volver: lo que muestra cambia solo o desde otra pantalla (no se reusa lo visto, ver staleTimes en next.config)
export const unstable_dynamicStaleTime = 0
export const metadata = { title: 'Nueva pieza' }

export default async function NuevaPieza({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const q = await searchParams
  const config = await leerConfig()
  const tipo = tipoDe(q.tipo)
  let filtros = leerFiltrosLista(q, tipo)
  const listaId = config.piezas.listaId
  // Las ofertas vigentes del ERP, leídas en vivo cada vez que se abre la pantalla
  const ofertas = await leerOfertasErp(true)
  const [elegidos, ia, opciones, listas, ctx, marcas] = await Promise.all([
    elegidosConFoto(), estadoIA(config), opcionesListaPiezas(ofertas.ofertas, listaId), listasDisponibles(), contextoOfertas(ofertas.ofertas, listaId, filtros.vencimiento),
    marcasParaCatalogo(),
  ])
  let inicial = await listaParaPiezas(filtros, listaId, ctx)
  // Los tipos cuyo diseño de entrada no lleva videos (como «Ahorrá y festejá»): el asistente no ofrece Reel ni videos
  const TIPOS_DE_BASE = { nutriofertas: ['nutriofertas'], lanzamiento: ['lanzamiento', 'fecha'], recetas: ['receta'], promo: ['promo'] } as const
  const sinVideo = (await Promise.all(Object.entries(TIPOS_DE_BASE).map(async ([base, tipos]) => (formaSinVideo((await disenoParaNueva(base as keyof typeof TIPOS_DE_BASE)).forma) ? [...tipos] : []))) ).flat()
  // Lanzamiento sin productos nuevos, u ofertas sin ofertas: se muestran los de mayor stock y se avisa
  let aviso: string | null = null
  if (filtros.nuevos && inicial.total === 0 && !q.orden) {
    filtros = { ...filtros, nuevos: false, orden: 'stock' }
    inicial = await listaParaPiezas(filtros, listaId, ctx)
    aviso = `No hay productos nuevos en los últimos ${DIAS_NUEVOS} días: te mostramos los de mayor stock.`
  }
  if (filtros.oferta && inicial.total === 0 && !q.orden) {
    aviso = avisoSinOfertas(ofertas.error, opciones.conOferta, filtros.vencimiento)
    filtros = { ...filtros, oferta: false, orden: 'stock' }
    inicial = await listaParaPiezas(filtros, listaId, ctx)
  }
  const fecha = proximasFechas(hoyFormosa(), 45)[0] ?? null
  return (
    <>
      <Cabecera titulo="Creación" subtitulo="Armá carruseles, historias y reels desde tu catálogo, con tu marca." miga={[{ texto: 'Creación' }, { texto: 'Nueva pieza' }]} />
      <div className="dos-columnas">
        <MenuCreacion />
        <div className="columna-principal">
          <Asistente
            elegidos={elegidos.map((e) => ({ id: e.id, nombre: e.nombre, foto: e.foto ? urlMedia(e.foto) : null }))}
            formatos={config.creacion.formatos}
            fecha={fecha ? `${fecha.nombre} (${fecha.fecha.slice(8, 10)}/${fecha.fecha.slice(5, 7)})` : null}
            ia={disponibilidad(ia, aprox(costoEstimado(config.ia.modelo, 'sugerencias')))}
            tipoInicial={tipo}
            sinVideo={sinVideo}
            marcas={marcas}
            marcaInicial={tipo === 'catalogo' && typeof filtros.marca === 'number' ? filtros.marca : null}
            armarMarca={tipo === 'catalogo' && q.armar === '1'}
            listaProductos={{ filtros, inicial, opciones, listaNombre: listas.find((l) => l.id === listaId)?.nombre ?? 'Minorista', aviso, ofertasError: ofertas.error }}
          />
        </div>
      </div>
    </>
  )
}
