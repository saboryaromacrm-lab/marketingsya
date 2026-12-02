'use client'

// Piezas del editor que comparten promos y carruseles: vista previa en vivo, buscador de productos,
// estado del guardado y exportación con el motor.

import { useEffect, useLayoutEffect, useRef, useState, useTransition, type ReactNode } from 'react'
import { Icono } from '@/components/Icono'
import { imagenMini } from '@/lib/miniaturas'
import { analizar, medirDocumento, revisarContactoPieza, type Medicion, type Problema } from '@/lib/piezas/desbordes'

export type ResultadoBusqueda = { id: number; nombre: string; foto: string; precio: string | null }

export function EstadoGuardado({ estado }: { estado: 'guardado' | 'cambios' | 'guardando' | { error: string } }) {
  if (typeof estado === 'object') return <span className="texto-error estado-guardado" role="alert">{estado.error}</span>
  return (
    <span className="texto-chico estado-guardado" role="status">
      <Icono nombre={estado === 'guardado' ? 'cloud_done' : 'cloud_upload'} tamano={16} />
      {estado === 'guardado' ? 'Guardado' : 'Guardando…'}
    </span>
  )
}

// ---------------------------------------------------------------------------
// Buscador: sumar productos sin ir al catálogo
// ---------------------------------------------------------------------------
export function Buscador({ listaId, presentes, alSumar, enfocar = false, buscar, textoBoton = 'Agregar', placeholder = 'Buscar productos para agregar…', cerrarAlSumar = false }: {
  listaId: number; presentes: Set<number>; alSumar: (ids: number[]) => Promise<void>; enfocar?: boolean
  buscar: (q: string, listaId: number) => Promise<{ resultados: ResultadoBusqueda[]; aproximada: boolean }>
  textoBoton?: string; placeholder?: string
  // En un cuadro chico la lista taparía los botones: se cierra y se limpia al sumar
  cerrarAlSumar?: boolean
}) {
  const [q, setQ] = useState('')
  const [res, setRes] = useState<{ q: string; resultados: ResultadoBusqueda[]; aproximada: boolean } | null>(null)
  const [abierto, setAbierto] = useState(false)
  const [sumando, setSumando] = useState<number | null>(null)
  const ultimaQ = useRef('')

  useEffect(() => {
    const texto = q.trim()
    ultimaQ.current = texto
    if (texto.length < 2) { setRes(null); return }
    const t = setTimeout(async () => {
      const r = await buscar(texto, listaId)
      if (ultimaQ.current === texto) setRes({ q: texto, ...r })
    }, 250)
    return () => clearTimeout(t)
  }, [q, listaId, buscar])

  async function sumar(pid: number) {
    setSumando(pid)
    await alSumar([pid])
    setSumando(null)
    if (cerrarAlSumar) { setAbierto(false); setQ('') }
  }
  const buscando = q.trim().length >= 2 && res?.q !== q.trim()

  return (
    <div className="buscador-promo" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setAbierto(false) }}>
      <label className="filtro-busqueda">
        <Icono nombre="search" />
        <input
          value={q}
          autoFocus={enfocar}
          placeholder={placeholder}
          aria-label={placeholder}
          onChange={(e) => { setQ(e.target.value); setAbierto(true) }}
          onFocus={() => setAbierto(true)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setAbierto(false)
            if (e.key === 'Enter') {
              e.preventDefault()
              const primero = res?.resultados.find((r) => !presentes.has(r.id))
              if (primero) void sumar(primero.id)
            }
          }}
        />
        {buscando && <Icono nombre="sync" className="girando" tamano={16} />}
      </label>
      {abierto && res && (
        // El foco queda en el buscador al apretar «Agregar», así la lista sigue abierta para sumar varios
        <div className="resultados-promo" role="listbox" onMouseDown={(e) => e.preventDefault()}>
          {res.aproximada && res.resultados.length > 0 && <div className="texto-chico resultados-nota">No hay nada escrito así: te mostramos los parecidos.</div>}
          {res.resultados.map((r) => (
            <div key={r.id} className="resultado-promo" role="option" aria-selected={false}>
              <span className="miniatura"><img {...imagenMini(r.foto, 48)} alt="" /></span>
              <span className="resultado-nombre">{r.nombre}<small>{r.precio ?? 'Sin precio en esta lista'}</small></span>
              {presentes.has(r.id) ? (
                <span className="texto-chico">Ya está</span>
              ) : (
                <button className="btn btn-chico" disabled={sumando === r.id} onClick={() => void sumar(r.id)}><Icono nombre="add" tamano={16} />{textoBoton}</button>
              )}
            </div>
          ))}
          {!res.resultados.length && <div className="texto-chico resultados-nota">No encontramos productos con «{res.q}» que tengan foto y vayan en piezas.</div>}
          {res.resultados.length > 0 && <div className="texto-chico resultados-nota">Enter agrega el primero · solo aparecen los que tienen foto</div>}
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Vista previa: la misma página que abre el motor, achicada para que entre.
// ---------------------------------------------------------------------------
export type FormatoVista = 'historia' | 'feed' | 'uno' | 'carrusel'
const ALTO_FORMATO: Record<FormatoVista, number> = { historia: 1920, feed: 1350, uno: 1350, carrusel: 1350 }

/** Las cajas marcadas en rojo (prueba de desbordes), en píxeles de la placa. */
export type Marca = { x: number; y: number; w: number; h: number }

export function VistaPlaca({ ruta, formato, marcas = [], children }: { ruta: string; formato: FormatoVista; marcas?: Marca[]; children?: React.ReactNode }) {
  const marco = useRef<HTMLDivElement>(null)
  const [escala, setEscala] = useState(0.35)
  useLayoutEffect(() => {
    const el = marco.current
    if (!el) return
    const obs = new ResizeObserver(([e]) => setEscala(e.contentRect.width / 1080))
    obs.observe(el)
    return () => obs.disconnect()
  }, [])
  // Se cambia de placa sin parpadeo: la nueva se carga atrás y aparece cuando está lista
  const [visible, setVisible] = useState(ruta)
  const alto = ALTO_FORMATO[formato]
  return (
    <div className={`vista-placa vista-${formato}`} ref={marco} style={{ aspectRatio: `1080 / ${alto}` }}>
      {[...new Set([visible, ruta])].map((r) => (
        <iframe
          key={r}
          src={r}
          title="Vista previa de la placa"
          className={r === ruta ? 'vista-actual' : 'vista-anterior'}
          style={{ width: 1080, height: alto, transform: `scale(${escala})` }}
          onLoad={() => r === ruta && setVisible(r)}
          tabIndex={-1}
        />
      ))}
      {visible === ruta && marcas.map((m, i) => (
        <span key={i} className="marca-desborde" aria-hidden="true" style={{ left: m.x * escala - 4, top: m.y * escala - 4, width: m.w * escala + 8, height: m.h * escala + 8 }} />
      ))}
      {children}
    </div>
  )
}

export function MiniPlaca({ ruta, formato }: { ruta: string; formato: FormatoVista }) {
  const alto = ALTO_FORMATO[formato]
  const ancho = 72
  return (
    <span className="mini-placa" style={{ width: ancho, height: (ancho * alto) / 1080 }}>
      <iframe src={ruta} title="" loading="lazy" tabIndex={-1} style={{ width: 1080, height: alto, transform: `scale(${ancho / 1080})` }} />
    </span>
  )
}

// ---------------------------------------------------------------------------
// Exportar: arma los JPEG con el motor y deja el .zip para descargar
// ---------------------------------------------------------------------------
export type Exportacion = { id: number; estado: string; zip: string | null } | null
export type ResultadoExportar = { ok: true; exportacionId: number } | { error: string }

export function Exportar({ inicial, antes, habilitado, motivo, exportar, avisos = 0 }: { inicial: Exportacion; antes: () => Promise<void>; habilitado: boolean; motivo: string; exportar: () => Promise<ResultadoExportar>; avisos?: number }) {
  // Con avisos de la prueba de desbordes, el primer toque pregunta; «Exportar igual» exporta
  const [confirmando, setConfirmando] = useState(false)
  const [exp, setExp] = useState<{ id: number; estado: string; avance: number; zip: string | null; error?: string | null } | null>(inicial ? { ...inicial, avance: 100 } : null)
  const [error, setError] = useState<string | null>(null)
  const [pendiente, empezar] = useTransition()
  const corriendo = pendiente || (exp ? ['en_cola', 'corriendo'].includes(exp.estado) : false)

  useEffect(() => {
    if (!exp || !['en_cola', 'corriendo'].includes(exp.estado)) return
    const t = setTimeout(async () => {
      const r = await fetch(`/api/exportaciones/${exp.id}`, { cache: 'no-store' }).catch(() => null)
      if (r?.ok) setExp(await r.json())
    }, 900)
    return () => clearTimeout(t)
  }, [exp])

  return (
    <>
      {exp?.estado === 'ok' && exp.zip && !corriendo && (
        <a className="btn" href={exp.zip} download><Icono nombre="download" />Descargar .zip</a>
      )}
      <button
        className="btn btn-pri"
        disabled={corriendo || !habilitado}
        title={habilitado ? '' : motivo}
        onClick={() => {
          if (avisos > 0 && !confirmando) { setConfirmando(true); return }
          setConfirmando(false)
          empezar(async () => {
          setError(null)
          await antes()
          const r = await exportar()
          if ('error' in r) setError(r.error)
          else setExp({ id: r.exportacionId, estado: 'en_cola', avance: 0, zip: null })
          })
        }}
      >
        <Icono nombre={corriendo ? 'sync' : confirmando ? 'warning' : 'image'} className={corriendo ? 'girando' : ''} />
        {corriendo ? `Armando… ${exp?.avance ?? 0}%` : confirmando ? 'Exportar igual' : 'Exportar JPEG (.zip)'}
      </button>
      {confirmando && !corriendo && (
        <span className="texto-chico" role="alert">
          {avisos === 1 ? 'Hay 1 cosa que se ve mal' : `Hay ${avisos} cosas que se ven mal`} (la lista está al lado de la vista previa). <button className="enlace" onClick={() => setConfirmando(false)}>Revisar</button>
        </span>
      )}
      {(error || exp?.estado === 'error') && <span className="texto-error" role="alert">{error ?? `No se pudo exportar: ${exp?.error ?? 'error del motor'}`}</span>}
    </>
  )
}

// ---------------------------------------------------------------------------
// Prueba de desbordes en vivo (editores de carrusel y promo): cada placa se abre en un iframe escondido,
// se mide adentro del navegador y se marcan los problemas. No va al servidor ni usa IA.
// ---------------------------------------------------------------------------
export type PaginaRevisar = { clave: string; nombre: string; ruta: string; formato: FormatoVista }
export type PlacaConAvisos = PaginaRevisar & { problemas: Problema[] }
export type RevisionEnVivo = { revisando: boolean; placas: PlacaConAvisos[]; generales: Problema[]; total: number }

const esperarListo = async (doc: Document) => {
  for (let i = 0; i < 50 && doc.documentElement.dataset.listo !== '1'; i++) await new Promise((r) => setTimeout(r, 100))
}

/**
 * Revisa las páginas una por una cada vez que cambian (1 s después del último cambio).
 * Devuelve el resultado y el medidor (un iframe escondido) que hay que dibujar en la pantalla.
 */
export function useRevisionEnVivo(paginas: PaginaRevisar[], contacto: { web?: string | null; whatsapp?: string | null }): { revision: RevisionEnVivo; medidor: ReactNode } {
  const clave = JSON.stringify(paginas.map((p) => p.ruta))
  const [pedido, setPedido] = useState<{ clave: string; paginas: PaginaRevisar[] } | null>(null)
  const [i, setI] = useState(0)
  const medidas = useRef<{ p: PaginaRevisar; m: Medicion | null }[]>([])
  const [revision, setRevision] = useState<RevisionEnVivo>({ revisando: true, placas: [], generales: [], total: paginas.length })
  const marco = useRef<HTMLIFrameElement>(null)
  // Cada revisión nueva tiene su número: una medición que termina tarde (de la revisión anterior) se descarta
  const turno = useRef(0)
  const datosContacto = useRef(contacto)
  datosContacto.current = contacto

  useEffect(() => {
    const t = setTimeout(() => { turno.current += 1; medidas.current = []; setI(0); setPedido({ clave, paginas }); setRevision((r) => ({ ...r, revisando: true })) }, 1000)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- la clave ya resume las páginas
  }, [clave])

  const actual = pedido && i < pedido.paginas.length ? pedido.paginas[i] : null
  async function alCargar() {
    const doc = marco.current?.contentDocument
    if (!pedido || !actual || !doc) return
    const mio = turno.current
    let m: Medicion | null = null
    try { await esperarListo(doc); m = await medirDocumento(doc) } catch { m = null }
    if (mio !== turno.current) return
    medidas.current.push({ p: actual, m })
    if (i + 1 < pedido.paginas.length) { setI(i + 1); return }
    const hechas = medidas.current.filter((x): x is { p: PaginaRevisar; m: Medicion } => !!x.m)
    setRevision({
      revisando: false,
      total: pedido.paginas.length,
      placas: hechas.map((x) => ({ ...x.p, problemas: analizar(x.m) })).filter((x) => x.problemas.length),
      generales: revisarContactoPieza(hechas.filter((x) => x.p.formato !== 'historia').map((x) => x.m), datosContacto.current),
    })
    setI(i + 1)
  }

  const medidor = actual ? (
    <iframe key={`${pedido?.clave}-${i}`} ref={marco} src={actual.ruta} title="" aria-hidden="true" tabIndex={-1} onLoad={() => void alCargar()}
      className="medidor-desbordes" style={{ width: 1080, height: ALTO_FORMATO[actual.formato] }} />
  ) : null
  return { revision, medidor }
}

/** La lista de avisos de la prueba de desbordes; tocar uno lleva a su placa. */
export function AvisosDesbordes({ revision, elegida, alElegir }: { revision: RevisionEnVivo; elegida: string | null; alElegir: (p: PlacaConAvisos) => void }) {
  const n = revision.generales.length + revision.placas.reduce((k, p) => k + p.problemas.length, 0)
  if (revision.revisando && !n) return <p className="texto-chico revision-estado" role="status"><Icono nombre="sync" className="girando" tamano={14} />Revisando que todo entre bien…</p>
  if (!n) return <p className="texto-chico revision-estado texto-ok" role="status"><Icono nombre="check_circle" tamano={14} />Todo entra bien en las {revision.total} placas.</p>
  return (
    <div className="revision" role="status">
      <b><Icono nombre="warning" tamano={16} />{n === 1 ? 'Se ve mal 1 cosa:' : `Se ven mal ${n} cosas:`}{revision.revisando && <Icono nombre="sync" className="girando" tamano={14} />}</b>
      <ul className="revision-lista">
        {revision.generales.map((p) => <li key={p.tipo}>{p.mensaje}</li>)}
        {revision.placas.flatMap((pl) => pl.problemas.map((p, k) => (
          <li key={`${pl.clave}-${k}`}>
            <button type="button" aria-pressed={elegida === pl.clave} onClick={() => alElegir(pl)}><Icono nombre="visibility" tamano={14} /><span><b>{pl.nombre}:</b> {p.mensaje}</span></button>
          </li>
        )))}
      </ul>
    </div>
  )
}

/**
 * Cuántos avisos piden confirmación antes de exportar: los de las placas. Los de toda la pieza (tienda o WhatsApp
 * que no aparecen) se muestran pero no frenan: dependen del estilo, no se arreglan desde la pieza.
 */
export const avisosDe = (r: RevisionEnVivo) => r.placas.reduce((k, p) => k + p.problemas.length, 0)
