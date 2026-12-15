'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { Icono } from '@/components/Icono'
import { imagenMini } from '@/lib/miniaturas'
import { elegirMarcaCatalogo, type ElegidoVista, type MarcaCatalogo } from './acciones'

type Props = {
  marcas: MarcaCatalogo[]
  elegida: number | null
  /** Venir del Catálogo con «Armar catálogo»: se tildan solos los de la marca elegida al entrar. */
  elegirAlEntrar?: boolean
  /** Después de elegir: los productos tildados y cuántos quedaron afuera por el tope. */
  alElegir: (marcaId: number, elegidos: ElegidoVista[]) => void
}

const VISIBLES = 12

/** Las iniciales de la marca (cuando no tiene logo). */
const iniciales = (nombre: string) => nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase()

/**
 * Paso «¿Qué marca?» del catálogo de marca: buscador, tarjetas con logo (o iniciales) y cuántos productos con foto tiene.
 * Al elegir una se tildan todos sus productos (hasta el tope, los de más stock). Si no tiene logo, se puede subir uno.
 */
export function MarcaCatalogo({ marcas: iniciales_, elegida, elegirAlEntrar = false, alElegir }: Props) {
  const [marcas, setMarcas] = useState(iniciales_)
  const [q, setQ] = useState('')
  const [aviso, setAviso] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pendiente, empezar] = useTransition()
  const [subiendo, setSubiendo] = useState(false)
  const archivo = useRef<HTMLInputElement>(null)
  const texto = q.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  const filtradas = marcas.filter((m) => !texto || m.nombre.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(texto))
  const actual = marcas.find((m) => m.id === elegida) ?? null
  // La elegida siempre a la vista, aunque no entre en las primeras
  const visibles = filtradas.slice(0, VISIBLES)
  if (actual && !visibles.some((m) => m.id === actual.id) && (!texto || filtradas.some((m) => m.id === actual.id))) visibles.unshift(actual)

  function elegir(m: MarcaCatalogo) {
    setError(null)
    setAviso(null)
    empezar(async () => {
      const r = await elegirMarcaCatalogo(m.id)
      if ('error' in r) return setError(r.error)
      alElegir(m.id, r.elegidos)
      setAviso(r.afuera
        ? `Tildamos ${r.elegidos.length} de ${r.total}: es lo que entra en un catálogo (8 placas). Quedaron afuera los ${r.afuera} de menos stock; podés cambiarlos en la lista.`
        : `Tildamos los ${r.total} productos de ${m.nombre} que tienen foto.`)
    })
  }

  const entrada = useRef(elegirAlEntrar)
  useEffect(() => {
    if (!entrada.current) return
    entrada.current = false
    if (actual) elegir(actual)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function subirLogo(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f || !actual) return
    setError(null)
    setSubiendo(true)
    try {
      const datos = new FormData()
      datos.append('logo', f)
      const r = await fetch(`/api/marcas/${actual.id}/logo`, { method: 'POST', body: datos })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(j.error ?? 'No se pudo subir el logo.')
      setMarcas((xs) => xs.map((m) => (m.id === actual.id ? { ...m, logo: j.logo } : m)))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo subir el logo.')
    } finally {
      setSubiendo(false)
    }
  }

  return (
    <div className="mc">
      <label className="filtro-busqueda"><Icono nombre="search" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Buscar entre ${marcas.length} marcas`} aria-label="Buscar marca" /></label>
      <div className="mc-grilla" role="radiogroup" aria-label="Marca del catálogo" aria-busy={pendiente}>
        {visibles.map((m) => (
          <button key={m.id} type="button" role="radio" aria-checked={m.id === elegida} className={`mc-marca ${m.id === elegida ? 'mc-marca-activa' : ''}`} disabled={pendiente} onClick={() => elegir(m)}>
            <span className="mc-logo">{m.logo ? <img {...imagenMini(m.logo, 96)} alt="" loading="lazy" /> : <b>{iniciales(m.nombre)}</b>}</span>
            <span className="mc-nombre">{m.nombre}</span>
            <small>{m.n} {m.n === 1 ? 'producto' : 'productos'}</small>
          </button>
        ))}
      </div>
      {!filtradas.length && <span className="texto-chico">No hay marcas con ese nombre (solo aparecen las que tienen productos con foto).</span>}
      {filtradas.length > VISIBLES && <span className="texto-chico">Hay {filtradas.length - VISIBLES} marcas más: buscá por nombre.</span>}
      {pendiente && <span className="texto-chico"><Icono nombre="sync" tamano={14} className="girando" /> Tildando sus productos…</span>}
      {aviso && <div className="aviso aviso-verde"><Icono nombre="check_circle" />{aviso}</div>}
      {actual && !actual.logo && (
        <div className="aviso aviso-ambar mc-sin-logo">
          <Icono nombre="info" />
          <span><b>{actual.nombre}</b> no tiene logo en el catálogo: en las placas va su nombre en letra grande. Si tenés el logo, subilo (PNG o SVG, mejor con fondo transparente).</span>
          <button type="button" className="btn btn-chico" disabled={subiendo} onClick={() => archivo.current?.click()}><Icono nombre={subiendo ? 'sync' : 'upload'} tamano={16} className={subiendo ? 'girando' : ''} />{subiendo ? 'Subiendo…' : 'Subir logo'}</button>
        </div>
      )}
      {actual?.logo && (
        <span className="texto-chico">¿El logo de {actual.nombre} no es el correcto? <button type="button" className="enlace" disabled={subiendo} onClick={() => archivo.current?.click()}>{subiendo ? 'Subiendo…' : 'Subí otro'}</button> (gana sobre el del ERP).</span>
      )}
      <input ref={archivo} type="file" accept="image/png,image/svg+xml,image/webp" hidden onChange={subirLogo} />
      {error && <span className="texto-error" role="alert">{error}</span>}
    </div>
  )
}
