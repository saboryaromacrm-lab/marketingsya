'use client'

import { useEffect, useState, useTransition } from 'react'
import Link from 'next/link'
import { Icono } from '@/components/Icono'
import { imagenMini } from '@/lib/miniaturas'
import type { DisenoDePieza, TipoPiezaDiseno } from '@/lib/disenos/datos'
import { accionDisenoDePieza, accionElegirEnPieza, accionUsarVersionNueva } from './acciones'

/** La forma (distribución) del diseño elegido en la pieza, o null. */
export const formaElegida = (d: DisenoDePieza | null) => d?.opciones.find((o) => o.id === d.disenoId)?.forma ?? null

/**
 * Elegir el diseño de una pieza (Creación › Diseños), en los editores de carrusel y promo.
 * Si la pieza ya se exportó o publicó, queda con la versión que tenía: avisa y deja pasar a la nueva.
 */
export function ElegirDiseno({ tipo, piezaId, base, inicial, guardado, alCambiar, alForma }: {
  tipo: TipoPiezaDiseno
  piezaId: number
  base: string // estilo del carrusel (si cambia, el diseño pasa a uno de ese estilo al guardar) o «promo»
  inicial: DisenoDePieza | null
  guardado: number // sube con cada guardado de la pieza: si cambió el estilo, se vuelve a leer
  alCambiar: () => void // para que el editor recargue la vista previa
  alForma?: (forma: string | null) => void // la forma del diseño elegido (con «Ahorrá y festejá» cambian las placas y no hay videos)
}) {
  const [d, setD] = useState(inicial)
  const forma = formaElegida(d)
  useEffect(() => { alForma?.(forma) }, [forma, alForma])
  const [ocupado, empezar] = useTransition()
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (d?.base === base) return
    void accionDisenoDePieza(tipo, piezaId).then((x) => x && setD(x))
  }, [base, guardado, d?.base, tipo, piezaId])

  if (!d) return null
  const elegir = (disenoId: number) => empezar(async () => {
    setError(null)
    const r = await accionElegirEnPieza(tipo, piezaId, disenoId)
    if ('error' in r) return setError(r.error ?? 'No se pudo.')
    const x = await accionDisenoDePieza(tipo, piezaId)
    if (x) setD(x)
    alCambiar()
  })
  const pasarANueva = () => empezar(async () => {
    await accionUsarVersionNueva(tipo, piezaId)
    const x = await accionDisenoDePieza(tipo, piezaId)
    if (x) setD(x)
    alCambiar()
  })
  const atrasada = d.fija != null && d.fija < d.actual
  return (
    <div className="campo">
      <span className="rotulo-columna">Diseño</span>
      <div className="opciones-diseno" role="radiogroup" aria-label="Diseño">
        {d.opciones.map((o) => (
          <button key={o.id} type="button" role="radio" aria-checked={d.disenoId === o.id} disabled={ocupado} className={`opcion-diseno ${d.disenoId === o.id ? 'opcion-diseno-activa' : ''}`} onClick={() => d.disenoId !== o.id && elegir(o.id)}>
            {o.miniatura ? <img {...imagenMini(o.miniatura, 120)} alt="" /> : <span className="opcion-diseno-vacia"><Icono nombre="style" /></span>}
            <span>{o.nombre}</span>
          </button>
        ))}
      </div>
      {atrasada && (
        <p className="texto-chico">
          Ya se exportó con la versión {d.fija} del diseño; ahora va por la {d.actual}.{' '}
          <button type="button" className="enlace" disabled={ocupado} onClick={pasarANueva}>Usar la versión nueva</button>
        </p>
      )}
      {error && <span className="texto-error" role="alert">{error}</span>}
      <Link prefetch={false} className="texto-chico" href={d.disenoId ? `/creacion/disenos/${d.disenoId}` : '/creacion/disenos'}>Cambiar colores, letra o textos en Diseños</Link>
    </div>
  )
}
