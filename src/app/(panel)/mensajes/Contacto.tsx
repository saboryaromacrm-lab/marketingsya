'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'
import { Icono } from '@/components/Icono'
import type { CharlaVista, Etiqueta } from '@/lib/mensajes/bandeja'
import { COLORES_ETIQUETA, type ColorEtiqueta } from '@/lib/mensajes/reglas'
import { accionBorrarEtiqueta, accionEtiquetaContacto, accionGuardarEtiqueta, accionNota } from './acciones'
import { Avatar, nombreDe } from './Bandeja'

function Etiquetas({ lista, alCerrar }: { lista: Etiqueta[]; alCerrar: () => void }) {
  const router = useRouter()
  const [nueva, setNueva] = useState<{ nombre: string; color: ColorEtiqueta }>({ nombre: '', color: 'verde' })
  const [error, setError] = useState<string | null>(null)
  const [pendiente, empezar] = useTransition()
  const hacer = (f: () => Promise<{ ok: true } | { error: string }>, alSalir?: () => void) => empezar(async () => {
    setError(null)
    const r = await f()
    if ('error' in r) return setError(r.error)
    alSalir?.()
    router.refresh()
  })
  return (
    <div className="dialogo-fondo" role="dialog" aria-modal="true" aria-label="Etiquetas" onClick={(e) => e.target === e.currentTarget && alCerrar()}>
      <div className="dialogo">
        <h2 className="titulo-seccion">Etiquetas</h2>
        <p className="texto-suave">Para ordenar a quién le escribís. Cambiar el nombre o el color cambia en todos los contactos.</p>
        <ul className="etiquetas-editar">
          {lista.map((e) => (
            <li key={e.id}>
              <span className={`etiqueta etiqueta-${e.color}`}>{e.nombre}</span>
              <input className="input input-chico" defaultValue={e.nombre} maxLength={24} aria-label={`Nombre de ${e.nombre}`} onBlur={(x) => x.target.value.trim() !== e.nombre && hacer(() => accionGuardarEtiqueta({ id: e.id, nombre: x.target.value, color: e.color }))} />
              <select className="input input-chico" value={e.color} aria-label={`Color de ${e.nombre}`} onChange={(x) => hacer(() => accionGuardarEtiqueta({ id: e.id, nombre: e.nombre, color: x.target.value }))}>
                {COLORES_ETIQUETA.map((c) => <option key={c} value={c}>{c[0].toUpperCase() + c.slice(1)}</option>)}
              </select>
              <button type="button" className="btn btn-chico" aria-label={`Borrar ${e.nombre}`} disabled={pendiente}
                onClick={() => confirm(`¿Borrar la etiqueta «${e.nombre}»? Se saca de los contactos que la tienen.`) && hacer(() => accionBorrarEtiqueta(e.id))}>
                <Icono nombre="delete" tamano={16} />
              </button>
            </li>
          ))}
        </ul>
        <form className="etiquetas-nueva" onSubmit={(x) => { x.preventDefault(); hacer(() => accionGuardarEtiqueta(nueva), () => setNueva({ nombre: '', color: nueva.color })) }}>
          <input className="input input-chico" value={nueva.nombre} maxLength={24} placeholder="Etiqueta nueva" aria-label="Etiqueta nueva" onChange={(x) => setNueva({ ...nueva, nombre: x.target.value })} />
          <select className="input input-chico" value={nueva.color} aria-label="Color de la etiqueta nueva" onChange={(x) => setNueva({ ...nueva, color: x.target.value as ColorEtiqueta })}>
            {COLORES_ETIQUETA.map((c) => <option key={c} value={c}>{c[0].toUpperCase() + c.slice(1)}</option>)}
          </select>
          <button type="submit" className="btn btn-chico" disabled={pendiente || !nueva.nombre.trim()}><Icono nombre="add" tamano={16} /> Sumar</button>
        </form>
        {error && <p className="texto-error" role="alert">{error}</p>}
        <div className="fila dialogo-botones"><button type="button" className="btn" onClick={alCerrar}>Listo</button></div>
      </div>
    </div>
  )
}

export function Contacto({ charla: c, etiquetas }: { charla: CharlaVista; etiquetas: Etiqueta[] }) {
  const router = useRouter()
  const k = c.contacto
  const [nota, setNota] = useState(k.nota)
  const [guardada, setGuardada] = useState(true)
  const [editando, setEditando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [, empezar] = useTransition()
  const reloj = useRef<ReturnType<typeof setTimeout>>(undefined)
  const puestas = new Set(k.etiquetas)

  // La nota se guarda sola un segundo después de dejar de escribir (y al salir de la caja)
  function guardarNota(texto: string) {
    clearTimeout(reloj.current)
    empezar(async () => {
      const r = await accionNota(k.id, texto)
      if ('error' in r) setError(r.error)
      else setGuardada(true)
    })
  }
  useEffect(() => () => clearTimeout(reloj.current), [])

  return (
    <aside className="bandeja-contacto tarjeta" aria-label="Contacto">
      <div className="contacto-cabeza">
        <Avatar foto={k.foto} nombre={nombreDe(k)} red={c.red} />
        <b>{nombreDe(k)}</b>
        {k.usuario && k.nombre && <small className="texto-suave">@{k.usuario}</small>}
        {k.perfil && <a className="enlace texto-chico" href={k.perfil} target="_blank" rel="noreferrer">Ver perfil <Icono nombre="open_in_new" tamano={12} /></a>}
      </div>

      <h3 className="titulo-chico">Etiquetas</h3>
      <div className="contacto-etiquetas">
        {etiquetas.map((e) => (
          <button key={e.id} type="button" aria-pressed={puestas.has(e.id)} className={`etiqueta etiqueta-${e.color} ${puestas.has(e.id) ? '' : 'etiqueta-apagada'}`}
            onClick={() => empezar(async () => { const r = await accionEtiquetaContacto(k.id, e.id, !puestas.has(e.id)); if ('error' in r) setError(r.error); else router.refresh() })}>
            {puestas.has(e.id) && <Icono nombre="check" tamano={12} />}{e.nombre}
          </button>
        ))}
        <button type="button" className="enlace texto-chico" onClick={() => setEditando(true)}><Icono nombre="edit" tamano={14} /> Editar</button>
      </div>

      <h3 className="titulo-chico">Nota <small className="texto-suave">{guardada ? '' : '· sin guardar'}</small></h3>
      <textarea className="input area" value={nota} rows={5} maxLength={2000} placeholder="Lo que quieras recordar de este contacto (solo lo ves vos)." aria-label="Nota del contacto"
        onChange={(e) => { setNota(e.target.value); setGuardada(false); clearTimeout(reloj.current); const t = e.target.value; reloj.current = setTimeout(() => guardarNota(t), 1000) }}
        onBlur={() => !guardada && guardarNota(nota)} />
      {error && <p className="texto-error" role="alert">{error}</p>}
      {editando && <Etiquetas lista={etiquetas} alCerrar={() => setEditando(false)} />}
    </aside>
  )
}
