'use client'

// Retoque escrito (Diseños, parte 2): Lucas escribe lo que quiere cambiar, la IA lo pasa a las perillas y la
// vista previa muestra el después (con «Antes / Después» para comparar). Se guarda como versión solo si lo aprueba.

import { useState, useTransition } from 'react'
import { Icono } from '@/components/Icono'
import type { DisponibilidadIA } from '@/lib/ia/disponibilidad'
import type { Ajustes } from '@/lib/disenos/reglas'
import type { Retoque as ResultadoRetoque } from '@/lib/disenos/retoque-reglas'
import { accionRetocar } from '../acciones'

export type Propuesta = { frase: string; retoque: ResultadoRetoque; antes: Ajustes; plantillaClave: string | null }

const EJEMPLOS = ['Títulos más grandes y fondo crema', 'Todo en verde, sin naranja', 'Letra angosta en mayúscula', 'Sin adornos, más limpio']
// En los diseños de la IA también se puede cambiar la distribución
const EJEMPLOS_IA = ['La foto más grande', 'Fondo crema liso', 'El título más arriba', 'Letra angosta en mayúscula']

export function PanelRetoque({ disenoId, ajustes, ia, deIA, editable, propuesta, verAntes, ocupado, alProponer, alVerAntes, alGuardar, alDescartar }: {
  disenoId: number; ajustes: Ajustes; ia: DisponibilidadIA; deIA: boolean; editable: boolean; propuesta: Propuesta | null; verAntes: boolean; ocupado: boolean
  alProponer: (p: Propuesta) => void; alVerAntes: (v: boolean) => void; alGuardar: () => void; alDescartar: () => void
}) {
  const [frase, setFrase] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [nada, setNada] = useState<string | null>(null)
  const [pensando, empezar] = useTransition()

  const pedir = () => empezar(async () => {
    setError(null); setNada(null)
    const r = await accionRetocar(disenoId, ajustes, frase)
    if ('error' in r) return setError(r.error ?? 'No se pudo.')
    // Sin cambios: no hay nada que comparar ni guardar
    if (r.retoque.cambios === 'sin cambios') return setNada(r.retoque.noSePuede || 'La IA no encontró nada para cambiar con las perillas de este diseño.')
    alProponer({ frase, retoque: r.retoque, antes: ajustes, plantillaClave: r.plantillaClave })
  })

  return (
    <section className="tarjeta retoque" aria-label="Retoque escrito">
      <span className="rotulo-columna"><Icono nombre="auto_awesome" tamano={16} /> Retoque escrito</span>
      {!propuesta ? (
        <>
          <p className="texto-chico">{deIA ? 'Escribí qué querés cambiar y la IA mueve las perillas o la distribución (la foto, el fondo, dónde va cada texto). Después lo comparás y decidís.' : 'Escribí qué querés cambiar y la IA mueve las perillas por vos. Después lo comparás y decidís.'}</p>
          <textarea className="input area" rows={2} maxLength={400} value={frase} placeholder="Por ejemplo: títulos más grandes y fondo crema" aria-label="Qué querés cambiar"
            onChange={(e) => setFrase(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && frase.trim().length >= 3) pedir() }} />
          <div className="fila-chips">
            {(deIA ? EJEMPLOS_IA : EJEMPLOS).map((x) => <button key={x} type="button" className="chip chip-editable" onClick={() => setFrase(x)}>{x}</button>)}
          </div>
          <button className="btn btn-chico boton-ia" disabled={!ia.disponible || pensando || frase.trim().length < 3} title={ia.motivo ?? ''} onClick={pedir}>
            <Icono nombre={pensando ? 'sync' : 'auto_awesome'} className={pensando ? 'girando' : ''} tamano={16} />
            {pensando ? 'Pensando…' : 'Pedir a la IA'}{!pensando && ia.disponible && <small className="costo-ia">{ia.costo}</small>}
          </button>
          {!ia.disponible && ia.motivo && <p className="texto-chico">{ia.motivo}</p>}
          {nada && <p className="texto-chico" role="status">{nada}</p>}
          {error && <p className="texto-error" role="alert">{error}</p>}
        </>
      ) : (
        <>
          <p className="texto-chico">Pediste: <b>{propuesta.frase}</b></p>
          {propuesta.retoque.explicacion && <p>{propuesta.retoque.explicacion}</p>}
          <p className="texto-chico">Cambia: {propuesta.retoque.cambios}.</p>
          {propuesta.retoque.noSePuede && <p className="texto-chico retoque-no"><Icono nombre="info" tamano={14} /> {propuesta.retoque.noSePuede}</p>}
          <div className="segmentado" role="radiogroup" aria-label="Comparar">
            <button type="button" role="radio" aria-checked={verAntes} className={verAntes ? 'segmentado-activo' : ''} onClick={() => alVerAntes(true)}>Antes</button>
            <button type="button" role="radio" aria-checked={!verAntes} className={!verAntes ? 'segmentado-activo' : ''} onClick={() => alVerAntes(false)}>Después</button>
          </div>
          <div className="fila-chips">
            {editable
              ? <button className="btn btn-chico btn-pri" disabled={ocupado} onClick={alGuardar}><Icono nombre="save" tamano={16} />Guardar como versión</button>
              : <span className="texto-chico">Es un diseño aprobado: duplicalo para quedarte con el retoque.</span>}
            <button className="btn btn-chico" disabled={ocupado} onClick={() => { alDescartar(); setFrase('') }}>Descartar</button>
          </div>
        </>
      )}
    </section>
  )
}
