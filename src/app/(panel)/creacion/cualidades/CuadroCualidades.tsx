'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { Icono } from '@/components/Icono'
import { imagenMini } from '@/lib/miniaturas'
import { claveDe, confianzaDe, dominio, MAX_PASTILLAS, MAX_SELLO, MAX_USO, type Cualidad, type FuentesMarca } from '@/lib/cualidades/reglas'
import {
  accionBuscarCualidades, accionConfirmarFuentes, accionElegirCualidades, accionSumarCualidad, accionVerCualidades,
  type MarcaCualidades, type ProductoCualidades, type VistaCualidades,
} from './acciones'

/**
 * «Cualidades» en los editores de carrusel y promo (22/12/2026): la IA busca en internet (primero en la web y las redes
 * de la marca) y en la foto del envase los sellos y los usos de cada producto. Lucas elige hasta 3 pastillas por producto
 * (van cerca del nombre en las placas) y un uso para la línea chica. Lo elegido queda en el producto, para las próximas piezas.
 */
export function CuadroCualidades({ productoIds, inicial, alCambiar }: {
  productoIds: number[]
  inicial: VistaCualidades
  alCambiar: () => void // recargar la vista previa
}) {
  const [v, setV] = useState(inicial)
  const [ocupado, empezar] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const clave = productoIds.join(',')
  const ids = useRef(productoIds)
  ids.current = productoIds

  // Si cambian los productos de la pieza, se pide lo de los nuevos
  const primera = useRef(true)
  useEffect(() => {
    if (primera.current) { primera.current = false; return }
    void accionVerCualidades(ids.current).then(setV)
  }, [clave])

  // Mientras busca, se mira cada 2 s; al terminar, se recarga la vista previa (por si cambió algo)
  useEffect(() => {
    if (!v.buscando) return
    const t = setInterval(() => void accionVerCualidades(ids.current).then(setV), 2000)
    return () => clearInterval(t)
  }, [v.buscando])

  const aplicar = (r: VistaCualidades | { error: string }, recargar = false) => {
    if ('error' in r) return setError(r.error)
    setError(null)
    setV(r)
    if (recargar) alCambiar()
  }
  const buscar = (deNuevo: number | null = null) => empezar(async () => aplicar(await accionBuscarCualidades(ids.current, deNuevo)))
  const elegir = (p: ProductoCualidades, pastillas: string[], uso: string | null) => {
    // Se ve al instante; el servidor confirma
    setV((x) => ({ ...x, productos: x.productos.map((y) => (y.id === p.id ? { ...y, pastillas, uso } : y)) }))
    empezar(async () => aplicar(await accionElegirCualidades(p.id, pastillas, uso, ids.current), true))
  }

  const sinBuscar = v.productos.filter((p) => !p.cualidades || (p.cualidades.estado !== 'buscando' && !p.cualidades.buscadoEn))
  const porMarca = new Map(v.marcas.map((m) => [m.id, m]))

  return (
    <div className="tarjeta panel-cualidades">
      <span className="rotulo-columna"><Icono nombre="travel_explore" tamano={16} /> Cualidades</span>
      <span className="texto-chico">
        La IA busca en internet (primero en la web y las redes de la marca) y lee la foto del envase. Elegí hasta {MAX_PASTILLAS} por producto:
        van en pastillas cerca del nombre. El uso que elijas reemplaza la línea chica.
      </span>
      {sinBuscar.length > 0 && (
        <div className="cualidades-buscar">
          <button type="button" className="btn btn-pri" disabled={ocupado || !v.ia.disponible} onClick={() => buscar()}>
            <Icono nombre="travel_explore" tamano={18} />Buscar cualidades{sinBuscar.length > 1 ? ` de ${sinBuscar.length} productos` : ''}
          </button>
          <span className="texto-chico">{v.ia.costo} por producto</span>
        </div>
      )}
      {!v.ia.disponible && v.ia.motivo && <p className="texto-chico aviso-texto">{v.ia.motivo}</p>}
      {error && <p className="texto-chico aviso-texto" role="alert">{error}</p>}
      {v.marcas.map((m) => <FuentesDeMarca key={m.id} m={m} ids={ids} aplicar={aplicar} />)}
      {v.productos.map((p) => (
        <Producto key={p.id} p={p} fuentes={p.marcaId != null ? porMarca.get(p.marcaId)?.fuentes ?? null : null} ocupado={ocupado} ia={v.ia}
          buscar={() => buscar(p.id)} elegir={(pas, uso) => elegir(p, pas, uso)}
          sumar={(texto, tipo) => new Promise<boolean>((listo) => empezar(async () => { const r = await accionSumarCualidad(p.id, texto, tipo, ids.current); aplicar(r); listo(!('error' in r)) }))} />
      ))}
    </div>
  )
}

function FuentesDeMarca({ m, ids, aplicar }: { m: MarcaCualidades; ids: React.RefObject<number[]>; aplicar: (r: VistaCualidades | { error: string }, recargar?: boolean) => void }) {
  const f = m.fuentes
  const [editando, setEditando] = useState(false)
  const [valores, setValores] = useState({ web: f?.web ?? '', instagram: f?.instagram ?? '', facebook: f?.facebook ?? '', nombreEnvase: f?.nombreEnvase ?? '' })
  const [ocupado, empezar] = useTransition()
  useEffect(() => { setValores({ web: f?.web ?? '', instagram: f?.instagram ?? '', facebook: f?.facebook ?? '', nombreEnvase: f?.nombreEnvase ?? '' }) }, [f?.web, f?.instagram, f?.facebook, f?.nombreEnvase])
  if (!f) return null
  if (f.estado === 'buscando') return <p className="texto-chico cualidades-marca"><Icono nombre="hourglass_top" tamano={16} /> Buscando la web y las redes de {m.nombre}…</p>
  const guardar = () => empezar(async () => { aplicar(await accionConfirmarFuentes(m.id, valores, ids.current ?? []), true); setEditando(false) })
  const enlaces = [f.web && { url: f.web, texto: dominio(f.web) ?? f.web, icono: 'web' }, f.instagram && { url: f.instagram, texto: `Instagram @${f.instagram.split('/').pop()}`, icono: 'photo_camera' }, f.facebook && { url: f.facebook, texto: 'Facebook', icono: 'facebook' }].filter(Boolean) as { url: string; texto: string; icono: string }[]
  return (
    <div className="cualidades-marca">
      <b>Fuentes oficiales de {m.nombre}{f.nombreEnvase ? ` (en el envase: ${f.nombreEnvase})` : ''}</b>
      {f.estado === 'error' && <span className="texto-chico aviso-texto">{f.error ?? 'No se pudieron buscar.'}</span>}
      {!editando && (enlaces.length ? (
        <span className="cualidades-enlaces">{enlaces.map((x) => <a key={x.url} className="enlace" href={x.url} target="_blank" rel="noopener noreferrer"><Icono nombre={x.icono} tamano={14} />{x.texto}</a>)}</span>
      ) : <span className="texto-chico">La IA no encontró web ni redes de la marca. Si las conocés, cargalas: la búsqueda empieza por ahí.</span>)}
      {!editando && !f.confirmadas && f.estado === 'listo' && enlaces.length > 0 && <span className="texto-chico">Las encontró la IA. ¿Son de la marca? Revisalas antes de confirmar.</span>}
      {!editando && f.confirmadas && <span className="texto-chico enlace-ok"><Icono nombre="check_circle" tamano={14} />Confirmadas: lo que salga de acá dice «de la web oficial».</span>}
      {editando && (
        <div className="cualidades-campos">
          <label className="campo"><span className="campo-rotulo">Web</span><input className="input" value={valores.web} placeholder="marca.com.ar" onChange={(e) => setValores({ ...valores, web: e.target.value })} /></label>
          <label className="campo"><span className="campo-rotulo">Instagram</span><input className="input" value={valores.instagram} placeholder="@cuenta" onChange={(e) => setValores({ ...valores, instagram: e.target.value })} /></label>
          <label className="campo"><span className="campo-rotulo">Facebook</span><input className="input" value={valores.facebook} placeholder="facebook.com/pagina" onChange={(e) => setValores({ ...valores, facebook: e.target.value })} /></label>
          <label className="campo"><span className="campo-rotulo">Nombre en el envase</span><input className="input" value={valores.nombreEnvase} placeholder="Si es distinto del ERP" maxLength={60} onChange={(e) => setValores({ ...valores, nombreEnvase: e.target.value })} /></label>
        </div>
      )}
      <div className="foto-acciones">
        {editando
          ? <><button type="button" className="btn btn-chico btn-pri" disabled={ocupado} onClick={guardar}><Icono nombre="check" tamano={16} />Guardar y confirmar</button><button type="button" className="btn btn-chico" onClick={() => setEditando(false)}>Cancelar</button></>
          : <>
            {!f.confirmadas && f.estado === 'listo' && enlaces.length > 0 && <button type="button" className="btn btn-chico btn-pri" disabled={ocupado} onClick={guardar}><Icono nombre="check" tamano={16} />Confirmar fuentes de la marca</button>}
            <button type="button" className="btn btn-chico" onClick={() => setEditando(true)}><Icono nombre="edit" tamano={16} />{enlaces.length ? 'Corregir' : 'Cargar'}</button>
          </>}
      </div>
    </div>
  )
}

const NIVEL_CLASE: Record<string, string> = { oficial: 'chip-ok', mano: 'chip-ok', erp: 'chip-erp', varios: 'chip', uno: 'chip-en_cola', ninguna: 'chip-en_cola' }

function Producto({ p, fuentes, ocupado, ia, buscar, elegir, sumar }: {
  p: ProductoCualidades
  fuentes: FuentesMarca | null
  ocupado: boolean
  ia: VistaCualidades['ia']
  buscar: () => void
  elegir: (pastillas: string[], uso: string | null) => void
  sumar: (texto: string, tipo: 'sello' | 'uso') => Promise<boolean>
}) {
  const c = p.cualidades
  const [escribiendo, setEscribiendo] = useState(false)
  const [texto, setTexto] = useState('')
  const [tipo, setTipo] = useState<'sello' | 'uso'>('sello')
  const sellos = (c?.items ?? []).filter((x) => x.tipo === 'sello')
  const usos = (c?.items ?? []).filter((x) => x.tipo === 'uso')
  const elegidas = new Set(p.pastillas.map(claveDe))
  const lleno = p.pastillas.length >= MAX_PASTILLAS
  const mini = p.foto ? imagenMini(p.foto, 44) : null
  const tocar = (s: Cualidad) => {
    const k = claveDe(s.texto)
    elegir(elegidas.has(k) ? p.pastillas.filter((x) => claveDe(x) !== k) : [...p.pastillas, s.texto].slice(0, MAX_PASTILLAS), p.uso)
  }
  const mandar = async () => { if (await sumar(texto, tipo)) { setTexto(''); setEscribiendo(false) } }

  return (
    <div className="item-placa cualidades-producto">
      <div className="cualidades-cabeza">
        {mini ? <span className="miniatura"><img src={mini.src} srcSet={mini.srcSet} alt="" width={44} height={44} /></span> : <span className="miniatura miniatura-vacia" />}
        <b>{p.nombre}</b>
        {p.pastillas.length > 0 && <span className="chip chip-ok">{p.pastillas.length} de {MAX_PASTILLAS}</span>}
      </div>
      {c?.estado === 'buscando' && <p className="texto-chico"><Icono nombre="hourglass_top" tamano={16} /> Buscando en internet y en el envase… (tarda alrededor de un minuto)</p>}
      {c?.estado === 'error' && <p className="texto-chico aviso-texto">{c.error ?? 'No se pudo buscar.'}</p>}
      {sellos.length > 0 && (
        <fieldset className="cualidades-lista" aria-label={`Sellos de ${p.nombre}`}>
          {sellos.map((s) => {
            const conf = confianzaDe(s, fuentes?.confirmadas ? fuentes : null)
            const marcada = elegidas.has(claveDe(s.texto))
            return (
              <div key={s.texto} className={`cualidad ${marcada ? 'cualidad-elegida' : ''}`}>
                <label>
                  <input type="checkbox" checked={marcada} disabled={!marcada && lleno} onChange={() => tocar(s)} />
                  <span className="cualidad-texto">{s.texto}</span>
                  <span className={`chip ${NIVEL_CLASE[conf.nivel]}`}>{conf.texto}</span>
                </label>
                <Fuentes c={s} />
              </div>
            )
          })}
        </fieldset>
      )}
      {usos.length > 0 && (
        <div className="cualidades-lista" role="radiogroup" aria-label={`Uso de ${p.nombre} en la línea chica`}>
          <span className="campo-rotulo">Uso en la línea chica</span>
          <div className="cualidad"><label><input type="radio" name={`uso-${p.id}`} checked={!p.uso} onChange={() => elegir(p.pastillas, null)} /><span className="cualidad-texto">La de siempre (marca y medida)</span></label></div>
          {usos.map((u) => {
            const conf = confianzaDe(u, fuentes?.confirmadas ? fuentes : null)
            return (
              <div key={u.texto} className="cualidad">
                <label>
                  <input type="radio" name={`uso-${p.id}`} checked={!!p.uso && claveDe(p.uso) === claveDe(u.texto)} onChange={() => elegir(p.pastillas, u.texto)} />
                  <span className="cualidad-texto">{u.texto}</span>
                  <span className={`chip ${NIVEL_CLASE[conf.nivel]}`}>{conf.texto}</span>
                </label>
                <Fuentes c={u} />
              </div>
            )
          })}
        </div>
      )}
      {c?.estado === 'listo' && !sellos.length && !usos.length && <p className="texto-chico">No encontró nada confiable de este producto. Podés escribir una a mano (mirá el envase).</p>}
      {(c?.descartadas ?? 0) > 0 && <p className="texto-chico">Encontró {c!.descartadas} {c!.descartadas === 1 ? 'promesa' : 'promesas'} de salud que no se muestran: no se pueden decir en las piezas.</p>}
      {escribiendo && (
        <div className="cualidades-mano">
          <div className="segmentado" role="radiogroup" aria-label="Tipo">
            {(['sello', 'uso'] as const).map((t) => <button key={t} type="button" role="radio" aria-checked={tipo === t} className={tipo === t ? 'segmentado-activo' : ''} onClick={() => setTipo(t)}>{t === 'sello' ? 'Sello' : 'Uso'}</button>)}
          </div>
          <input className="input" value={texto} maxLength={tipo === 'sello' ? MAX_SELLO : MAX_USO} placeholder={tipo === 'sello' ? 'Sin TACC' : 'Ideal para el desayuno'} aria-label="Texto de la cualidad" onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void mandar() }} />
          <button type="button" className="btn btn-chico btn-pri" disabled={ocupado || !texto.trim()} onClick={() => void mandar()}><Icono nombre="add" tamano={16} />Sumar</button>
          <button type="button" className="btn btn-chico" onClick={() => setEscribiendo(false)}>Cancelar</button>
        </div>
      )}
      <div className="foto-acciones">
        {c?.buscadoEn && c.estado !== 'buscando' && <button type="button" className="btn btn-chico" disabled={ocupado || !ia.disponible} onClick={buscar}><Icono nombre="refresh" tamano={16} />Buscar de nuevo · {ia.costo}</button>}
        {c?.estado === 'error' && !c.buscadoEn && <button type="button" className="btn btn-chico" disabled={ocupado || !ia.disponible} onClick={buscar}><Icono nombre="refresh" tamano={16} />Probar de nuevo</button>}
        {!escribiendo && <button type="button" className="btn btn-chico" onClick={() => setEscribiendo(true)}><Icono nombre="add" tamano={16} />Escribir una a mano</button>}
      </div>
    </div>
  )
}

function Fuentes({ c }: { c: Cualidad }) {
  if (!c.fuentes.length) return null
  return (
    <details className="cualidad-fuentes">
      <summary>{c.fuentes.length === 1 ? 'Fuente' : `${c.fuentes.length} fuentes`}</summary>
      <ul>{c.fuentes.map((f) => <li key={f.url}><a className="enlace" href={f.url} target="_blank" rel="noopener noreferrer">{f.titulo}</a> <span className="texto-chico">{dominio(f.url)}</span></li>)}</ul>
    </details>
  )
}
