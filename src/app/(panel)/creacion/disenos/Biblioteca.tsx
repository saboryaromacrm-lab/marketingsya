'use client'

import { useMemo, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Icono } from '@/components/Icono'
import { imagenMini } from '@/lib/miniaturas'
import type { AdornoConUsos } from '@/lib/disenos/adornos'
import { accionBorrarAdorno, accionOcultarAdorno, accionRenombrarAdorno } from './acciones'
import { subirAdornos, TIPOS_ADORNO } from './subirAdornos'

const plano = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
const usos = (n: number) => (n === 0 ? 'sin usar' : n === 1 ? 'en 1 diseño' : `en ${n} diseños`)

/** Pestaña «Adornos» de Diseños: la biblioteca (subir, buscar, renombrar, ocultar y borrar). */
export function Biblioteca({ adornos }: { adornos: AdornoConUsos[] }) {
  const router = useRouter()
  const [busqueda, setBusqueda] = useState('')
  const [conOcultos, setConOcultos] = useState(false)
  const [elegido, setElegido] = useState<number | null>(null)
  const [nombre, setNombre] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [subiendo, setSubiendo] = useState<string | null>(null)
  const [ocupado, empezar] = useTransition()
  const archivo = useRef<HTMLInputElement>(null)

  const lista = useMemo(() => adornos.filter((a) => (conOcultos || !a.oculto) && (!busqueda || plano(a.nombre).includes(plano(busqueda)))), [adornos, busqueda, conOcultos])
  const actual = adornos.find((a) => a.id === elegido) ?? null

  const elegir = (a: AdornoConUsos) => { setElegido(a.id); setNombre(a.nombre); setError(null); setAviso(null) }
  const hacer = (fn: () => Promise<{ error?: string } | { ok: true }>, exito?: string) => empezar(async () => {
    setError(null); setAviso(null)
    const r = await fn()
    if ('error' in r && r.error) setError(r.error)
    else { if (exito) setAviso(exito); router.refresh() }
  })

  async function subir(archivos: File[]) {
    if (!archivos.length) return
    setError(null); setAviso(null)
    const r = await subirAdornos(archivos, (h, t) => setSubiendo(t > 1 ? `Subiendo ${Math.min(h + 1, t)} de ${t}…` : 'Subiendo…'))
    setSubiendo(null)
    const malos = r.filter((x) => x.error)
    const buenos = r.length - malos.length
    if (buenos) setAviso(buenos === 1 ? 'Se sumó 1 adorno.' : `Se sumaron ${buenos} adornos.`)
    if (malos.length) setError(malos.map((m) => `${m.archivo}: ${m.error}`).join(' · '))
    if (archivo.current) archivo.current.value = ''
    router.refresh()
  }

  return (
    <div className="biblioteca-adornos">
      <div className="biblioteca-barra">
        <input className="input" type="search" placeholder="Buscar adorno…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} aria-label="Buscar adorno" />
        <button type="button" className="btn btn-pri" disabled={!!subiendo} onClick={() => archivo.current?.click()}><Icono nombre="upload" />{subiendo ?? 'Subir adornos'}</button>
        <input ref={archivo} type="file" accept={TIPOS_ADORNO} multiple hidden onChange={(e) => subir([...(e.target.files ?? [])])} />
        <label className="casilla-texto"><input type="checkbox" checked={conOcultos} onChange={(e) => setConOcultos(e.target.checked)} /><span>Ver ocultos ({adornos.filter((a) => a.oculto).length})</span></label>
      </div>
      <p className="texto-chico">Los adornos se ponen desde cada diseño, placa por placa. PNG, WebP o SVG con fondo transparente, hasta 5 MB (se guardan
        recortados a lo que se ve). Los de un solo color se pueden pintar con los colores de la marca. Uno que está en algún diseño no se borra: se puede ocultar.</p>
      {error && <p className="texto-error" role="alert">{error}</p>}
      {aviso && <p className="texto-ok" role="status">{aviso}</p>}

      {actual && (
        <section className="tarjeta adorno-elegido" aria-label={`Adorno elegido: ${actual.nombre}`}>
          <div className="adorno-elegido-imagen"><img {...imagenMini(actual.src, 320)} alt="" /></div>
          <div className="adorno-elegido-datos">
            <span className="rotulo-columna">Adorno elegido</span>
            <label className="campo"><span className="texto-chico">Nombre</span>
              <span className="fila-chips">
                <input className="input" value={nombre} maxLength={60} onChange={(e) => setNombre(e.target.value)} />
                <button className="btn btn-chico" disabled={ocupado || !nombre.trim() || nombre.trim() === actual.nombre} onClick={() => hacer(() => accionRenombrarAdorno(actual.id, nombre), 'Nombre guardado.')}>Guardar</button>
              </span>
            </label>
            <p className="texto-chico">{actual.origen === 'marca' ? 'De la marca' : 'Subido'} · {actual.ancho}×{actual.alto} px · {actual.pintable ? 'de un color: se puede pintar' : 'sale con sus colores'}</p>
            <p className="texto-chico">
              {actual.disenos.length ? <>Está en: {actual.disenos.map((d, i) => <span key={d.id}>{i > 0 && ' · '}<Link prefetch={false} className="enlace" href={`/creacion/disenos/${d.id}`}>{d.nombre}</Link></span>)}</> : 'Todavía no está en ningún diseño.'}
            </p>
            <div className="fila-chips">
              <button className="btn btn-chico" disabled={ocupado} onClick={() => hacer(() => accionOcultarAdorno(actual.id, !actual.oculto), actual.oculto ? 'Se ve de nuevo en la biblioteca.' : 'Quedó oculto: los diseños que lo usan siguen igual.')}>
                <Icono nombre={actual.oculto ? 'visibility' : 'visibility_off'} tamano={16} />{actual.oculto ? 'Mostrar' : 'Ocultar'}
              </button>
              {actual.origen === 'subido' && (
                <button className="btn btn-chico" disabled={ocupado || actual.disenos.length > 0} title={actual.disenos.length ? 'Está en algún diseño: se puede ocultar' : undefined}
                  onClick={() => { if (confirm(`¿Borrar «${actual.nombre}»? No se puede deshacer.`)) hacer(async () => { const r = await accionBorrarAdorno(actual.id); if ('ok' in r) setElegido(null); return r }, 'Se borró el adorno.') }}>
                  <Icono nombre="delete" tamano={16} />{actual.disenos.length ? `Borrar (está en ${usos(actual.disenos.length).slice(3)})` : 'Borrar'}
                </button>
              )}
              <button className="btn btn-chico" onClick={() => setElegido(null)}>Cerrar</button>
            </div>
          </div>
        </section>
      )}

      <div className="grilla-adornos">
        {lista.map((a) => (
          <button key={a.id} type="button" className={`adorno-item ${a.id === elegido ? 'adorno-item-activo' : ''}`} onClick={() => elegir(a)} aria-pressed={a.id === elegido}>
            <span className="adorno-item-imagen"><img {...imagenMini(a.src, 180)} alt="" loading="lazy" /></span>
            <span className="adorno-item-pie">
              <span className="fila-chips">
                <span className={`chip chip-mini ${a.origen === 'marca' ? 'chip-ok' : ''}`}>{a.origen === 'marca' ? 'DE LA MARCA' : 'SUBIDO'}</span>
                {a.oculto && <span className="chip chip-mini chip-excluido">OCULTO</span>}
              </span>
              <b>{a.nombre}</b>
              <span className="texto-chico">{a.pintable ? 'Se pinta' : 'Con sus colores'} · {usos(a.disenos.length)}</span>
            </span>
          </button>
        ))}
      </div>
      {!lista.length && <p className="texto-suave">{busqueda ? 'No hay adornos con ese nombre.' : 'Todavía no hay adornos.'}</p>}
    </div>
  )
}
