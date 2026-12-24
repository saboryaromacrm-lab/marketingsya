'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { Icono } from '@/components/Icono'
import { imagenMini } from '@/lib/miniaturas'
import {
  claveDe, confianzaDe, dominio, efectivas, marcaEligio, MAX_PASTILLAS, MAX_SELLO, MAX_USO, unirCualidades,
  type Cualidad, type FuentesMarca,
} from '@/lib/cualidades/reglas'
import {
  accionBuscarMarca, accionBuscarProducto, accionComoLaMarca, accionConfirmarFuentes, accionElegirCualidades, accionElegirMarca,
  accionSumarCualidad, accionSumarCualidadMarca, accionVerCualidades,
  type MarcaCualidades, type ProductoCualidades, type VistaCualidades,
} from './acciones'

type Aplicar = (r: VistaCualidades | { error: string }, recargar?: boolean) => void
type Sumar = (texto: string, tipo: 'sello' | 'uso') => Promise<boolean>

/**
 * «Cualidades» en los editores de carrusel y promo (22/12/2026). Desde el 24/12/2026 se busca **por marca**: la IA busca una
 * vez lo que comparte toda la línea (en la web y las redes de la marca y en hasta 3 envases) y lo que Lucas elige en la marca
 * (hasta 3 pastillas y el uso de la línea chica) lo llevan todos sus productos. Un producto en especial se puede buscar solo
 * y cambiar («Cambiado en este producto»); los de granel, sin marca, se buscan producto por producto.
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

  // Mientras busca, se mira cada 2 s
  useEffect(() => {
    if (!v.buscando) return
    const t = setInterval(() => void accionVerCualidades(ids.current).then(setV), 2000)
    return () => clearInterval(t)
  }, [v.buscando])

  const aplicar: Aplicar = (r, recargar = false) => {
    if ('error' in r) return setError(r.error)
    setError(null)
    setV(r)
    if (recargar) alCambiar()
  }
  const correr = (f: () => Promise<VistaCualidades | { error: string }>, recargar = false) => empezar(async () => aplicar(await f(), recargar))
  const sumarCon = (f: (texto: string, tipo: 'sello' | 'uso') => Promise<VistaCualidades | { error: string }>): Sumar =>
    (texto, tipo) => new Promise<boolean>((listo) => empezar(async () => { const r = await f(texto, tipo); aplicar(r); listo(!('error' in r)) }))

  const elegirProducto = (p: ProductoCualidades, pastillas: string[], uso: string | null) => {
    // Se ve al instante; el servidor confirma
    setV((x) => ({ ...x, productos: x.productos.map((y) => (y.id === p.id ? { ...y, pastillas, uso, propias: true } : y)) }))
    correr(() => accionElegirCualidades(p.id, pastillas, uso, ids.current), true)
  }
  const elegirMarca = (m: MarcaCualidades, pastillas: string[], uso: string | null) => {
    setV((x) => ({ ...x, marcas: x.marcas.map((y) => (y.id === m.id ? { ...y, pastillas, uso } : y)) }))
    correr(() => accionElegirMarca(m.id, pastillas, uso, ids.current), true)
  }

  const sinMarca = v.productos.filter((p) => p.marcaId == null || !v.marcas.some((m) => m.id === p.marcaId))
  const producto = (p: ProductoCualidades, m: MarcaCualidades | null) => (
    <Producto key={p.id} p={p} m={m} ocupado={ocupado} ia={v.ia}
      buscar={(deNuevo) => correr(() => accionBuscarProducto(p.id, ids.current, deNuevo))}
      elegir={(pas, uso) => elegirProducto(p, pas, uso)}
      comoLaMarca={() => correr(() => accionComoLaMarca(p.id, ids.current), true)}
      sumar={sumarCon((texto, tipo) => accionSumarCualidad(p.id, texto, tipo, ids.current))} />
  )

  return (
    <div className="tarjeta panel-cualidades">
      <span className="rotulo-columna"><Icono nombre="travel_explore" tamano={16} /> Cualidades</span>
      <span className="texto-chico">
        La IA busca en internet (primero en la web y las redes de la marca) y lee los envases. Lo que elijas en la marca lo llevan todos
        sus productos; en cada uno lo podés cambiar. Van hasta {MAX_PASTILLAS} pastillas cerca del nombre y el uso reemplaza la línea chica.
      </span>
      {!v.ia.disponible && v.ia.motivo && <p className="texto-chico aviso-texto">{v.ia.motivo}</p>}
      {error && <p className="texto-chico aviso-texto" role="alert">{error}</p>}
      {v.marcas.map((m) => (
        <div key={m.id} className="cualidades-grupo">
          <Marca m={m} ids={ids} ocupado={ocupado} ia={v.ia} aplicar={aplicar}
            buscar={(deNuevo) => correr(() => accionBuscarMarca(m.id, ids.current, deNuevo))}
            elegir={(pas, uso) => elegirMarca(m, pas, uso)}
            sumar={sumarCon((texto, tipo) => accionSumarCualidadMarca(m.id, texto, tipo, ids.current))} />
          {v.productos.filter((p) => p.marcaId === m.id).map((p) => producto(p, m))}
        </div>
      ))}
      {sinMarca.length > 0 && v.marcas.length > 0 && <span className="campo-rotulo">Sin marca (se buscan de a uno)</span>}
      {sinMarca.map((p) => producto(p, null))}
    </div>
  )
}

/** La tarjeta de la marca: buscar lo de toda la línea, sus fuentes y lo elegido para todos sus productos. */
function Marca({ m, ids, ocupado, ia, aplicar, buscar, elegir, sumar }: {
  m: MarcaCualidades
  ids: React.RefObject<number[]>
  ocupado: boolean
  ia: VistaCualidades['ia']
  aplicar: Aplicar
  buscar: (deNuevo: boolean) => void
  elegir: (pastillas: string[], uso: string | null) => void
  sumar: Sumar
}) {
  const c = m.cualidades
  const buscando = c?.estado === 'buscando'
  const buscada = !!c?.buscadoEn
  const items = c?.items ?? []
  const fuentes = m.fuentes?.confirmadas ? m.fuentes : null
  return (
    <section className="cualidades-de-marca" aria-label={`Cualidades de ${m.nombre}`}>
      <div className="cualidades-titulo">
        <Icono nombre="storefront" tamano={18} />
        <b>{m.nombre}</b>
        <span className="texto-chico">· {buscada || items.length ? 'para todos sus productos' : `${m.enPieza} ${m.enPieza === 1 ? 'producto' : 'productos'} en esta pieza`}</span>
      </div>
      {!buscada && !buscando && (
        <div className="cualidades-buscar">
          <button type="button" className="btn btn-pri" disabled={ocupado || !ia.disponible} onClick={() => buscar(c?.estado === 'error')}>
            <Icono nombre="travel_explore" tamano={18} />{c?.estado === 'error' ? 'Probar de nuevo' : `Buscar cualidades de ${m.nombre}`}
          </button>
          <span className="texto-chico">{m.costo} una sola vez</span>
        </div>
      )}
      {!buscada && !buscando && c?.estado !== 'error' && (
        <span className="texto-chico">Busca lo que comparte toda la línea (sellos y usos). Si querés algo de un producto en especial, abajo podés buscarlo solo.</span>
      )}
      {buscando && <p className="texto-chico"><Icono nombre="hourglass_top" tamano={16} /> Buscando lo que comparte toda la línea de {m.nombre}… (tarda alrededor de un minuto)</p>}
      {c?.estado === 'error' && <p className="texto-chico aviso-texto">{c.error ?? 'No se pudo buscar.'}</p>}
      <FuentesDeMarca m={m} ids={ids} aplicar={aplicar} />
      <Lista nombre={m.nombre} grupo={`marca-${m.id}`} items={items} pastillas={m.pastillas} uso={m.uso} fuentes={fuentes} elegir={elegir}
        rotuloSellos={`Pastillas de la marca (hasta ${MAX_PASTILLAS})`} />
      {buscada && !buscando && !items.length && <p className="texto-chico">No encontró nada que valga para toda la línea. Podés escribir una a mano (mirá los envases) o buscar un producto en especial.</p>}
      {(c?.descartadas ?? 0) > 0 && <p className="texto-chico">Encontró {c!.descartadas} {c!.descartadas === 1 ? 'promesa' : 'promesas'} de salud que no se muestran: no se pueden decir en las piezas.</p>}
      {items.length > 0 && (
        <p className="texto-chico cualidades-nota">
          Lo llevan {m.total === 1 ? 'el producto' : `los ${m.total} productos`} de {m.nombre}, en esta pieza y en las que armes después
          (menos los que cambies en un producto). Lo ya exportado no cambia.
        </p>
      )}
      <AMano ocupado={ocupado} sumar={sumar}>
        {buscada && !buscando && <button type="button" className="btn btn-chico" disabled={ocupado || !ia.disponible} onClick={() => buscar(true)}><Icono nombre="refresh" tamano={16} />Buscar de nuevo · {m.costo}</button>}
      </AMano>
    </section>
  )
}

function FuentesDeMarca({ m, ids, aplicar }: { m: MarcaCualidades; ids: React.RefObject<number[]>; aplicar: Aplicar }) {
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

/** Sellos (casillas, hasta 3) y usos (uno, o la línea de siempre), con de dónde salió cada uno. */
function Lista({ nombre, grupo, items, pastillas, uso, fuentes, elegir, deMarca, rotuloSellos }: {
  nombre: string
  grupo: string
  items: Cualidad[]
  pastillas: string[]
  uso: string | null
  fuentes: FuentesMarca | null
  elegir: (pastillas: string[], uso: string | null) => void
  deMarca?: Set<string> // claves de lo que viene solo de la marca (chip «de la marca»)
  rotuloSellos?: string
}) {
  const sellos = items.filter((x) => x.tipo === 'sello')
  const usos = items.filter((x) => x.tipo === 'uso')
  const elegidas = new Set(pastillas.map(claveDe))
  const lleno = pastillas.length >= MAX_PASTILLAS
  const tocar = (s: Cualidad) => {
    const k = claveDe(s.texto)
    elegir(elegidas.has(k) ? pastillas.filter((x) => claveDe(x) !== k) : [...pastillas, s.texto].slice(0, MAX_PASTILLAS), uso)
  }
  const chips = (c: Cualidad) => {
    const conf = confianzaDe(c, fuentes)
    return <>
      {deMarca?.has(`${c.tipo}:${claveDe(c.texto)}`) && <span className="chip chip-erp">de la marca</span>}
      <span className={`chip ${NIVEL_CLASE[conf.nivel]}`}>{conf.texto}</span>
    </>
  }
  return <>
    {sellos.length > 0 && (
      <fieldset className="cualidades-lista" aria-label={`Sellos de ${nombre}`}>
        {rotuloSellos && <span className="campo-rotulo">{rotuloSellos}</span>}
        {sellos.map((s) => {
          const marcada = elegidas.has(claveDe(s.texto))
          return (
            <div key={s.texto} className={`cualidad ${marcada ? 'cualidad-elegida' : ''}`}>
              <label>
                <input type="checkbox" checked={marcada} disabled={!marcada && lleno} onChange={() => tocar(s)} />
                <span className="cualidad-texto">{s.texto}</span>
                {chips(s)}
              </label>
              <Fuentes c={s} />
            </div>
          )
        })}
      </fieldset>
    )}
    {usos.length > 0 && (
      <div className="cualidades-lista" role="radiogroup" aria-label={`Uso de ${nombre} en la línea chica`}>
        <span className="campo-rotulo">Uso en la línea chica</span>
        <div className="cualidad"><label><input type="radio" name={`uso-${grupo}`} checked={!uso} onChange={() => elegir(pastillas, null)} /><span className="cualidad-texto">La de siempre (marca y medida)</span></label></div>
        {usos.map((u) => (
          <div key={u.texto} className="cualidad">
            <label>
              <input type="radio" name={`uso-${grupo}`} checked={!!uso && claveDe(uso) === claveDe(u.texto)} onChange={() => elegir(pastillas, u.texto)} />
              <span className="cualidad-texto">{u.texto}</span>
              {chips(u)}
            </label>
            <Fuentes c={u} />
          </div>
        ))}
      </div>
    )}
  </>
}

/** «Escribir una a mano» (sello o uso) y los botones que van al lado. */
function AMano({ ocupado, sumar, children }: { ocupado: boolean; sumar: Sumar; children?: React.ReactNode }) {
  const [escribiendo, setEscribiendo] = useState(false)
  const [texto, setTexto] = useState('')
  const [tipo, setTipo] = useState<'sello' | 'uso'>('sello')
  const mandar = async () => { if (await sumar(texto, tipo)) { setTexto(''); setEscribiendo(false) } }
  return <>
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
      {children}
      {!escribiendo && <button type="button" className="btn btn-chico" onClick={() => setEscribiendo(true)}><Icono nombre="add" tamano={16} />Escribir una a mano</button>}
    </div>
  </>
}

/**
 * Un producto: «Como la marca» (lleva lo elegido en su marca) o «Cambiado en este producto» (lo suyo, que puede mezclar lo
 * de la marca, lo del ERP y lo de su envase). Los de granel (sin marca) se buscan y se eligen acá.
 */
function Producto({ p, m, ocupado, ia, buscar, elegir, comoLaMarca, sumar }: {
  p: ProductoCualidades
  m: MarcaCualidades | null
  ocupado: boolean
  ia: VistaCualidades['ia']
  buscar: (deNuevo: boolean) => void
  elegir: (pastillas: string[], uso: string | null) => void
  comoLaMarca: () => void
  sumar: Sumar
}) {
  const c = p.cualidades
  const [abierto, setAbierto] = useState(false)
  const ef = efectivas(p, m)
  const comoMarca = ef.comoMarca
  const buscando = c?.estado === 'buscando'
  const buscada = !!c?.buscadoEn
  const propios = unirCualidades(c?.items ?? [], p.erp)
  const encontradas = c?.items.filter((x) => !x.erp) ?? []
  const deLaMarca = m?.cualidades?.items ?? []
  const clavesPropias = new Set(propios.map((x) => `${x.tipo}:${claveDe(x.texto)}`))
  const items = m ? unirCualidades(propios, deLaMarca) : propios
  const soloMarca = new Set(items.map((x) => `${x.tipo}:${claveDe(x.texto)}`).filter((k) => !clavesPropias.has(k)))
  const fuentes = m?.fuentes?.confirmadas ? m.fuentes : null
  const mini = p.foto ? imagenMini(p.foto, 44) : null
  // Con marca y sin cambios se ve resumido, salvo que se abra para cambiarlo o se esté buscando este producto
  const resumido = comoMarca && !abierto && !buscando
  const costo = `${m ? 'Buscar solo este producto' : 'Buscar cualidades de este producto'} · ${ia.costo}`

  return (
    <div className="item-placa cualidades-producto">
      <div className="cualidades-cabeza">
        {mini ? <span className="miniatura"><img src={mini.src} srcSet={mini.srcSet} alt="" width={44} height={44} /></span> : <span className="miniatura miniatura-vacia" />}
        <b>{p.nombre}</b>
        {comoMarca && <span className="chip chip-ok">Como la marca</span>}
        {m && !comoMarca && <span className="chip chip-en_cola">Cambiado en este producto</span>}
        {!m && ef.pastillas.length > 0 && <span className="chip chip-ok">{ef.pastillas.length} de {MAX_PASTILLAS}</span>}
      </div>
      {resumido && (
        marcaEligio(m)
          ? <div className="como-marca">{ef.pastillas.map((t) => <span key={t} className="pastilla-marca">{t}</span>)}{ef.uso && <span className="texto-chico">{ef.pastillas.length ? '· ' : 'Uso: '}{ef.uso}</span>}</div>
          : <p className="texto-chico">Lleva lo que elijas en {m!.nombre}{m!.cualidades?.items.length ? '' : ' (buscá la marca arriba)'}.</p>
      )}
      {resumido && encontradas.length > 0 && <p className="texto-chico">Tiene {encontradas.length} {encontradas.length === 1 ? 'cualidad propia encontrada' : 'cualidades propias encontradas'}: tocá «Cambiar en este producto» para verlas.</p>}
      {buscando && <p className="texto-chico"><Icono nombre="hourglass_top" tamano={16} /> Buscando este producto en internet y en su envase… (tarda alrededor de un minuto)</p>}
      {c?.estado === 'error' && <p className="texto-chico aviso-texto">{c.error ?? 'No se pudo buscar.'}</p>}
      {!resumido && <>
        {comoMarca && <p className="texto-chico">Marcá lo que va en este producto: desde que cambies algo, deja de seguir a la marca.</p>}
        <Lista nombre={p.nombre} grupo={`p-${p.id}`} items={items} pastillas={ef.pastillas} uso={ef.uso} fuentes={fuentes} elegir={elegir} deMarca={m ? soloMarca : undefined} />
        {c?.estado === 'listo' && buscada && !encontradas.length && <p className="texto-chico">No encontró nada de este producto en especial.{m ? '' : ' Podés escribir una a mano (mirá el envase).'}</p>}
        {!items.length && !buscando && !buscada && c?.estado !== 'error' && <p className="texto-chico">{m ? `Buscá ${m.nombre} arriba o este producto solo.` : 'Buscalo o escribí una a mano.'}</p>}
        {(c?.descartadas ?? 0) > 0 && <p className="texto-chico">Encontró {c!.descartadas} {c!.descartadas === 1 ? 'promesa' : 'promesas'} de salud que no se muestran: no se pueden decir en las piezas.</p>}
      </>}
      {resumido
        ? <div className="foto-acciones">
          <button type="button" className="btn btn-chico" onClick={() => setAbierto(true)}><Icono nombre="edit" tamano={16} />Cambiar en este producto</button>
          {!buscada && <button type="button" className="btn btn-chico" disabled={ocupado || !ia.disponible} onClick={() => { setAbierto(true); buscar(c?.estado === 'error') }}><Icono nombre="travel_explore" tamano={16} />{costo}</button>}
        </div>
        : <AMano ocupado={ocupado} sumar={sumar}>
          {m && !comoMarca && <button type="button" className="btn btn-chico" disabled={ocupado} onClick={() => { setAbierto(false); comoLaMarca() }}><Icono nombre="replay" tamano={16} />Volver a lo de la marca</button>}
          {comoMarca && <button type="button" className="btn btn-chico" onClick={() => setAbierto(false)}><Icono nombre="check" tamano={16} />Dejar como la marca</button>}
          {!buscando && (buscada
            ? <button type="button" className="btn btn-chico" disabled={ocupado || !ia.disponible} onClick={() => buscar(true)}><Icono nombre="refresh" tamano={16} />Buscar de nuevo · {ia.costo}</button>
            : <button type="button" className="btn btn-chico" disabled={ocupado || !ia.disponible} onClick={() => buscar(c?.estado === 'error')}><Icono nombre="travel_explore" tamano={16} />{c?.estado === 'error' ? 'Probar de nuevo' : costo}</button>)}
        </AMano>}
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
