'use client'

// Prueba de desbordes de un diseño: se revisa sola cada versión con los productos de prueba, y con un botón
// con los 20 nombres más largos del catálogo. Cada aviso lleva a su placa con lo que se ve mal marcado en rojo.

import { useEffect, useState, useTransition } from 'react'
import { Icono } from '@/components/Icono'
import { cantidadProblemas, type PlacaRevisada, type Problema, type RevisionDiseno } from '@/lib/piezas/desbordes'
import type { Revisiones } from '@/lib/disenos/revision'
import { accionPedirRevision, accionRevisiones } from '../acciones'

export type AvisoElegido = { ruta: string; formato: PlacaRevisada['formato']; nombre: string; problema: Problema } | null

const enCurso = (r: RevisionDiseno | null) => !!r && (r.estado === 'en_cola' || r.estado === 'corriendo')

export function PanelRevision({ disenoId, inicial, cambiado, elegido, alElegir }: {
  disenoId: number; inicial: Revisiones; cambiado: boolean; elegido: AvisoElegido; alElegir: (a: AvisoElegido) => void
}) {
  const [rev, setRev] = useState(inicial)
  const [error, setError] = useState<string | null>(null)
  const [pidiendo, empezar] = useTransition()
  useEffect(() => setRev(inicial), [inicial])

  // Mientras se revisa, se pregunta cada 2 segundos cómo va
  const corriendo = enCurso(rev.revision) || enCurso(rev.largos)
  useEffect(() => {
    if (!corriendo) return
    const t = setTimeout(async () => { const r = await accionRevisiones(disenoId).catch(() => null); if (r) setRev(r) }, 2000)
    return () => clearTimeout(t)
  }, [corriendo, rev, disenoId])

  const pedir = (largos: boolean) => empezar(async () => {
    setError(null)
    const r = await accionPedirRevision(disenoId, largos)
    if ('error' in r) return setError(r.error)
    const nuevo = await accionRevisiones(disenoId)
    if (nuevo) setRev(nuevo)
  })

  return (
    <section className="tarjeta" aria-label="Prueba de desbordes">
      <span className="rotulo-columna">Prueba de desbordes</span>
      <p className="texto-chico">Revisa que ningún texto quede cortado, encimado o fuera de la placa, que la letra se lea en el celular y que estén la tienda y el WhatsApp.</p>
      {cambiado && <p className="texto-chico"><Icono nombre="info" tamano={14} /> Revisa la versión guardada (v{rev.version}). Los cambios se revisan al guardar la versión.</p>}
      <Resultado titulo="Con los productos de prueba" r={rev.revision} elegido={elegido} alElegir={alElegir} />
      <Resultado titulo="Con los 20 nombres más largos" r={rev.largos} elegido={elegido} alElegir={alElegir} />
      <div className="fila-chips">
        <button className="btn btn-chico" disabled={pidiendo || enCurso(rev.revision)} onClick={() => pedir(false)}><Icono nombre="refresh" tamano={16} />Revisar de nuevo</button>
        <button className="btn btn-chico" disabled={pidiendo || enCurso(rev.largos)} onClick={() => pedir(true)} title="Tarda alrededor de un minuto. No usa IA: es gratis.">
          <Icono nombre="text_fields" tamano={16} />Probar con los 20 nombres más largos
        </button>
      </div>
      {error && <p className="texto-error" role="alert">{error}</p>}
    </section>
  )
}

function Resultado({ titulo, r, elegido, alElegir }: { titulo: string; r: RevisionDiseno | null; elegido: AvisoElegido; alElegir: (a: AvisoElegido) => void }) {
  if (!r) return null
  if (enCurso(r)) {
    return (
      <p className="texto-chico revision-estado" role="status">
        <Icono nombre="sync" className="girando" tamano={16} />{titulo}: {r.estado === 'en_cola' || !r.total ? 'esperando turno…' : `revisando ${r.hechas} de ${r.total} placas…`}
      </p>
    )
  }
  if (r.estado === 'error') return <p className="texto-error" role="alert">{titulo}: no se pudo revisar ({r.error ?? 'error del motor'}).</p>
  const n = cantidadProblemas(r)
  if (!n) return <p className="texto-ok revision-estado" role="status"><Icono nombre="check_circle" tamano={16} />{titulo}: todo entra bien ({r.total} placas).</p>
  return (
    <div>
      <p className="texto-chico revision-estado"><Icono nombre="warning" tamano={16} /><b>{titulo}: {n === 1 ? '1 aviso' : `${n} avisos`}</b></p>
      <ul className="revision-lista">
        {r.generales.map((p) => <li key={p.tipo} className="texto-chico">{p.mensaje}</li>)}
        {r.placas.flatMap((pl) => pl.problemas.map((p, i) => {
          const activo = elegido?.ruta === pl.ruta && elegido.problema.mensaje === p.mensaje
          return (
            <li key={`${pl.ruta}-${i}`}>
              <button type="button" aria-pressed={activo} onClick={() => alElegir(activo ? null : { ruta: pl.ruta, formato: pl.formato, nombre: pl.nombre, problema: p })}>
                <Icono nombre="visibility" tamano={14} /><span><b>{pl.nombre}:</b> {p.mensaje}</span>
              </button>
            </li>
          )
        }))}
      </ul>
    </div>
  )
}
