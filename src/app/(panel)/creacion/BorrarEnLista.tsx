'use client'

// Borrar desde las listas de Carruseles y Promos (07/12/2026, pedido de Lucas): una casilla por fila, el botón «Borrar» al lado de
// «Duplicar» y la barra de abajo con las elegidas. Mismas reglas y confirmación que Mis piezas (`accionBorrarPiezas`).

import { createContext, useContext, useState, useTransition, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Aviso } from '@/components/Aviso'
import { Icono } from '@/components/Icono'
import { CasillaTodas } from '@/components/CasillaTodas'
import type { TipoPieza } from '@/lib/creacion/borrar-reglas'
import { accionBorrarPiezas, type PiezaFrenada } from './acciones-borrar'

export type PiezaLista = { id: number; titulo: string; publicada: boolean }

type Ctx = { elegidas: Set<number>; alternar: (id: number) => void; borrar: (ids: number[]) => void; borrando: boolean; todas: (si: boolean) => void; total: number; varios: string; femenino: boolean }
const Contexto = createContext<Ctx | null>(null)
const usar = () => {
  const c = useContext(Contexto)
  if (!c) throw new Error('Falta <BorrarEnLista>')
  return c
}

export function BorrarEnLista({ tipo, piezas, nombre, femenino = false, children }: { tipo: TipoPieza; piezas: PiezaLista[]; nombre: [string, string]; femenino?: boolean; children: ReactNode }) {
  const router = useRouter()
  const [elegidas, setElegidas] = useState<Set<number>>(new Set())
  const [borrando, empezar] = useTransition()
  const [resultado, setResultado] = useState<{ borradas: number; frenadas: PiezaFrenada[] } | null>(null)
  const [uno, varios] = nombre
  const o = femenino ? 'a' : 'o' // «estos / estas», «elegido / elegida»

  const alternar = (id: number) => setElegidas((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const borrar = (ids: number[]) => {
    const lista = piezas.filter((p) => ids.includes(p.id))
    if (!lista.length) return
    const texto = lista.length === 1 ? `¿Borrar «${lista[0].titulo}»?` : `¿Borrar est${o}s ${lista.length} ${varios}?`
    const publicadas = lista.filter((p) => p.publicada).length
    const aclaracion = publicadas ? `\n\n${publicadas === 1 ? femenino ? 'Una ya se publicó' : 'Uno ya se publicó' : `${publicadas} ya se publicaron`}: en Instagram y Facebook quedan; se borran solo de acá.` : ''
    if (!confirm(`${texto} No se puede deshacer.${aclaracion}`)) return
    empezar(async () => {
      const r = await accionBorrarPiezas(lista.map(({ id }) => ({ tipo, id })))
      setResultado(r)
      setElegidas(new Set())
      router.refresh()
    })
  }
  const elegidasLista = piezas.filter((p) => elegidas.has(p.id))

  return (
    <Contexto.Provider value={{ elegidas, alternar, borrar, borrando, todas: (si) => setElegidas(si ? new Set(piezas.map((p) => p.id)) : new Set()), total: piezas.length, varios, femenino }}>
      {resultado && (
        <div className="avisos-borrado">
          {resultado.borradas > 0 && <Aviso tono="verde" dato={resultado.borradas === 1 ? `Se borró 1 ${uno}.` : `Se borraron ${resultado.borradas} ${varios}.`} />}
          {resultado.frenadas.map((f) => (
            <Aviso key={f.id} tono="ambar" dato={`«${f.titulo}» no se borró.`} accion={f.enlace && <Link prefetch={false} className="btn btn-chico" href={f.enlace}>Ir</Link>}>
              {f.motivo}
            </Aviso>
          ))}
        </div>
      )}
      {children}
      {elegidas.size > 0 && (
        <div className="barra-seleccion" role="region" aria-label={`${varios} elegid${o}s`}>
          <div className="barra-seleccion-fila">
            <b className="seleccion-cuenta">{elegidas.size} {elegidas.size === 1 ? `elegid${o}` : `elegid${o}s`}</b>
            <span className="barra-seleccion-botones">
              <button className="btn btn-chico" onClick={() => setElegidas(new Set(piezas.map((p) => p.id)))} disabled={borrando}><Icono nombre="done_all" tamano={16} />Elegir l{o}s {piezas.length}</button>
              <button className="btn btn-chico" onClick={() => setElegidas(new Set())} disabled={borrando}><Icono nombre="remove_done" tamano={16} />{femenino ? 'Ninguna' : 'Ninguno'}</button>
              <button className="btn btn-chico" onClick={() => borrar(elegidasLista.map((p) => p.id))} disabled={borrando || !elegidasLista.length}>
                <Icono nombre="delete" tamano={16} />{borrando ? 'Borrando…' : `Borrar ${elegidasLista.length === 1 ? (femenino ? 'la elegida' : 'el elegido') : `l${o}s ${elegidasLista.length}`}`}
              </button>
            </span>
          </div>
        </div>
      )}
    </Contexto.Provider>
  )
}

/** La casilla de la cabecera de la tabla: elige todas las filas o ninguna (16/12/2026). */
export function CasillaBorrarTodas() {
  const { elegidas, todas, total, varios, femenino, borrando } = usar()
  return <CasillaTodas total={total} elegidas={elegidas.size} alCambiar={todas} etiqueta={`Elegir ${femenino ? 'todas las' : 'todos los'} ${varios}`} disabled={borrando} />
}

/** La casilla de la fila (primera columna). */
export function CasillaBorrar({ id, titulo }: { id: number; titulo: string }) {
  const { elegidas, alternar } = usar()
  return (
    <label className="casilla" title="Elegir para borrar">
      <input type="checkbox" checked={elegidas.has(id)} onChange={() => alternar(id)} aria-label={`Elegir «${titulo}»`} />
    </label>
  )
}

/** El botón «Borrar» de la fila (al lado de «Duplicar»). */
export function BotonBorrar({ id, titulo }: { id: number; titulo: string }) {
  const { borrar, borrando } = usar()
  return (
    <button type="button" className="btn btn-chico" disabled={borrando} onClick={() => borrar([id])} aria-label={`Borrar «${titulo}»`}>
      <Icono nombre="delete" tamano={16} />Borrar
    </button>
  )
}
