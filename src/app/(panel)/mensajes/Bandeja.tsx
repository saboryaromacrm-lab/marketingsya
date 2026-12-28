'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Icono } from '@/components/Icono'
import { ContextoIA, type DisponibilidadIA } from '@/components/piezas/IA'
import { EVENTO_CAMBIO } from '@/components/avisos-mensajes'
import { cuando } from '@/lib/formato'
import type { CharlaVista, Etiqueta, FilaCharla } from '@/lib/mensajes/bandeja'
import { hrefBandeja, REDES, type FiltrosBandeja, type Guardada, type VistaBandeja } from '@/lib/mensajes/reglas'
import { Charla } from './Charla'
import { Contacto } from './Contacto'

const PESTANAS: [VistaBandeja, string][] = [['todos', 'Todos'], ['sinleer', 'No leídos'], ['mensajes', 'Mensajes'], ['comentarios', 'Comentarios'], ['archivo', 'Archivo']]

export function Avatar({ foto, nombre, red, chico = false }: { foto: string | null; nombre: string; red: FilaCharla['red']; chico?: boolean }) {
  return (
    <span className={`avatar ${chico ? 'avatar-chico' : ''}`}>
      {foto ? <img src={foto} alt="" loading="lazy" /> : <span>{(nombre.trim()[0] ?? '?').toUpperCase()}</span>}
      <span className={`avatar-red avatar-red-${red}`} title={REDES[red]}><Icono nombre={red === 'instagram' ? 'photo_camera' : 'facebook'} tamano={11} /></span>
    </span>
  )
}

export const nombreDe = (c: { nombre: string; usuario: string | null }) => c.nombre || (c.usuario ? `@${c.usuario}` : 'Sin nombre')

export function Bandeja({ filtros: f, lista, charla, etiquetas, guardadas, listaId, ia }: {
  filtros: FiltrosBandeja; lista: { filas: FilaCharla[]; hayMas: boolean }; charla: CharlaVista | null
  etiquetas: Etiqueta[]; guardadas: Guardada[]; listaId: number; ia: DisponibilidadIA
}) {
  const router = useRouter()
  const [permiso, setPermiso] = useState<NotificationPermission | 'sin'>('sin')
  const colores = new Map(etiquetas.map((e) => [e.id, e]))

  // Llegó o salió algo (lo avisa el número del menú, que mira cada 4 s en esta pantalla): se refresca sola
  // Lo nuevo aparece solo. Con la pestaña escondida se espera a que vuelva: refrescar la charla abierta la marca como leída
  useEffect(() => {
    let pendiente = false
    const refrescar = () => {
      pendiente = document.hidden
      if (!pendiente) router.refresh()
    }
    const alVolver = () => { if (!document.hidden && pendiente) refrescar() }
    window.addEventListener(EVENTO_CAMBIO, refrescar)
    document.addEventListener('visibilitychange', alVolver)
    return () => {
      window.removeEventListener(EVENTO_CAMBIO, refrescar)
      document.removeEventListener('visibilitychange', alVolver)
    }
  }, [router])
  useEffect(() => { if (typeof Notification !== 'undefined') setPermiso(Notification.permission) }, [])

  function buscar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const q = String(new FormData(e.currentTarget).get('q') ?? '').trim()
    router.push(hrefBandeja(f, { q, c: null, mas: 1 }))
  }

  return (
    <ContextoIA.Provider value={ia}>
      <div className={`bandeja ${charla ? 'bandeja-con-charla' : ''}`}>
        <section className="bandeja-lista tarjeta" aria-label="Charlas">
          <nav className="pestanas">
            {PESTANAS.map(([v, texto]) => (
              <Link key={v} prefetch={false} href={hrefBandeja(f, { ver: v, c: null, mas: 1 })} className={f.ver === v ? 'pestana-activa' : ''}>{texto}</Link>
            ))}
          </nav>
          <div className="bandeja-filtros">
            <form onSubmit={buscar} className="filtro-busqueda">
              <Icono nombre="search" />
              <input key={f.q} name="q" type="search" defaultValue={f.q} placeholder="Buscar nombre o texto…" aria-label="Buscar en los mensajes" />
            </form>
            <select className="input input-chico" aria-label="Red" value={f.red ?? ''} onChange={(e) => router.push(hrefBandeja(f, { red: (e.target.value || null) as FiltrosBandeja['red'], c: null, mas: 1 }))}>
              <option value="">Todas las redes</option>
              <option value="instagram">Instagram</option>
              <option value="facebook">Facebook</option>
            </select>
            <select className="input input-chico" aria-label="Etiqueta" value={f.etiqueta ?? ''} onChange={(e) => router.push(hrefBandeja(f, { etiqueta: Number(e.target.value) || null, c: null, mas: 1 }))}>
              <option value="">Todas las etiquetas</option>
              {etiquetas.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
            </select>
          </div>
          {permiso === 'default' && (
            <button type="button" className="btn btn-chico bandeja-permiso" onClick={async () => setPermiso(await Notification.requestPermission())}>
              <Icono nombre="campaign" tamano={16} /> Avisarme en el navegador cuando llegue algo
            </button>
          )}
          {lista.filas.length ? (
            <ul className="charlas">
              {lista.filas.map((c) => (
                <li key={c.id}>
                  <Link prefetch={false} href={hrefBandeja(f, { c: c.id })} className={`charla-fila ${c.id === charla?.id ? 'charla-fila-activa' : ''} ${c.noLeidos ? 'charla-fila-sin-leer' : ''}`}>
                    <Avatar foto={c.foto} nombre={nombreDe(c)} red={c.red} />
                    <span className="charla-fila-texto">
                      <span className="charla-fila-arriba">
                        <b>{nombreDe(c)}</b>
                        <small>{cuando(new Date(c.en))}</small>
                      </span>
                      <span className="charla-fila-abajo">
                        {c.tipo === 'comentario' && <Icono nombre="chat" tamano={14} className="texto-suave" />}
                        <span className="charla-fila-vista">{c.texto}</span>
                        {c.noLeidos > 0 && <span className="contador">{c.noLeidos}</span>}
                      </span>
                      {c.etiquetas.length > 0 && (
                        <span className="charla-fila-etiquetas">
                          {c.etiquetas.map((id) => colores.get(id)).filter((e) => !!e).map((e) => <span key={e.id} className={`etiqueta etiqueta-${e.color}`}>{e.nombre}</span>)}
                        </span>
                      )}
                    </span>
                    {c.posteo && <img className="charla-fila-posteo" src={c.posteo} alt="" loading="lazy" />}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="vacio vacio-chico">{f.q || f.red || f.etiqueta || f.ver !== 'todos' ? 'No hay charlas con estos filtros.' : 'Todavía no llegó ningún mensaje.'}</p>
          )}
          {lista.hayMas && <Link prefetch={false} className="btn btn-chico" href={hrefBandeja(f, { mas: f.mas + 1 })}>Ver más</Link>}
        </section>

        {charla ? (
          <>
            <Charla key={charla.id} charla={charla} volver={hrefBandeja(f, { c: null })} guardadas={guardadas} listaId={listaId} />
            <Contacto key={`c${charla.contacto.id}`} charla={charla} etiquetas={etiquetas} />
          </>
        ) : (
          <section className="bandeja-vacia tarjeta">
            <Icono nombre="forum" tamano={40} />
            <p>Elegí una charla para leerla y contestar.</p>
          </section>
        )}
      </div>
    </ContextoIA.Provider>
  )
}
