'use client'

import { useState, useTransition } from 'react'
import { Icono } from '@/components/Icono'
import { NOMBRE_DESTINO, type DestinoEnlace } from '@/lib/enlaces/reglas'
import { accionDestinoEnlace, accionReintentarEnlace, type VistaEnlace } from './acciones'

/**
 * «Link de la pieza» en los editores de carrusel y promo (05/12/2026): a dónde lleva el link que sale en el QR,
 * en las placas, en las historias y en el texto del posteo. Las piezas armadas con ofertas del ERP llevan a esas
 * ofertas; se puede cambiar a toda la tienda o a un producto. El link medible lo da el ERP.
 */
export function CuadroEnlace({ tipo, id, inicial, productoIds, antes, alCambiar }: {
  tipo: 'carrusel' | 'promo'
  id: number
  inicial: VistaEnlace
  productoIds: number[]
  antes: () => Promise<void> // guardar lo pendiente del editor (así el texto del posteo no se pisa)
  alCambiar: (v: VistaEnlace) => void
}) {
  const [v, setV] = useState(inicial)
  const [ocupado, empezar] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [copiado, setCopiado] = useState(false)
  const destino: DestinoEnlace = v.enlace?.destino ?? 'tienda'
  const [producto, setProducto] = useState<number | null>(v.enlace?.productoId ?? v.productos[0]?.id ?? null)
  const conOfertas = (v.enlace?.ofertas.length ?? 0) > 0

  const aplicar = (r: VistaEnlace | { error: string }) => {
    if ('error' in r) return setError(r.error)
    setV(r)
    alCambiar(r)
  }
  const elegir = (d: DestinoEnlace, prod = producto) => empezar(async () => {
    setError(null)
    await antes()
    aplicar(await accionDestinoEnlace(tipo, id, d, d === 'producto' ? prod : null, productoIds))
  })
  const reintentar = () => empezar(async () => {
    setError(null)
    await antes()
    aplicar(await accionReintentarEnlace(tipo, id, productoIds))
  })
  const copiar = () => {
    if (!v.texto) return
    void navigator.clipboard?.writeText(`https://${v.texto}`)
    setCopiado(true)
    setTimeout(() => setCopiado(false), 1500)
  }
  const opciones = [...(conOfertas ? ['oferta'] : []), ...(v.enlace?.marcaId ? ['marca'] : []), 'tienda', 'producto'] as DestinoEnlace[]

  return (
    <div className="tarjeta panel-enlace">
      <span className="rotulo-columna"><Icono nombre="local_offer" tamano={16} /> Link de la pieza</span>
      <span className="texto-chico">¿A dónde lleva el QR, el link de las placas y el del texto del posteo?</span>
      <div className="segmentado" role="radiogroup" aria-label="A dónde lleva el link">
        {opciones.map((d) => (
          <button key={d} type="button" role="radio" aria-checked={destino === d} className={destino === d ? 'segmentado-activo' : ''} disabled={ocupado || (d === 'producto' && !v.productos.length)} onClick={() => elegir(d)}>
            {NOMBRE_DESTINO[d]}
          </button>
        ))}
      </div>
      {destino === 'producto' && v.productos.length > 0 && (
        <select className="input" value={producto ?? ''} disabled={ocupado} aria-label="Producto al que lleva" onChange={(e) => { const p = Number(e.target.value); setProducto(p); elegir('producto', p) }}>
          {v.productos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
        </select>
      )}
      {v.texto ? (
        <div className="enlace-pieza">
          <code>{v.texto}</code>
          <button type="button" className="btn btn-chico" onClick={copiar}><Icono nombre={copiado ? 'check' : 'content_copy'} tamano={16} />{copiado ? 'Copiado' : 'Copiar link'}</button>
          <a className="btn btn-chico" href={`https://${v.texto}`} target="_blank" rel="noopener noreferrer"><Icono nombre="open_in_new" tamano={16} />Abrir</a>
        </div>
      ) : (
        <p className="texto-chico">Sin link propio: el QR y las placas llevan a la tienda, como siempre.</p>
      )}
      {destino === 'marca' && <p className="texto-chico">Lleva a la tienda con todos los productos de la marca (la página de la marca en la tienda online).</p>}
      {destino === 'oferta' && v.ofertas.length > 0 && (
        <p className="texto-chico">
          Lleva a la tienda con solo {v.ofertas.length === 1 ? 'la oferta' : 'las ofertas'} de esta pieza:{' '}
          {v.ofertas.map((o, i) => <span key={o.id}>{i > 0 ? ', ' : ''}<b>{o.cartel ? `${o.cartel} · ` : ''}{o.nombre}</b>{o.vigente ? '' : ' (ya no está vigente)'}</span>)}.
          {v.ofertas.every((o) => !o.vigente) && ' Si ya terminaron, la tienda avisa y muestra las ofertas que siguen.'}
        </p>
      )}
      {v.texto && (v.medible
        ? <p className="texto-chico enlace-ok"><Icono nombre="check_circle" tamano={16} /> Link medible del ERP: las visitas, carritos y pedidos se ven en ERP › Web › Links medibles.</p>
        : v.enlace?.error && (
          <p className="texto-chico enlace-aviso"><Icono nombre="warning" tamano={16} /> {v.enlace.error}{' '}
            <button type="button" className="enlace" disabled={ocupado} onClick={reintentar}>Reintentar</button>
          </p>
        ))}
      {error && <p className="texto-chico enlace-aviso" role="alert">{error}</p>}
      {ocupado && <p className="texto-chico">Armando el link…</p>}
    </div>
  )
}
