import Link from 'next/link'
import { Cabecera } from '@/components/Cabecera'
import { Icono } from '@/components/Icono'
import { cuando, plural } from '@/lib/formato'
import { urlMedia } from '@/lib/media'
import { esUna, ESTILOS, idsDe, limpiarDatos, placasDe } from '@/lib/carruseles/tipos'
import { idsPublicados } from '@/lib/creacion/borrar'
import { BorrarEnLista, BotonBorrar, CasillaBorrar, CasillaBorrarTodas } from '../creacion/BorrarEnLista'
import { duplicarCarrusel, listarCarruseles } from './acciones'
import { listarDisenos } from '@/lib/disenos/datos'

export const metadata = { title: 'Carruseles' }

export default async function Carruseles() {
  const [lista, publicados, disenos] = await Promise.all([listarCarruseles(), idsPublicados('carrusel'), listarDisenos()])
  // La forma del diseño de cada carrusel (cambia cuántas placas salen); sin diseño, la del de entrada de su estilo
  const formaDe = (estilo: string, disenoId: number | null) => (disenos.find((d) => d.id === disenoId && d.base === estilo) ?? disenos.find((d) => d.base === estilo && d.deEntrada))?.forma ?? null
  return (
    <div className="contenido">
      <Cabecera
        titulo="Carruseles"
        subtitulo="Carruseles de Instagram con los 3 estilos aprobados (1080×1350). Las fotos y los precios salen del catálogo."
        miga={[{ texto: 'Carruseles' }]}
        acciones={<Link prefetch={false} className="btn btn-pri" href="/carruseles/nuevo"><Icono nombre="add" />Nuevo carrusel</Link>}
      />
      {lista.length === 0 ? (
        <div className="vacio">
          <Icono nombre="view_carousel" tamano={40} />
          <p><b>Todavía no armaste ningún carrusel.</b></p>
          <p>Elegí productos con las casillas del <Link prefetch={false} href="/catalogo">catálogo</Link> y apretá «Armar carrusel», o empezá de cero con «Nuevo carrusel».</p>
        </div>
      ) : (
        <BorrarEnLista tipo="carrusel" nombre={['carrusel', 'carruseles']} piezas={lista.map((c) => ({ id: c.id, titulo: c.titulo, publicada: publicados.has(c.id) }))}>
        <div className="tabla-marco">
          <table className="tabla tabla-clic tabla-promos">
            <thead><tr><th className="celda-casilla"><CasillaBorrarTodas /></th><th>Carrusel</th><th>Estilo</th><th className="num">Placas</th><th>Estado</th><th>Modificado</th><th></th></tr></thead>
            <tbody>
              {lista.map((c) => {
                const d = limpiarDatos(c.estilo, c.datos)
                const exportado = c.estadoExportacion === 'ok' && c.zip
                return (
                  <tr key={c.id}>
                    <td className="celda-casilla"><CasillaBorrar id={c.id} titulo={c.titulo} /></td>
                    <td><Link prefetch={false} href={`/carruseles/${c.id}`} className="fila-enlace">{c.titulo}</Link><div className="texto-chico">N.º {c.id} · {plural(idsDe(c.estilo, d).length, 'producto', 'productos')}</div></td>
                    <td>{ESTILOS[c.estilo].nombre}{esUna(c.estilo, d) ? <div className="texto-chico">una sola imagen</div> : null}</td>
                    <td className="num">{placasDe(c.estilo, d, formaDe(c.estilo, c.disenoId)).length}</td>
                    <td><span className={`chip ${exportado ? 'chip-ok' : 'chip-en_cola'}`}>{exportado ? 'EXPORTADO' : 'BORRADOR'}</span></td>
                    <td>{cuando(c.actualizadoEn)}</td>
                    <td className="celda-acciones">
                      {exportado && <a className="btn btn-chico" href={urlMedia(c.zip!)} download><Icono nombre="download" tamano={16} />.zip</a>}
                      <form action={duplicarCarrusel.bind(null, c.id)}><button className="btn btn-chico"><Icono nombre="content_copy" tamano={16} />Duplicar</button></form>
                      <BotonBorrar id={c.id} titulo={c.titulo} />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        </BorrarEnLista>
      )}
    </div>
  )
}
