'use client'

import { useEffect, useState, useTransition } from 'react'
import Link from 'next/link'
import { Icono } from '@/components/Icono'
import type { DisponibilidadIA } from '@/lib/ia/disponibilidad'
import { crearDesdeAsistente, elegirConIA, sacarElegido, type MarcaCatalogo as Marca, type TipoNueva } from './acciones'
import { MarcaCatalogo } from './MarcaCatalogo'
import { CATALOGO } from '@/lib/carruseles/catalogo'
import { ListaProductos } from './ListaProductos'
import type { ListaPiezas, OpcionesListaPiezas } from '@/lib/catalogo/lista-piezas'
import { TOPE_POR_TIPO, type FiltrosLista } from '@/lib/catalogo/lista-piezas-reglas'
import { imagenMini } from '@/lib/miniaturas'

type Props = {
  elegidos: { id: number; nombre: string; foto: string | null }[]
  formatos: { carrusel: boolean; historia: boolean; reel: boolean; historiaVideo: boolean; videoFeed: boolean }
  fecha: string | null
  ia: DisponibilidadIA
  tipoInicial: TipoNueva
  /** Tipos cuyo diseño de entrada no lleva videos (como «Ahorrá y festejá»). */
  sinVideo: string[]
  /** Catálogo de marca: las marcas con productos para piezas y la elegida (desde el Catálogo, «Armar catálogo»). */
  marcas: Marca[]
  marcaInicial: number | null
  /** Venir del Catálogo con «Armar catálogo»: se tildan solos los productos de la marca. */
  armarMarca: boolean
  listaProductos: { filtros: FiltrosLista; inicial: ListaPiezas; opciones: OpcionesListaPiezas; listaNombre: string; aviso: string | null; ofertasError: string | null }
}

// Hojas («Destacados») y Lanzamiento van primero: son los estilos principales (pedido de Lucas, 04/12/2026)
const TIPOS: { clave: TipoNueva; nombre: string; icono: string; detalle: string; principal?: boolean }[] = [
  { clave: 'hojas', nombre: 'Destacados', icono: 'format_size', detalle: 'Varios productos con letra grande y hojas. Precio opcional. Sin videos.', principal: true },
  { clave: 'lanzamiento', nombre: 'Lanzamiento', icono: 'eco', detalle: 'Productos nuevos o destacados. Papel y ramita, sin precio.', principal: true },
  { clave: 'destacado', nombre: 'Producto destacado', icono: 'star', detalle: 'Una sola imagen de un producto, grande, con su precio u oferta. Estilo Hojas.' },
  { clave: 'nutriofertas', nombre: 'NutriOfertas', icono: 'local_offer', detalle: 'Productos con precio rebajado. Como Hojas, en durazno.' },
  { clave: 'receta', nombre: 'Receta', icono: 'restaurant', detalle: 'Ingredientes del catálogo y pasos. Como Lanzamiento, sin precio.' },
  { clave: 'promo', nombre: 'Promo (flyer)', icono: 'sell', detalle: 'Lista de precios con %, cantidades y vigencia.' },
  { clave: 'fecha', nombre: 'Fecha especial', icono: 'celebration', detalle: 'Para la próxima fecha especial de Argentina.' },
  { clave: 'catalogo', nombre: 'Catálogo de marca', icono: 'storefront', detalle: 'Todos los productos de una marca, por categoría, sin precio. Imagen o carrusel.' },
]

type Formato = { clave: string; nombre: string; detalle: string; icono: string; ancho: number }
const FORMATOS_CARRUSEL: Formato[] = [
  { clave: 'carrusel', nombre: 'Carrusel', detalle: 'Feed · imágenes 1080×1350', icono: 'view_carousel', ancho: 64 },
  { clave: 'historia', nombre: 'Historia', detalle: 'Imagen 1080×1920', icono: 'image', ancho: 45 },
  { clave: 'reel', nombre: 'Reel', detalle: 'Video animado 9:16', icono: 'movie', ancho: 45 },
  { clave: 'historiaVideo', nombre: 'Historia en video', detalle: 'Animada 9:16 · 8 s', icono: 'slow_motion_video', ancho: 45 },
  { clave: 'videoFeed', nombre: 'Video de feed', detalle: 'Animado 4:5', icono: 'smart_display', ancho: 64 },
]
const VIDEOS = ['reel', 'historiaVideo', 'videoFeed']
// Con muchos elegidos (el catálogo de marca llega a 48) se muestran los primeros y «y N más»
const CHIPS = 16
// Tipos que se pueden hacer de una sola imagen (Producto destacado lo es siempre; Receta y Promo no)
const CON_UNA: TipoNueva[] = ['hojas', 'lanzamiento', 'nutriofertas', 'fecha']
const FORMATOS_PROMO: Formato[] = [
  { clave: 'historia', nombre: 'Historia', detalle: 'Flyer 1080×1920', icono: 'image', ancho: 45 },
  { clave: 'feed', nombre: 'Feed', detalle: 'Flyer 1080×1350', icono: 'view_carousel', ancho: 64 },
  { clave: 'uno', nombre: 'Uno por producto', detalle: '1080×1350 cada uno', icono: 'grid_view', ancho: 64 },
  { clave: 'reel', nombre: 'Reel', detalle: 'Video animado 9:16', icono: 'movie', ancho: 45 },
  { clave: 'historiaVideo', nombre: 'Historia en video', detalle: 'Animada 9:16 · 8 s', icono: 'slow_motion_video', ancho: 45 },
  { clave: 'videoFeed', nombre: 'Video de feed', detalle: 'Animado 4:5', icono: 'smart_display', ancho: 64 },
]

export function Asistente({ elegidos: elegidosIniciales, formatos, fecha, ia, tipoInicial, sinVideo, marcas, marcaInicial, armarMarca, listaProductos }: Props) {
  // Los elegidos se actualizan con lo que devuelven las acciones (sin recargar la página ni invalidar la app)
  const [elegidos, setElegidos] = useState(elegidosIniciales)
  useEffect(() => setElegidos(elegidosIniciales), [elegidosIniciales])
  const [tipo, setTipo] = useState<TipoNueva>(tipoInicial)
  const [fc, setFc] = useState<Record<string, boolean>>({ ...formatos })
  const [fp, setFp] = useState<Record<string, boolean>>({ historia: true, feed: true, uno: false, reel: formatos.reel, historiaVideo: formatos.historiaVideo, videoFeed: formatos.videoFeed })
  const [error, setError] = useState<string | null>(null)
  const [verTodos, setVerTodos] = useState(false)
  const [pendiente, empezar] = useTransition()
  const [pensando, empezarIA] = useTransition()
  const esPromo = tipo === 'promo'
  const esCatalogo = tipo === 'catalogo'
  // La marca del catálogo: al elegirla se tildan sus productos y la lista de abajo se filtra por ella
  const [marca, setMarca] = useState<number | null>(marcaInicial)
  // Una sola imagen: se prende sola con 1 producto elegido y se puede cambiar a mano (null = automático)
  const [unaManual, setUnaManual] = useState<boolean | null>(null)
  // En el catálogo de marca, hasta 6 productos entran en una imagen (y se pueden seguir sumando)
  const una = tipo === 'destacado' || (esCatalogo && (unaManual ?? elegidos.length <= CATALOGO.una)) || (CON_UNA.includes(tipo) && (unaManual ?? elegidos.length === 1))
  // Elegida a mano (o Producto destacado): un solo producto, y tocar otro lo cambia. En automático se pueden seguir sumando.
  const soloUno = tipo === 'destacado' || (CON_UNA.includes(tipo) && unaManual === true)
  // «Destacados» y «Producto destacado» (Hojas y letra grande) no llevan videos
  // También los tipos cuyo diseño de entrada no los lleva (como «Ahorrá y festejá»)
  // El catálogo de marca tampoco
  const sinVideos = una || tipo === 'hojas' || esCatalogo || sinVideo.includes(tipo)
  const lista = (esPromo ? FORMATOS_PROMO : FORMATOS_CARRUSEL).filter((f) => !sinVideos || !VIDEOS.includes(f.clave))
    // Con una sola imagen, el feed es una foto suelta (no un carrusel)
    .map((f) => (una && f.clave === 'carrusel' ? { ...f, nombre: 'Foto de feed', detalle: 'Una imagen 1080×1350', icono: 'image' } : f))
  const valores = esPromo ? fp : fc
  const setValor = (k: string, v: boolean) => (esPromo ? setFp((x) => ({ ...x, [k]: v })) : setFc((x) => ({ ...x, [k]: v })))
  const marcados = lista.filter((f) => valores[f.clave])
  const nombres = marcados.map((f) => f.nombre.toLowerCase())
  const textoCrear = nombres.length ? `Crear ${nombres.length > 1 ? `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}` : nombres[0]}` : 'Elegí al menos un formato'

  return (
    <>
      <Link prefetch={false} href="/creacion/videos" className="aviso aviso-verde asistente-video-propio">
        <Icono nombre="videocam" />
        <span><b>¿Filmaste un video?</b> Subilo en «Mis videos» y le ponemos la marca encima: apertura, franjas con precio y cierre con QR.</span>
        <Icono nombre="chevron_right" />
      </Link>
      <section className="tarjeta asistente-paso">
        <div className="paso-titulo"><span className="paso-num">1</span><h2 className="titulo-seccion">¿Qué querés comunicar?</h2></div>
        <div className="asistente-tipos" role="radiogroup" aria-label="Tipo de pieza">
          {TIPOS.map((t) => (
            <button key={t.clave} type="button" role="radio" aria-checked={tipo === t.clave} className={`asistente-tipo ${tipo === t.clave ? 'asistente-tipo-activo' : ''}`} onClick={() => setTipo(t.clave)}>
              <b><Icono nombre={t.icono} />{t.nombre}{t.principal ? <span className="chip chip-ok">PRINCIPAL</span> : null}</b>
              <small>{t.clave === 'fecha' && fecha ? `Próxima: ${fecha}.` : t.detalle}</small>
            </button>
          ))}
        </div>
      </section>

      {esCatalogo && (
        <section className="tarjeta asistente-paso">
          <div className="paso-titulo"><span className="paso-num"><Icono nombre="storefront" tamano={18} /></span><h2 className="titulo-seccion">¿Qué marca?</h2></div>
          <p className="texto-chico">Elegí la marca y tildamos todos sus productos con foto, ordenados por categoría. Abajo podés sacar o sumar. Solo entran los de esa marca.</p>
          <MarcaCatalogo marcas={marcas} elegida={marca} elegirAlEntrar={armarMarca} alElegir={(id, e) => { setMarca(id); setElegidos(e); setUnaManual(null) }} />
        </section>
      )}

      {(CON_UNA.includes(tipo) || esCatalogo) && (
        <section className="tarjeta asistente-paso">
          <div className="paso-titulo"><span className="paso-num"><Icono nombre="image" tamano={18} /></span><h2 className="titulo-seccion">¿Cuántas imágenes?</h2></div>
          <div className="segmentado" role="radiogroup" aria-label="Carrusel o una sola imagen">
            <button type="button" role="radio" aria-checked={!una} className={!una ? 'segmentado-activo' : ''} onClick={() => setUnaManual(false)}>Carrusel</button>
            <button type="button" role="radio" aria-checked={una} className={una ? 'segmentado-activo' : ''} onClick={() => setUnaManual(true)}>Una sola imagen</button>
          </div>
          {esCatalogo ? (
            <p className="texto-chico">{una ? `Hasta ${CATALOGO.una} productos en una imagen, con el logo arriba y el contacto abajo.` : 'Portada con el logo, una placa por categoría (hasta 6 productos cada una) y cierre con QR y WhatsApp.'}{unaManual == null ? ` Se elige sola: hasta ${CATALOGO.una} productos, una imagen; con más, carrusel.` : ''}{una && elegidos.length > CATALOGO.una ? ` Elegiste ${elegidos.length}: en la imagen entran los primeros ${CATALOGO.una}.` : ''}</p>
          ) : (
            <p className="texto-chico">{una ? 'Un solo producto en una imagen bien armada, sin portada ni cierre. Sin videos.' : 'Varias placas: portada, productos y cierre con QR.'}{unaManual == null ? ' Con un solo producto elegido se pasa sola a una imagen; si sumás otro, vuelve a carrusel.' : ''}</p>
          )}
        </section>
      )}

      <section className="tarjeta asistente-paso">
        <div className="paso-titulo"><span className="paso-num">2</span><h2 className="titulo-seccion">¿Dónde sale? Elegí uno o varios: se arman todos con el mismo contenido</h2></div>
        <div className="asistente-formatos">
          {lista.map((f) => (
            <label key={f.clave} className={`asistente-formato ${valores[f.clave] ? 'asistente-formato-activo' : ''}`}>
              <span className="asistente-caja" style={{ width: f.ancho }}><Icono nombre={f.icono} tamano={24} /></span>
              <b>{f.nombre}</b>
              <small>{f.detalle}</small>
              <input type="checkbox" checked={!!valores[f.clave]} onChange={(e) => setValor(f.clave, e.target.checked)} />
            </label>
          ))}
        </div>
      </section>

      <section className="tarjeta asistente-paso">
        <div className="paso-titulo"><span className="paso-num">3</span><h2 className="titulo-seccion">¿Qué productos?</h2></div>
        {elegidos.length ? (
          <div className="asistente-elegidos">
            {(verTodos ? elegidos : elegidos.slice(0, CHIPS)).map((e) => (
              <span key={e.id} className="chip chip-producto">
                {e.foto ? <img {...imagenMini(e.foto, 32)} alt="" /> : <Icono nombre="image_not_supported" tamano={16} />}
                {e.nombre}
                <button type="button" aria-label={`Sacar ${e.nombre}`} onClick={() => empezar(async () => setElegidos(await sacarElegido(e.id)))}><Icono nombre="close" tamano={14} /></button>
              </span>
            ))}
            {elegidos.length > CHIPS && <button type="button" className="enlace texto-chico" onClick={() => setVerTodos((x) => !x)}>{verTodos ? 'Ver menos' : `y ${elegidos.length - CHIPS} más`}</button>}
          </div>
        ) : (
          <p className="texto-suave">{esCatalogo ? 'Elegí la marca de arriba y se tildan solos sus productos.' : 'Todavía no elegiste productos. Marcalos en la lista de abajo, en el catálogo o pedile a la IA que elija.'}</p>
        )}
        <div className="fila-chips">
          <Link prefetch={false} className="btn btn-chico" href="/catalogo"><Icono nombre="inventory_2" tamano={16} />Elegir en el catálogo</Link>
          {!esCatalogo && <button type="button" className="btn btn-chico boton-ia" disabled={!ia.disponible || pensando} title={ia.motivo ?? ''} onClick={() => empezarIA(async () => {
            setError(null)
            const r = await elegirConIA(una ? 1 : tipo === 'hojas' ? 6 : 4)
            if ('error' in r) setError(r.error)
            else setElegidos(r.elegidos)
          })}>
            <Icono nombre={pensando ? 'sync' : 'auto_awesome'} tamano={16} className={pensando ? 'girando' : ''} />{pensando ? 'Pensando…' : 'Que la IA elija'}
            {!pensando && ia.disponible && <small className="costo-ia">{ia.costo}</small>}
          </button>}
          {una && !esCatalogo && elegidos.length > 1 && <span className="texto-chico">Es una sola imagen: se usa el primero ({elegidos[0].nombre}). Tocá otro en la lista para cambiarlo.</span>}
        </div>
        <ListaProductos
          tipo={tipo}
          filtrosIniciales={listaProductos.filtros}
          inicial={listaProductos.inicial}
          opciones={listaProductos.opciones}
          elegidosIds={elegidos.map((e) => e.id)}
          tope={soloUno ? 1 : TOPE_POR_TIPO[tipo]}
          una={soloUno}
          listaNombre={listaProductos.listaNombre}
          avisoInicial={listaProductos.aviso}
          ofertasError={listaProductos.ofertasError}
          marcaForzada={esCatalogo ? marca : undefined}
          alCambiar={setElegidos}
        />
        <button type="button" className="btn btn-pri boton-izquierda" disabled={pendiente || !marcados.length || (!elegidos.length && !esPromo)} onClick={() => empezar(async () => {
          setError(null)
          // Las ofertas de vencimiento pasan a la pieza solo si se estaban mostrando (la casilla queda en la dirección)
          const r = await crearDesdeAsistente(tipo, Object.fromEntries(Object.entries(valores).map(([k, v]) => [k, v && (!sinVideos || !VIDEOS.includes(k))])), new URLSearchParams(window.location.search).get('venc') === '1', una)
          if (r && 'error' in r) setError(r.error)
        })}><Icono nombre={pendiente ? 'sync' : 'arrow_forward'} className={pendiente ? 'girando' : ''} />{pendiente ? 'Creando…' : textoCrear}</button>
        {error && <span className="texto-error" role="alert">{error}</span>}
      </section>
    </>
  )
}
