'use client'

import { useCallback, useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Cabecera } from '@/components/Cabecera'
import { Icono } from '@/components/Icono'
import { AvisosDesbordes, avisosDe, Buscador, EstadoGuardado, Exportar, MiniPlaca, useRevisionEnVivo, VistaPlaca, type Exportacion, type PaginaRevisar } from '@/components/piezas/Editor'
import { BotonIA, ContextoIA, type DisponibilidadIA } from '@/components/piezas/IA'
import type { ContactoTexto } from '@/lib/carruseles/textos'
import { accionMejorarTexto, accionSugerirCampo } from '../../asesor/acciones'
import type { AnimacionPieza, EstiloCarrusel, FormatosCarrusel } from '@/lib/db/esquema'
import { CasillasFormatos, PanelVideo, type Tema } from '@/components/piezas/Formatos'
import { ElegirDiseno, formaElegida } from '../../creacion/disenos/ElegirDiseno'
import { TITULO_FIESTA } from '@/lib/disenos/reglas'
import type { DisenoDePieza } from '@/lib/disenos/datos'
import { FORMATOS_VIDEO, sinVideos, videosDe, type FormatoVideo } from '@/lib/video/tipos'
import { pesosPromo, precioPromo } from '@/lib/promos/calculo'
import { comienzoComun, etiquetaDeCategoria, fraseGrande, fraseSugerida, lineaChica, lineaTrio, nombreCorto, nombreEnPlaca, sinComienzo, textoIngrediente, textosGrupo, tituloTrio } from '@/lib/carruseles/textos'
import { posteoCarrusel } from '@/lib/carruseles/posteo'
import { cambiarUna, conDetalles, detallesDe, esUna, muestraPrecios, productosParaUna, productoUna, tieneOfertas, type DetalleProducto } from '@/lib/carruseles/tipos'
import { muestraPrecio, tituloUnaAuto } from '@/lib/carruseles/una'
import { precioDesdeBase } from '@/lib/carruseles/mecanica'
import { CATALOGO, entranEnCatalogo, MODELOS, nombreDeMarca, placasCatalogo, MAS, TITULO_MAS, SIN_CATEGORIA, type ModeloPortada } from '@/lib/carruseles/catalogo'
import { claveBase, datosIniciales, ESTILOS, idsDe, MAX, placasDe, POR_PLACA_FIESTA, repartoNutriDe, sinPortada, tandas, TITULO_NUTRI, type DatosCarrusel, type DatosCatalogo, type DatosHojas, type DatosLanzamiento, type DatosNutriofertas, type DatosRecetas, type Id, type PlacaHojas, type ProductoNutri } from '@/lib/carruseles/tipos'
import { buscarParaPromo } from '../../promos/acciones'
import { borrarCarrusel, duplicarCarrusel, exportarCarrusel, guardarCarrusel, infoProductosCarrusel, type InfoCarrusel } from '../acciones'
import { imagenMini } from '@/lib/miniaturas'
import { precioMecanica } from '@/lib/carruseles/mecanica'
import { CuadroEnlace } from '@/app/(panel)/creacion/enlace/CuadroEnlace'
import type { VistaEnlace } from '@/app/(panel)/creacion/enlace/acciones'

type Form = { titulo: string; estilo: EstiloCarrusel; listaId: number; datos: DatosCarrusel; textoPosteo: string | null; formatos: FormatosCarrusel; animacion: AnimacionPieza }
type PlacaVista = { numero: number; nombre: string; ruta: string }
type Info = Record<number, InfoCarrusel>
type Props = { id: number; inicial: Form; infoInicial: Info; placasIniciales: PlacaVista[]; listas: { id: number; nombre: string }[]; exportacionInicial: Exportacion; elegidos: number; contacto: ContactoTexto; enlace: VistaEnlace; hashtags: string[]; ia: DisponibilidadIA; musica: Tema[]; diseno: DisenoDePieza | null }
type Ruta = (string | number)[]

/** Copia con un cambio en la ruta indicada (sin tocar el original). */
function conCambio<T>(obj: T, ruta: Ruta, valor: unknown): T {
  if (!ruta.length) return valor as T
  const [k, ...resto] = ruta
  const copia = (Array.isArray(obj) ? [...obj] : { ...(obj as object) }) as Record<string | number, unknown>
  copia[k] = conCambio((obj as Record<string | number, unknown>)[k], resto, valor)
  return copia as T
}

// ---------------------------------------------------------------------------
// Revisión antes de exportar
// ---------------------------------------------------------------------------
function revisar(f: Form, info: Info, forma: string | null): { bloquean: string[]; avisos: string[] } {
  const bloquean: string[] = []
  const avisos: string[] = []
  const falta = (id: Id, donde: string) => {
    if (id == null) bloquean.push(`Elegí el producto de ${donde}.`)
    else if (info[id] && !info[id].foto) bloquean.push(`«${info[id].nombre}» (${donde}) no tiene foto: cambialo o subile una.`)
  }
  // Una sola imagen: solo cuenta su producto
  if (esUna(f.estilo, f.datos) && f.estilo !== 'catalogo') {
    const it = productoUna(f.estilo, f.datos)
    falta(it?.id ?? null, 'la imagen')
    if (it?.id != null && muestraPrecio(f.estilo, f.datos) && info[it.id] && !info[it.id].bases[it.presentacion ?? '']) avisos.push(`«${info[it.id].nombre}» no tiene precio en esta lista: sale «Consultá».`)
    if (!f.formatos.carrusel && !f.formatos.historia) bloquean.push('Elegí al menos un formato (foto de feed o historia).')
    return { bloquean, avisos }
  }
  if (f.estilo === 'catalogo') {
    const d = f.datos as DatosCatalogo
    d.productos.forEach((it, i) => falta(it.id, `el producto ${i + 1}`))
    const n = d.productos.filter((x) => x.id != null).length
    const entran = esUna(f.estilo, d) ? Math.min(n, CATALOGO.una) : entranEnCatalogo(d.productos)
    if (entran < n) avisos.push(`${n - entran} ${n - entran === 1 ? 'producto no entra' : 'productos no entran'} en las ${CATALOGO.placas} placas: sacá algunos de la categoría más grande.`)
    if (!f.formatos.carrusel && !f.formatos.historia) bloquean.push('Elegí al menos un formato (feed o historia).')
    return { bloquean, avisos }
  }
  if (f.estilo === 'lanzamiento') {
    const d = f.datos as DatosLanzamiento
    if (d.extremos?.portada !== false) d.portada.productos.forEach((id, i) => falta(id, `la portada (foto ${i + 1})`))
    if (d.placas.productos) {
      d.productos.items.forEach((it, i) => falta(it.id, `las placas de productos (foto ${i + 1})`))
    }
    if (d.placas.comoComprar) falta(d.comoComprar.foto, '«Cómo comprar»')
  } else if (f.estilo === 'nutriofertas') {
    const d = f.datos as DatosNutriofertas
    if (d.extremos?.portada !== false && !sinPortada(f.estilo, forma)) falta(d.portada.producto, 'la portada')
    d.productos.forEach((it, i) => {
      falta(it.id, `el producto ${i + 1}`)
      if (it.id != null && info[it.id] && !info[it.id].bases[it.presentacion ?? '']) avisos.push(`«${info[it.id].nombre}» no tiene precio en esta lista: sale «Consultá».`)
    })
  } else if (f.estilo === 'hojas') {
    const d = f.datos as DatosHojas
    d.placas.forEach((p, i) => p.productos.forEach((it, k) => {
      const n = i + (d.extremos?.portada === false ? 1 : 2)
      falta(it.id, p.tipo === 'trio' ? `la placa ${n} (producto ${k + 1})` : `la placa ${n}`)
      if (d.conPrecio && it.id != null && info[it.id] && !info[it.id].bases[it.presentacion ?? '']) avisos.push(`«${info[it.id].nombre}» no tiene precio en esta lista: sale «Consultá».`)
    }))
    if (!f.formatos.carrusel && !f.formatos.historia) bloquean.push('Elegí al menos un formato (carrusel o historia).')
  } else {
    const d = f.datos as DatosRecetas
    if (d.extremos?.portada !== false) falta(d.portada.producto, 'la portada')
    d.ingredientes.items.forEach((it, i) => {
      falta(it.id, `el ingrediente ${i + 1}`)
      if (!it.cantidad.trim()) avisos.push(`Falta la cantidad del ingrediente ${i + 1} («½ taza», «1 cucharada»…).`)
    })
    falta(d.preparacion.foto, '«Preparación»')
    d.preparacion.pasos.forEach((p, i) => { if (!p.trim()) bloquean.push(`Escribí el paso ${i + 1} de la preparación.`) })
    if (d.placas.porQue) d.porQue.items.forEach((it, i) => falta(it.id, `«¿Por qué te hace bien?» (${i + 1})`))
  }
  return { bloquean, avisos }
}

export function EditorCarrusel({ id, inicial, infoInicial, placasIniciales, listas, exportacionInicial, elegidos, contacto: contactoInicial, enlace, hashtags, ia, musica, diseno }: Props) {
  const [form, setForm] = useState(inicial)
  // El contacto de la pieza, con su link (cambia desde el cuadro «Link de la pieza»)
  const [contacto, setContacto] = useState(contactoInicial)
  const [info, setInfo] = useState(infoInicial)
  const [placas, setPlacas] = useState(placasIniciales)
  const [elegida, setElegida] = useState(0)
  const [version, setVersion] = useState(0)
  // La forma del diseño elegido: con «Ahorrá y festejá», NutriOfertas va de a 4, sin portada y sin videos
  const [forma, setForma] = useState(formaElegida(diseno))
  useEffect(() => {
    setForm((f) => {
      let g = f
      if (sinVideos(g.estilo, forma) && (g.formatos.reel || g.formatos.historiaVideo || g.formatos.videoFeed)) {
        g = { ...g, formatos: { ...g.formatos, reel: false, historiaVideo: false, videoFeed: false, carrusel: g.formatos.carrusel || !g.formatos.historia } }
      }
      // El título de arriba: el de «Ahorrá y festejá» si quedaba el de entrada de NutriOfertas (y al revés)
      if (g.estilo === 'nutriofertas') {
        const d = g.datos as DatosNutriofertas
        const t = forma === 'fiesta' && d.portada.titulo === TITULO_NUTRI ? TITULO_FIESTA : forma !== 'fiesta' && d.portada.titulo === TITULO_FIESTA ? TITULO_NUTRI : null
        if (t) g = { ...g, datos: { ...d, portada: { ...d.portada, titulo: t } } }
      }
      return g
    })
  }, [forma, form.estilo])
  const [ver, setVer] = useState<'placas' | 'historia' | FormatoVideo>('placas')
  const [estado, setEstado] = useState<'guardado' | 'cambios' | 'guardando' | { error: string }>('guardado')
  const [yendo, empezarIr] = useTransition()
  const router = useRouter()

  // ---------- guardado automático (0,7 s después del último cambio) ----------
  const ultimo = useRef(inicial)
  const guardadoRef = useRef(inicial)
  const enCurso = useRef<Promise<void> | null>(null)
  const guardar = useCallback(async () => {
    const enviar = ultimo.current
    setEstado('guardando')
    const r = await guardarCarrusel(id, enviar)
    if ('error' in r) return setEstado({ error: r.error })
    guardadoRef.current = enviar
    setPlacas(r.placas)
    setVersion((v) => v + 1)
    setEstado(ultimo.current === enviar ? 'guardado' : 'cambios')
  }, [id])
  const primera = useRef(true)
  useEffect(() => {
    ultimo.current = form
    if (primera.current) { primera.current = false; return }
    setEstado('cambios')
    const t = setTimeout(() => { enCurso.current = guardar() }, 700)
    return () => clearTimeout(t)
  }, [form, guardar])
  async function guardarYa() {
    await enCurso.current
    if (ultimo.current !== guardadoRef.current) await guardar()
  }

  // Al cambiar la lista de precios, se vuelven a pedir los precios de todos los productos
  const listaPrevia = useRef(inicial.listaId)
  useEffect(() => {
    if (listaPrevia.current === form.listaId) return
    listaPrevia.current = form.listaId
    void infoProductosCarrusel(idsDe(form.estilo, form.datos), form.listaId).then((x) => setInfo((i) => ({ ...i, ...x })))
  }, [form.listaId, form.estilo, form.datos])

  const set = (ruta: Ruta, valor: unknown) => setForm((f) => ({ ...f, datos: conCambio(f.datos, ruta, valor) }))
  async function elegirProducto(ruta: Ruta, pid: number) {
    if (!info[pid]) {
      const extra = await infoProductosCarrusel([pid], form.listaId)
      setInfo((i) => ({ ...i, ...extra }))
    }
    set(ruta, pid)
    // Otro producto: el precio especial de la oferta del ERP era del anterior
    if (ruta[ruta.length - 1] === 'id') set([...ruta.slice(0, -1), 'precioFijo'], null)
  }

  // Lo propio de cada producto (oferta, medio de pago, precio, nombre…) de todos los estilos por los que pasó la pieza
  // en esta pantalla: así, si pasa por Recetas (sin precios) y vuelve, la oferta vuelve
  const memoria = useRef<{ detalles: Map<number, DetalleProducto>; conPrecio: boolean }>({ detalles: new Map(), conPrecio: false })
  function cambiarEstilo(nuevo: EstiloCarrusel) {
    if (nuevo === form.estilo) return
    const m = memoria.current
    for (const [k, v] of detallesDe(form.estilo, form.datos)) m.detalles.set(k, { ...m.detalles.get(k), ...v })
    m.conPrecio = m.conPrecio || muestraPrecios(form.estilo, form.datos)
    const sinPrecios = nuevo === 'recetas' && (m.conPrecio || tieneOfertas(m.detalles))
      ? '\n\nRecetas no muestra precios: la oferta no va a salir. Si volvés a otro estilo sin salir de esta pantalla, vuelve.' : ''
    if (!confirm(`¿Pasar este carrusel al estilo ${ESTILOS[nuevo].nombre}? Se mantienen los productos con su precio, oferta y medio de pago; los títulos vuelven a los del estilo nuevo.${sinPrecios}`)) return
    setForm((f) => ({
      ...f, estilo: nuevo, textoPosteo: null,
      // Si era de una sola imagen, sigue siéndolo con el mismo producto (Recetas no tiene); cada producto lleva lo suyo
      datos: conDetalles(nuevo, esUna(f.estilo, f.datos) ? cambiarUna(nuevo, datosIniciales(nuevo, idsDe(f.estilo, f.datos)), true, productoUna(f.estilo, f.datos)?.id ?? null) : datosIniciales(nuevo, idsDe(f.estilo, f.datos)), m.detalles, m.conPrecio),
      // «Hojas y letra grande» no lleva videos
      formatos: sinVideos(nuevo) ? { ...f.formatos, reel: false, historiaVideo: false, videoFeed: false, carrusel: f.formatos.carrusel || !f.formatos.historia } : f.formatos,
    }))
    setElegida(0)
  }

  const lista = placasDe(form.estilo, form.datos, forma)
  const indice = Math.min(elegida, lista.length - 1)
  const placa = lista[indice]
  const vista = placas[Math.min(indice, placas.length - 1)]
  const rev = revisar(form, info, forma)
  const ids = idsDe(form.estilo, form.datos)
  const una = esUna(form.estilo, form.datos)
  const itUna = una ? productoUna(form.estilo, form.datos) : null
  const precioUna = itUna?.id != null && info[itUna.id] ? precioDesdeBase(itUna, info[itUna.id].bases[itUna.presentacion ?? ''] ?? null) : null
  const auto = posteoCarrusel(form.estilo, form.datos, info, contacto, hashtags, { forma, precio: precioUna })
  const descripcion = `carrusel ${ESTILOS[form.estilo].nombre} «${form.titulo}»`
  const exportado = exportacionInicial?.estado === 'ok'
  const conVideos = !sinVideos(form.estilo, forma, una)
  const videos = conVideos ? videosDe(form.formatos) : []
  const vistas: ['placas' | 'historia' | FormatoVideo, string][] = [['placas', 'Carrusel'], ...(form.formatos.historia ? [['historia', 'Historia'] as ['historia', string]] : []), ...videos.map((f) => [f, FORMATOS_VIDEO[f].nombre] as [FormatoVideo, string])]
  const verActual = vistas.some(([k]) => k === ver) ? ver : 'placas'

  // Prueba de desbordes en vivo: las placas (y sus historias, si sale como historia) se miden solas al cambiar
  const rutaHistoria = (n: number) => `/render/carrusel/${id}?formato=historia&pagina=${n}&placa=${n}&v=${version}`
  const paginasRevisar = useMemo<PaginaRevisar[]>(() => [
    ...placas.map((p) => ({ clave: `p${p.numero}`, nombre: `Placa ${p.numero}`, ruta: `${p.ruta}&v=${version}`, formato: 'carrusel' as const })),
    ...(form.formatos.historia ? placas.map((p) => ({ clave: `h${p.numero}`, nombre: `Historia ${p.numero}`, ruta: `/render/carrusel/${id}?formato=historia&pagina=${p.numero}&placa=${p.numero}&v=${version}`, formato: 'historia' as const })) : []),
  ], [placas, version, form.formatos.historia, id])
  const { revision: desbordes, medidor } = useRevisionEnVivo(paginasRevisar, contacto)
  const marcasDe = (clave: string) => desbordes.placas.find((p) => p.clave === clave)?.problemas.flatMap((p) => (p.caja ? [p.caja] : [])) ?? []

  return (
    <ContextoIA.Provider value={ia}>
    <div className="contenido">
      <Cabecera
        titulo={<>{form.titulo || ESTILOS[form.estilo].nombre} <span className={`chip chip-titulo ${exportado ? 'chip-ok' : 'chip-en_cola'}`}>{exportado ? 'EXPORTADO' : 'BORRADOR'}</span></>}
        subtitulo={una ? `${ESTILOS[form.estilo].nombre} · una sola imagen` : `${ESTILOS[form.estilo].nombre} · ${lista.length} placas · ${ids.length} ${ids.length === 1 ? 'producto' : 'productos'}`}
        miga={[{ texto: 'Carruseles', href: '/carruseles' }, { texto: form.titulo || `N.º ${id}` }]}
        acciones={
          <>
            <EstadoGuardado estado={estado} />
            <button className="btn" disabled={yendo} onClick={() => empezarIr(async () => { await guardarYa(); await duplicarCarrusel(id) })}><Icono nombre="content_copy" />Duplicar</button>
            <Exportar exportar={() => exportarCarrusel(id)} inicial={exportacionInicial} antes={guardarYa} habilitado={!rev.bloquean.length} motivo="Revisá lo que falta (a la derecha)" avisos={avisosDe(desbordes)} />
            <button className="btn" disabled={yendo || rev.bloquean.length > 0} title={rev.bloquean.length > 0 ? 'Revisá lo que falta (a la derecha)' : 'Publicar en Instagram y Facebook'} onClick={() => empezarIr(async () => { await guardarYa(); router.push(`/publicaciones/nueva?carrusel=${id}`) })}><Icono nombre="send" />Publicar</button>
          </>
        }
      />

      <div className="editor-promo">
        {/* ---------- ajustes ---------- */}
        <section className="tarjeta editor-ajustes" aria-label="Ajustes del carrusel">
          <label className="campo">
            <span className="rotulo-columna">Nombre (solo para vos)</span>
            <input className="input" value={form.titulo} maxLength={80} onChange={(e) => setForm((f) => ({ ...f, titulo: e.target.value }))} />
          </label>
          {form.estilo === 'catalogo' ? (
            <p className="texto-chico"><b>Catálogo de marca</b>: todos los productos de una marca, por categoría y sin precio. Para otra marca, armá uno nuevo desde Nueva pieza.</p>
          ) : <div className="campo">
            <span className="rotulo-columna">Estilo</span>
            <div className="opciones-estilo" role="radiogroup" aria-label="Estilo">
              {(Object.keys(ESTILOS) as EstiloCarrusel[]).filter((e) => e !== 'catalogo').map((e) => (
                <button key={e} role="radio" aria-checked={form.estilo === e} className={`opcion-diseno ${form.estilo === e ? 'opcion-diseno-activa' : ''}`} onClick={() => cambiarEstilo(e)}>
                  <img src={`/interfaz/carrusel-${e}.jpg?v=20261204`} alt="" />
                  <span>{ESTILOS[e].nombre}{ESTILOS[e].principal ? <> <span className="chip chip-ok">PRINCIPAL</span></> : null}</span>
                </button>
              ))}
            </div>
          </div>}
          {form.estilo !== 'recetas' && <ElegirUna form={form} info={info} bloqueado={exportado} alCambiar={(datos) => setForm((f) => ({ ...f, datos, formatos: esUna(f.estilo, datos) ? { ...f.formatos, reel: false, historiaVideo: false, videoFeed: false, carrusel: f.formatos.carrusel || !f.formatos.historia } : f.formatos }))} alCambiarPlaca={() => setElegida(0)} />}
          <ElegirDiseno tipo="carrusel" piezaId={id} base={form.estilo} inicial={diseno} guardado={version} alCambiar={() => setVersion((v) => v + 1)} alForma={setForma} />
          <CasillasFormatos
            opciones={[
              una ? { clave: 'carrusel', nombre: 'Foto de feed', detalle: '1080×1350' } : { clave: 'carrusel', nombre: 'Carrusel', detalle: 'feed · 1080×1350' },
              { clave: 'historia', nombre: 'Historia', detalle: 'imagen · 1080×1920' },
              ...(conVideos ? [
                { clave: 'reel', nombre: 'Reel', detalle: 'video animado 9:16' },
                { clave: 'historiaVideo', nombre: 'Historia en video', detalle: 'animada · 8 s' },
                { clave: 'videoFeed', nombre: 'Video de feed', detalle: 'animado 4:5' },
              ] as const : []),
            ]}
            valores={form.formatos}
            alCambiar={(k, v) => setForm((f) => ({ ...f, formatos: { ...f.formatos, [k]: v } }))}
          />
 {conVideos ? <PanelVideo tipo="carrusel" id={id} animacion={form.animacion} alCambiar={(a) => setForm((f) => ({ ...f, animacion: a }))} musica={musica} formatos={videos} antes={guardarYa} version={version} /> : <p className="texto-chico">{una ? 'La imagen sale en el feed y como historia, sin videos.' : `${form.estilo === 'hojas' ? 'Este estilo' : 'Este diseño'} sale como carrusel e historia, sin videos.`}</p>}
          {!una && <AjustesPlacas form={form} set={set} forma={forma} />}
          {una && form.estilo === 'lanzamiento' && (
            <>
              <label className="opcion-formato"><input type="checkbox" checked={(form.datos as DatosLanzamiento).una.conPrecio} onChange={(e) => set(['una', 'conPrecio'], e.target.checked)} /><span>Con precio</span><small>con la oferta del ERP si tiene</small></label>
              {(form.datos as DatosLanzamiento).una.conPrecio && (
                <label className="campo">
                  <span className="rotulo-columna">Precios de</span>
                  <select className="input" value={form.listaId} onChange={(e) => setForm((f) => ({ ...f, listaId: Number(e.target.value) }))}>
                    {listas.map((l) => <option key={l.id} value={l.id}>{l.nombre}</option>)}
                  </select>
                </label>
              )}
            </>
          )}
          {form.estilo === 'hojas' && (
            <>
              <div className="campo">
                <span className="rotulo-columna">Precio</span>
                <div className="opciones-lado">
                  {[true, false].map((v) => (
                    <button key={String(v)} className={`btn btn-chico ${(form.datos as DatosHojas).conPrecio === v ? 'btn-pri' : ''}`} onClick={() => set(['conPrecio'], v)}>{v ? 'Con precio' : 'Sin precio'}</button>
                  ))}
                </div>
              </div>
              {(form.datos as DatosHojas).conPrecio && (
                <label className="campo">
                  <span className="rotulo-columna">Precios de</span>
                  <select className="input" value={form.listaId} onChange={(e) => setForm((f) => ({ ...f, listaId: Number(e.target.value) }))}>
                    {listas.map((l) => <option key={l.id} value={l.id}>{l.nombre}</option>)}
                  </select>
                </label>
              )}
              {!una && <div className="campo">
                <span className="rotulo-columna">Fotos</span>
                <div className="opciones-lado">
                  {(['auto', 'derecha'] as const).map((v) => (
                    <button key={v} className={`btn btn-chico ${(form.datos as DatosHojas).variante === v ? 'btn-pri' : ''}`} onClick={() => set(['variante'], v)}>{v === 'auto' ? 'Primera a la derecha' : 'Primera a la izquierda'}</button>
                  ))}
                </div>
                <span className="texto-chico">En las placas de un producto, la foto se alterna sola de lado.</span>
              </div>}
            </>
          )}
          {form.estilo === 'nutriofertas' && (
            <>
              <label className="campo">
                <span className="rotulo-columna">Precios de</span>
                <select className="input" value={form.listaId} onChange={(e) => setForm((f) => ({ ...f, listaId: Number(e.target.value) }))}>
                  {listas.map((l) => <option key={l.id} value={l.id}>{l.nombre}</option>)}
                </select>
              </label>
              {!una && <div className="campo">
                <span className="rotulo-columna">Platos</span>
                <div className="opciones-lado">
                  {(['auto', 'derecha'] as const).map((v) => (
                    <button key={v} className={`btn btn-chico ${(form.datos as DatosNutriofertas).variante === v ? 'btn-pri' : ''}`} onClick={() => set(['variante'], v)}>{v === 'auto' ? 'Primero a la derecha' : 'Primero a la izquierda'}</button>
                  ))}
                </div>
                <span className="texto-chico">Se alternan solos de placa en placa.</span>
              </div>}
            </>
          )}
          <p className="texto-chico">{una ? 'La imagen lleva la tienda (o el link de la oferta), el WhatsApp y el Instagram.' : 'Cada carrusel cambia solo algunos detalles (giros, hojitas). Contacto y QR de la tienda en todas las placas de cierre.'}</p>
          <button className="enlace texto-chico borrar-promo" disabled={yendo} onClick={() => { if (confirm('¿Borrar este carrusel? No se puede deshacer.')) empezarIr(async () => { const r = await borrarCarrusel(id); if (r?.error) alert(r.error) }) }}>Borrar carrusel</button>
        </section>

        {/* ---------- vista previa ---------- */}
        <section className="editor-vista" aria-label="Vista previa">
          {vistas.length > 1 && (
            <div className="segmentado selector-vista" role="tablist" aria-label="Qué ver">
              {vistas.map(([k, t]) => <button key={k} type="button" role="tab" aria-selected={verActual === k} className={verActual === k ? 'segmentado-activo' : ''} onClick={() => setVer(k)}>{t}</button>)}
            </div>
          )}
          {verActual === 'placas' && vista && <VistaPlaca ruta={`${vista.ruta}&v=${version}`} formato="carrusel" marcas={marcasDe(`p${vista.numero}`)} />}
          {verActual === 'historia' && vista && <VistaPlaca ruta={rutaHistoria(vista.numero)} formato="historia" marcas={marcasDe(`h${vista.numero}`)} />}
          {verActual !== 'placas' && verActual !== 'historia' && <VistaPlaca ruta={`/render/video/carrusel/${id}?formato=${verActual}&vista=1&v=${version}`} formato={FORMATOS_VIDEO[verActual].alto === 1920 ? 'historia' : 'feed'} />}
          <div className="tira-placas" role="tablist" aria-label="Placas">
            {placas.map((p, i) => (
              <button key={p.ruta} role="tab" aria-selected={i === indice} className={`tira-placa ${i === indice ? 'tira-placa-activa' : ''}`} onClick={() => setElegida(i)}>
                <MiniPlaca ruta={`${p.ruta}&v=${version}`} formato="carrusel" />
                <span>{p.numero} · {p.nombre}</span>
              </button>
            ))}
          </div>
        </section>

        {/* ---------- placa elegida ---------- */}
        <section className="editor-filas" aria-label="Contenido de la placa">
          {(rev.bloquean.length > 0 || rev.avisos.length > 0) && (
            <div className={`revision ${rev.bloquean.length ? 'revision-bloquea' : ''}`} role="status">
              <b><Icono nombre={rev.bloquean.length ? 'error' : 'info'} tamano={16} />{rev.bloquean.length ? 'Para exportar falta:' : 'Antes de exportar, revisá:'}</b>
              <ul>{[...rev.bloquean, ...rev.avisos].map((t, k) => <li key={k}>{t}</li>)}</ul>
            </div>
          )}
          <AvisosDesbordes revision={desbordes} elegida={vista ? `${verActual === 'historia' ? 'h' : 'p'}${vista.numero}` : null} alElegir={(pl) => {
            setElegida(Math.max(0, placas.findIndex((x) => `p${x.numero}` === pl.clave || `h${x.numero}` === pl.clave)))
            setVer(pl.formato === 'historia' ? 'historia' : 'placas')
          }} />
          {medidor}
          {elegidos > 0 && <p className="texto-chico">Tenés {elegidos} {elegidos === 1 ? 'producto elegido' : 'productos elegidos'} en el catálogo: buscalos con «Cambiar» en cada foto.</p>}
          {placa && (
            <div className="tarjeta panel-placa">
              <span className="rotulo-columna">Placa {indice + 1} · {placa.nombre}</span>
              <PanelPlaca key={`${form.estilo}-${placa.clave}`} form={form} info={info} clave={placa.clave} set={set} elegir={elegirProducto} irA={setElegida} indice={indice} forma={forma} />
            </div>
          )}
          <CuadroEnlace tipo="carrusel" id={id} inicial={enlace} productoIds={ids} antes={guardarYa} alCambiar={(v) => {
            setContacto(v.contacto)
            if (v.textoPosteo !== undefined) setForm((f) => (f.textoPosteo === v.textoPosteo ? f : { ...f, textoPosteo: v.textoPosteo ?? null }))
            setVersion((x) => x + 1)
          }} />
          <div className="tarjeta panel-posteo">
            <span className="rotulo-columna">Texto del posteo</span>
            <textarea className="input area" rows={7} value={form.textoPosteo ?? auto} onChange={(e) => setForm((f) => ({ ...f, textoPosteo: e.target.value }))} aria-label="Texto del posteo" />
            <div className="foto-acciones">
              <button className="btn btn-chico" onClick={() => void navigator.clipboard?.writeText(form.textoPosteo ?? auto)}><Icono nombre="content_copy" tamano={16} />Copiar texto</button>
              <BotonIA texto="Mejorar con IA" pedir={() => accionMejorarTexto(descripcion, ids, form.textoPosteo ?? auto)} alObtener={(t) => setForm((f) => ({ ...f, textoPosteo: t }))} />
              {form.textoPosteo != null && <button className="enlace texto-chico" onClick={() => setForm((f) => ({ ...f, textoPosteo: null }))}>Volver al texto automático</button>}
            </div>
          </div>
        </section>
      </div>
    </div>
    </ContextoIA.Provider>
  )
}

// ---------------------------------------------------------------------------
// Qué placas van
// ---------------------------------------------------------------------------
function AjustesPlacas({ form, set, forma }: { form: Form; set: (r: Ruta, v: unknown) => void; forma: string | null }) {
  const fija = (texto: string) => <label className="opcion-formato"><input type="checkbox" checked disabled /><span>{texto}</span><small>siempre</small></label>
  const opcion = (texto: string, ruta: Ruta, valor: boolean) => (
    <label className="opcion-formato"><input type="checkbox" checked={valor} onChange={(e) => set(ruta, e.target.checked)} /><span>{texto}</span></label>
  )
  // Portada y cierre se pueden sacar en todos los estilos: lo sacado no se exporta ni se publica
  const ex = form.datos.extremos ?? { portada: true, cierre: true }
  // «Ahorrá y festejá» no tiene portada: el título va arriba de cada placa
  const portadaOpcion = sinPortada(form.estilo, forma) ? null : opcion('Portada', ['extremos', 'portada'], ex.portada)
  const cierreOpcion = (
    <>
      {opcion('Cierre (tienda y QR)', ['extremos', 'cierre'], ex.cierre)}
      {!ex.cierre && <span className="texto-chico">Sin cierre, el pie de cada placa lleva el link de la oferta (si la pieza tiene) y el texto del posteo también.</span>}
    </>
  )
  if (form.estilo === 'catalogo') {
    const d = form.datos as DatosCatalogo
    return (
      <div className="campo">
        <span className="rotulo-columna">Placas</span>
        {portadaOpcion}
        <div className="opcion-formato"><span>Productos (una placa por categoría, hasta {CATALOGO.porPlaca} cada una)</span><small>{d.productos.filter((x) => x.id != null).length} de {CATALOGO.productos}</small></div>
        {cierreOpcion}
        <span className="texto-chico">Si no entran en {CATALOGO.placas} placas, las categorías más chicas se juntan en «{TITULO_MAS}». Sumás, sacás o renombrás desde cada placa.</span>
      </div>
    )
  }
  if (form.estilo === 'lanzamiento') {
    const d = form.datos as DatosLanzamiento
    return (
      <div className="campo">
        <span className="rotulo-columna">Placas</span>
        {portadaOpcion}
        {opcion('Productos', ['placas', 'productos'], d.placas.productos)}
        {opcion('Cómo comprar', ['placas', 'comoComprar'], d.placas.comoComprar)}
        {opcion('¿Por qué Sabor y Aroma?', ['placas', 'porQue'], d.placas.porQue)}
        {cierreOpcion}
      </div>
    )
  }
  if (form.estilo === 'recetas') {
    const d = form.datos as DatosRecetas
    return (
      <div className="campo">
        <span className="rotulo-columna">Placas</span>
        {portadaOpcion}{fija('Ingredientes')}{fija('Preparación')}
        {opcion('¿Por qué te hace bien?', ['placas', 'porQue'], d.placas.porQue)}
        {cierreOpcion}
      </div>
    )
  }
  if (form.estilo === 'hojas') {
    const d = form.datos as DatosHojas
    return (
      <div className="campo">
        <span className="rotulo-columna">Placas</span>
        {portadaOpcion}
        <div className="opcion-formato"><span>Productos (uno o tres por placa)</span><small>{d.placas.length} de {MAX.hojasPlacas}</small></div>
        {cierreOpcion}
        <span className="texto-chico">Sumás, sacás o pasás a «tres productos» desde la placa de cada producto.</span>
      </div>
    )
  }
  const d = form.datos as DatosNutriofertas
  return (
    <div className="campo">
      <span className="rotulo-columna">Placas</span>
      {portadaOpcion}
      <div className="opcion-formato"><span>Productos (una placa cada uno; con más de {MAX.nutriPlacas}, los primeros se juntan de a 3)</span><small>{d.productos.length} de {MAX.nutriProductos}</small></div>
      {cierreOpcion}
      <span className="texto-chico">Sumás, sacás o movés productos desde la placa de cada producto. Siempre quedan hasta 10 imágenes (lo que acepta Instagram).</span>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Campos y elección de producto
// ---------------------------------------------------------------------------
function Campo({ rotulo, valor, alCambiar, placeholder, ayuda, area = false, max = 160, ia }: { rotulo: string; valor: string | null; alCambiar: (v: string) => void; placeholder?: string; ayuda?: ReactNode; area?: boolean; max?: number; ia?: { campo: 'frase' | 'titulo' | 'fraseGrande'; contexto: string } }) {
  return (
    <label className="campo">
      <span className="rotulo-columna rotulo-con-ia">{rotulo}{ia && <BotonIA texto="Sugerir" pedir={() => accionSugerirCampo(ia.campo, ia.contexto, valor || placeholder || '')} alObtener={alCambiar} />}</span>
      {area ? (
        <textarea className="input area" rows={2} value={valor ?? ''} placeholder={placeholder} maxLength={max} onChange={(e) => alCambiar(e.target.value)} />
      ) : (
        <input className="input" value={valor ?? ''} placeholder={placeholder} maxLength={max} onChange={(e) => alCambiar(e.target.value)} />
      )}
      {ayuda && <span className="texto-chico">{ayuda}</span>}
    </label>
  )
}

function Producto({ id, info, alElegir, listaId = 3, rotulo }: { id: Id; info: Info; alElegir: (pid: number) => Promise<void>; listaId?: number; rotulo?: string }) {
  const [buscando, setBuscando] = useState(id == null)
  const p = id != null ? info[id] : undefined
  return (
    <div className="producto-placa">
      {rotulo && <span className="rotulo-columna">{rotulo}</span>}
      {p ? (
        <div className={`slot-producto ${p.foto ? '' : 'slot-falta'}`}>
          <span className="miniatura">{p.foto ? <img {...imagenMini(p.foto, 64)} alt="" /> : <Icono nombre="no_photography" tamano={18} />}</span>
          <span className="resultado-nombre">{p.nombre}<small>{p.foto ? (p.precio ?? 'Sin precio en esta lista') : <>Sin foto · <Link prefetch={false} href={`/catalogo/${p.id}`} target="_blank">subile una</Link></>}</small></span>
          <button className="btn btn-chico" onClick={() => setBuscando(!buscando)}><Icono nombre={buscando ? 'close' : 'swap_horiz'} tamano={16} />{buscando ? 'Cerrar' : 'Cambiar'}</button>
        </div>
      ) : id != null ? <p className="texto-chico">Cargando…</p> : null}
      {buscando && (
        <Buscador
          buscar={buscarParaPromo}
          listaId={listaId}
          presentes={new Set(id != null ? [id] : [])}
          textoBoton="Elegir"
          placeholder={p ? 'Buscar otro producto…' : 'Buscar el producto…'}
          enfocar={id == null}
          alSumar={async ([pid]) => { await alElegir(pid); setBuscando(false) }}
        />
      )}
    </div>
  )
}

// Agregar, sacar y mover elementos de una lista
function Lista<T>({ items, max, min = 1, nuevo, set, ruta, render, textoSumar }: { items: T[]; max: number; min?: number; nuevo: () => T; set: (r: Ruta, v: unknown) => void; ruta: Ruta; render: (it: T, i: number) => ReactNode; textoSumar: string }) {
  const mover = (i: number, a: number) => { const c = [...items]; const [x] = c.splice(i, 1); c.splice(a, 0, x); set(ruta, c) }
  return (
    <div className="lista-placa">
      {items.map((it, i) => (
        <div key={i} className="item-placa">
          <div className="item-placa-cabeza">
            <b>{i + 1}</b>
            <span className="item-placa-botones">
              <button className="superior-boton" disabled={i === 0} onClick={() => mover(i, i - 1)} aria-label="Subir"><Icono nombre="arrow_upward" tamano={16} /></button>
              <button className="superior-boton" disabled={i === items.length - 1} onClick={() => mover(i, i + 1)} aria-label="Bajar"><Icono nombre="arrow_downward" tamano={16} /></button>
              <button className="superior-boton" disabled={items.length <= min} onClick={() => set(ruta, items.filter((_, k) => k !== i))} aria-label="Quitar"><Icono nombre="delete" tamano={16} /></button>
            </span>
          </div>
          {render(it, i)}
        </div>
      ))}
      {items.length < max && <button className="btn btn-chico" onClick={() => set(ruta, [...items, nuevo()])}><Icono nombre="add" tamano={16} />{textoSumar}</button>}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Lo que se edita en cada placa
// ---------------------------------------------------------------------------
function PanelPlaca({ form, info, clave, set, elegir, irA, indice, forma }: { form: Form; info: Info; clave: string; set: (r: Ruta, v: unknown) => void; elegir: (r: Ruta, pid: number) => Promise<void>; irA: (i: number) => void; indice: number; forma: string | null }) {
  const corte = 'La barra «/» corta el renglón.'
  const prod = (id: Id) => (id != null ? info[id] : undefined)

  if (form.estilo === 'catalogo') return <PanelCatalogo form={form} info={info} clave={clave} set={set} elegir={elegir} />
  if (clave === 'una') return <PanelUna form={form} info={info} set={set} elegir={elegir} forma={forma} />

  if (form.estilo === 'lanzamiento') {
    const d = form.datos as DatosLanzamiento
    if (clave === 'portada') return (
      <>
        <Campo rotulo="Arriba del título" valor={d.portada.kicker} alCambiar={(v) => set(['portada', 'kicker'], v)} max={30} />
        <Campo rotulo="Título" valor={d.portada.titulo} alCambiar={(v) => set(['portada', 'titulo'], v)} ayuda={`${corte} El último renglón va en cursiva verde.`} />
        <Campo rotulo="Pastilla naranja" valor={d.portada.pastilla} alCambiar={(v) => set(['portada', 'pastilla'], v)} max={24} />
        <Campo rotulo="Abajo" valor={d.portada.pie} alCambiar={(v) => set(['portada', 'pie'], v)} max={40} />
        <Producto rotulo="Foto grande" id={d.portada.productos[0]} info={info} alElegir={(pid) => elegir(['portada', 'productos', 0], pid)} />
        <Producto rotulo="Foto chica" id={d.portada.productos[1]} info={info} alElegir={(pid) => elegir(['portada', 'productos', 1], pid)} />
      </>
    )
    if (claveBase(clave) === 'productos') return (
      <>
        <p className="texto-chico">Hasta {MAX.lanzamientoPorPlaca} fotos por placa; con más, se reparten parejas en varias placas (el subtítulo va en la primera y «Abajo» en la última).</p>
        <Campo rotulo="Título" valor={d.productos.titulo} alCambiar={(v) => set(['productos', 'titulo'], v)} ayuda={corte} />
        <Campo rotulo="Subtítulo" valor={d.productos.subtitulo} alCambiar={(v) => set(['productos', 'subtitulo'], v)} />
        <Lista items={d.productos.items} max={MAX.lanzamientoItems} nuevo={() => ({ id: null, etiqueta: null })} set={set} ruta={['productos', 'items']} textoSumar="Sumar foto"
          render={(it, i) => (
            <>
              <Producto id={it.id} info={info} alElegir={(pid) => elegir(['productos', 'items', i, 'id'], pid)} />
              <Campo rotulo="Etiqueta" valor={it.etiqueta} placeholder={etiquetaDeCategoria(prod(it.id)?.categoria)} alCambiar={(v) => set(['productos', 'items', i, 'etiqueta'], v || null)} max={24} />
            </>
          )} />
        <Campo rotulo="Abajo" valor={d.productos.pie} alCambiar={(v) => set(['productos', 'pie'], v)} />
      </>
    )
    if (clave === 'comoComprar') return (
      <>
        <Campo rotulo="Título" valor={d.comoComprar.titulo} alCambiar={(v) => set(['comoComprar', 'titulo'], v)} ayuda={corte} />
        <Producto rotulo="Foto de arriba" id={d.comoComprar.foto} info={info} alElegir={(pid) => elegir(['comoComprar', 'foto'], pid)} />
        {d.comoComprar.pasos.map((p, i) => (
          <div key={i} className="item-placa">
            <b>Paso {i + 1}</b>
            <Campo rotulo="Título del paso" valor={p.titulo} alCambiar={(v) => set(['comoComprar', 'pasos', i, 'titulo'], v)} max={40} />
            <Campo rotulo="Texto" valor={p.texto} area alCambiar={(v) => set(['comoComprar', 'pasos', i, 'texto'], v)} />
          </div>
        ))}
      </>
    )
    if (clave === 'porQue') return (
      <>
        <Campo rotulo="Título" valor={d.porQue.titulo} alCambiar={(v) => set(['porQue', 'titulo'], v)} ayuda={corte} />
        {d.porQue.sellos.map((s, i) => <Campo key={i} rotulo={`Sello ${i + 1}`} valor={s} alCambiar={(v) => set(['porQue', 'sellos', i], v)} max={30} ayuda={i === 0 ? corte : undefined} />)}
        {d.porQue.items.map((it, i) => (
          <div key={i} className="item-placa">
            <b>Recuadro {i + 1}</b>
            <Campo rotulo="En negrita" valor={it.titulo} alCambiar={(v) => set(['porQue', 'items', i, 'titulo'], v)} max={50} />
            <Campo rotulo="Texto" valor={it.texto} area alCambiar={(v) => set(['porQue', 'items', i, 'texto'], v)} />
          </div>
        ))}
      </>
    )
    return (
      <>
        <Campo rotulo="Título" valor={d.cierre.titulo} alCambiar={(v) => set(['cierre', 'titulo'], v)} ayuda={corte} />
        <Campo rotulo="Abajo" valor={d.cierre.pie} alCambiar={(v) => set(['cierre', 'pie'], v)} />
        <p className="texto-chico">El QR y la dirección de la tienda van siempre.</p>
      </>
    )
  }

  if (form.estilo === 'hojas') return <PanelHojas form={form} info={info} clave={clave} set={set} elegir={elegir} irA={irA} indice={indice} />

  const portada = (base: Ruta, p: DatosNutriofertas['portada'] | DatosRecetas['portada']) => (
    <>
      <Campo rotulo="Título" valor={p.titulo} alCambiar={(v) => set([...base, 'titulo'], v)} ayuda={corte} ia={{ campo: 'titulo', contexto: `portada de un carrusel ${form.estilo === 'recetas' ? 'de receta' : 'NutriOfertas'} con: ${idsDe(form.estilo, form.datos).map((x) => info[x]?.nombre).filter(Boolean).join(', ')}` }} />
      <Campo rotulo="Debajo del título" valor={p.bajada} alCambiar={(v) => set([...base, 'bajada'], v)} max={40} />
      <Campo rotulo="Destacado" valor={p.destacado} alCambiar={(v) => set([...base, 'destacado'], v)} max={30} />
      <Campo rotulo="Texto" valor={p.texto} area alCambiar={(v) => set([...base, 'texto'], v)} />
      <Campo rotulo="Botón" valor={p.boton} alCambiar={(v) => set([...base, 'boton'], v)} max={30} />
      <Campo rotulo="Sello" valor={p.sello} alCambiar={(v) => set([...base, 'sello'], v)} max={24} ayuda={corte} />
      <Producto rotulo="Foto del plato" id={p.producto} info={info} alElegir={(pid) => elegir([...base, 'producto'], pid)} />
    </>
  )
  const cierre = (c: { titulo: string; bajada: string }) => (
    <>
      <Campo rotulo="Título" valor={c.titulo} alCambiar={(v) => set(['cierre', 'titulo'], v)} ayuda={`${corte} El último renglón va destacado.`} />
      <Campo rotulo="Debajo del título" valor={c.bajada} alCambiar={(v) => set(['cierre', 'bajada'], v)} max={40} />
      <p className="texto-chico">El QR y la dirección de la tienda van siempre.</p>
    </>
  )

  if (form.estilo === 'nutriofertas') {
    const d = form.datos as DatosNutriofertas
    if (clave === 'portada') return portada(['portada'], d.portada)
    if (clave === 'cierre') return cierre(d.cierre)
    const placa = Number(clave.split('-')[1])
    const fiesta = forma === 'fiesta'
    const reparto = tandas(repartoNutriDe(d.productos.length, forma))
    const { desde, cuantos } = reparto[placa] ?? reparto[reparto.length - 1]
    // La placa donde queda el producto de esa posición (con la cantidad que haya); sin portada, la primera es la 0
    const corrimiento = sinPortada(form.estilo, forma) ? 0 : 1
    const placaDe = (pos: number, total: number) => { const t = tandas(repartoNutriDe(total, forma)); return Math.max(0, t.findIndex((x) => pos >= x.desde && pos < x.desde + x.cuantos)) }
    const mover = (k: number, a: number) => { const c = [...d.productos]; const [x] = c.splice(k, 1); c.splice(a, 0, x); set(['productos'], c); irA(placaDe(a, c.length) + corrimiento) }
    const sumar = (k: number) => { const c = [...d.productos]; c.splice(k + 1, 0, productoVacio()); set(['productos'], c); irA(placaDe(k + 1, c.length) + corrimiento) }
    const sacar = (k: number) => { const c = d.productos.filter((_, x) => x !== k); set(['productos'], c); irA(placaDe(Math.min(k, c.length - 1), c.length) + corrimiento) }
    const botones = (k: number, textoSacar: string) => (
      <div className="foto-acciones">
        <button className="btn btn-chico" disabled={k === 0} onClick={() => mover(k, k - 1)}><Icono nombre="arrow_back" tamano={16} />Antes</button>
        <button className="btn btn-chico" disabled={k === d.productos.length - 1} onClick={() => mover(k, k + 1)}><Icono nombre="arrow_forward" tamano={16} />Después</button>
        <button className="btn btn-chico" disabled={d.productos.length >= MAX.nutriProductos} onClick={() => sumar(k)}><Icono nombre="add" tamano={16} />Sumar producto</button>
        <button className="btn btn-chico" disabled={d.productos.length <= 1} onClick={() => sacar(k)}><Icono nombre="delete" tamano={16} />{textoSacar}</button>
      </div>
    )
    // «Ahorrá y festejá»: el título de arriba (el mismo en todas las placas) y hasta 4 productos por placa
    if (fiesta) {
      const items = d.productos.slice(desde, desde + cuantos)
      return (
        <>
          <Campo rotulo="Título de arriba" valor={d.portada.titulo} alCambiar={(v) => set(['portada', 'titulo'], v)} ayuda={`${corte} Va igual en todas las placas: el primer renglón en cursiva y el segundo en mayúscula.`} max={40} />
          <p className="texto-chico">Hasta {POR_PLACA_FIESTA} productos por placa; con más, se reparten parejos. Con «Antes» y «Después» elegís el orden.</p>
          {items.map((it, i) => {
            const k = desde + i
            const p = prod(it.id)
            return (
              <div key={k} className="item-placa">
                <b>Producto {k + 1}</b>
                <Producto id={it.id} info={info} listaId={form.listaId} alElegir={(pid) => elegir(['productos', k, 'id'], pid)} />
                <Campo rotulo="Nombre" valor={it.nombre} placeholder={p?.nombre ?? ''} alCambiar={(v) => set(['productos', k, 'nombre'], v || null)} ayuda="Vacío: el nombre para piezas completo, con la medida." max={60} />
                <PrecioProducto it={it} p={p} ruta={['productos', k]} set={set} />
                {botones(k, 'Sacar')}
              </div>
            )
          })}
        </>
      )
    }
    if (cuantos > 1) {
      const items = d.productos.slice(desde, desde + cuantos)
      const grupo = d.grupos[placa] ?? { titulo: null, linea: null }
      const t = textosGrupo(items, items.map((x) => prod(x.id)), { titulo: null, linea: null })
      return (
        <>
          <p className="texto-chico">Con más de {MAX.nutriPlacas} productos, los primeros van juntos para no pasar las 10 imágenes. Con «Antes» y «Después» elegís cuáles van juntos.</p>
          <Campo rotulo="Título" valor={grupo.titulo} placeholder={t.titulo} alCambiar={(v) => set(['grupos', placa, 'titulo'], v || null)} ayuda={`${corte} Vacío: sale solo de lo que tienen en común. El último renglón va en naranja.`} max={60}
            ia={{ campo: 'titulo', contexto: `placa NutriOfertas con ${cuantos} productos parecidos (${items.map((x) => prod(x.id)?.nombre ?? '').join(', ')}); 2 renglones, el segundo destacado` }} />
          <Campo rotulo="Debajo del título" valor={grupo.linea} placeholder={t.linea || 'Vacío: no sale'} alCambiar={(v) => set(['grupos', placa, 'linea'], v || null)} max={50} />
          {items.map((it, i) => {
            const k = desde + i
            const p = prod(it.id)
            return (
              <div key={k} className="item-placa">
                <b>Producto {k + 1}</b>
                <Producto id={it.id} info={info} listaId={form.listaId} alElegir={(pid) => elegir(['productos', k, 'id'], pid)} />
                <Campo rotulo="Nombre" valor={it.nombre} placeholder={t.automaticos[i]} alCambiar={(v) => set(['productos', k, 'nombre'], v || null)} ayuda={`${corte} Vacío: sin lo que ya dice el título.`} max={40} />
                <PrecioProducto it={it} p={p} ruta={['productos', k]} set={set} />
                {botones(k, 'Sacar')}
              </div>
            )
          })}
        </>
      )
    }
    const k = desde
    const it = d.productos[k]
    const p = prod(it.id)
    return (
      <>
        <Producto id={it.id} info={info} listaId={form.listaId} alElegir={(pid) => elegir(['productos', k, 'id'], pid)} />
        <Campo rotulo="Nombre en la placa" valor={it.nombre} placeholder={p ? nombreEnPlaca(p) : ''} alCambiar={(v) => set(['productos', k, 'nombre'], v || null)} ayuda={`${corte} Vacío: sale solo del nombre para piezas.`} max={60} />
        <Campo rotulo="Línea chica" valor={it.linea} placeholder={p ? lineaChica(p) : ''} alCambiar={(v) => set(['productos', k, 'linea'], v || null)} max={50} />
        <PrecioProducto it={it} p={p} ruta={['productos', k]} set={set} textoPrecio="Precio NutriOferta" />
        <Campo rotulo="Frase" valor={it.frase} area placeholder={p?.frase || fraseSugerida(p?.categoria)} alCambiar={(v) => set(['productos', k, 'frase'], v || null)} ayuda="Queda guardada en el producto para la próxima." ia={{ campo: 'frase', contexto: `placa NutriOfertas del producto ${p?.nombre ?? ''}` }} />
        {botones(k, 'Sacar esta placa')}
      </>
    )
  }

  const d = form.datos as DatosRecetas
  if (clave === 'portada') return portada(['portada'], d.portada)
  if (clave === 'cierre') return cierre(d.cierre)
  if (claveBase(clave) === 'ingredientes') return (
    <>
      <p className="texto-chico">Hasta {MAX.ingredientesPorPlaca} ingredientes por placa; con más, se reparten parejos en varias placas con el mismo título.</p>
      <Campo rotulo="Título" valor={d.ingredientes.titulo} alCambiar={(v) => set(['ingredientes', 'titulo'], v)} />
      <Campo rotulo="Debajo del título" valor={d.ingredientes.bajada} alCambiar={(v) => set(['ingredientes', 'bajada'], v)} placeholder="Para 1 bowl · avena nocturna" max={40} />
      <Lista items={d.ingredientes.items} max={MAX.ingredientes} nuevo={() => ({ id: null, cantidad: '', texto: null })} set={set} ruta={['ingredientes', 'items']} textoSumar="Sumar ingrediente"
        render={(it, i) => (
          <>
            <Producto id={it.id} info={info} alElegir={(pid) => elegir(['ingredientes', 'items', i, 'id'], pid)} />
            <div className="dos-campos">
              <Campo rotulo="Cantidad" valor={it.cantidad} placeholder="½ taza" alCambiar={(v) => set(['ingredientes', 'items', i, 'cantidad'], v)} max={24} />
              <Campo rotulo="Texto" valor={it.texto} placeholder={prod(it.id) ? textoIngrediente(prod(it.id)!) : ''} alCambiar={(v) => set(['ingredientes', 'items', i, 'texto'], v || null)} max={50} />
            </div>
          </>
        )} />
      <Campo rotulo="Sello" valor={d.ingredientes.sello} alCambiar={(v) => set(['ingredientes', 'sello'], v)} max={24} ayuda={corte} />
    </>
  )
  if (clave === 'preparacion') return (
    <>
      <Campo rotulo="Título" valor={d.preparacion.titulo} alCambiar={(v) => set(['preparacion', 'titulo'], v)} />
      <Producto rotulo="Foto del plato" id={d.preparacion.foto} info={info} alElegir={(pid) => elegir(['preparacion', 'foto'], pid)} />
      <Lista items={d.preparacion.pasos} max={MAX.pasos} min={MAX.pasosMin} nuevo={() => ''} set={set} ruta={['preparacion', 'pasos']} textoSumar="Sumar paso"
        render={(p, i) => <Campo rotulo={`Paso ${i + 1}`} valor={p} area placeholder="Mezclá la avena, la chía y la bebida en un frasco." alCambiar={(v) => set(['preparacion', 'pasos', i], v)} />} />
      <p className="texto-chico">«En {d.preparacion.pasos.length} pasos» se escribe solo.</p>
    </>
  )
  return (
    <>
      <Campo rotulo="Título" valor={d.porQue.titulo} alCambiar={(v) => set(['porQue', 'titulo'], v)} ayuda={corte} />
      <Campo rotulo="Sello" valor={d.porQue.sello} alCambiar={(v) => set(['porQue', 'sello'], v)} max={24} />
      <button className="btn btn-chico" onClick={() => set(['porQue', 'items'], d.ingredientes.items.filter((x) => x.id != null).slice(0, MAX.porQue).map((x) => ({ id: x.id, nombre: null, texto: null })))}><Icono nombre="content_copy" tamano={16} />Usar los ingredientes</button>
      <Lista items={d.porQue.items} max={MAX.porQue} nuevo={() => ({ id: null, nombre: null, texto: null })} set={set} ruta={['porQue', 'items']} textoSumar="Sumar recuadro"
        render={(it, i) => (
          <>
            <Producto id={it.id} info={info} alElegir={(pid) => elegir(['porQue', 'items', i, 'id'], pid)} />
            <Campo rotulo="Nombre" valor={it.nombre} placeholder={prod(it.id) ? nombreCorto(prod(it.id)!) : ''} alCambiar={(v) => set(['porQue', 'items', i, 'nombre'], v || null)} max={30} />
            <Campo rotulo="Por qué hace bien" valor={it.texto} area placeholder={prod(it.id)?.frase || fraseSugerida(prod(it.id)?.categoria)} alCambiar={(v) => set(['porQue', 'items', i, 'texto'], v || null)} ayuda="Queda guardada en el producto para la próxima." ia={{ campo: 'frase', contexto: `por qué hace bien ${prod(it.id)?.nombre ?? 'este ingrediente'} en una receta saludable (beneficio general, sin promesas)` }} />
          </>
        )} />
    </>
  )
}

// ---------------------------------------------------------------------------
// Hojas y letra grande
// ---------------------------------------------------------------------------
const productoVacio = (id: Id = null): ProductoNutri => ({ id, nombre: null, linea: null, descuento: 0, frase: null, presentacion: null, precioFijo: null, oferta: null, pago: null })

function PrecioProducto({ it, p, ruta, set, textoPrecio = 'Precio' }: { it: ProductoNutri; p: InfoCarrusel | undefined; ruta: Ruta; set: (r: Ruta, v: unknown) => void; textoPrecio?: string }) {
  const base = p ? (p.bases[it.presentacion ?? ''] ?? null) : null
  const fijo = it.precioFijo ?? null
  const promo = base ? precioPromo(base.precio, { descuento: it.descuento, cantidadMinima: null, precioFijo: fijo }) : null
  return (
    <>
      {p?.granel && p.presentaciones.length > 0 && (
        <label className="campo">
          <span className="rotulo-columna">Precio de</span>
          <select className="input" value={it.presentacion ?? ''} onChange={(e) => set([...ruta, 'presentacion'], e.target.value || null)}>
            <option value="">Por kilo</option>
            {p.presentaciones.map((x) => <option key={x.tamano} value={x.tamano}>{x.tamano}</option>)}
          </select>
        </label>
      )}
      <div className="fila-promo-regla">
        {it.oferta ? (
          // Pack, 3×2 o 2.ª unidad del ERP: va en grande en el precio y en el sello (manda sobre el descuento)
          (() => { const m = precioMecanica(it.oferta, base); return (
            <span className="texto-chico"><span className="chip chip-erp" title="Viene de una oferta del ERP">ERP</span> Oferta: <b className="texto-verde">{m.texto}</b> · {m.detalle}{m.antes ? <> · antes {m.antes}</> : null} · <button type="button" className="enlace" onClick={() => set([...ruta, 'oferta'], null)}>Quitar la oferta</button></span>
          ) })()
        ) : fijo != null ? (
          // Precio especial de una oferta del ERP: manda sobre el descuento (se puede volver al descuento)
          <span className="texto-chico"><span className="chip chip-erp" title="Viene de una oferta del ERP">ERP</span> Precio especial: <b className="texto-verde">{pesosPromo(fijo)}{base ? ` ${base.unidad}` : ''}</b>{base && fijo < base.precio ? <> · antes {pesosPromo(base.precio)}</> : null} · <button type="button" className="enlace" onClick={() => set([...ruta, 'precioFijo'], null)}>Usar descuento</button></span>
        ) : (
          <>
            <label>Descuento <input className="input input-num" inputMode="decimal" value={it.descuento ?? 0} onChange={(e) => { const n = Number(e.target.value.replace(',', '.') || 0); if (Number.isFinite(n) && n >= 0 && n <= 90) set([...ruta, 'descuento'], n) }} aria-label="Descuento en %" /> %</label>
            <span className="texto-chico">{textoPrecio}: <b className="texto-verde">{promo != null ? `${pesosPromo(promo)} ${base!.unidad}` : 'sin precio'}</b>{it.descuento && base ? <> · antes {pesosPromo(base.precio)}</> : null}</span>
          </>
        )}
      </div>
      {/* El medio de pago de la oferta («Pagando en efectivo»): va abajo de la pastilla del precio, nunca suelto (05/12/2026) */}
      <Campo rotulo="Medio de pago" valor={it.pago ?? null} alCambiar={(v) => set([...ruta, 'pago'], v || null)} placeholder="Ej.: Pagando en efectivo" max={40}
        ayuda={<>Va abajo del precio, pegado a la oferta. Vacío: no se aclara.{it.pago ? <> · <button type="button" className="enlace" onClick={(e) => { e.preventDefault(); set([...ruta, 'pago'], null) }}>Quitar</button></> : null}</>} />
    </>
  )
}

function PanelHojas({ form, info, clave, set, elegir, irA, indice }: { form: Form; info: Info; clave: string; set: (r: Ruta, v: unknown) => void; elegir: (r: Ruta, pid: number) => Promise<void>; irA: (i: number) => void; indice: number }) {
  const d = form.datos as DatosHojas
  const corte = 'La barra «/» corta el renglón.'
  const prod = (id: Id) => (id != null ? info[id] : undefined)
  const nombresDe = (placa: PlacaHojas) => placa.productos.map((it) => (prod(it.id) ? nombreCorto(prod(it.id)!) : 'Producto'))
  if (clave === 'portada') {
    const n = d.placas.reduce((t, p) => t + p.productos.filter((x) => x.id != null).length, 0)
    return (
      <>
        <label className="opcion-formato"><input type="checkbox" checked={d.portada.numero} onChange={(e) => set(['portada', 'numero'], e.target.checked)} /><span>Número grande</span><small>{n} (la cantidad de productos, sale solo)</small></label>
        <Campo rotulo={d.portada.numero ? 'Al lado del número' : 'Título'} valor={d.portada.titulo} alCambiar={(v) => set(['portada', 'titulo'], v)} ayuda={`${corte} El último renglón va en naranja.`} max={60}
          ia={{ campo: 'titulo', contexto: `portada de un carrusel con títulos enormes${d.portada.numero ? `, al lado del número ${n} (escribí 3 renglones cortos en minúscula, sin el número)` : ''}, con: ${idsDe(form.estilo, form.datos).map((x) => info[x]?.nombre).filter(Boolean).join(', ')}` }} />
        <p className="texto-chico">El botón de abajo («Deslizá y conocelos →») se cambia en Creación › Diseños.</p>
      </>
    )
  }
  if (clave === 'cierre') return (
    <>
      <Campo rotulo="Título" valor={d.cierre.titulo} alCambiar={(v) => set(['cierre', 'titulo'], v)} ayuda={`${corte} El último renglón va en naranja.`} max={40} />
      <Campo rotulo="Debajo del título" valor={d.cierre.bajada} alCambiar={(v) => set(['cierre', 'bajada'], v)} max={40} />
      <p className="texto-chico">El QR, la tienda, el WhatsApp y el Instagram van siempre.</p>
    </>
  )
  const k = Number(clave.split('-')[1])
  const placa = d.placas[k]
  if (!placa) return null
  const ruta: Ruta = ['placas', k]
  const mover = (a: number) => { const c = [...d.placas]; const [x] = c.splice(k, 1); c.splice(a, 0, x); set(['placas'], c); irA(indice + (a - k)) }
  const cambiarTipo = (tipo: PlacaHojas['tipo']) => set(ruta, { ...placa, tipo, productos: tipo === 'uno' ? placa.productos.slice(0, 1) : placa.productos })
  const acciones = (
    <div className="foto-acciones">
      <button className="btn btn-chico" disabled={k === 0} onClick={() => mover(k - 1)}><Icono nombre="arrow_back" tamano={16} />Antes</button>
      <button className="btn btn-chico" disabled={k === d.placas.length - 1} onClick={() => mover(k + 1)}><Icono nombre="arrow_forward" tamano={16} />Después</button>
      <button className="btn btn-chico" disabled={d.placas.length >= MAX.hojasPlacas} onClick={() => { const c = [...d.placas]; c.splice(k + 1, 0, { tipo: 'uno', frase: null, titulo: null, linea: null, productos: [productoVacio()] }); set(['placas'], c); irA(indice + 1) }}><Icono nombre="add" tamano={16} />Sumar placa</button>
      <button className="btn btn-chico" disabled={d.placas.length <= 1} onClick={() => { set(['placas'], d.placas.filter((_, x) => x !== k)); irA(Math.max(1, indice - (k === d.placas.length - 1 ? 1 : 0))) }}><Icono nombre="delete" tamano={16} />Sacar esta placa</button>
    </div>
  )
  const selector = (
    <div className="segmentado" role="radiogroup" aria-label="Productos en esta placa">
      <button type="button" role="radio" aria-checked={placa.tipo === 'uno'} className={placa.tipo === 'uno' ? 'segmentado-activo' : ''} onClick={() => cambiarTipo('uno')}>Un producto</button>
      <button type="button" role="radio" aria-checked={placa.tipo === 'trio'} className={placa.tipo === 'trio' ? 'segmentado-activo' : ''} onClick={() => cambiarTipo('trio')}>Tres productos</button>
    </div>
  )
  if (placa.tipo === 'uno') {
    const it = placa.productos[0] ?? productoVacio()
    const p = prod(it.id)
    return (
      <>
        {selector}
        <Producto id={it.id} info={info} listaId={form.listaId} alElegir={(pid) => elegir([...ruta, 'productos', 0, 'id'], pid)} />
        <Campo rotulo="Frase grande" valor={placa.frase} placeholder={p?.fraseGrande || fraseGrande(p?.categoria)} alCambiar={(v) => set([...ruta, 'frase'], v || null)} max={80}
          ayuda={`3 renglones con «/»: el del medio va enorme y en naranja. Queda guardada en el producto para la próxima.`}
          ia={{ campo: 'fraseGrande', contexto: `placa de títulos enormes del producto ${p?.nombre ?? ''}` }} />
        <Campo rotulo="Nombre" valor={it.nombre} placeholder={p ? nombreCorto(p) : ''} alCambiar={(v) => set([...ruta, 'productos', 0, 'nombre'], v || null)} ayuda="Vacío: sale solo del nombre para piezas." max={60} />
        <Campo rotulo="Línea chica" valor={it.linea} placeholder={p ? lineaChica(p) : ''} alCambiar={(v) => set([...ruta, 'productos', 0, 'linea'], v || null)} max={50} />
        {d.conPrecio && <PrecioProducto it={it} p={p} ruta={[...ruta, 'productos', 0]} set={set} />}
        {acciones}
      </>
    )
  }
  const cortos = nombresDe(placa)
  const comienzo = comienzoComun(cortos)
  return (
    <>
      {selector}
      <Campo rotulo="Título" valor={placa.titulo} placeholder={tituloTrio(cortos)} alCambiar={(v) => set([...ruta, 'titulo'], v || null)} ayuda={`${corte} Vacío: sale solo de lo que tienen en común. El último renglón va en naranja.`} max={60}
        ia={{ campo: 'titulo', contexto: `placa con tres productos parecidos (${cortos.join(', ')}); 2 renglones, el segundo destacado` }} />
      <Lista items={placa.productos} max={MAX.hojasTrio} nuevo={() => productoVacio()} set={set} ruta={[...ruta, 'productos']} textoSumar="Sumar producto"
        render={(it, i) => (
          <>
            <Producto id={it.id} info={info} listaId={form.listaId} alElegir={(pid) => elegir([...ruta, 'productos', i, 'id'], pid)} />
            <Campo rotulo="Nombre" valor={it.nombre} placeholder={sinComienzo(cortos[i], comienzo)} alCambiar={(v) => set([...ruta, 'productos', i, 'nombre'], v || null)} max={40} />
            {d.conPrecio && <PrecioProducto it={it} p={prod(it.id)} ruta={[...ruta, 'productos', i]} set={set} />}
          </>
        )} />
      <Campo rotulo="Línea de abajo" valor={placa.linea} placeholder={lineaTrio(placa.productos.map((x) => prod(x.id)).filter((x): x is InfoCarrusel => !!x)) || 'Vacía: no sale'} alCambiar={(v) => set([...ruta, 'linea'], v || null)} max={60} />
      {acciones}
    </>
  )
}

// ---------------------------------------------------------------------------
// Una sola imagen (12/12/2026): el interruptor y lo que se edita
// ---------------------------------------------------------------------------
/** «Carrusel / Una sola imagen». Solo mientras es borrador; al prenderlo con varios productos, pregunta cuál queda. */
function ElegirUna({ form, info, bloqueado, alCambiar, alCambiarPlaca }: { form: Form; info: Info; bloqueado: boolean; alCambiar: (d: DatosCarrusel) => void; alCambiarPlaca: () => void }) {
  const una = esUna(form.estilo, form.datos)
  const candidatos = productosParaUna(form.estilo, form.datos)
  const [eligiendo, setEligiendo] = useState(false)
  const pasar = (activa: boolean, pid?: number | null) => { alCambiar(cambiarUna(form.estilo, form.datos, activa, pid)); setEligiendo(false); alCambiarPlaca() }
  return (
    <div className="campo">
      <span className="rotulo-columna">Cuántas imágenes</span>
      <div className="segmentado" role="radiogroup" aria-label="Carrusel o una sola imagen">
        <button type="button" role="radio" aria-checked={!una} disabled={bloqueado} className={!una ? 'segmentado-activo' : ''} onClick={() => una && pasar(false)}>Carrusel</button>
        <button type="button" role="radio" aria-checked={una} disabled={bloqueado} className={una ? 'segmentado-activo' : ''} onClick={() => {
          if (una) return
          if (form.estilo === 'catalogo') {
            const n = (form.datos as DatosCatalogo).productos.length
            if (n > CATALOGO.una && !confirm(`En una imagen entran ${CATALOGO.una} productos: quedan los primeros ${CATALOGO.una} y se sacan los otros ${n - CATALOGO.una}. ¿Seguimos?`)) return
            return pasar(true, null)
          }
          if (candidatos.length > 1) setEligiendo(true); else pasar(true, candidatos[0] ?? null)
        }}>Una sola imagen</button>
      </div>
      {bloqueado && <span className="texto-chico">Ya se exportó: para cambiarlo, duplicá la pieza.</span>}
      {!bloqueado && form.estilo === 'catalogo' && <span className="texto-chico">{una ? `Hasta ${CATALOGO.una} productos en una imagen. Con más, pasá a carrusel.` : `Una imagen lleva hasta ${CATALOGO.una} productos.`}</span>}
      {!bloqueado && una && form.estilo !== 'lanzamiento' && form.estilo !== 'catalogo' && <span className="texto-chico">Al volver a carrusel queda con este producto: sumá los demás desde la placa.</span>}
      {eligiendo && (
        <div className="item-placa" role="dialog" aria-label="¿Qué producto queda?">
          <b>¿Qué producto queda en la imagen?</b>
          <div className="lista-una">
            {candidatos.map((pid) => (
              <button key={pid} type="button" className="slot-producto boton-una" onClick={() => pasar(true, pid)}>
                <span className="miniatura">{info[pid]?.foto ? <img {...imagenMini(info[pid].foto!, 64)} alt="" /> : <Icono nombre="no_photography" tamano={18} />}</span>
                <span className="resultado-nombre">{info[pid]?.nombre ?? `Producto ${pid}`}</span>
              </button>
            ))}
          </div>
          <button type="button" className="enlace texto-chico" onClick={() => setEligiendo(false)}>Cancelar</button>
        </div>
      )}
    </div>
  )
}

function PanelUna({ form, info, set, elegir, forma }: { form: Form; info: Info; set: (r: Ruta, v: unknown) => void; elegir: (r: Ruta, pid: number) => Promise<void>; forma: string | null }) {
  const it = productoUna(form.estilo, form.datos) ?? productoVacio()
  const p = it.id != null ? info[it.id] : undefined
  const ruta: Ruta = form.estilo === 'hojas' ? ['placas', 0, 'productos', 0] : form.estilo === 'nutriofertas' ? ['productos', 0] : ['una', 'producto']
  const titulo = (form.datos as DatosHojas).una?.titulo ?? null
  const auto = tituloUnaAuto(form.estilo, forma, form.datos, p)
  const ayudaTitulo = form.estilo === 'hojas'
    ? '3 renglones con «/»: el del medio va enorme y en naranja.'
    : form.estilo === 'nutriofertas' && forma === 'fiesta' ? 'Dos renglones con «/»: el primero en cursiva y el segundo en mayúscula.'
      : form.estilo === 'nutriofertas' ? 'El primer renglón va en cursiva naranja.' : 'El último renglón va en cursiva verde.'
  return (
    <>
      <Campo rotulo="Título" valor={titulo} placeholder={auto} alCambiar={(v) => set(['una', 'titulo'], v || null)} max={60}
        ayuda={`${ayudaTitulo} Vacío: sale solo (con oferta, la oferta; si no, la frase de la categoría).`}
        ia={{ campo: form.estilo === 'hojas' ? 'fraseGrande' : 'titulo', contexto: `imagen de un solo producto (${p?.nombre ?? ''})${form.estilo === 'hojas' ? ' con títulos enormes' : ''}` }} />
      <Producto id={it.id} info={info} listaId={form.listaId} alElegir={(pid) => elegir([...ruta, 'id'], pid)} />
      <Campo rotulo="Nombre" valor={it.nombre} placeholder={p ? nombreCorto(p) : ''} alCambiar={(v) => set([...ruta, 'nombre'], v || null)} ayuda="Vacío: sale solo del nombre para piezas." max={60} />
      <Campo rotulo="Línea chica" valor={it.linea} placeholder={p ? lineaChica(p) : ''} alCambiar={(v) => set([...ruta, 'linea'], v || null)} max={50} />
      {muestraPrecio(form.estilo, form.datos) ? <PrecioProducto it={it} p={p} ruta={ruta} set={set} /> : <p className="texto-chico">Sin precio: {form.estilo === 'hojas' ? 'prendé «Con precio» a la izquierda' : 'tildá «Con precio» a la izquierda'} para mostrarlo (con la oferta del ERP si tiene).</p>}
      <p className="texto-chico">Abajo van siempre la tienda (o el link de la oferta), el WhatsApp y el Instagram.</p>
    </>
  )
}

// ---------------------------------------------------------------------------
// Catálogo de marca (15/12/2026): portada, placas por categoría, cierre y una sola imagen
// ---------------------------------------------------------------------------
function PanelCatalogo({ form, info, clave, set, elegir }: { form: Form; info: Info; clave: string; set: (r: Ruta, v: unknown) => void; elegir: (r: Ruta, pid: number) => Promise<void> }) {
  const d = form.datos as DatosCatalogo
  const marcaAuto = nombreDeMarca(d.productos.map((x) => (x.id != null ? info[x.id]?.marca : null)).find(Boolean) ?? null)
  const marca = d.nombreMarca?.trim() || marcaAuto
  const conMarca = (t: string) => t.replace(/\{marca\}/g, marca)
  const modelo = MODELOS[d.portada.modelo]
  const ayudaMarca = 'Escribí {marca} donde va el nombre. La barra «/» corta el renglón; el último va en naranja.'
  const cabeza = (
    <>
      <div className="campo">
        <span className="rotulo-columna">Modelo de portada</span>
        <div className="segmentado" role="radiogroup" aria-label="Modelo de portada">
          {(Object.keys(MODELOS) as ModeloPortada[]).map((m) => <button key={m} type="button" role="radio" aria-checked={d.portada.modelo === m} className={d.portada.modelo === m ? 'segmentado-activo' : ''} onClick={() => set(['portada', 'modelo'], m)}>{MODELOS[m].nombre}</button>)}
        </div>
      </div>
      <Campo rotulo="Frase de arriba" valor={d.portada.kicker} placeholder={conMarca(modelo.kicker)} alCambiar={(v) => set(['portada', 'kicker'], v || null)} max={60} ayuda="En cursiva verde, arriba del logo." />
    </>
  )
  const campoMarca = <Campo rotulo="Nombre de la marca" valor={d.nombreMarca} placeholder={marcaAuto} alCambiar={(v) => set(['nombreMarca'], v || null)} max={40} ayuda="Sale así en los textos. Si la marca no tiene logo, va en letra grande (el logo se sube desde Nueva pieza › Catálogo de marca)." />
  // Sumar un producto: su categoría sale del catálogo (así cae en su placa)
  const sumar = async (pid: number, categoria?: string) => {
    const i = d.productos.length
    const cat = categoria ?? (info[pid] ?? (await infoProductosCarrusel([pid], form.listaId))[pid])?.categoria?.trim() ?? ''
    set(['productos'], [...d.productos, { id: null, nombre: null, categoria: cat }])
    await elegir(['productos', i, 'id'], pid)
  }
  const lista = (ids: number[], categoria?: string, max: number = CATALOGO.productos) => (
    <div className="campo">
      <span className="rotulo-columna">Productos ({ids.length})</span>
      {ids.map((pid) => {
        const i = d.productos.findIndex((x) => x.id === pid)
        const it = d.productos[i]
        const p = info[pid]
        return (
          <div key={pid} className="item-placa">
            <div className={`slot-producto ${p && !p.foto ? 'slot-falta' : ''}`}>
              <span className="miniatura">{p?.foto ? <img {...imagenMini(p.foto, 64)} alt="" /> : <Icono nombre="no_photography" tamano={18} />}</span>
              <input className="input" value={it?.nombre ?? ''} placeholder={p?.nombre ?? 'Cargando…'} maxLength={60} aria-label="Nombre en la placa" onChange={(e) => set(['productos', i, 'nombre'], e.target.value || null)} />
              <button className="superior-boton" disabled={d.productos.length <= 1} onClick={() => set(['productos'], d.productos.filter((_, k) => k !== i))} aria-label={`Sacar ${p?.nombre ?? 'producto'}`}><Icono nombre="delete" tamano={16} /></button>
            </div>
          </div>
        )
      })}
      {d.productos.length < max && (
        <Buscador buscar={buscarParaPromo} listaId={form.listaId} presentes={new Set(d.productos.map((x) => x.id).filter((x): x is number => x != null))} textoBoton="Sumar" placeholder="Sumar otro producto de la marca…"
          alSumar={async ([pid]) => { await sumar(pid, categoria) }} />
      )}
      <span className="texto-chico">Nombre vacío: sale el nombre para piezas, sin la marca y con la medida abajo.</span>
    </div>
  )

  if (clave === 'una') return (
    <>
      {cabeza}
      <Campo rotulo="Título" valor={d.una.titulo} placeholder={conMarca(d.portada.titulo || modelo.titulo)} alCambiar={(v) => set(['una', 'titulo'], v || null)} max={60} ayuda={ayudaMarca} />
      {campoMarca}
      {lista(d.productos.map((x) => x.id).filter((x): x is number => x != null), undefined, CATALOGO.una)}
      <p className="texto-chico">Abajo van la tienda, el WhatsApp para mayoristas y el Instagram.</p>
    </>
  )
  if (clave === 'portada') return (
    <>
      {cabeza}
      <Campo rotulo="Título de la franja" valor={d.portada.titulo} placeholder={conMarca(modelo.titulo)} alCambiar={(v) => set(['portada', 'titulo'], v || null)} max={60} ayuda={ayudaMarca} />
      {campoMarca}
      <label className="opcion-formato"><input type="checkbox" checked={d.portada.chips} onChange={(e) => set(['portada', 'chips'], e.target.checked)} /><span>Mostrar las categorías</span><small>abajo del título</small></label>
    </>
  )
  if (clave === 'cierre') return (
    <>
      <Campo rotulo="Título" valor={d.cierre.titulo} placeholder={conMarca('Toda la línea / {marca}')} alCambiar={(v) => set(['cierre', 'titulo'], v || null)} max={60} ayuda={ayudaMarca} />
      <p className="texto-chico">Dos tarjetas: «Comprá online» con el QR y el link a la tienda con solo esta marca, y «Mayoristas» con el WhatsApp. Los textos fijos se cambian en Diseños.</p>
    </>
  )
  const k = Number(clave.split('-')[1])
  const placa = placasCatalogo(d.productos, d.titulos)[k]
  if (!placa) return <p className="texto-chico">Esta placa ya no existe.</p>
  const auto = placa.categoria === MAS ? TITULO_MAS : placa.categoria || SIN_CATEGORIA
  const actual = d.titulos.find((t) => t.categoria === placa.categoria)?.titulo ?? null
  return (
    <>
      <Campo rotulo={placa.categoria === MAS ? 'Título (categorías juntas)' : 'Título de la categoría'} valor={actual} placeholder={auto.charAt(0) + auto.slice(1).toLowerCase()}
        alCambiar={(v) => set(['titulos'], [...d.titulos.filter((t) => t.categoria !== placa.categoria), ...(v ? [{ categoria: placa.categoria, titulo: v }] : [])])} max={40}
        ayuda={placa.partes > 1 ? `Es la parte ${placa.parte} de ${placa.partes}: el título vale para todas («(sigue)» sale solo).` : 'Vale para todas las placas de esta categoría.'} />
      {lista(placa.ids, placa.categoria === MAS ? undefined : placa.categoria)}
    </>
  )
}
