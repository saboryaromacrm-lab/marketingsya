'use client'

import { useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import type { Alternar as ValorAlternar } from '@/lib/disenos/datos'
import { accionAlternar } from './acciones'

/** Piezas nuevas: siempre con el diseño de entrada o alternando entre los visibles de su estilo. */
export function Alternar({ inicial }: { inicial: ValorAlternar }) {
  const [valor, setValor] = useState(inicial)
  const [guardando, empezar] = useTransition()
  const cambiar = (tipo: 'carrusel' | 'promo', v: boolean) => {
    setValor((x) => ({ ...x, [tipo]: v }))
    empezar(async () => { await accionAlternar(tipo, v) })
  }
  return (
    <div className="tarjeta opciones-disenos">
      <span className="rotulo-columna">Piezas nuevas</span>
      <label className="casilla-texto">
        <input type="checkbox" checked={valor.carrusel} disabled={guardando} onChange={(e) => cambiar('carrusel', e.target.checked)} />
        <span>Carruseles: ir alternando entre los diseños visibles de cada estilo <small className="texto-chico">(si no, siempre el de entrada)</small></span>
      </label>
      <label className="casilla-texto">
        <input type="checkbox" checked={valor.promo} disabled={guardando} onChange={(e) => cambiar('promo', e.target.checked)} />
        <span>Promos: ir alternando entre los diseños visibles <small className="texto-chico">(si no, siempre el de entrada)</small></span>
      </label>
    </div>
  )
}

/** Mientras se arman miniaturas: vuelve a pedir la página cada 4 s (solo con la pestaña a la vista). */
export function RefrescarMientras() {
  const router = useRouter()
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === 'visible') router.refresh() }, 4000)
    return () => clearInterval(t)
  }, [router])
  return null
}
