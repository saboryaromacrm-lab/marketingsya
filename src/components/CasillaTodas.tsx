'use client'

import { useEffect, useRef } from 'react'

/** Casilla «Elegir todas»: tildada si están todas, a medias (raya) si hay algunas. Tocarla elige todas o ninguna (16/12/2026). */
export function CasillaTodas({ total, elegidas, alCambiar, etiqueta, texto, disabled }: { total: number; elegidas: number; alCambiar: (todas: boolean) => void; etiqueta: string; texto?: string; disabled?: boolean }) {
  const ref = useRef<HTMLInputElement>(null)
  const todas = total > 0 && elegidas >= total
  useEffect(() => { if (ref.current) ref.current.indeterminate = elegidas > 0 && !todas }, [elegidas, todas])
  const casilla = <input ref={ref} type="checkbox" checked={todas} disabled={disabled || !total} onChange={() => alCambiar(!todas)} aria-label={etiqueta} />
  if (!texto) return <label className="casilla" title={etiqueta}>{casilla}</label>
  return <label className="casilla-todas">{casilla}<span>{texto}</span></label>
}
