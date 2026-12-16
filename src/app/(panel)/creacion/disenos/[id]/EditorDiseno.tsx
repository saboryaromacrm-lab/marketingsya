'use client'

import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Cabecera } from '@/components/Cabecera'
import { Icono } from '@/components/Icono'
import { Aviso } from '@/components/Aviso'
import { Buscador, MiniPlaca, VistaPlaca, type FormatoVista } from '@/components/piezas/Editor'
import { COLORES, defDe, formaSinVideo, ESCALA, FONDOS, LETRAS, NOMBRE_COLOR, paletaDe, type Ajustes, type BaseDiseno, type ColorMarca, type Letra } from '@/lib/disenos/reglas'
import { FORMATOS_VIDEO, type FormatoVideo } from '@/lib/video/tipos'
import { imagenMini } from '@/lib/miniaturas'
import { buscarParaPromo } from '../../../promos/acciones'
import { MenuCreacion } from '../../MenuCreacion'
import type { Revisiones } from '@/lib/disenos/revision'
import { PanelRevision, type AvisoElegido } from './PanelRevision'
import { PanelRetoque, type Propuesta } from './Retoque'
import { notaRetoque } from '@/lib/disenos/retoque-reglas'
import type { DisponibilidadIA } from '@/lib/ia/disponibilidad'
import type { AdornoBiblioteca } from '@/lib/disenos/adornos-reglas'
import { CapaAdornos, moverEnVista, PanelAdornos } from './Adornos'
import { ALTO_LUGAR, CapaLibre, LUGAR_VACIO, PanelLibre, type Parte } from './AMano'
import { LUGARES } from '@/lib/disenos/adornos-reglas'
import type { ContextoLibre, LugarLibre } from '@/lib/disenos/libre-reglas'
import { accionBorradorLibre, accionAprobarCaptura, accionBorrar, accionDeEntrada, accionDuplicar, accionGuardarVersion, accionMuestra, accionOcultar, accionRenombrar, accionVolverAVersion } from '../acciones'

type Diseno = { id: number; base: BaseDiseno; variante: string; nombre: string; origen: 'original' | 'copia' | 'ia'; oculto: boolean; deEntrada: boolean; version: number }
type Version = { numero: number; nota: string; creadoEn: string; ajustes: Ajustes }
type Producto = { id: number; nombre: string; foto: string | null; tipo: string }
type Placa = { n: number; nombre: string; formato: 'feed' | 'historia' | 'uno'; lugar: string }
type Vista = 'placas' | 'historia' | FormatoVideo
type CapturaDiseno = { id: number; imagenes: number; modo: 'ajustar' | 'nuevo'; explicacion: string; avisos: string[] }

// JSON → base64url, para mandar a la vista previa los ajustes que todavía no se guardaron
const b64 = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const fecha = (iso: string) => new Date(iso).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Argentina/Buenos_Aires' })
const pct = (x: number) => `${Math.round(x * 100)} %`

export function EditorDiseno({ diseno, versiones, actual, usos, productosIniciales, placasIniciales, listaId, revisiones, ia, captura, biblioteca: bibliotecaInicial, contexto, slogans }: {
  diseno: Diseno; versiones: Version[]; actual: Ajustes; usos: number
  productosIniciales: Producto[]; placasIniciales: Placa[]; listaId: number; revisiones: Revisiones; ia: DisponibilidadIA
  captura: CapturaDiseno | null; biblioteca: AdornoBiblioteca[]; contexto: ContextoLibre; slogans: string[]
}) {
  const router = useRouter()
  const editable = diseno.origen !== 'original'
  const [ajustes, setAjustes] = useState(actual)
  const [guardados, setGuardados] = useState(actual)
  const [verVersion, setVerVersion] = useState<number | null>(null)
  const [productos, setProductos] = useState(productosIniciales)
  const [placas, setPlacas] = useState(placasIniciales)
  const [elegida, setElegida] = useState(0)
  const [vista, setVista] = useState<Vista>('placas')
  const [nombre, setNombre] = useState(diseno.nombre)
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [ocupado, empezar] = useTransition()
  // Un aviso de la prueba de desbordes elegido: la vista muestra esa placa (con sus productos) y lo marca en rojo
  const [avisoElegido, setAvisoElegido] = useState<AvisoElegido>(null)
  // Retoque escrito: lo que propone la IA se ve en la vista; «Antes» muestra cómo estaba
  const [propuesta, setPropuesta] = useState<Propuesta | null>(null)
  const [verAntes, setVerAntes] = useState(false)
  // Diseños que salieron de una captura: se ve al lado de la vista para comparar (de entrada, mientras está oculto)
  const [conCaptura, setConCaptura] = useState(!!captura && diseno.oculto)
  const [capturaVista, setCapturaVista] = useState(0)
  // Adornos de la biblioteca: el elegido en la placa que se ve (se arrastra sobre la vista)
  const [biblioteca, setBiblioteca] = useState(bibliotecaInicial)
  const [adornoElegido, setAdornoElegido] = useState<number | null>(null)
  const marcoVista = useRef<HTMLDivElement>(null)
  // Editar a mano: lo elegido en la vista, el imán y las partes medidas de la placa que se ve
  const [modo, setModo] = useState<'perillas' | 'mano'>('perillas')
  const [seleccion, setSeleccion] = useState<string[]>([])
  const [iman, setIman] = useState(true)
  const [partes, setPartes] = useState<Parte[]>([])
  const [enfocar, setEnfocar] = useState(0)
  // Deshacer y rehacer (los cambios seguidos de una misma perilla o de las flechas cuentan como uno)
  const ajRef = useRef(actual)
  ajRef.current = ajustes
  const hist = useRef({ pasado: [] as Ajustes[], futuro: [] as Ajustes[], ultimo: 0, fuente: '' })
  const [, setVersionHist] = useState(0)

  // Cuando se guarda una versión, la página vuelve con los ajustes nuevos
  useEffect(() => {
    setGuardados(actual); setAjustes(actual); ajRef.current = actual; setPropuesta(null); setVerAntes(false)
    hist.current = { pasado: [], futuro: [], ultimo: 0, fuente: '' }
    setVersionHist((n) => n + 1)
  }, [actual])

  // Los diseños nuevos de la IA tienen su propia distribución: sin fondo ni adornos de la base, con sus textos fijos
  const def = defDe(diseno.base, ajustes.plantilla, ajustes.forma)
  const cambiado = JSON.stringify(ajustes) !== JSON.stringify(guardados)
  const cambiar = (p: Partial<Ajustes>, fuente = '') => {
    setVerVersion(null); setVerAntes(false)
    const a = ajRef.current
    const h = hist.current
    const ahora = Date.now()
    if (!(fuente && fuente === h.fuente && ahora - h.ultimo < 800)) { h.pasado.push(a); if (h.pasado.length > 100) h.pasado.shift() }
    h.futuro = []; h.ultimo = ahora; h.fuente = fuente
    const nuevo = { ...a, ...p }
    ajRef.current = nuevo
    setAjustes(nuevo)
    setVersionHist((n) => n + 1)
  }
  const deshacer = () => {
    const h = hist.current
    const previo = h.pasado.pop()
    if (!previo) return
    h.futuro.push(ajRef.current); h.fuente = ''
    ajRef.current = previo
    setAjustes(previo); setVersionHist((n) => n + 1)
  }
  const rehacer = () => {
    const h = hist.current
    const sig = h.futuro.pop()
    if (!sig) return
    h.pasado.push(ajRef.current); h.fuente = ''
    ajRef.current = sig
    setAjustes(sig); setVersionHist((n) => n + 1)
  }

  // La vista previa se pide 0,35 s después del último cambio (mover un deslizador no recarga en cada paso)
  const aMostrar = propuesta && verAntes ? propuesta.antes : ajustes
  const [enVista, setEnVista] = useState(aMostrar)
  useEffect(() => { const t = setTimeout(() => setEnVista(aMostrar), 350); return () => clearTimeout(t) }, [aMostrar])
  // Lo hecho a mano tampoco viaja en la dirección (puede ser largo): se deja en el servidor y va por su clave (?lb=)
  const libreJson = JSON.stringify({ libre: enVista.libre ?? null, entradas: enVista.entradas ?? null })
  const sinGuardar = JSON.stringify(enVista) !== JSON.stringify(guardados)
  const [claveLibre, setClaveLibre] = useState<{ json: string; clave: string } | null>(null)
  useEffect(() => {
    if (!sinGuardar || libreJson === JSON.stringify({ libre: null, entradas: null }) || claveLibre?.json === libreJson) return
    let vivo = true
    void accionBorradorLibre(enVista.libre ?? null, enVista.entradas ?? null).then((r) => { if (vivo && 'clave' in r && r.clave) setClaveLibre({ json: libreJson, clave: r.clave }) })
    return () => { vivo = false }
  }, [libreJson, sinGuardar]) // eslint-disable-line react-hooks/exhaustive-deps
  const ultimosParametros = useRef('')
  const parametros = useMemo(() => {
    const p = new URLSearchParams()
    if (productos.length) p.set('productos', productos.map((x) => x.id).join(','))
    if (verVersion) p.set('v', String(verVersion))
    else if (sinGuardar) {
      // La distribución de la IA no viaja en la dirección (es larga): la propuesta va por su clave; si no, la guardada
      const { plantilla, libre, entradas, ...resto } = enVista
      p.set('a', b64(JSON.stringify(resto)))
      if (plantilla && propuesta?.plantillaClave && JSON.stringify(plantilla) !== JSON.stringify(guardados.plantilla)) p.set('pl', propuesta.plantillaClave)
      if (libre || entradas) {
        // Mientras la clave no llega, queda la vista anterior (lo de a mano ya se ve: lo dibuja la pantalla)
        if (claveLibre?.json !== libreJson) return ultimosParametros.current || `v=${diseno.version}`
        p.set('lb', claveLibre.clave)
      }
    } else p.set('v', String(diseno.version))
    ultimosParametros.current = p.toString()
    return p.toString()
  }, [productos, verVersion, enVista, guardados, diseno.version, propuesta, sinGuardar, claveLibre, libreJson])

  const placa = placas[Math.min(elegida, placas.length - 1)]
  const lugar = placa?.lugar ?? null
  const colocados = ajustes.colocados ?? {}
  // Al cambiar de placa se deja de elegir; al cambiar un adorno, la vista cargada se mueve enseguida
  useEffect(() => setAdornoElegido(null), [lugar])
  useEffect(() => setSeleccion([]), [placa?.n])
  const aMano = modo === 'mano'
  const libreLugar: LugarLibre = (lugar && ajustes.libre?.[lugar]) || LUGAR_VACIO
  const paleta = useMemo(() => paletaDe(ajustes), [ajustes.destacado, ajustes.principal]) // eslint-disable-line react-hooks/exhaustive-deps
  const cambiarLibre = (l: LugarLibre, fuente = '') => {
    if (!lugar) return
    const libre = { ...(ajRef.current.libre ?? {}) }
    if (!Object.keys(l.cambios).length && !l.copias.length && !l.sumados.length) delete libre[lugar]
    else libre[lugar] = l
    cambiar({ libre: Object.keys(libre).length ? libre : undefined }, fuente)
  }
  const nombreLugar = (lugar && LUGARES[diseno.base]?.find((x) => x.clave === lugar)?.nombre) || placa?.nombre || ''
  useEffect(() => {
    if (lugar) (ajustes.colocados?.[lugar] ?? []).forEach((c, i) => moverEnVista(marcoVista.current, lugar, i, c))
  }, [ajustes.colocados, lugar])
  const conAdornos = editable && vista === 'placas' && !avisoElegido && !verVersion && !(propuesta && verAntes)
  const esPromo = diseno.base === 'promo'
  const rutaPlaca = (pl: Placa, historia = false) => `/render/diseno/${diseno.id}?placa=${pl.n}${historia ? '&historia=1' : ''}&${parametros}`
  const formatoVista = (pl: Placa, historia: boolean): FormatoVista => (historia ? 'historia' : pl.formato)

  async function cambiarProductos(ids: number[]) {
    const r = await accionMuestra(diseno.base, diseno.variante, ids, actual.forma ?? null)
    if ('error' in r) return setError(r.error ?? 'No se pudo.')
    setProductos(r.productos)
    setPlacas(r.placas)
    setElegida((i) => Math.min(i, r.placas.length - 1))
  }

  const hacer = (fn: () => Promise<{ error?: string } | { ok: true } | unknown>, exito?: string) => empezar(async () => {
    setError(null); setAviso(null)
    const r = (await fn()) as { error?: string } | undefined
    if (r && typeof r === 'object' && 'error' in r && r.error) setError(r.error)
    else { if (exito) setAviso(exito); router.refresh() }
  })

  const textoDeTipo = esPromo ? 'promos' : ajustes.plantilla ? 'carruseles Destacados (distribución hecha con IA)' : `carruseles ${def.nombre}`
  return (
    <>
      <Cabecera
        titulo={<>{diseno.nombre} {diseno.deEntrada && <span className="chip chip-titulo chip-ok">DE ENTRADA</span>}{diseno.oculto && <span className="chip chip-titulo chip-excluido">OCULTO</span>}</>}
        subtitulo={`Diseño de ${textoDeTipo} · versión ${diseno.version} · ${usos === 0 ? 'todavía sin piezas' : usos === 1 ? 'en 1 pieza' : `en ${usos} piezas`}`}
        miga={[{ texto: 'Creación', href: '/creacion' }, { texto: 'Diseños', href: '/creacion/disenos' }, { texto: diseno.nombre }]}
        acciones={
          <>
            <Link prefetch={false} className="btn" href={`/creacion/disenos/importar?diseno=${diseno.id}`}><Icono nombre="add_photo_alternate" />Ajustar con una captura</Link>
            <button className="btn" disabled={ocupado} onClick={() => hacer(() => accionDuplicar(diseno.id))}><Icono nombre="content_copy" />Duplicar</button>
            {editable && <button className="btn btn-pri" disabled={ocupado || !cambiado} onClick={() => hacer(() => accionGuardarVersion(diseno.id, ajustes), 'Se guardó la versión nueva.')}><Icono nombre="save" />Guardar versión</button>}
          </>
        }
      />
      <div className="dos-columnas">
        <MenuCreacion />
        <div className="columna-principal">
          {!editable && (
            <Aviso tono="verde" dato="Es un diseño aprobado: no se cambia." accion={<button className="btn btn-chico" disabled={ocupado} onClick={() => hacer(() => accionDuplicar(diseno.id))}>Duplicar</button>}>
              Duplicalo y cambiá la copia. Podés probar las perillas igual para ver cómo quedaría.
            </Aviso>
          )}
          {error && <p className="texto-error" role="alert">{error}</p>}
          {aviso && <p className="texto-ok" role="status">{aviso}</p>}
          {cambiado && (
            <Aviso tono="ambar" dato="Hay cambios sin guardar." accion={<span className="fila-chips">
              <button className="btn btn-chico" disabled={ocupado} onClick={() => setAjustes(guardados)}>Descartar</button>
              {editable && <button className="btn btn-chico btn-pri" disabled={ocupado} onClick={() => hacer(() => accionGuardarVersion(diseno.id, ajustes), 'Se guardó la versión nueva.')}>Guardar versión</button>}
            </span>}>
              {editable ? 'Se ven en la vista previa. Al guardar, los borradores que usan este diseño toman la versión nueva; lo ya exportado o publicado no cambia.' : 'Es solo para mirar: para quedártelos, duplicá el diseño.'}
            </Aviso>
          )}

          <div className={`editor-diseno ${aMano ? 'editor-a-mano' : ''}`}>
            {/* ---------- perillas ---------- */}
            <div className="editor-diseno-izquierda">
            <div className="segmentado selector-modo" role="tablist" aria-label="Cómo editar">
              <button type="button" role="tab" aria-selected={!aMano} className={!aMano ? 'segmentado-activo' : ''} onClick={() => setModo('perillas')}><Icono nombre="tune" tamano={16} />Perillas</button>
              <button type="button" role="tab" aria-selected={aMano} className={aMano ? 'segmentado-activo' : ''} onClick={() => { setModo('mano'); setVista('placas'); setAvisoElegido(null); setVerVersion(null); setPropuesta(null); setVerAntes(false) }}><Icono nombre="transform" tamano={16} />Editar a mano</button>
            </div>
            {aMano && lugar && (
              <PanelLibre base={diseno.base} lugar={lugar} nombreLugar={nombreLugar} libre={libreLugar} partes={partes} seleccion={seleccion} paleta={paleta} editable={editable}
                iman={iman} slogans={slogans} textosFijos={def.textos} textos={ajustes.textos} entradas={ajustes.entradas ?? {}} listaId={listaId}
                puedeDeshacer={hist.current.pasado.length > 0} puedeRehacer={hist.current.futuro.length > 0} enfocarTexto={enfocar}
                alElegir={setSeleccion} alCambiar={cambiarLibre} alTextos={(t) => cambiar({ textos: t }, 'textos')}
                alEntradas={(e) => cambiar({ entradas: Object.keys(e).length ? e : undefined }, 'entradas')} alIman={setIman} alDeshacer={deshacer} alRehacer={rehacer} />
            )}
            <PanelAdornos base={diseno.base} lugar={lugar} colocados={colocados} biblioteca={biblioteca} elegido={adornoElegido} editable={editable}
              enVista={vista === 'placas'} destacado={ajustes.destacado} alElegir={setAdornoElegido}
              alCambiar={(c) => cambiar({ colocados: c })} alSumarBiblioteca={(a) => setBiblioteca((b) => [...b, a])} />
            {!aMano && <PanelRetoque disenoId={diseno.id} ajustes={ajustes} ia={ia} deIA={!!ajustes.plantilla} editable={editable} propuesta={propuesta} verAntes={verAntes} ocupado={ocupado}
              alProponer={(p) => { setVerAntes(false); setVerVersion(null); setPropuesta(p); setAjustes(p.retoque.ajustes) }}
              alVerAntes={setVerAntes}
              alGuardar={() => propuesta && hacer(() => accionGuardarVersion(diseno.id, propuesta.retoque.ajustes, notaRetoque(propuesta.frase)), 'Se guardó la versión nueva con el retoque.')}
              alDescartar={() => { if (propuesta) setAjustes(propuesta.antes); setPropuesta(null); setVerAntes(false) }} />}
            {!aMano && <section className="tarjeta editor-ajustes" aria-label="Ajustes del diseño">
              <Colores titulo="Color destacado" ayuda={`Reemplaza al ${NOMBRE_COLOR[def.roles.destacado].toLowerCase()} del diseño aprobado`} valor={ajustes.destacado} alCambiar={(c) => cambiar({ destacado: c })} />
              <Colores titulo="Color principal" ayuda={`Reemplaza al ${NOMBRE_COLOR[def.roles.principal].toLowerCase()}`} valor={ajustes.principal} alCambiar={(c) => cambiar({ principal: c })} />
              {!ajustes.plantilla && <div className="campo">
                <span className="rotulo-columna">Fondo</span>
                <div className="muestras">
                  {Object.entries(FONDOS[def.grupoFondo]).map(([k, f]) => (
                    <button key={k} type="button" className={`muestra-fondo ${ajustes.fondo === k ? 'muestra-activa' : ''}`} aria-pressed={ajustes.fondo === k} onClick={() => cambiar({ fondo: k })}>
                      <span style={{ background: f.colores[0] }} aria-hidden="true" />{f.nombre}
                    </button>
                  ))}
                </div>
              </div>}
              <div className="campo">
                <span className="rotulo-columna">Letra de los títulos</span>
                <div className="segmentado" role="radiogroup" aria-label="Letra de los títulos">
                  {(Object.keys(LETRAS) as Letra[]).map((l) => <button key={l} type="button" role="radio" aria-checked={ajustes.letra === l} className={ajustes.letra === l ? 'segmentado-activo' : ''} onClick={() => cambiar({ letra: l })}>{LETRAS[l].nombre}</button>)}
                </div>
                <label className="casilla-texto"><input type="checkbox" checked={ajustes.mayusculas} onChange={(e) => cambiar({ mayusculas: e.target.checked })} /><span>Títulos en mayúsculas</span></label>
              </div>
              <Deslizador titulo="Tamaño de títulos y nombres" valor={ajustes.escalaTitulo} rango={ESCALA.titulo} alCambiar={(v) => cambiar({ escalaTitulo: v })} />
              {def.conPrecio && <Deslizador titulo="Tamaño del precio" valor={ajustes.escalaPrecio} rango={ESCALA.precio} alCambiar={(v) => cambiar({ escalaPrecio: v })} />}
              {def.adornos.length > 0 && <div className="campo">
                <span className="rotulo-columna">Adornos</span>
                {def.adornos.map((a) => (
                  <label key={a.clave} className="casilla-texto"><input type="checkbox" checked={ajustes.adornos[a.clave] !== false} onChange={(e) => cambiar({ adornos: { ...ajustes.adornos, [a.clave]: e.target.checked } })} /><span>{a.nombre}</span></label>
                ))}
              </div>}
              <div className="campo">
                <span className="rotulo-columna">Textos fijos</span>
                {def.textos.map((t) => (
                  <label key={t.clave} className="campo">
                    <span className="texto-chico">{t.nombre}</span>
                    <input className="input" value={ajustes.textos[t.clave] ?? t.defecto} maxLength={t.max} placeholder={t.defecto}
                      onChange={(e) => cambiar({ textos: { ...ajustes.textos, [t.clave]: e.target.value } })}
                      onBlur={(e) => !e.target.value.trim() && cambiar({ textos: { ...ajustes.textos, [t.clave]: t.defecto } })} />
                  </label>
                ))}
              </div>
              <p className="texto-chico">Logo, tienda, WhatsApp e Instagram salen de Configuración. Los colores son solo los de la marca. Para mover, ocultar o sumar partes, usá «Editar a mano».{ajustes.plantilla ? ' La distribución la armó la IA: también se puede cambiar con «Retoque escrito».' : ''}</p>
            </section>}
            </div>

            <div className="editor-diseno-derecha">
            {/* ---------- vista previa ---------- */}
            <section className="editor-vista-diseno" aria-label="Vista previa">
              <div className="segmentado selector-vista" role="tablist" aria-label="Qué ver">
                {([['placas', esPromo ? 'Placas' : 'Carrusel'], ...(esPromo || aMano ? [] : [['historia', 'Historia']]), ...(aMano ||diseno.base === 'hojas' || diseno.base === 'catalogo' || formaSinVideo(actual.forma) ? [] : [['reel', 'Video']])] as [Vista, string][]).map(([k, t]) => (
                  <button key={k} type="button" role="tab" aria-selected={vista === k} className={vista === k ? 'segmentado-activo' : ''} onClick={() => { setVista(k); setAvisoElegido(null) }}>{t}</button>
                ))}
              </div>
              {aMano && <p className="texto-chico">Se edita la placa del feed: la historia y los videos se acomodan solos.{esPromo ? ' En promos, la historia es su propia placa.' : ''}</p>}
              {verVersion && <p className="texto-chico">Mirando la versión {verVersion}. <button className="enlace" onClick={() => setVerVersion(null)}>Volver a la actual</button></p>}
              {avisoElegido && (
                <p className="texto-chico">Mirando el aviso de <b>{avisoElegido.nombre}</b> (versión guardada, con los productos de la prueba). <button className="enlace" onClick={() => setAvisoElegido(null)}>Volver a la vista</button></p>
              )}
              {captura && (
                <label className="casilla-texto"><input type="checkbox" checked={conCaptura} onChange={(e) => setConCaptura(e.target.checked)} /><span>Ver la captura al lado</span></label>
              )}
              <div className={captura && conCaptura ? 'comparar-captura' : undefined}>
              {captura && conCaptura && (
                <figure className="comparar-captura-imagen">
                  <img src={`/api/disenos/capturas/${captura.id}/${capturaVista}`} alt="La captura" />
                  {captura.imagenes > 1 && (
                    <figcaption className="fila-chips">
                      {Array.from({ length: captura.imagenes }, (_, i) => <button key={i} type="button" className={`btn btn-chico ${i === capturaVista ? 'btn-pri' : ''}`} onClick={() => setCapturaVista(i)}>Captura {i + 1}</button>)}
                    </figcaption>
                  )}
                </figure>
              )}
              <div className="editor-vista" ref={marcoVista}>
                {avisoElegido ? <VistaPlaca ruta={avisoElegido.ruta} formato={avisoElegido.formato} marcas={avisoElegido.problema.caja ? [avisoElegido.problema.caja] : []} />
                  : vista === 'reel'
                  ? <VistaPlaca ruta={`/render/diseno/${diseno.id}?video=reel&vista=1&${parametros}`} formato="historia" />
                  : placa && (
                    <VistaPlaca ruta={rutaPlaca(placa, vista === 'historia')} formato={formatoVista(placa, vista === 'historia')}>
                      {aMano && lugar && vista === 'placas' && !verVersion && (
                        <CapaLibre key={placa.n} lugar={libreLugar} alto={ALTO_LUGAR(placa.formato === 'historia' ? 'historia' : lugar)} paleta={paleta} contexto={contexto} seleccion={seleccion} iman={iman} editable={editable}
                          alElegir={setSeleccion} alCambiar={cambiarLibre} alMedir={setPartes} alEditarTexto={() => setEnfocar((n) => n + 1)} />
                      )}
                      {!aMano && conAdornos && lugar && (
                        <CapaAdornos lista={colocados[lugar] ?? []} lugar={lugar} alto={placa.formato === 'historia' ? 1920 : 1350} elegido={adornoElegido} alElegir={setAdornoElegido}
                          alCambiar={(i, c) => cambiar({ colocados: { ...colocados, [lugar]: (colocados[lugar] ?? []).map((x, k) => (k === i ? c : x)) } })} />
                      )}
                    </VistaPlaca>
                  )}
                {vista !== 'reel' && !avisoElegido && (
                  <div className="tira-placas" role="tablist" aria-label="Placas">
                    {placas.map((p, i) => (
                      <button key={p.n} role="tab" aria-selected={p === placa} className={`tira-placa ${p === placa ? 'tira-placa-activa' : ''}`} onClick={() => setElegida(i)}>
                        <MiniPlaca ruta={rutaPlaca(p, vista === 'historia')} formato={formatoVista(p, vista === 'historia')} />
                        <span>{p.nombre}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              </div>
              {vista === 'reel' && <p className="texto-chico">Así se ve el reel ({FORMATOS_VIDEO.reel.ancho}×{FORMATOS_VIDEO.reel.alto}). Los videos solo toman colores, letra, adornos y textos.</p>}

            </section>

            {/* ---------- datos, acciones y versiones ---------- */}
            <aside className="editor-lado-diseno">
              {captura && (
                <section className="tarjeta captura-diseno" aria-label="Captura de la que salió">
                  <span className="rotulo-columna"><Icono nombre="photo_library" tamano={16} /> {captura.modo === 'nuevo' ? 'Diseño nuevo desde la captura' : 'Ajustado desde la captura'}</span>
                  <div className="captura-imagenes">
                    {Array.from({ length: captura.imagenes }, (_, i) => (
                      <a key={i} href={`/api/disenos/capturas/${captura.id}/${i}`} target="_blank" rel="noreferrer" title="Ver la captura entera">
                        <img src={`/api/disenos/capturas/${captura.id}/${i}`} alt={`Captura ${i + 1}`} />
                      </a>
                    ))}
                  </div>
                  {captura.explicacion && <p className="texto-chico">{captura.explicacion}</p>}
                  {captura.avisos.map((a, i) => <p key={i} className="texto-chico retoque-no"><Icono nombre="info" tamano={14} /> {a}</p>)}
                  <p className="texto-chico">Solo se toman la distribución, los colores (llevados a los de la marca) y el estilo: nunca el logo ni los textos de la captura.</p>
                  {diseno.oculto ? (
                    <>
                      <p className="texto-chico"><b>Está oculto</b> hasta que lo apruebes: compará y, si te gusta, mostralo para usarlo en las piezas.</p>
                      <div className="fila-chips">
                        <button className="btn btn-chico btn-pri" disabled={ocupado} onClick={() => hacer(() => accionAprobarCaptura(diseno.id), 'Listo: ya se puede elegir en las piezas.')}><Icono nombre="check" tamano={16} />Aprobar y mostrar</button>
                        {usos === 0 && <button className="btn btn-chico" disabled={ocupado} onClick={() => { if (confirm('¿Descartar este diseño? Se borran el diseño y la captura.')) hacer(() => accionBorrar(diseno.id)) }}><Icono nombre="delete" tamano={16} />Descartar</button>}
                      </div>
                    </>
                  ) : <p className="texto-chico">Aprobado: se puede elegir en las piezas.</p>}
                </section>
              )}
              <PanelRevision disenoId={diseno.id} inicial={revisiones} cambiado={cambiado} elegido={avisoElegido} alElegir={setAvisoElegido} />
              <div className="tarjeta productos-prueba">
                <span className="rotulo-columna">Productos de prueba</span>
                <p className="texto-chico">Se eligen solos los difíciles (nombre largo, nombre corto y uno a granel). Cambialos para ver cómo queda con otros.</p>
                <div className="fila-chips">
                  {productos.map((p) => (
                    <span key={p.id} className="chip chip-editable">
                      {p.foto && <img {...imagenMini(p.foto, 20)} alt="" className="chip-foto" />}{p.nombre}{p.tipo === 'granel' ? ' (granel)' : ''}
                      {productos.length > 1 && <button type="button" aria-label={`Sacar «${p.nombre}»`} onClick={() => cambiarProductos(productos.filter((x) => x.id !== p.id).map((x) => x.id))}><Icono nombre="close" tamano={14} /></button>}
                    </span>
                  ))}
                  <button className="btn btn-chico" onClick={() => cambiarProductos([])}><Icono nombre="refresh" tamano={16} />Los automáticos</button>
                </div>
                {productos.length < 6 && (
                  <Buscador listaId={listaId} presentes={new Set(productos.map((p) => p.id))} buscar={buscarParaPromo} textoBoton="Probar" placeholder="Buscar otro producto para probar…" cerrarAlSumar
                    alSumar={async (ids) => { await cambiarProductos([...productos.map((p) => p.id), ...ids]) }} />
                )}
              </div>
              <section className="tarjeta">
                <span className="rotulo-columna">Nombre</span>
                {editable ? (
                  <div className="fila-chips">
                    <input className="input" value={nombre} maxLength={60} onChange={(e) => setNombre(e.target.value)} aria-label="Nombre del diseño" />
                    {nombre.trim() !== diseno.nombre && <button className="btn btn-chico" disabled={ocupado || !nombre.trim()} onClick={() => hacer(() => accionRenombrar(diseno.id, nombre))}>Guardar</button>}
                  </div>
                ) : <b>{diseno.nombre}</b>}
                <div className="fila-chips">
                  {!diseno.deEntrada && <button className="btn btn-chico" disabled={ocupado} onClick={() => hacer(() => accionDeEntrada(diseno.id), 'Ahora es el de entrada.')}><Icono nombre="star" tamano={16} />Usar de entrada</button>}
                  {!diseno.deEntrada && <button className="btn btn-chico" disabled={ocupado} onClick={() => hacer(() => accionOcultar(diseno.id, !diseno.oculto))}><Icono nombre={diseno.oculto ? 'visibility' : 'visibility_off'} tamano={16} />{diseno.oculto ? 'Mostrar' : 'Ocultar'}</button>}
                  {editable && !diseno.deEntrada && usos === 0 && (
                    <button className="btn btn-chico" disabled={ocupado} onClick={() => { if (confirm(`¿Borrar «${diseno.nombre}»? No se puede deshacer.`)) hacer(() => accionBorrar(diseno.id)) }}><Icono nombre="delete" tamano={16} />Borrar</button>
                  )}
                </div>
                <p className="texto-chico">
                  {diseno.deEntrada ? `Las ${textoDeTipo} nuevas salen con este diseño.` : diseno.oculto ? 'Oculto: no se ofrece en las piezas nuevas ni al alternar.' : ''}
                  {editable && !diseno.deEntrada && usos > 0 ? ' Lo usan piezas: no se puede borrar (se puede ocultar).' : ''}
                </p>
              </section>
              <section className="tarjeta">
                <span className="rotulo-columna">Versiones</span>
                <ol className="lista-versiones">
                  {versiones.map((v) => (
                    <li key={v.numero} className={verVersion === v.numero || (!verVersion && v.numero === diseno.version) ? 'version-vista' : ''}>
                      <div><b>v{v.numero}</b>{v.numero === diseno.version && <span className="chip chip-mini chip-ok">ACTUAL</span>} <span className="texto-chico">{fecha(v.creadoEn)}</span></div>
                      <span className="texto-chico">{v.nota || 'sin cambios'}</span>
                      {v.numero !== diseno.version && (
                        <span className="fila-chips">
                          <button className="btn btn-chico" onClick={() => { setAjustes(guardados); setVerVersion(verVersion === v.numero ? null : v.numero) }}>{verVersion === v.numero ? 'Dejar de ver' : 'Ver'}</button>
                          {editable && <button className="btn btn-chico" disabled={ocupado} onClick={() => hacer(() => accionVolverAVersion(diseno.id, v.numero), `Se volvió a la v${v.numero} (queda como versión nueva).`)}>Volver a esta</button>}
                        </span>
                      )}
                    </li>
                  ))}
                </ol>
              </section>
            </aside>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}

function Colores({ titulo, ayuda, valor, alCambiar }: { titulo: string; ayuda: string; valor: ColorMarca; alCambiar: (c: ColorMarca) => void }) {
  return (
    <div className="campo">
      <span className="rotulo-columna">{titulo}</span>
      <div className="muestras" role="radiogroup" aria-label={titulo}>
        {(Object.keys(COLORES) as ColorMarca[]).map((c) => (
          <button key={c} type="button" role="radio" aria-checked={valor === c} title={NOMBRE_COLOR[c]} className={`muestra-color ${valor === c ? 'muestra-activa' : ''}`} onClick={() => alCambiar(c)}>
            <span style={{ background: COLORES[c] }} aria-hidden="true" />{NOMBRE_COLOR[c]}
          </button>
        ))}
      </div>
      <span className="texto-chico">{ayuda}</span>
    </div>
  )
}

function Deslizador({ titulo, valor, rango, alCambiar }: { titulo: string; valor: number; rango: { min: number; max: number }; alCambiar: (v: number) => void }) {
  return (
    <label className="campo">
      <span className="rotulo-columna">{titulo}: {pct(valor)}</span>
      <input type="range" min={rango.min} max={rango.max} step={0.05} value={valor} onChange={(e) => alCambiar(Number(e.target.value))} />
    </label>
  )
}
