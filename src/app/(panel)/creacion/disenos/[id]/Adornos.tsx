'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Icono } from '@/components/Icono'
import { imagenMini } from '@/lib/miniaturas'
import {
  altoDe, colocadoNuevo, COLORES_ADORNO, copiarAOtros, LIMITES, MAX_POR_LUGAR, nombreLugar,
  type AdornoBiblioteca, type ColorAdorno, type Colocado, type Colocados,
} from '@/lib/disenos/adornos-reglas'
import { COLORES, type BaseDiseno, type ColorMarca } from '@/lib/disenos/reglas'
import { subirAdornos, TIPOS_ADORNO } from '../subirAdornos'

// Adornos de la biblioteca en el editor de un diseño: el panel de la placa elegida (sumar, capa, tamaño, giro,
// transparencia, color, centrar, copiar y sacar) y la capa que va encima de la vista previa para elegirlos y
// arrastrarlos. Mientras se mueve, se cambia directo adentro de la vista (mismo origen) para que no espere.

const plano = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
const lim = (v: number, r: { min: number; max: number }) => Math.min(r.max, Math.max(r.min, v))

/** Cambia el adorno adentro de las vistas ya cargadas (sin esperar a que se arme de nuevo). */
export function moverEnVista(marco: Element | null, lugar: string, i: number, c: Colocado) {
  for (const f of marco?.querySelectorAll('iframe') ?? []) {
    try {
      const el = (f as HTMLIFrameElement).contentDocument?.querySelector<HTMLElement>(`[data-adorno="${lugar}:${i}"]`)
      if (!el) continue
      el.style.left = `${c.x * 100}%`
      el.style.top = `${c.y * 100}%`
      el.style.width = `${c.ancho}px`
      el.style.height = `${altoDe(c)}px`
      el.style.transform = `translate(-50%, -50%) rotate(${c.giro}deg)`
      el.style.opacity = String(c.opacidad)
    } catch { /* otra placa cargando */ }
  }
}

// ---------------------------------------------------------------------------
// Encima de la vista previa
// ---------------------------------------------------------------------------

export function CapaAdornos({ lista, lugar, alto, elegido, alElegir, alCambiar }: {
  lista: Colocado[]; lugar: string; alto: number; elegido: number | null
  alElegir: (i: number) => void; alCambiar: (i: number, c: Colocado) => void
}) {
  const capa = useRef<HTMLDivElement>(null)
  // Lo que se está arrastrando (se guarda al soltar)
  const [arrastre, setArrastre] = useState<{ i: number; c: Colocado } | null>(null)
  const inicio = useRef<{ px: number; py: number; x: number; y: number } | null>(null)

  const caja = (c: Colocado): React.CSSProperties => ({
    left: `${c.x * 100}%`, top: `${c.y * 100}%`, width: `${(c.ancho / 1080) * 100}%`, height: `${(altoDe(c) / alto) * 100}%`,
    transform: `translate(-50%, -50%) rotate(${c.giro}deg)`,
  })

  function bajar(e: React.PointerEvent, i: number) {
    e.preventDefault()
    alElegir(i)
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    inicio.current = { px: e.clientX, py: e.clientY, x: lista[i].x, y: lista[i].y }
    setArrastre({ i, c: lista[i] })
  }
  function mover(e: React.PointerEvent) {
    const s = inicio.current
    const r = capa.current?.getBoundingClientRect()
    if (!s || !r || !arrastre) return
    const c = { ...arrastre.c, x: Math.round(lim(s.x + (e.clientX - s.px) / r.width, LIMITES.x) * 1000) / 1000, y: Math.round(lim(s.y + (e.clientY - s.py) / r.height, LIMITES.y) * 1000) / 1000 }
    setArrastre({ i: arrastre.i, c })
    moverEnVista(capa.current?.parentElement ?? null, lugar, arrastre.i, c)
  }
  function soltar() {
    if (arrastre && (arrastre.c.x !== lista[arrastre.i]?.x || arrastre.c.y !== lista[arrastre.i]?.y)) alCambiar(arrastre.i, arrastre.c)
    inicio.current = null
    setArrastre(null)
  }
  // Con las flechas del teclado se mueve de a poco (Mayúscula: más)
  function tecla(e: React.KeyboardEvent, i: number) {
    const paso = e.shiftKey ? 0.05 : 0.01
    const d = { ArrowLeft: [-paso, 0], ArrowRight: [paso, 0], ArrowUp: [0, -paso], ArrowDown: [0, paso] }[e.key]
    if (!d) return
    e.preventDefault()
    const c = { ...lista[i], x: Math.round(lim(lista[i].x + d[0], LIMITES.x) * 1000) / 1000, y: Math.round(lim(lista[i].y + d[1], LIMITES.y) * 1000) / 1000 }
    moverEnVista(capa.current?.parentElement ?? null, lugar, i, c)
    alCambiar(i, c)
  }

  return (
    <div className="capa-adornos" ref={capa}>
      {lista.map((c0, i) => {
        const c = arrastre?.i === i ? arrastre.c : c0
        return (
          <button key={i} type="button" className={`adorno-caja ${elegido === i ? 'adorno-caja-elegida' : ''}`} style={caja(c)}
            aria-label={`${c.nombre || 'Adorno'}: arrastralo para moverlo`} aria-pressed={elegido === i}
            onPointerDown={(e) => bajar(e, i)} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar} onKeyDown={(e) => tecla(e, i)} onFocus={() => alElegir(i)}>
            {elegido === i && <span className="adorno-caja-nombre" style={{ transform: `rotate(${-c.giro}deg)` }}>{c.nombre || 'Adorno'} · {c.capa === 'adelante' ? 'adelante' : 'detrás'}</span>}
          </button>
        )
      })}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Panel de la placa elegida
// ---------------------------------------------------------------------------

export function PanelAdornos({ base, lugar, colocados, biblioteca, elegido, editable, enVista, destacado, alElegir, alCambiar, alSumarBiblioteca }: {
  base: BaseDiseno; lugar: string | null; colocados: Colocados; biblioteca: AdornoBiblioteca[]; elegido: number | null
  editable: boolean; enVista: boolean; destacado: ColorMarca
  alElegir: (i: number | null) => void; alCambiar: (c: Colocados) => void; alSumarBiblioteca: (a: AdornoBiblioteca) => void
}) {
  const [eligiendo, setEligiendo] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  const lista = useMemo(() => (lugar ? colocados[lugar] ?? [] : []), [colocados, lugar])
  const c = elegido != null ? lista[elegido] : undefined
  useEffect(() => setAviso(null), [lugar])

  if (!editable) {
    return (
      <section className="tarjeta panel-adornos" aria-label="Adornos">
        <span className="rotulo-columna">Adornos de la biblioteca</span>
        <p className="texto-chico">Es un diseño aprobado: para ponerle adornos (hojas, trazos, manchas o los que subas), duplicalo y cambiá la copia.</p>
      </section>
    )
  }
  if (!lugar || !enVista) {
    return (
      <section className="tarjeta panel-adornos" aria-label="Adornos">
        <span className="rotulo-columna">Adornos de la biblioteca</span>
        <p className="texto-chico">Los adornos se ponen y se acomodan en la vista de las placas{base === 'promo' ? '' : ' («Carrusel»)'}. En la historia van adentro de la placa del medio y en los videos no salen.</p>
      </section>
    )
  }

  const poner = (nueva: Colocado[]) => alCambiar({ ...colocados, [lugar]: nueva })
  const cambiar = (p: Partial<Colocado>) => { if (c && elegido != null) poner(lista.map((x, i) => (i === elegido ? { ...x, ...p } : x))) }
  const sumar = (a: AdornoBiblioteca) => {
    if (lista.length >= MAX_POR_LUGAR) return
    poner([...lista, colocadoNuevo(a)])
    alElegir(lista.length)
    setEligiendo(false)
  }
  const sacar = () => { if (elegido == null) return; poner(lista.filter((_, i) => i !== elegido)); alElegir(null) }
  const copiar = () => {
    if (!c) return
    const r = copiarAOtros(base, colocados, lugar, c)
    alCambiar(r.colocados)
    setAviso(r.copiados ? `Copiado a ${r.copiados === 1 ? '1 placa' : `${r.copiados} tipos de placa`}${r.llenos ? ` (en ${r.llenos} no entró: ya tienen 4)` : ''}.` : 'No entró: las otras placas ya tienen 4 adornos.')
  }
  const colorDe = (k: ColorAdorno) => (k === 'destacado' ? COLORES[destacado] : k === 'blanco' ? '#ffffff' : k === 'original' ? null : COLORES[k])

  return (
    <section className="tarjeta panel-adornos" aria-label="Adornos de la placa">
      <div className="panel-adornos-titulo">
        <span className="rotulo-columna">Adornos · {nombreLugar(base, lugar)}</span>
        <span className="texto-chico">{lista.length} de {MAX_POR_LUGAR}</span>
      </div>
      <div className="fila-chips">
        {lista.map((x, i) => (
          <button key={i} type="button" className={`chip-adorno ${elegido === i ? 'chip-adorno-activo' : ''}`} aria-pressed={elegido === i} onClick={() => alElegir(elegido === i ? null : i)}>
            <img {...imagenMini(x.src, 34)} alt="" />{x.nombre || 'Adorno'}
          </button>
        ))}
        <button type="button" className="btn btn-chico chip-adorno-sumar" disabled={lista.length >= MAX_POR_LUGAR} onClick={() => setEligiendo(true)}>
          <Icono nombre="add" tamano={16} />Sumar adorno
        </button>
      </div>
      {!lista.length && <p className="texto-chico">Sumá hojas, trazos o manchas de la biblioteca (o subí los tuyos). Aparecen en esta placa de todas las piezas con este diseño.</p>}
      {aviso && <p className="texto-ok" role="status">{aviso}</p>}

      {c && (
        <div className="panel-adornos-controles">
          <p className="texto-chico">Arrastralo sobre la vista para moverlo (o con las flechas del teclado). Puede quedar cortado por el borde, como una rama que entra desde el costado.</p>
          <div className="campo">
            <span className="rotulo-columna">Capa</span>
            <div className="segmentado" role="radiogroup" aria-label="Capa">
              {(['detras', 'adelante'] as const).map((k) => (
                <button key={k} type="button" role="radio" aria-checked={c.capa === k} className={c.capa === k ? 'segmentado-activo' : ''} onClick={() => cambiar({ capa: k })}>
                  {k === 'detras' ? 'Detrás de la foto' : 'Adelante de la foto'}
                </button>
              ))}
            </div>
            <span className="texto-chico">Los textos, el logo y el QR quedan siempre arriba de todo.</span>
          </div>
          <Deslizador titulo="Tamaño" texto={`${Math.round((c.ancho / 1080) * 100)} % del ancho`} valor={c.ancho} min={LIMITES.ancho.min} max={LIMITES.ancho.max} paso={10} alCambiar={(v) => cambiar({ ancho: v })} />
          <Deslizador titulo="Giro" texto={`${c.giro}°`} valor={c.giro} min={LIMITES.giro.min} max={LIMITES.giro.max} paso={1} alCambiar={(v) => cambiar({ giro: v })} />
          <Deslizador titulo="Transparencia" texto={`${Math.round((1 - c.opacidad) * 100)} %`} valor={Math.round((1 - c.opacidad) * 100)} min={0} max={90} paso={5} alCambiar={(v) => cambiar({ opacidad: Math.round((1 - v / 100) * 100) / 100 })} />
          {c.pintable ? (
            <div className="campo">
              <span className="rotulo-columna">Color</span>
              <div className="muestras">
                {COLORES_ADORNO.map((k) => (
                  <button key={k.clave} type="button" className={`muestra-fondo ${c.color === k.clave ? 'muestra-activa' : ''}`} aria-pressed={c.color === k.clave} onClick={() => cambiar({ color: k.clave })}>
                    <span aria-hidden="true" style={{ background: colorDe(k.clave) ?? `url('${c.src}') center / contain no-repeat, #fff` }} />{k.nombre}
                  </button>
                ))}
              </div>
              <span className="texto-chico">«Como el destacado» lo sigue si cambiás ese color.</span>
            </div>
          ) : <p className="texto-chico">Tiene varios colores: sale como es.</p>}
          <div className="fila-chips">
            <button type="button" className="btn btn-chico" onClick={() => cambiar({ x: 0.5, y: 0.5 })}><Icono nombre="center_focus_strong" tamano={16} />Centrar</button>
            <button type="button" className="btn btn-chico" onClick={copiar}><Icono nombre="content_copy" tamano={16} />Copiar a las otras placas</button>
            <button type="button" className="btn btn-chico" onClick={sacar}><Icono nombre="close" tamano={16} />Sacar</button>
          </div>
        </div>
      )}
      {eligiendo && <ElegirAdorno lugar={nombreLugar(base, lugar)} biblioteca={biblioteca} alElegir={sumar} alCerrar={() => setEligiendo(false)} alSubir={alSumarBiblioteca} />}
    </section>
  )
}

function Deslizador({ titulo, texto, valor, min, max, paso, alCambiar }: { titulo: string; texto: string; valor: number; min: number; max: number; paso: number; alCambiar: (v: number) => void }) {
  return (
    <label className="campo">
      <span className="rotulo-columna">{titulo}: {texto}</span>
      <input type="range" min={min} max={max} step={paso} value={valor} onChange={(e) => alCambiar(Number(e.target.value))} />
    </label>
  )
}

// ---------------------------------------------------------------------------
// Elegir de la biblioteca (ventana en la computadora, hoja desde abajo en el celular)
// ---------------------------------------------------------------------------

function ElegirAdorno({ lugar, biblioteca, alElegir, alCerrar, alSubir }: {
  lugar: string; biblioteca: AdornoBiblioteca[]; alElegir: (a: AdornoBiblioteca) => void; alCerrar: () => void; alSubir: (a: AdornoBiblioteca) => void
}) {
  const [busqueda, setBusqueda] = useState('')
  const [subiendo, setSubiendo] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const archivo = useRef<HTMLInputElement>(null)
  const lista = biblioteca.filter((a) => !a.oculto && (!busqueda || plano(a.nombre).includes(plano(busqueda))))
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && alCerrar()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [alCerrar])

  async function subir(f: File | undefined) {
    if (!f) return
    setSubiendo(true); setError(null)
    const [r] = await subirAdornos([f])
    setSubiendo(false)
    if (archivo.current) archivo.current.value = ''
    if (r?.adorno) { alSubir(r.adorno); alElegir(r.adorno) } else setError(r?.error ?? 'No se pudo subir.')
  }

  return (
    <div className="dialogo-fondo elegir-adorno-fondo" role="dialog" aria-modal="true" aria-label={`Sumar adorno: ${lugar}`} onClick={(e) => { if (e.target === e.currentTarget) alCerrar() }}>
      <div className="dialogo elegir-adorno">
        <div className="elegir-adorno-cabeza">
          <b>Sumar adorno · {lugar}</b>
          <button type="button" className="btn btn-chico" onClick={alCerrar} aria-label="Cerrar"><Icono nombre="close" tamano={18} /></button>
        </div>
        <div className="elegir-adorno-barra">
          <input className="input" type="search" placeholder="Buscar adorno…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} aria-label="Buscar adorno" autoFocus />
          <button type="button" className="btn btn-pri" disabled={subiendo} onClick={() => archivo.current?.click()}><Icono nombre="upload" />{subiendo ? 'Subiendo…' : 'Subir'}</button>
          <input ref={archivo} type="file" accept={TIPOS_ADORNO} hidden onChange={(e) => subir(e.target.files?.[0])} />
        </div>
        {error && <p className="texto-error" role="alert">{error}</p>}
        <div className="grilla-adornos grilla-adornos-chica">
          {lista.map((a) => (
            <button key={a.id} type="button" className="adorno-item" onClick={() => alElegir(a)}>
              <span className="adorno-item-imagen"><img {...imagenMini(a.src, 160)} alt="" loading="lazy" /></span>
              <span className="adorno-item-pie"><b>{a.nombre}</b><span className="texto-chico">{a.origen === 'marca' ? 'De la marca' : 'Subido'}{a.pintable ? ' · se pinta' : ''}</span></span>
            </button>
          ))}
        </div>
        {!lista.length && <p className="texto-suave">{busqueda ? 'No hay adornos con ese nombre.' : 'La biblioteca está vacía: subí uno.'}</p>}
        <p className="texto-chico">PNG, WebP o SVG con fondo transparente, hasta 5 MB. Los que dicen «se pinta» toman el color que elijas.</p>
      </div>
    </div>
  )
}
