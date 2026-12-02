import Link from 'next/link'
import { Cabecera } from '@/components/Cabecera'
import { Icono } from '@/components/Icono'
import { leerAlternar, listarDisenos, type DisenoLista } from '@/lib/disenos/datos'
import { asegurarMiniaturas } from '@/lib/disenos/miniaturas'
import { BASES_DISENO, DEF_BASES, tipoDeBase } from '@/lib/disenos/reglas'
import { imagenMini } from '@/lib/miniaturas'
import { MenuCreacion } from '../MenuCreacion'
import { Alternar, RefrescarMientras } from './Opciones'
import { Biblioteca } from './Biblioteca'
import { listarAdornos } from '@/lib/disenos/adornos'

export const dynamic = 'force-dynamic'
// Las miniaturas se arman solas en la cola: al volver, que se vean las nuevas
export const unstable_dynamicStaleTime = 0
export const metadata = { title: 'Diseños' }

const VER = { todos: 'Todos', carruseles: 'Carruseles', promos: 'Promos', ocultos: 'Ocultos', adornos: 'Adornos' } as const
type Ver = keyof typeof VER
const ORIGEN = { original: 'Aprobado', copia: 'Copia', ia: 'Hecho con IA' } as const

const pasa = (d: DisenoLista, ver: Ver) =>
  ver === 'ocultos' ? d.oculto : !d.oculto && (ver === 'todos' || (ver === 'promos') === (tipoDeBase(d.base) === 'promo'))

export default async function PaginaDisenos({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const q = await searchParams
  const ver: Ver = q.ver && q.ver in VER ? (q.ver as Ver) : 'todos'
  const [todos, alternar, adornos] = await Promise.all([listarDisenos(), leerAlternar(), listarAdornos()])
  const encolados = await asegurarMiniaturas(todos)
  const lista = ver === 'adornos' ? [] : todos.filter((d) => pasa(d, ver))
  const cuantos = (k: Ver) => (k === 'adornos' ? adornos.filter((a) => !a.oculto).length : todos.filter((d) => pasa(d, k)).length)
  const armando = encolados > 0 || todos.some((d) => d.miniaturaPendiente)
  return (
    <>
      <Cabecera titulo="Creación" subtitulo="Los diseños de cada pieza: cambiá colores, letra, tamaños, adornos y textos, con versiones para volver atrás." miga={[{ texto: 'Creación', href: '/creacion' }, { texto: 'Diseños' }]}
        acciones={<Link prefetch={false} className="btn btn-pri" href="/creacion/disenos/importar"><Icono nombre="add_photo_alternate" />Importar captura</Link>} />
      <div className="dos-columnas">
        <MenuCreacion />
        <div className="columna-principal disenos">
          {ver !== 'adornos' && <Alternar inicial={alternar} />}
          <nav className="pestanas" aria-label="Qué diseños ver">
            {(Object.keys(VER) as Ver[]).map((k) => (
              <Link prefetch={false} key={k} href={k === 'todos' ? '/creacion/disenos' : `/creacion/disenos?ver=${k}`} className={ver === k ? 'pestana-activa' : ''}>
                {VER[k]} ({cuantos(k)})
              </Link>
            ))}
          </nav>
          {armando && <RefrescarMientras />}
          {ver === 'adornos' && <Biblioteca adornos={adornos} />}
          {BASES_DISENO.map((base) => {
            const deBase = lista.filter((d) => d.base === base)
            if (!deBase.length) return null
            return (
              <section key={base} className="grupo-disenos" aria-label={DEF_BASES[base].nombre}>
                <h2 className="titulo-seccion">{base === 'promo' ? 'Promos (flyer)' : `Carrusel ${DEF_BASES[base].nombre}`}</h2>
                <div className="grilla-piezas">
                  {deBase.map((d) => (
                    <article key={d.id} className="tarjeta-pieza">
                      <Link prefetch={false} href={`/creacion/disenos/${d.id}`} className="tarjeta-pieza-imagen">
                        {d.miniatura
                          ? <img {...imagenMini(d.miniatura, 300)} alt="" loading="lazy" />
                          : <span className="tarjeta-pieza-vacia"><Icono nombre="style" tamano={36} /><span className="texto-chico">{d.miniaturaPendiente || encolados ? 'Armando la vista…' : 'Sin vista'}</span></span>}
                      </Link>
                      <div className="tarjeta-pieza-cuerpo">
                        <Link prefetch={false} href={`/creacion/disenos/${d.id}`}><b>{d.nombre}</b></Link>
                        <span className="texto-chico">v{d.version} · {d.nota || 'sin cambios'}</span>
                        <div className="chips">
                          {d.deEntrada && <span className="chip chip-ok chip-mini">DE ENTRADA</span>}
                          <span className="chip chip-mini">{ORIGEN[d.origen].toUpperCase()}</span>
                          {d.oculto && <span className="chip chip-excluido chip-mini">OCULTO</span>}
                        </div>
                        <span className="texto-chico">{d.usos === 0 ? 'Todavía sin piezas' : d.usos === 1 ? 'En 1 pieza' : `En ${d.usos} piezas`}</span>
                        <div className="fila-chips">
                          <Link prefetch={false} className="btn btn-chico" href={`/creacion/disenos/${d.id}`}><Icono nombre={d.origen === 'original' ? 'visibility' : 'edit'} tamano={16} />{d.origen === 'original' ? 'Ver' : 'Editar'}</Link>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )
          })}
          {!lista.length && ver !== 'adornos' && <p className="texto-suave">{ver === 'ocultos' ? 'No hay diseños ocultos.' : 'No hay diseños para mostrar.'}</p>}
          {ver !== 'adornos' && <p className="texto-chico">Los aprobados no se cambian: duplicalos y cambiá la copia. Lo ya exportado o publicado queda con la versión que tenía; los borradores toman la nueva.</p>}
        </div>
      </div>
    </>
  )
}
