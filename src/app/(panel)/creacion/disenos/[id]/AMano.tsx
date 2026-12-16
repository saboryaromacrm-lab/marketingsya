'use client'

// Editor a mano de un diseño (Creación › Diseños › N › «Editar a mano», 16/12/2026).
// - CapaLibre: va encima de la vista previa (el iframe de la placa, del mismo origen). Elige partes tocándolas, las
//   arrastra (con imán y guías), las agranda y las gira con las manijas, y dibuja lo que se está cambiando al instante
//   (mete el CSS y los sumados en el iframe con las mismas funciones puras que usa el servidor).
// - PanelLibre: sumar (texto, slogan, forma, sello, foto, logo, QR), propiedades de lo elegido, alinear y repartir,
//   capas (orden, ocultar, bloquear, «como venía») y deshacer / rehacer.
// Todo cambia `ajustes.libre[lugar]` (y los textos fijos y de entrada); se guarda con «Guardar versión».

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Icono } from '@/components/Icono'
import { Buscador } from '@/components/piezas/Editor'
import {
  alinear, COLORES_LIBRE, esLogo, esQR, ESTILO_TEXTO, FORMAS_LIBRE, imantar, LETRAS_LIBRE, LOGOS_LIBRE, MAX_COPIAS, MAX_SUMADOS,
  MAX_TEXTO, moverCapa, nombreParte, nombreSumado, ordenCapas, partesLibre, QR_MINIMO, repartir, TAM_MINIMO,
  type Alinear, type Cambio, type ColorLibre, type ContextoLibre, type FormaLibre, type Guia, type LetraLibre, type LogoLibre,
  type LugarLibre, type ModoAlinear, type Paleta, type Rect, type Sumado, type SumadoForma, type SumadoTexto,
} from '@/lib/disenos/libre-reglas'
import { entradaDe } from '@/lib/disenos/entradas'
import type { BaseDiseno, DefTexto } from '@/lib/disenos/reglas'
import { buscarParaPromo } from '../../../promos/acciones'
import { accionFotoProducto } from '../acciones'

export const LUGAR_VACIO: LugarLibre = { cambios: {}, copias: [], sumados: [] }
const vacio = (l: LugarLibre) => !Object.keys(l.cambios).length && !l.copias.length && !l.sumados.length

/** Lo que se ve de cada parte de la placa (medido adentro del iframe, en px de la placa). */
export type Parte = {
  clave: string
  caja: Rect
  ancho: number // sin giro ni escala (para la caja girada)
  alto: number
  prof: number // cuántas partes la contienen
  orden: number
  sumado: boolean
  copiaDe: string | null
  textoFijo: string | null
  padre: string | null
}

// ---------------------------------------------------------------------------
// Adentro del iframe
// ---------------------------------------------------------------------------

/** Mete lo de un lugar en la placa ya cargada (lo mismo que hace el servidor al dibujarla). */
function inyectar(doc: Document, l: LugarLibre, p: Paleta, ctx: ContextoLibre) {
  const espejo = !!doc.querySelector('.placa[data-espejo]')
  const partes = partesLibre(l, p, { ctx, espejo })
  let st = doc.getElementById('libre-css')
  if (!st) {
    st = doc.createElement('style')
    st.id = 'libre-css'
    doc.head.appendChild(st)
  }
  st.textContent = partes?.css ?? ''
  // Copias: las que faltan se clonan al lado de la original; las que se sacaron, se van
  const ids = new Set(l.copias.map((c) => c.id))
  doc.querySelectorAll<HTMLElement>('[data-copia-de]').forEach((x) => { if (!ids.has(x.dataset.el ?? '')) x.remove() })
  for (const c of l.copias) {
    if (doc.querySelector(`[data-el="${c.id}"]`)) continue
    const o = doc.querySelector(`[data-el="${c.de}"]`)
    if (!o) continue
    const k = o.cloneNode(true) as HTMLElement
    k.dataset.el = c.id
    k.dataset.copiaDe = c.de
    for (const x of [k, ...k.querySelectorAll('[id]')]) x.removeAttribute('id')
    o.after(k)
  }
  let cont = doc.getElementById('libre-sumados')
  if (!cont) {
    cont = doc.createElement('div')
    cont.id = 'libre-sumados'
    cont.style.display = 'contents'
    ;(doc.querySelector('.placa') ?? doc.body).appendChild(cont)
  }
  if (cont.innerHTML !== (partes?.sumados ?? '')) cont.innerHTML = partes?.sumados ?? ''
  const vista = doc.defaultView
  for (const k of partes?.datos?.mover ?? []) {
    doc.querySelectorAll<HTMLElement>(`[data-el="${k}"]`).forEach((x) => { if (vista?.getComputedStyle(x).display === 'inline') x.style.display = 'inline-block' })
  }
}

const union = (a: Rect, b: Rect): Rect => {
  const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y)
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y }
}

function medir(doc: Document): Parte[] {
  const out = new Map<string, Parte>()
  doc.querySelectorAll<HTMLElement>('[data-el]').forEach((el, i) => {
    // Adentro de una copia, las partes son de la original: la copia se elige entera
    const copia = el.closest<HTMLElement>('[data-copia-de]')
    if (copia && copia !== el) return
    const k = el.dataset.el!
    const r = el.getBoundingClientRect()
    const caja = { x: r.left, y: r.top, w: r.width, h: r.height }
    const ya = out.get(k)
    if (ya) { ya.caja = union(ya.caja, caja); return }
    let prof = 0
    let padre: string | null = null
    for (let p = el.parentElement; p; p = p.parentElement) {
      if (p.dataset?.el && !p.dataset.sumado) { prof++; padre ??= p.dataset.el }
    }
    out.set(k, {
      clave: k, caja, ancho: el.offsetWidth ?? r.width, alto: el.offsetHeight ?? r.height, prof, orden: i,
      sumado: !!el.dataset.sumado, copiaDe: el.dataset.copiaDe ?? null, textoFijo: el.dataset.textoFijo ?? null, padre,
    })
  })
  return [...out.values()]
}

/** La parte que está en ese punto (la de más adentro que no esté bloqueada; con `afuera`, la que la contiene). */
function parteEn(doc: Document, x: number, y: number, bloqueadas: Set<string>, afuera: boolean): string | null {
  // Lo que cubre casi toda la placa (ramas, fondos) se elige solo si no hay otra cosa en ese punto
  const placa = doc.documentElement.getBoundingClientRect()
  const deFondo = (k: string) => {
    const r = doc.querySelector(`[data-el="${k}"]`)?.getBoundingClientRect()
    return !!r && r.width * r.height > placa.width * placa.height * 0.6
  }
  const primera = buscarParte(doc, x, y, bloqueadas, afuera, (k) => !deFondo(k))
  return primera ?? buscarParte(doc, x, y, bloqueadas, afuera, () => true)
}

function buscarParte(doc: Document, x: number, y: number, bloqueadas: Set<string>, afuera: boolean, sirve: (k: string) => boolean): string | null {
  for (const el of doc.elementsFromPoint(x, y)) {
    const encontradas: string[] = []
    for (let n: Element | null = el; n; n = n.parentElement) {
      const h = n as HTMLElement
      const copia = h.closest?.('[data-copia-de]') as HTMLElement | null
      const k = copia ? copia.dataset.el : h.dataset?.el
      if (copia) { if (!bloqueadas.has(k!)) encontradas.push(k!); break }
      if (k && !bloqueadas.has(k) && !encontradas.includes(k)) encontradas.push(k)
    }
    const utiles = encontradas.filter(sirve)
    if (utiles.length) return afuera && utiles[1] ? utiles[1] : utiles[0]
  }
  return null
}

// ---------------------------------------------------------------------------
// Cambios puros sobre el lugar
// ---------------------------------------------------------------------------

export const nuevoId = () => Math.random().toString(36).slice(2, 10).replace(/[^a-z0-9]/g, 'x') || 'x1'
const conCambio = (l: LugarLibre, k: string, c: Partial<Cambio> | null): LugarLibre => {
  const cambios = { ...l.cambios }
  if (c === null) delete cambios[k]
  else {
    const n: Cambio = { ...cambios[k], ...c }
    for (const [x, v] of Object.entries(n)) if (v === undefined || (x === 'escala' && v === 1) || (['dx', 'dy', 'giro', 'z'].includes(x) && v === 0) || (x === 'opacidad' && v === 1) || (x === 'oculto' && !v) || (x === 'bloqueado' && !v)) delete n[x as keyof Cambio]
    if (Object.keys(n).length) cambios[k] = n
    else delete cambios[k]
  }
  return { ...l, cambios }
}
const conSumado = (l: LugarLibre, id: string, s: Partial<Sumado> | null): LugarLibre => ({
  ...l,
  sumados: s === null ? l.sumados.filter((x) => x.id !== id) : l.sumados.map((x) => (x.id === id ? ({ ...x, ...s } as Sumado) : x)),
})
const esCopia = (k: string) => /^c\d{1,6}$/.test(k)
const r0 = (n: number) => Math.round(n)
const r4 = (n: number) => Math.round(n * 10_000) / 10_000

/** Corre lo elegido (en px de la placa, como se ve). `espejo`: la placa va dada vuelta (los x guardados van al revés). */
function correr(l: LugarLibre, claves: string[], dx: number, dy: number, alto: number, espejo: boolean, base: LugarLibre): LugarLibre {
  let r = l
  for (const k of claves) {
    const s = base.sumados.find((x) => x.id === k)
    if (s) r = conSumado(r, k, { x: r4(s.x + (espejo ? -dx : dx) / 1080), y: r4(s.y + dy / alto) })
    else {
      const c = base.cambios[k] ?? {}
      r = conCambio(r, k, { dx: r0((c.dx ?? 0) + (espejo ? -dx : dx)), dy: r0((c.dy ?? 0) + dy) })
    }
  }
  return r
}

// ---------------------------------------------------------------------------
// La capa sobre la vista previa
// ---------------------------------------------------------------------------

type Arrastre =
  | { tipo: 'mover'; x0: number; y0: number; base: LugarLibre; claves: string[]; caja: Rect; otras: Rect[]; movio: boolean }
  | { tipo: 'tamano'; centro: { x: number; y: number }; d0: number; base: LugarLibre; clave: string }
  | { tipo: 'giro'; centro: { x: number; y: number }; a0: number; base: LugarLibre; clave: string }

export function CapaLibre({ lugar, alto, paleta, contexto, seleccion, iman, editable, alElegir, alCambiar, alMedir, alEditarTexto }: {
  lugar: LugarLibre
  alto: number
  paleta: Paleta
  contexto: ContextoLibre
  seleccion: string[]
  iman: boolean
  editable: boolean
  alElegir: (s: string[]) => void
  alCambiar: (l: LugarLibre, fuente?: string) => void
  alMedir: (p: Parte[]) => void
  alEditarTexto: () => void
}) {
  const capa = useRef<HTMLDivElement>(null)
  const [doc, setDoc] = useState<Document | null>(null)
  const [vivo, setVivo] = useState<LugarLibre | null>(null)
  const [partes, setPartes] = useState<Parte[]>([])
  const [guias, setGuias] = useState<Guia[]>([])
  const [escala, setEscala] = useState(0.4)
  const arrastre = useRef<Arrastre | null>(null)
  const actual = vivo ?? lugar

  // La placa cargada: se toma cuando el ajuste terminó (data-listo); mientras carga otra, sigue la anterior
  useEffect(() => {
    const t = setInterval(() => {
      const f = capa.current?.parentElement?.querySelector<HTMLIFrameElement>('iframe.vista-actual')
      const d = f?.contentDocument
      if (d?.documentElement?.dataset.listo === '1') setDoc((prev) => (prev === d ? prev : d))
      const w = capa.current?.clientWidth
      if (w) setEscala((e) => (Math.abs(e - w / 1080) > 0.0005 ? w / 1080 : e))
    }, 150)
    return () => clearInterval(t)
  }, [])

  const espejo = !!doc?.querySelector('.placa[data-espejo]')
  const remedir = useCallback(() => {
    if (!doc) return
    const p = medir(doc)
    setPartes(p)
    alMedir(p)
  }, [doc, alMedir])

  // Cada cambio se dibuja enseguida en la placa (y se vuelve a medir)
  useEffect(() => {
    if (!doc) return
    try {
      inyectar(doc, actual, paleta, contexto)
    } catch { /* la placa se está cambiando: la próxima vuelta la toma */ }
    remedir()
    // Las fotos y letras nuevas cambian el tamaño cuando terminan de cargar
    const t = setTimeout(remedir, 300)
    return () => clearTimeout(t)
  }, [doc, actual, paleta, contexto, remedir])

  const bloqueadas = useMemo(() => new Set([
    ...Object.entries(actual.cambios).filter(([, c]) => c.bloqueado).map(([k]) => k),
    ...actual.sumados.filter((s) => s.bloqueado).map((s) => s.id),
  ]), [actual])

  const punto = (e: React.PointerEvent | PointerEvent) => {
    const r = capa.current!.getBoundingClientRect()
    return { x: (e.clientX - r.left) / escala, y: (e.clientY - r.top) / escala }
  }
  const porClave = useMemo(() => new Map(partes.map((p) => [p.clave, p])), [partes])
  const relacionadas = (a: string, b: string) => {
    // Una contiene a la otra (el imán no se pega a su propia caja)
    for (let k: string | null = a; k; k = porClave.get(k)?.padre ?? null) if (k === b) return true
    for (let k: string | null = b; k; k = porClave.get(k)?.padre ?? null) if (k === a) return true
    return false
  }

  function empezar(e: React.PointerEvent) {
    if (!doc || e.button !== 0) return
    const p = punto(e)
    const k = parteEn(doc, p.x, p.y, bloqueadas, e.altKey)
    if (!k) { if (!e.shiftKey) alElegir([]); return }
    let sel = seleccion
    if (e.shiftKey) sel = seleccion.includes(k) ? seleccion.filter((x) => x !== k) : [...seleccion, k]
    else if (!seleccion.includes(k)) sel = [k]
    alElegir(sel)
    if (!sel.includes(k) || !editable) return
    const cajas = sel.map((x) => porClave.get(x)?.caja).filter((c): c is Rect => !!c)
    if (!cajas.length) return
    const otras = partes.filter((q) => !sel.includes(q.clave) && !sel.some((s) => relacionadas(s, q.clave)) && q.caja.w > 2 && q.caja.h > 2).map((q) => q.caja)
    arrastre.current = { tipo: 'mover', x0: p.x, y0: p.y, base: actual, claves: sel, caja: cajas.reduce(union), otras, movio: false }
    capa.current!.setPointerCapture(e.pointerId)
  }

  function manija(e: React.PointerEvent, tipo: 'tamano' | 'giro') {
    e.stopPropagation()
    const k = seleccion[0]
    const q = porClave.get(k)
    if (!q || !editable) return
    const p = punto(e)
    const centro = { x: q.caja.x + q.caja.w / 2, y: q.caja.y + q.caja.h / 2 }
    arrastre.current = tipo === 'tamano'
      ? { tipo, centro, d0: Math.max(4, Math.hypot(p.x - centro.x, p.y - centro.y)), base: actual, clave: k }
      : { tipo, centro, a0: (Math.atan2(p.y - centro.y, p.x - centro.x) * 180) / Math.PI, base: actual, clave: k }
    capa.current!.setPointerCapture(e.pointerId)
  }

  function mover(e: React.PointerEvent) {
    const a = arrastre.current
    if (!a) return
    const p = punto(e)
    if (a.tipo === 'mover') {
      let dx = p.x - a.x0, dy = p.y - a.y0
      if (!a.movio && Math.hypot(dx, dy) < 3) return
      a.movio = true
      if (e.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0 }
      let g: Guia[] = []
      if (iman && !e.altKey) {
        const m = imantar({ ...a.caja, x: a.caja.x + dx, y: a.caja.y + dy }, a.otras, { w: 1080, h: alto }, 8 / Math.max(escala, 0.3))
        dx += m.dx; dy += m.dy; g = m.guias
      }
      setGuias(g)
      setVivo(correr(a.base, a.claves, dx, dy, alto, espejo, a.base))
    } else if (a.tipo === 'tamano') {
      const f = Math.hypot(p.x - a.centro.x, p.y - a.centro.y) / a.d0
      setVivo(agrandar(a.base, a.clave, f))
    } else {
      const giro = (Math.atan2(p.y - a.centro.y, p.x - a.centro.x) * 180) / Math.PI - a.a0
      setVivo(girar(a.base, a.clave, giro, e.shiftKey, espejo))
    }
  }

  function soltar() {
    const a = arrastre.current
    arrastre.current = null
    setGuias([])
    if (vivo && (a?.tipo !== 'mover' || a.movio)) alCambiar(vivo)
    setVivo(null)
  }

  // La caja de lo elegido (girada si la parte tiene giro), en px de la pantalla
  const elegidas = seleccion.map((k) => porClave.get(k)).filter((p): p is Parte => !!p)
  const una = elegidas.length === 1 ? elegidas[0] : null
  const giroDe = (k: string) => {
    const s = actual.sumados.find((x) => x.id === k)
    const g = s ? s.giro : actual.cambios[k]?.giro ?? 0
    return espejo ? -g : g
  }
  const escalaDe = (k: string) => (actual.sumados.some((x) => x.id === k) ? 1 : actual.cambios[k]?.escala ?? 1)
  const fija = una ? esLogo(una.clave) || esQR(una.clave) || actual.sumados.some((s) => s.id === una.clave && (s.tipo === 'logo' || s.tipo === 'qr')) : false

  return (
    <div ref={capa} className="capa-libre" onPointerDown={empezar} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar}
      onDoubleClick={() => una && alEditarTexto()} aria-label="Editar a mano: tocá una parte para elegirla">
      {partes.filter((p) => !p.sumado && p.caja.w > 2).length === 0 && doc && <span className="capa-libre-aviso">Esta placa no tiene partes para mover.</span>}
      {elegidas.map((p) => {
        const girada = p === una && giroDe(p.clave) && p.ancho > 0
        if (girada) {
          const w = p.ancho * escalaDe(p.clave), h = p.alto * escalaDe(p.clave)
          const cx = p.caja.x + p.caja.w / 2, cy = p.caja.y + p.caja.h / 2
          return (
            <div key={p.clave} className="libre-elegida" style={{ left: (cx - w / 2) * escala, top: (cy - h / 2) * escala, width: w * escala, height: h * escala, transform: `rotate(${giroDe(p.clave)}deg)` }}>
              {editable && <Manijas fija={fija} alTamano={(e) => manija(e, 'tamano')} alGiro={(e) => manija(e, 'giro')} />}
            </div>
          )
        }
        return (
          <div key={p.clave} className="libre-elegida" style={{ left: p.caja.x * escala, top: p.caja.y * escala, width: p.caja.w * escala, height: p.caja.h * escala }}>
            {p === una && editable && <Manijas fija={fija} alTamano={(e) => manija(e, 'tamano')} alGiro={(e) => manija(e, 'giro')} />}
          </div>
        )
      })}
      {guias.map((g, i) => (
        <span key={i} className="libre-guia" style={g.eje === 'x'
          ? { left: g.pos * escala, top: g.de * escala, width: 1, height: (g.a - g.de) * escala }
          : { top: g.pos * escala, left: g.de * escala, height: 1, width: (g.a - g.de) * escala }} />
      ))}
    </div>
  )
}

function Manijas({ fija, alTamano, alGiro }: { fija: boolean; alTamano: (e: React.PointerEvent) => void; alGiro: (e: React.PointerEvent) => void }) {
  return (
    <>
      {(['no', 'ne', 'so', 'se'] as const).map((r) => <span key={r} className={`libre-manija libre-manija-${r}`} onPointerDown={alTamano} title="Agrandar o achicar" />)}
      {!fija && <span className="libre-girar" onPointerDown={alGiro} title="Girar (con Shift, de a 15°)"><Icono nombre="sync" tamano={14} /></span>}
    </>
  )
}

function agrandar(base: LugarLibre, k: string, f: number): LugarLibre {
  const s = base.sumados.find((x) => x.id === k)
  if (!s) {
    const e0 = base.cambios[k]?.escala ?? 1
    return conCambio(base, k, { escala: Math.round(Math.min(4, Math.max(esQR(k) ? 0.6 : 0.2, e0 * f)) * 1000) / 1000 })
  }
  const ancho = r0(Math.min(2160, Math.max(s.tipo === 'qr' ? QR_MINIMO : 30, s.ancho * f)))
  const g = ancho / s.ancho
  if (s.tipo === 'texto') return conSumado(base, k, { ancho, tam: r0(Math.max(TAM_MINIMO, s.tam * g)) })
  if (s.tipo === 'forma') return conSumado(base, k, { ancho, alto: r0(Math.max(8, s.alto * g)), tam: r0(Math.max(TAM_MINIMO, s.tam * g)) })
  return conSumado(base, k, { ancho })
}

function girar(base: LugarLibre, k: string, delta: number, de15: boolean, espejo: boolean): LugarLibre {
  const s = base.sumados.find((x) => x.id === k)
  const d = espejo ? -delta : delta
  const norm = (g: number) => { let x = ((g + 180) % 360 + 360) % 360 - 180; if (de15) x = Math.round(x / 15) * 15; return r0(x) }
  if (s) return s.tipo === 'logo' || s.tipo === 'qr' ? base : conSumado(base, k, { giro: norm(s.giro + d) })
  if (esLogo(k) || esQR(k)) return base
  return conCambio(base, k, { giro: norm((base.cambios[k]?.giro ?? 0) + d) })
}

// ---------------------------------------------------------------------------
// El panel
// ---------------------------------------------------------------------------

const SELLOS = ['Nuevo', 'Oferta', 'Precio especial', 'Ahorrá', '¡Llegó!', 'Natural']
type Menu = null | 'slogan' | 'forma' | 'sello' | 'foto' | 'logo'

export function PanelLibre({
  base, lugar, nombreLugar, libre, partes, seleccion, paleta, editable, iman, slogans, textosFijos, textos, entradas, puedeDeshacer, puedeRehacer, listaId,
  alElegir, alCambiar, alTextos, alEntradas, alIman, alDeshacer, alRehacer, enfocarTexto,
}: {
  base: BaseDiseno
  lugar: string
  nombreLugar: string
  libre: LugarLibre
  partes: Parte[]
  seleccion: string[]
  paleta: Paleta
  editable: boolean
  iman: boolean
  slogans: string[]
  textosFijos: DefTexto[]
  textos: Record<string, string>
  entradas: Record<string, string>
  puedeDeshacer: boolean
  puedeRehacer: boolean
  listaId: number
  alElegir: (s: string[]) => void
  alCambiar: (l: LugarLibre, fuente?: string) => void
  alTextos: (t: Record<string, string>) => void
  alEntradas: (e: Record<string, string>) => void
  alIman: (v: boolean) => void
  alDeshacer: () => void
  alRehacer: () => void
  enfocarTexto: number
}) {
  const [menu, setMenu] = useState<Menu>(null)
  const [error, setError] = useState<string | null>(null)
  const [subiendo, setSubiendo] = useState(false)
  const archivo = useRef<HTMLInputElement>(null)
  const zMax = Math.max(0, ...libre.sumados.map((s) => s.z), ...Object.values(libre.cambios).map((c) => c.z ?? 0))
  const lleno = libre.sumados.length >= MAX_SUMADOS

  function sumar(s: Omit<Sumado, 'id' | 'x' | 'y' | 'giro' | 'opacidad' | 'z'> & Partial<Sumado>) {
    if (lleno) return setError(`Hasta ${MAX_SUMADOS} cosas sumadas por placa.`)
    const id = nuevoId()
    // En el centro; si ya hay algo sumado ahí, un poco más abajo y a la derecha (así no quedan uno encima del otro)
    let k = 0
    const ocupado = (x: number, y: number) => libre.sumados.some((o) => Math.abs(o.x - x) < 0.02 && Math.abs(o.y - y) < 0.02)
    while (k < 8 && ocupado(0.5 + k * 0.04, 0.5 + k * 0.04)) k++
    const nuevo = { x: 0.5 + k * 0.04, y: 0.5 + k * 0.04, giro: 0, opacidad: 1, z: zMax + 1, ...s, id } as Sumado
    alCambiar({ ...libre, sumados: [...libre.sumados, nuevo] })
    alElegir([id])
    setMenu(null)
    setError(null)
  }
  const sumarTexto = (texto: string, extra: Partial<SumadoTexto> = {}) => sumar({ tipo: 'texto', texto, ancho: 760, ...ESTILO_TEXTO, fondo: null, ...extra })
  const sumarForma = (forma: FormaLibre, extra: Partial<SumadoForma> = {}) => {
    const medidas: Record<FormaLibre, Partial<SumadoForma>> = {
      cinta: { ancho: 520, alto: 110, texto: 'Nuevo', relleno: 'destacado' },
      circulo: { ancho: 260, alto: 260, texto: '', relleno: 'naranja' },
      sello: { ancho: 250, alto: 250, texto: 'Oferta', relleno: 'naranja' },
      recuadro: { ancho: 640, alto: 320, texto: '', relleno: 'principal', borde: true },
      flecha: { ancho: 260, alto: 110, texto: '', relleno: 'naranja' },
      subrayado: { ancho: 420, alto: 44, texto: '', relleno: 'naranja' },
    }
    sumar({ tipo: 'forma', forma, ...ESTILO_TEXTO, tam: 44, color: 'blanco', alinear: 'center', borde: false, alto: 120, relleno: 'destacado', texto: '', ancho: 400, ...medidas[forma], ...extra } as SumadoForma)
  }
  async function subirFoto(f: File) {
    setSubiendo(true); setError(null)
    try {
      const fd = new FormData()
      fd.append('archivo', f)
      const r = await fetch('/api/disenos/fotos', { method: 'POST', body: fd })
      const j = (await r.json().catch(() => ({}))) as { src?: string; prop?: number; error?: string }
      if (!r.ok || !j.src) setError(j.error ?? 'No se pudo subir la foto.')
      else sumar({ tipo: 'foto', src: j.src, prop: j.prop ?? 1, productoId: null, recorte: 'ninguno', fundir: true, ancho: 420 })
    } catch {
      setError('No se pudo subir la foto. Probá de nuevo.')
    } finally {
      setSubiendo(false)
    }
  }
  async function fotoProducto(ids: number[]) {
    const r = await accionFotoProducto(ids[0])
    if ('error' in r) return setError(r.error)
    sumar({ tipo: 'foto', src: r.src, prop: r.prop, productoId: ids[0], recorte: 'ninguno', fundir: true, ancho: 420, nombre: r.nombre.slice(0, 40) })
  }

  const sumado = seleccion.length === 1 ? libre.sumados.find((s) => s.id === seleccion[0]) ?? null : null
  const parte = seleccion.length === 1 && !sumado ? partes.find((p) => p.clave === seleccion[0]) ?? null : null
  const claveParte = parte?.clave ?? (seleccion.length === 1 && !sumado ? seleccion[0] : null)

  // ----- acciones sobre lo elegido -----
  const cajas = seleccion.map((k) => partes.find((p) => p.clave === k)?.caja).filter((c): c is Rect => !!c)
  function correrVarios(ds: { dx: number; dy: number }[]) {
    let l = libre
    seleccion.forEach((k, i) => { if (ds[i] && (ds[i].dx || ds[i].dy)) l = correr(l, [k], ds[i].dx, ds[i].dy, ALTO_LUGAR(lugar), false, l) })
    alCambiar(l)
  }
  const alturaPlaca = ALTO_LUGAR(lugar)
  function duplicar() {
    let l = libre
    const nuevos: string[] = []
    for (const k of seleccion) {
      const s = l.sumados.find((x) => x.id === k)
      if (s) {
        if (l.sumados.length >= MAX_SUMADOS) { setError(`Hasta ${MAX_SUMADOS} cosas sumadas por placa.`); break }
        const id = nuevoId()
        l = { ...l, sumados: [...l.sumados, { ...s, id, x: r4(s.x + 0.03), y: r4(s.y + 0.03), z: zMax + 1 } as Sumado] }
        nuevos.push(id)
      } else {
        if (l.copias.length >= MAX_COPIAS) { setError(`Hasta ${MAX_COPIAS} partes duplicadas por placa.`); break }
        const de = l.copias.find((c) => c.id === k)?.de ?? k
        const n = Math.max(0, ...l.copias.map((c) => Number(c.id.slice(1)))) + 1
        const id = `c${n}`
        const c0 = l.cambios[k] ?? {}
        l = conCambio({ ...l, copias: [...l.copias, { id, de }] }, id, { ...c0, dx: (c0.dx ?? 0) + 30, dy: (c0.dy ?? 0) + 30, bloqueado: undefined })
        nuevos.push(id)
      }
    }
    if (nuevos.length) { alCambiar(l); alElegir(nuevos) }
  }
  function borrarOcultar() {
    let l = libre
    for (const k of seleccion) {
      if (l.sumados.some((s) => s.id === k)) l = conSumado(l, k, null)
      else if (esCopia(k)) l = conCambio({ ...l, copias: l.copias.filter((c) => c.id !== k) }, k, null)
      else l = conCambio(l, k, { oculto: true })
    }
    alCambiar(l)
    alElegir([])
  }
  function comoVenia(claves = seleccion) {
    let l = libre
    for (const k of claves) {
      if (l.sumados.some((s) => s.id === k)) continue
      if (esCopia(k)) l = conCambio({ ...l, copias: l.copias.filter((c) => c.id !== k) }, k, null)
      else l = conCambio(l, k, null)
    }
    alCambiar(l)
  }
  function capa(k: string, accion: 'frente' | 'fondo' | 'subir' | 'bajar') {
    const capas = listaCapas.map((c) => ({ clave: c.clave, z: c.z, orden: c.orden }))
    let l = libre
    for (const [clave, z] of Object.entries(moverCapa(capas, k, accion))) {
      l = l.sumados.some((s) => s.id === clave) ? conSumado(l, clave, { z }) : conCambio(l, clave, { z })
    }
    alCambiar(l)
  }

  // Teclado: flechas, borrar, duplicar, deshacer
  const teclas = useRef({ seleccion, libre, editable, correrVarios, borrarOcultar, duplicar, alDeshacer, alRehacer, alElegir, alCambiar, lugar })
  teclas.current = { seleccion, libre, editable, correrVarios, borrarOcultar, duplicar, alDeshacer, alRehacer, alElegir, alCambiar, lugar }
  useEffect(() => {
    function tecla(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null
      if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return
      const x = teclas.current
      const ctrl = e.ctrlKey || e.metaKey
      if (ctrl && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) x.alRehacer(); else x.alDeshacer(); return }
      if (ctrl && e.key.toLowerCase() === 'y') { e.preventDefault(); x.alRehacer(); return }
      if (!x.seleccion.length) return
      if (e.key === 'Escape') { x.alElegir([]); return }
      if (!x.editable) return
      if (ctrl && e.key.toLowerCase() === 'd') { e.preventDefault(); x.duplicar(); return }
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); x.borrarOcultar(); return }
      const paso = e.shiftKey ? 10 : 1
      const d = { ArrowLeft: [-paso, 0], ArrowRight: [paso, 0], ArrowUp: [0, -paso], ArrowDown: [0, paso] }[e.key]
      if (d) {
        e.preventDefault()
        let l = x.libre
        for (const k of x.seleccion) l = correr(l, [k], d[0], d[1], ALTO_LUGAR(x.lugar), false, l)
        x.alCambiar(l, 'flechas')
      }
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [])

  // Las capas: partes de la plantilla y sumadas, de arriba hacia abajo
  const listaCapas = useMemo(() => {
    const filas = partes.map((p) => {
      const s = libre.sumados.find((x) => x.id === p.clave)
      return {
        clave: p.clave, orden: p.orden, prof: s ? 0 : p.prof, z: s ? s.z : libre.cambios[p.clave]?.z ?? 0,
        nombre: s ? nombreSumado(s) : p.copiaDe ? `${nombreParte(p.copiaDe)} (copia)` : nombreParte(p.clave),
        oculto: s ? !!s.oculto : !!libre.cambios[p.clave]?.oculto, bloqueado: s ? !!s.bloqueado : !!libre.cambios[p.clave]?.bloqueado,
        sumado: !!s, cambiado: !s && (!!libre.cambios[p.clave] || !!p.copiaDe),
      }
    })
    return ordenCapas(filas).reverse() as typeof filas
  }, [partes, libre])

  const tocar = (k: string, c: Partial<Cambio>) => alCambiar(libre.sumados.some((s) => s.id === k) ? conSumado(libre, k, c as Partial<Sumado>) : conCambio(libre, k, c))

  const entrada = claveParte ? entradaDe(base, lugar, claveParte) : null
  const textoFijo = parte?.textoFijo ? textosFijos.find((t) => t.clave === parte.textoFijo) ?? null : null
  const campoTexto = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null)
  useEffect(() => { if (enfocarTexto) campoTexto.current?.focus() }, [enfocarTexto])

  return (
    <section className="tarjeta panel-libre" aria-label="Editar a mano">
      <div className="panel-libre-barra">
        <button type="button" className="btn btn-chico" disabled={!puedeDeshacer} onClick={alDeshacer} title="Deshacer (Ctrl+Z)"><Icono nombre="arrow_back" tamano={16} />Deshacer</button>
        <button type="button" className="btn btn-chico" disabled={!puedeRehacer} onClick={alRehacer} title="Rehacer (Ctrl+Shift+Z)"><Icono nombre="arrow_forward" tamano={16} />Rehacer</button>
        <label className="casilla-texto" title="Al arrastrar, se pega a los bordes y centros (con Alt no)"><input type="checkbox" checked={iman} onChange={(e) => alIman(e.target.checked)} /><span>Imán y guías</span></label>
      </div>
      <p className="texto-chico">Estás editando <b>{nombreLugar}</b>{/producto|uno|trio/.test(lugar) ? ' (vale para todas las placas de ese tipo)' : ''}. Tocá una parte en la vista; con Shift elegís varias, con Alt la de afuera.</p>
      {error && <p className="texto-error" role="alert">{error}</p>}

      {/* ---------- sumar ---------- */}
      {editable && (
        <div className="campo">
          <span className="rotulo-columna">Sumar</span>
          <div className="libre-sumar">
            <button type="button" className="btn btn-chico" disabled={lleno} onClick={() => sumarTexto('Texto nuevo')}><Icono nombre="text_fields" tamano={16} />Texto</button>
            <button type="button" className={`btn btn-chico ${menu === 'slogan' ? 'btn-pri' : ''}`} disabled={lleno} onClick={() => setMenu(menu === 'slogan' ? null : 'slogan')}><Icono nombre="chat" tamano={16} />Slogan</button>
            <button type="button" className={`btn btn-chico ${menu === 'forma' ? 'btn-pri' : ''}`} disabled={lleno} onClick={() => setMenu(menu === 'forma' ? null : 'forma')}><Icono nombre="category" tamano={16} />Forma</button>
            <button type="button" className={`btn btn-chico ${menu === 'sello' ? 'btn-pri' : ''}`} disabled={lleno} onClick={() => setMenu(menu === 'sello' ? null : 'sello')}><Icono nombre="local_offer" tamano={16} />Sello</button>
            <button type="button" className={`btn btn-chico ${menu === 'foto' ? 'btn-pri' : ''}`} disabled={lleno || subiendo} onClick={() => setMenu(menu === 'foto' ? null : 'foto')}><Icono nombre="add_photo_alternate" tamano={16} />{subiendo ? 'Subiendo…' : 'Foto'}</button>
            <button type="button" className={`btn btn-chico ${menu === 'logo' ? 'btn-pri' : ''}`} disabled={lleno} onClick={() => setMenu(menu === 'logo' ? null : 'logo')}><Icono nombre="eco" tamano={16} />Logo</button>
            <button type="button" className="btn btn-chico" disabled={lleno} onClick={() => sumar({ tipo: 'qr', ancho: 240 })}><Icono nombre="grid_view" tamano={16} />QR</button>
          </div>
          {menu === 'slogan' && (
            <div className="libre-menu">
              {slogans.map((s) => <button key={s} type="button" className="btn btn-chico" onClick={() => sumarTexto(s, { letra: 'cursiva', tam: 56, color: 'destacado' })}>{s}</button>)}
              {!slogans.length && <p className="texto-chico">No hay slogans en Configuración › Asesor IA.</p>}
            </div>
          )}
          {menu === 'forma' && (
            <div className="libre-menu">
              {FORMAS_LIBRE.map((f) => <button key={f.clave} type="button" className="btn btn-chico" onClick={() => sumarForma(f.clave)}>{f.nombre}</button>)}
            </div>
          )}
          {menu === 'sello' && (
            <div className="libre-menu">
              {SELLOS.map((t) => <button key={t} type="button" className="btn btn-chico" onClick={() => sumarForma('sello', { texto: t, tam: t.length > 8 ? 34 : 44, giro: -10 } as Partial<SumadoForma>)}>{t}</button>)}
              <p className="texto-chico">Después le cambiás el texto y el color.</p>
            </div>
          )}
          {menu === 'foto' && (
            <div className="libre-menu libre-menu-columna">
              <button type="button" className="btn btn-chico" onClick={() => archivo.current?.click()}><Icono nombre="upload" tamano={16} />Subir una foto (JPG, PNG o WebP)</button>
              <input ref={archivo} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void subirFoto(f) }} />
              <span className="texto-chico">o la foto de un producto (queda fija en el diseño):</span>
              <Buscador listaId={listaId} presentes={new Set()} buscar={buscarParaPromo} textoBoton="Sumar" placeholder="Buscar producto…" cerrarAlSumar alSumar={fotoProducto} />
            </div>
          )}
          {menu === 'logo' && (
            <div className="libre-menu">
              {(Object.keys(LOGOS_LIBRE) as LogoLibre[]).map((k) => (
                <button key={k} type="button" className="btn btn-chico libre-logo" onClick={() => sumar({ tipo: 'logo', logo: k, ancho: k.startsWith('circular') ? 220 : 440 })}>
                  <img src={`/marca/${k}.svg`} alt="" style={k.endsWith('blanco') ? { background: '#0b3b2e' } : undefined} />{LOGOS_LIBRE[k].nombre}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ---------- lo elegido ---------- */}
      {seleccion.length > 1 && (
        <div className="campo libre-propiedades">
          <span className="rotulo-columna">{seleccion.length} elegidas</span>
          <div className="libre-botones">
            <button type="button" className="btn btn-chico" disabled={!editable || seleccion.length < 3} onClick={() => correrVarios(repartir(cajas, 'x'))}><Icono nombre="swap_horiz" tamano={16} />Repartir a lo ancho</button>
            <button type="button" className="btn btn-chico" disabled={!editable || seleccion.length < 3} onClick={() => correrVarios(repartir(cajas, 'y'))}><Icono nombre="height" tamano={16} />Repartir a lo alto</button>
          </div>
          <div className="libre-botones">
            <button type="button" className="btn btn-chico" disabled={!editable} onClick={duplicar}><Icono nombre="content_copy" tamano={16} />Duplicar</button>
            <button type="button" className="btn btn-chico" disabled={!editable} onClick={borrarOcultar}><Icono nombre="visibility_off" tamano={16} />Sacar</button>
            <button type="button" className="btn btn-chico" disabled={!editable} onClick={() => comoVenia()}><Icono nombre="refresh" tamano={16} />Como venían</button>
          </div>
          <p className="texto-chico">Arrastralas juntas en la vista o movelas con las flechas (Shift: de a 10).</p>
        </div>
      )}

      {seleccion.length === 1 && !sumado && claveParte && (
        <div className="campo libre-propiedades">
          <span className="rotulo-columna">{nombreParte(partes.find((p) => p.clave === claveParte)?.copiaDe ?? claveParte)}{esCopia(claveParte) ? ' (copia)' : ''}</span>
          {textoFijo && (
            <label className="campo">
              <span className="texto-chico">Texto (en todas las piezas con este diseño)</span>
              <input ref={(x) => { campoTexto.current = x }} className="input" disabled={!editable} value={textos[textoFijo.clave] ?? textoFijo.defecto} maxLength={textoFijo.max}
                onChange={(e) => alTextos({ ...textos, [textoFijo.clave]: e.target.value })} onBlur={(e) => !e.target.value.trim() && alTextos({ ...textos, [textoFijo.clave]: textoFijo.defecto })} />
            </label>
          )}
          {entrada && (
            <label className="campo">
              <span className="texto-chico">{entrada.nombre} de entrada <span className="texto-suave">(cada pieza lo puede cambiar; «/» corta el renglón)</span></span>
              <input ref={(x) => { if (!textoFijo) campoTexto.current = x }} className="input" disabled={!editable} value={entradas[entrada.ruta] ?? ''} maxLength={entrada.max} placeholder="Como viene en el estilo"
                onChange={(e) => { const n = { ...entradas, [entrada.ruta]: e.target.value }; if (!e.target.value) delete n[entrada.ruta]; alEntradas(n) }} />
            </label>
          )}
          {!textoFijo && !entrada && <p className="texto-chico">Lo que dice sale del catálogo o de cada pieza: acá se cambia dónde va y cómo se ve.</p>}
          <PropiedadesCambio clave={claveParte} c={libre.cambios[claveParte] ?? {}} paleta={paleta} editable={editable} alCambiar={(c, f) => alCambiar(conCambio(libre, claveParte, c), f)} />
          <div className="libre-botones">
            <button type="button" className="btn btn-chico" disabled={!editable} onClick={duplicar}><Icono nombre="content_copy" tamano={16} />Duplicar</button>
            <button type="button" className="btn btn-chico" disabled={!editable} onClick={borrarOcultar}><Icono nombre={esCopia(claveParte) ? 'delete' : 'visibility_off'} tamano={16} />{esCopia(claveParte) ? 'Borrar copia' : 'Ocultar'}</button>
            {!esCopia(claveParte) && <button type="button" className="btn btn-chico" disabled={!editable || !libre.cambios[claveParte]} onClick={() => comoVenia()}><Icono nombre="refresh" tamano={16} />Como venía</button>}
            {partes.find((p) => p.clave === claveParte)?.padre && <button type="button" className="btn btn-chico" onClick={() => alElegir([partes.find((p) => p.clave === claveParte)!.padre!])}><Icono nombre="center_focus_strong" tamano={16} />La de afuera</button>}
          </div>
        </div>
      )}

      {sumado && (
        <div className="campo libre-propiedades">
          <span className="rotulo-columna">{nombreSumado(sumado)}</span>
          <PropiedadesSumado s={sumado} paleta={paleta} editable={editable} campoTexto={campoTexto} alCambiar={(c, f) => alCambiar(conSumado(libre, sumado.id, c), f)} />
          <div className="libre-botones">
            <button type="button" className="btn btn-chico" disabled={!editable} onClick={duplicar}><Icono nombre="content_copy" tamano={16} />Duplicar</button>
            <button type="button" className="btn btn-chico" disabled={!editable} onClick={borrarOcultar}><Icono nombre="delete" tamano={16} />Borrar</button>
          </div>
        </div>
      )}

      {seleccion.length >= 1 && (
        <div className="libre-botones" aria-label="Alinear">
          <span className="texto-chico">{seleccion.length === 1 ? 'Alinear con la placa:' : 'Alinear entre ellas:'}</span>
          {([['izquierda', 'Izquierda'], ['centro', 'Centro'], ['derecha', 'Derecha'], ['arriba', 'Arriba'], ['medio', 'Medio'], ['abajo', 'Abajo']] as [ModoAlinear, string][]).map(([m, n]) => (
            <button key={m} type="button" className="btn btn-chico" disabled={!editable || !cajas.length} onClick={() => correrVarios(alinear(cajas, m, { w: 1080, h: alturaPlaca }))}>{n}</button>
          ))}
        </div>
      )}
      {seleccion.length >= 1 && (
        <div className="libre-botones" aria-label="Capa">
          <button type="button" className="btn btn-chico" disabled={!editable || seleccion.length !== 1} onClick={() => capa(seleccion[0], 'frente')}><Icono nombre="expand_less" tamano={16} />Al frente</button>
          <button type="button" className="btn btn-chico" disabled={!editable || seleccion.length !== 1} onClick={() => capa(seleccion[0], 'subir')}><Icono nombre="arrow_upward" tamano={16} />Subir</button>
          <button type="button" className="btn btn-chico" disabled={!editable || seleccion.length !== 1} onClick={() => capa(seleccion[0], 'bajar')}><Icono nombre="arrow_downward" tamano={16} />Bajar</button>
          <button type="button" className="btn btn-chico" disabled={!editable || seleccion.length !== 1} onClick={() => capa(seleccion[0], 'fondo')}><Icono nombre="expand_more" tamano={16} />Al fondo</button>
        </div>
      )}

      {/* ---------- capas ---------- */}
      <div className="campo">
        <span className="rotulo-columna">Capas de la placa</span>
        <ul className="libre-capas" aria-label="Capas (la de más arriba primero)">
          {listaCapas.map((c) => (
            <li key={c.clave} className={seleccion.includes(c.clave) ? 'libre-capa-elegida' : undefined} style={{ paddingLeft: 6 + Math.min(c.prof, 4) * 12 }}>
              <button type="button" className="libre-capa-nombre" onClick={(e) => alElegir(e.shiftKey ? (seleccion.includes(c.clave) ? seleccion.filter((x) => x !== c.clave) : [...seleccion, c.clave]) : [c.clave])}>
                {c.sumado && <Icono nombre="add" tamano={14} />}{c.nombre}{c.cambiado && <span className="libre-punto" title="Cambiada a mano" />}
              </button>
              <button type="button" className="btn-icono-chico" disabled={!editable} aria-label={c.oculto ? `Mostrar ${c.nombre}` : `Ocultar ${c.nombre}`} title={c.oculto ? 'Mostrar' : 'Ocultar'} onClick={() => tocar(c.clave, { oculto: !c.oculto })}>
                <Icono nombre={c.oculto ? 'visibility_off' : 'visibility'} tamano={16} />
              </button>
              <button type="button" className="btn-icono-chico" disabled={!editable} aria-label={c.bloqueado ? `Desbloquear ${c.nombre}` : `Bloquear ${c.nombre}`} title={c.bloqueado ? 'Desbloquear' : 'Bloquear (no se elige en la vista)'} onClick={() => tocar(c.clave, { bloqueado: !c.bloqueado })}>
                <Icono nombre={c.bloqueado ? 'lock' : 'drag_indicator'} tamano={16} />
              </button>
            </li>
          ))}
        </ul>
        {editable && !vacio(libre) && (
          <button type="button" className="btn btn-chico" onClick={() => { if (confirm(`¿Dejar «${nombreLugar}» como venía? Se saca todo lo movido y lo sumado en este tipo de placa.`)) { alCambiar(LUGAR_VACIO); alElegir([]) } }}>
            <Icono nombre="refresh" tamano={16} />Toda la placa como venía
          </button>
        )}
      </div>
      <p className="texto-chico">Teclas: flechas para mover (Shift: de a 10), Supr para ocultar o borrar, Ctrl+D duplica, Ctrl+Z deshace. El logo no se gira ni se pinta (regla del manual) y el QR no baja de un tamaño que se pueda escanear.</p>
    </section>
  )
}

/** Alto de la placa del lugar (en promos, la historia es de 1920). */
export const ALTO_LUGAR = (lugar: string) => (lugar === 'historia' ? 1920 : 1350)

// ---------------------------------------------------------------------------
// Controles
// ---------------------------------------------------------------------------

function Numero({ titulo, valor, min, max, paso = 1, sufijo = '', editable, alCambiar }: { titulo: string; valor: number; min: number; max: number; paso?: number; sufijo?: string; editable: boolean; alCambiar: (v: number) => void }) {
  return (
    <label className="libre-numero">
      <span className="texto-chico">{titulo}</span>
      <span><input className="input" type="number" disabled={!editable} value={valor} min={min} max={max} step={paso} onChange={(e) => { const v = Number(e.target.value); if (Number.isFinite(v)) alCambiar(Math.min(max, Math.max(min, v))) }} />{sufijo && <small>{sufijo}</small>}</span>
    </label>
  )
}

function ElegirColor({ titulo, valor, paleta, editable, conComoVenia, alCambiar }: { titulo: string; valor: ColorLibre | undefined | null; paleta: Paleta; editable: boolean; conComoVenia?: string; alCambiar: (c: ColorLibre | undefined) => void }) {
  const otro = valor && valor.startsWith('#') ? valor : null
  return (
    <div className="campo">
      <span className="texto-chico">{titulo}</span>
      <div className="libre-colores" role="radiogroup" aria-label={titulo}>
        {conComoVenia && <button type="button" role="radio" aria-checked={!valor} disabled={!editable} className={`libre-color libre-color-nada ${!valor ? 'libre-color-activo' : ''}`} title={conComoVenia} onClick={() => alCambiar(undefined)}><Icono nombre="block" tamano={14} /></button>}
        {COLORES_LIBRE.map((c) => (
          <button key={c.clave} type="button" role="radio" aria-checked={valor === c.clave} disabled={!editable} title={c.nombre} aria-label={c.nombre}
            className={`libre-color ${valor === c.clave ? 'libre-color-activo' : ''}`} style={{ background: paleta[c.clave as keyof Paleta] }} onClick={() => alCambiar(c.clave)} />
        ))}
        <label className={`libre-color libre-color-otro ${otro ? 'libre-color-activo' : ''}`} title="Otro color">
          <input type="color" disabled={!editable} value={otro ?? '#ff8f00'} onChange={(e) => alCambiar(e.target.value)} aria-label="Otro color" />
          <span style={{ background: otro ?? 'conic-gradient(#ff8f00, #6E9A35, #137a52, #0b3b2e, #ff8f00)' }} />
        </label>
      </div>
    </div>
  )
}

function ElegirLetra({ valor, editable, conComoVenia, alCambiar }: { valor: LetraLibre | undefined; editable: boolean; conComoVenia?: boolean; alCambiar: (l: LetraLibre | undefined) => void }) {
  return (
    <label className="campo">
      <span className="texto-chico">Letra</span>
      <select className="input" disabled={!editable} value={valor ?? ''} onChange={(e) => alCambiar((e.target.value || undefined) as LetraLibre | undefined)}>
        {conComoVenia && <option value="">Como venía</option>}
        <optgroup label="De la marca">{LETRAS_LIBRE.filter((l) => l.marca).map((l) => <option key={l.clave} value={l.clave}>{l.nombre}</option>)}</optgroup>
        <optgroup label="Otras instaladas">{LETRAS_LIBRE.filter((l) => !l.marca).map((l) => <option key={l.clave} value={l.clave}>{l.nombre}</option>)}</optgroup>
      </select>
    </label>
  )
}

function ElegirAlinear({ valor, editable, conComoVenia, alCambiar }: { valor: Alinear | undefined; editable: boolean; conComoVenia?: boolean; alCambiar: (a: Alinear | undefined) => void }) {
  const ops: [Alinear | undefined, string][] = [...(conComoVenia ? [[undefined, 'Como venía'] as [undefined, string]] : []), ['left', 'Izquierda'], ['center', 'Centro'], ['right', 'Derecha']]
  return (
    <div className="campo">
      <span className="texto-chico">Alineación del texto</span>
      <div className="segmentado" role="radiogroup" aria-label="Alineación del texto">
        {ops.map(([a, n]) => <button key={n} type="button" role="radio" aria-checked={valor === a} disabled={!editable} className={valor === a ? 'segmentado-activo' : ''} onClick={() => alCambiar(a)}>{n}</button>)}
      </div>
    </div>
  )
}

function PropiedadesCambio({ clave, c, paleta, editable, alCambiar }: { clave: string; c: Cambio; paleta: Paleta; editable: boolean; alCambiar: (c: Partial<Cambio>, fuente?: string) => void }) {
  const fija = esLogo(clave) || esQR(clave)
  return (
    <>
      <div className="libre-numeros">
        <Numero titulo="Correr →" valor={c.dx ?? 0} min={-1600} max={1600} sufijo="px" editable={editable} alCambiar={(v) => alCambiar({ dx: v }, `dx-${clave}`)} />
        <Numero titulo="Correr ↓" valor={c.dy ?? 0} min={-2200} max={2200} sufijo="px" editable={editable} alCambiar={(v) => alCambiar({ dy: v }, `dy-${clave}`)} />
        <Numero titulo="Tamaño" valor={Math.round((c.escala ?? 1) * 100)} min={esQR(clave) ? 60 : 20} max={400} sufijo="%" editable={editable} alCambiar={(v) => alCambiar({ escala: v / 100 }, `escala-${clave}`)} />
        {!fija && <Numero titulo="Giro" valor={c.giro ?? 0} min={-180} max={180} sufijo="°" editable={editable} alCambiar={(v) => alCambiar({ giro: v }, `giro-${clave}`)} />}
      </div>
      <label className="campo">
        <span className="texto-chico">Transparencia: {Math.round((1 - (c.opacidad ?? 1)) * 100)} %</span>
        <input type="range" disabled={!editable} min={0} max={0.9} step={0.05} value={1 - (c.opacidad ?? 1)} onChange={(e) => alCambiar({ opacidad: Math.round((1 - Number(e.target.value)) * 100) / 100 }, `op-${clave}`)} />
      </label>
      {!fija && (
        <>
          <ElegirColor titulo="Color" valor={c.color} paleta={paleta} editable={editable} conComoVenia="Como venía" alCambiar={(color) => alCambiar({ color })} />
          <ElegirLetra valor={c.letra} editable={editable} conComoVenia alCambiar={(letra) => alCambiar({ letra })} />
          <div className="campo">
            <span className="texto-chico">Mayúsculas</span>
            <div className="segmentado" role="radiogroup" aria-label="Mayúsculas">
              {([[undefined, 'Como venía'], [true, 'MAYÚSCULA'], [false, 'Como se escribe']] as [boolean | undefined, string][]).map(([v, n]) => (
                <button key={n} type="button" role="radio" aria-checked={c.mayus === v} disabled={!editable} className={c.mayus === v ? 'segmentado-activo' : ''} onClick={() => alCambiar({ mayus: v })}>{n}</button>
              ))}
            </div>
          </div>
          <ElegirAlinear valor={c.alinear} editable={editable} conComoVenia alCambiar={(alinear) => alCambiar({ alinear })} />
        </>
      )}
    </>
  )
}

function PropiedadesSumado({ s, paleta, editable, campoTexto, alCambiar }: { s: Sumado; paleta: Paleta; editable: boolean; campoTexto: React.MutableRefObject<HTMLInputElement | HTMLTextAreaElement | null>; alCambiar: (c: Partial<Sumado>, fuente?: string) => void }) {
  const conTexto = s.tipo === 'texto' || (s.tipo === 'forma' && FORMAS_LIBRE.find((f) => f.clave === s.forma)?.conTexto)
  return (
    <>
      {conTexto && (s.tipo === 'texto' || s.tipo === 'forma') && (
        <label className="campo">
          <span className="texto-chico">Texto <span className="texto-suave">(«/» corta el renglón; {'{tienda}'}, {'{whatsapp}'}, {'{instagram}'} y {'{link}'} se cambian solos)</span></span>
          <textarea ref={(x) => { campoTexto.current = x }} className="input" rows={2} disabled={!editable} value={s.texto} maxLength={s.tipo === 'forma' ? 80 : MAX_TEXTO}
            onChange={(e) => alCambiar({ texto: e.target.value } as Partial<Sumado>, `texto-${s.id}`)} />
        </label>
      )}
      {s.tipo === 'forma' && (
        <div className="segmentado libre-formas" role="radiogroup" aria-label="Forma">
          {FORMAS_LIBRE.map((f) => <button key={f.clave} type="button" role="radio" aria-checked={s.forma === f.clave} disabled={!editable} className={s.forma === f.clave ? 'segmentado-activo' : ''} onClick={() => alCambiar({ forma: f.clave } as Partial<Sumado>)}>{f.nombre}</button>)}
        </div>
      )}
      <div className="libre-numeros">
        <Numero titulo="Ancho" valor={s.ancho} min={s.tipo === 'qr' ? QR_MINIMO : 30} max={2160} sufijo="px" editable={editable} alCambiar={(v) => alCambiar({ ancho: v }, `ancho-${s.id}`)} />
        {s.tipo === 'forma' && <Numero titulo="Alto" valor={s.alto} min={8} max={2400} sufijo="px" editable={editable} alCambiar={(v) => alCambiar({ alto: v } as Partial<Sumado>, `alto-${s.id}`)} />}
        {(s.tipo === 'texto' || (s.tipo === 'forma' && conTexto)) && <Numero titulo="Letra" valor={(s as SumadoTexto).tam} min={TAM_MINIMO} max={420} sufijo="px" editable={editable} alCambiar={(v) => alCambiar({ tam: v } as Partial<Sumado>, `tam-${s.id}`)} />}
        {s.tipo !== 'logo' && s.tipo !== 'qr' && <Numero titulo="Giro" valor={s.giro} min={-180} max={180} sufijo="°" editable={editable} alCambiar={(v) => alCambiar({ giro: v }, `giro-${s.id}`)} />}
      </div>
      <label className="campo">
        <span className="texto-chico">Transparencia: {Math.round((1 - s.opacidad) * 100)} %</span>
        <input type="range" disabled={!editable} min={0} max={0.9} step={0.05} value={1 - s.opacidad} onChange={(e) => alCambiar({ opacidad: Math.round((1 - Number(e.target.value)) * 100) / 100 }, `op-${s.id}`)} />
      </label>
      {(s.tipo === 'texto' || (s.tipo === 'forma' && conTexto)) && (
        <>
          <ElegirColor titulo="Color de la letra" valor={(s as SumadoTexto).color} paleta={paleta} editable={editable} alCambiar={(color) => color && alCambiar({ color } as Partial<Sumado>)} />
          <ElegirLetra valor={(s as SumadoTexto).letra} editable={editable} alCambiar={(letra) => letra && alCambiar({ letra } as Partial<Sumado>)} />
          <div className="libre-casillas">
            <label className="casilla-texto"><input type="checkbox" disabled={!editable} checked={(s as SumadoTexto).negrita} onChange={(e) => alCambiar({ negrita: e.target.checked } as Partial<Sumado>)} /><span>Negrita</span></label>
            <label className="casilla-texto"><input type="checkbox" disabled={!editable} checked={(s as SumadoTexto).mayus} onChange={(e) => alCambiar({ mayus: e.target.checked } as Partial<Sumado>)} /><span>Mayúsculas</span></label>
          </div>
          <ElegirAlinear valor={(s as SumadoTexto).alinear} editable={editable} alCambiar={(alinear) => alinear && alCambiar({ alinear } as Partial<Sumado>)} />
        </>
      )}
      {s.tipo === 'texto' && <ElegirColor titulo="Fondo (pastilla)" valor={s.fondo} paleta={paleta} editable={editable} conComoVenia="Sin fondo" alCambiar={(fondo) => alCambiar({ fondo: fondo ?? null } as Partial<Sumado>)} />}
      {s.tipo === 'forma' && (
        <>
          <ElegirColor titulo="Color de la forma" valor={s.relleno} paleta={paleta} editable={editable} alCambiar={(relleno) => relleno && alCambiar({ relleno } as Partial<Sumado>)} />
          {!['flecha', 'subrayado'].includes(s.forma) && <label className="casilla-texto"><input type="checkbox" disabled={!editable} checked={s.borde} onChange={(e) => alCambiar({ borde: e.target.checked } as Partial<Sumado>)} /><span>Solo el borde</span></label>}
        </>
      )}
      {s.tipo === 'foto' && (
        <>
          <div className="segmentado" role="radiogroup" aria-label="Recorte">
            {([['ninguno', 'Sin recorte'], ['redondeado', 'Esquinas redondas'], ['redondo', 'Redonda'], ['organico', 'Orgánica']] as const).map(([r, n]) => (
              <button key={r} type="button" role="radio" aria-checked={s.recorte === r} disabled={!editable} className={s.recorte === r ? 'segmentado-activo' : ''} onClick={() => alCambiar({ recorte: r } as Partial<Sumado>)}>{n}</button>
            ))}
          </div>
          {s.recorte === 'ninguno' && <label className="casilla-texto"><input type="checkbox" disabled={!editable} checked={s.fundir} onChange={(e) => alCambiar({ fundir: e.target.checked } as Partial<Sumado>)} /><span>Fundir el fondo blanco con la placa</span></label>}
        </>
      )}
      {s.tipo === 'logo' && (
        <div className="segmentado" role="radiogroup" aria-label="Logo">
          {(Object.keys(LOGOS_LIBRE) as LogoLibre[]).map((k) => <button key={k} type="button" role="radio" aria-checked={s.logo === k} disabled={!editable} className={s.logo === k ? 'segmentado-activo' : ''} onClick={() => alCambiar({ logo: k } as Partial<Sumado>)}>{LOGOS_LIBRE[k].nombre.replace('Logo ', '')}</button>)}
        </div>
      )}
      {s.tipo === 'qr' && <p className="texto-chico">Lleva a la tienda (o al link de la oferta de cada pieza).</p>}
    </>
  )
}
