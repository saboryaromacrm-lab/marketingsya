'use client'

import { useCallback, useEffect, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Aviso } from '@/components/Aviso'
import { Cabecera } from '@/components/Cabecera'
import { Icono } from '@/components/Icono'
import { Buscador } from '@/components/piezas/Editor'
import type { AcomodoSubida, FormaSubida, TipoSubida } from '@/lib/db/esquema'
import { imagenMini } from '@/lib/miniaturas'
import { mmss } from '@/lib/video/propios/reglas'
import type { ArchivoVista, SubidaVista } from '@/lib/subidas/datos'
import {
  ACOMODOS, claseDe, cuentaArchivos, FORMAS, MAX_DURACION, MAX_FOTO, MAX_VIDEO, medidaDestino, necesitaAcomodo, ORDEN_TIPOS, problemaArchivo, problemasSubida, textoAcomodo, TIPOS,
} from '@/lib/subidas/reglas'
import { buscarParaPromo } from '../../../promos/acciones'
import { accionInfoProductos } from '../../../creacion/videos/acciones'
import {
  accionAcomodarArchivo, accionBorrarSubida, accionCambiarSubida, accionDuplicarSubida, accionMisVideosListos, accionOrdenarArchivos, accionSacarArchivo, accionSumarDeMisVideos, accionVerSubida,
} from '../acciones'
import { VistaAcomodo } from '../VistaAcomodo'

type Carga = { clave: string; nombre: string; tamano: number; enviado: number; id: number | null; estado: 'esperando' | 'subiendo' | 'error'; error: string | null }
type VideoBiblioteca = Awaited<ReturnType<typeof accionMisVideosListos>>[number]

const mb = (n: number) => (n < 1048576 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1048576).toLocaleString('es-AR', { maximumFractionDigits: n < 10 * 1048576 ? 1 : 0 })} MB`)
const fechaHora = (iso: string) => new Date(iso).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'America/Argentina/Cordoba' })
const ESTADO_PUB: Record<string, string> = { programada: 'Programada', publicando: 'Publicando', reintentando: 'Reintentando', publicada: 'Publicada', parcial: 'Salió en parte', error: 'Falló', cancelada: 'Cancelada' }
const LUGAR: Record<string, string> = { feed: 'feed', historia: 'historia', reel: 'reel' }

/** Sube un archivo en pedazos; si se corta un pedazo, sigue desde lo que llegó (hasta 4 veces seguidas). */
async function subirArchivo(subida: number, archivo: File, alAvanzar: (n: number) => void, alCrear: (id: number) => void, cancelado: () => boolean) {
  const r = await fetch(`/api/subidas/${subida}/archivos`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ nombre: archivo.name, tamano: archivo.size, tipo: archivo.type }) })
  const j = await r.json().catch(() => ({ error: 'No se pudo empezar la subida.' }))
  if (!r.ok || j.error) throw new Error(j.error ?? 'No se pudo empezar la subida.')
  const id: number = j.id, tam: number = j.pedazo
  alCrear(id)
  let desde = 0, fallos = 0
  while (desde < archivo.size) {
    if (cancelado()) throw new Error('Cancelada.')
    try {
      const p = await fetch(`/api/subidas/${subida}/archivos/${id}?desde=${desde}`, { method: 'PUT', body: archivo.slice(desde, Math.min(archivo.size, desde + tam)) })
      const x = await p.json().catch(() => ({}))
      if (typeof x.recibido === 'number') desde = x.recibido
      else throw new Error(x.error ?? 'Se cortó la subida.')
      fallos = 0
      alAvanzar(desde)
    } catch (e) {
      if (++fallos > 4) throw e instanceof Error ? e : new Error('Se cortó la subida.')
      await new Promise((ok) => setTimeout(ok, 1500 * fallos))
    }
  }
  const t = await fetch(`/api/subidas/${subida}/archivos/${id}`, { method: 'POST' })
  const tj = await t.json().catch(() => ({}))
  if (!t.ok || tj.error) throw new Error(tj.error ?? 'No se pudo preparar el archivo.')
}

export function Subida({ inicial }: { inicial: SubidaVista }) {
  const router = useRouter()
  const [s, setS] = useState(inicial)
  const [titulo, setTitulo] = useState(inicial.titulo)
  const [cargas, setCargas] = useState<Carga[]>([])
  const [error, setError] = useState<string | null>(null)
  const [arrastrando, setArrastrando] = useState(false)
  const [arrastrado, setArrastrado] = useState<number | null>(null)
  const [eligiendo, setEligiendo] = useState(false)
  const [pendiente, empezar] = useTransition()
  const cancelados = useRef(new Set<string>())
  const input = useRef<HTMLInputElement>(null)
  const cola = useRef<{ clave: string; archivo: File }[]>([])
  const corriendo = useRef(false)
  const ids = useRef(new Map<string, number>())

  const bloqueada = s.cerrada
  const t = TIPOS[s.tipo]
  const enCarga = new Set(cargas.map((c) => c.id).filter((x): x is number => x != null))
  const archivos = s.archivos.filter((a) => !enCarga.has(a.id))
  const activos = s.archivos.filter((a) => a.estado !== 'error').length + cargas.filter((c) => c.id == null && c.estado !== 'error').length
  const problemas = problemasSubida(s.tipo, s.forma, s.archivos.map((a) => ({ ...a })))
  const hayQueEsperar = cargas.some((c) => c.estado !== 'error') || s.archivos.some((a) => a.estado === 'preparando')

  const refrescar = useCallback(async () => {
    const x = await accionVerSubida(s.id)
    if (x) setS(x)
  }, [s.id])

  // Mientras algo se sube o se prepara, se mira cada 2,5 s (los videos se comprimen en la cola)
  useEffect(() => {
    if (!hayQueEsperar) return
    const id = setInterval(() => { if (!document.hidden) void refrescar() }, 2500)
    return () => clearInterval(id)
  }, [hayQueEsperar, refrescar])

  const aplicar = (r: { error: string } | { ok: true; subida: SubidaVista | null }) => {
    if ('error' in r) setError(r.error)
    else if (r.subida) { setS(r.subida); setError(null) }
  }

  async function siguiente() {
    if (corriendo.current) return
    corriendo.current = true
    while (cola.current.length) {
      const { clave, archivo } = cola.current.shift()!
      if (cancelados.current.has(clave)) continue
      setCargas((cs) => cs.map((c) => (c.clave === clave ? { ...c, estado: 'subiendo' } : c)))
      try {
        await subirArchivo(s.id, archivo, (n) => setCargas((cs) => cs.map((c) => (c.clave === clave ? { ...c, enviado: n } : c))), (id) => { ids.current.set(clave, id); setCargas((cs) => cs.map((c) => (c.clave === clave ? { ...c, id } : c))) }, () => cancelados.current.has(clave))
        await refrescar()
        setCargas((cs) => cs.filter((c) => c.clave !== clave))
      } catch (e) {
        if (cancelados.current.has(clave)) continue
        // Si ya llegó al servidor, la fila del servidor muestra el error (con «Sacar»); si no, queda la de la carga
        if (ids.current.has(clave)) { await refrescar(); setCargas((cs) => cs.filter((c) => c.clave !== clave)) }
        else setCargas((cs) => cs.map((c) => (c.clave === clave ? { ...c, estado: 'error', error: e instanceof Error ? e.message : 'Se cortó la subida.' } : c)))
      }
    }
    corriendo.current = false
  }

  function elegir(lista: FileList | File[]) {
    setError(null)
    let hay = activos
    const nuevas: Carga[] = []
    for (const archivo of Array.from(lista)) {
      const problema = problemaArchivo(s.tipo, { nombre: archivo.name, tamano: archivo.size, tipoMime: archivo.type }, hay)
      if (problema) { setError(`«${archivo.name}»: ${problema}`); continue }
      const clave = `${Date.now()}-${Math.random()}`
      nuevas.push({ clave, nombre: archivo.name, tamano: archivo.size, enviado: 0, id: null, estado: 'esperando', error: null })
      cola.current.push({ clave, archivo })
      hay++
    }
    if (!nuevas.length) return
    setCargas((cs) => [...cs, ...nuevas])
    void siguiente()
  }

  function cancelar(c: Carga) {
    cancelados.current.add(c.clave)
    setCargas((cs) => cs.filter((x) => x.clave !== c.clave))
    if (c.id != null) empezar(async () => aplicar(await accionSacarArchivo(s.id, c.id!)))
  }

  const cambiar = (c: Parameters<typeof accionCambiarSubida>[1]) => empezar(async () => aplicar(await accionCambiarSubida(s.id, c)))
  const mover = (desde: number, hasta: number) => {
    if (hasta < 0 || hasta >= archivos.length || desde === hasta) return
    const ids = archivos.map((a) => a.id)
    const [x] = ids.splice(desde, 1)
    ids.splice(hasta, 0, x)
    // Se ve el orden nuevo enseguida; después llega el del servidor
    setS((v) => ({ ...v, archivos: ids.map((id, i) => ({ ...v.archivos.find((a) => a.id === id)!, orden: i })).concat(v.archivos.filter((a) => !ids.includes(a.id))) }))
    empezar(async () => aplicar(await accionOrdenarArchivos(s.id, ids)))
  }

  const acepta = [t.acepta.includes('foto') && 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp', t.acepta.includes('video') && 'video/*,.mov,.mp4,.webm,.m4v'].filter(Boolean).join(',')
  const queSube = t.acepta.length === 2 ? 'fotos y videos' : t.acepta[0] === 'foto' ? 'la foto' : 'el video'
  const ultimaPub = s.publicaciones[0]

  return (
    <div className="contenido">
      <Cabecera
        titulo={<>{s.titulo} <span className="chip chip-titulo">SUBIDA</span></>}
        subtitulo={bloqueada ? 'Queda guardada para siempre, con lo que salió y dónde.' : 'Subí tus fotos y videos tal cual: se acomodan solos a cada lugar.'}
        miga={[{ texto: 'Publicaciones', href: '/publicaciones' }, { texto: 'Subir', href: '/publicaciones/subir' }, { texto: s.titulo }]}
        acciones={
          <>
            <button type="button" className="btn" disabled={pendiente} onClick={() => empezar(async () => {
              const r = await accionDuplicarSubida(s.id)
              if ('error' in r) setError(r.error)
              else router.push(`/publicaciones/subir/${r.id}`)
            })}><Icono nombre="content_copy" />Duplicar</button>
            {!bloqueada && (
              <button type="button" className="btn" disabled={pendiente || s.publicaciones.some((p) => p.estado === 'programada' || p.estado === 'publicando' || p.estado === 'reintentando')} onClick={() => {
                if (!confirm(`¿Borrar «${s.titulo}» con sus archivos? No se puede deshacer.`)) return
                empezar(async () => {
                  const r = await accionBorrarSubida(s.id)
                  if ('error' in r) setError(r.error)
                  else router.push('/creacion/piezas?ver=subidas')
                })
              }}><Icono nombre="delete" />Borrar</button>
            )}
          </>
        }
      />
      {bloqueada && (
        <Aviso tono="verde" dato={ultimaPub?.estado === 'programada' ? 'Está programada:' : 'Ya salió:'}>
          los archivos quedan como {ultimaPub?.estado === 'programada' ? 'van a salir' : 'salieron'}, guardados para siempre. Para cambiar algo, duplicala{ultimaPub?.estado === 'programada' ? ' o cancelala en Publicaciones' : ''}.
        </Aviso>
      )}
      {error && <p className="texto-error" role="alert">{error}</p>}

      <div className="subida">
        <section className="tarjeta subida-principal" aria-label="Archivos">
          <span className="rotulo-columna">¿Qué publicás?</span>
          <div className="subida-tipos" role="radiogroup" aria-label="Qué publicás">
            {ORDEN_TIPOS.map((k) => (
              <button key={k} type="button" role="radio" aria-checked={s.tipo === k} disabled={bloqueada || pendiente} className={`opcion-captura subida-tipo ${s.tipo === k ? 'opcion-activa' : ''}`} onClick={() => s.tipo !== k && cambiar({ tipo: k })}>
                <Icono nombre={TIPOS[k].icono} />
                <b>{TIPOS[k].nombre}</b>
                <span className="texto-chico">{TIPOS[k].detalle}</span>
              </button>
            ))}
          </div>

          {!bloqueada && activos < t.maximo && (
            <label
              className={`subida-videos ${arrastrando ? 'subida-videos-activa' : ''}`}
              onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setArrastrando(true) } }}
              onDragLeave={() => setArrastrando(false)}
              onDrop={(e) => { if (!e.dataTransfer.files.length) return; e.preventDefault(); setArrastrando(false); elegir(e.dataTransfer.files) }}
            >
              <span className="subida-videos-icono"><Icono nombre="cloud_upload" tamano={30} /></span>
              <span className="subida-videos-texto">
                <b>Subí {queSube}</b>
                <small>
                  Arrastralos acá o elegilos (en el celular, de la galería o con la cámara).{' '}
                  {t.acepta.includes('foto') && `Fotos JPG, PNG o WebP hasta ${mb(MAX_FOTO)}. `}
                  {t.acepta.includes('video') && `Videos MP4, MOV o WEBM hasta ${mb(MAX_VIDEO)} y ${MAX_DURACION / 60} minutos${s.tipo === 'reel' ? '' : ' (en carrusel e historias, hasta 60 s)'}. `}
                  Van tal cual: se guarda una copia preparada (JPEG y video en 1080p).
                </small>
              </span>
              <span className="fila-chips">
                <span className="btn btn-pri" role="button" onClick={(e) => { e.preventDefault(); input.current?.click() }}><Icono nombre="add_photo_alternate" />Elegir {t.maximo === 1 ? 'archivo' : 'archivos'}</span>
                {t.acepta.includes('video') && <span className="btn" role="button" onClick={(e) => { e.preventDefault(); setEligiendo(true) }}><Icono nombre="video_library" />Elegir de Mis videos</span>}
              </span>
              <input ref={input} type="file" accept={acepta} multiple={t.maximo > 1} hidden onChange={(e) => { if (e.target.files) elegir(e.target.files); e.target.value = '' }} />
            </label>
          )}

          {cargas.map((c) => (
            <div key={c.clave} className="carga-video">
              <Icono nombre={c.estado === 'error' ? 'error' : claseDe(c.nombre) === 'video' ? 'movie' : 'image'} />
              <div className="carga-video-cuerpo">
                <div className="carga-video-fila"><b>{c.nombre}</b><span className="texto-chico">{c.estado === 'error' ? c.error : c.estado === 'esperando' ? `${mb(c.tamano)} · esperando` : `${mb(c.tamano)} · subiendo ${Math.floor((c.enviado / c.tamano) * 100)} %`}</span></div>
                <div className="barra-avance"><i style={{ width: `${(c.enviado / c.tamano) * 100}%` }} /></div>
              </div>
              <button type="button" className="btn btn-chico" onClick={() => cancelar(c)}>{c.estado === 'error' ? 'Cerrar' : 'Cancelar'}</button>
            </div>
          ))}

          {archivos.length > 0 && (
            <div className="subida-lista">
              <span className="rotulo-columna">{s.tipo === 'historias' ? 'Historias en este orden' : s.tipo === 'carrusel' ? 'Carrusel en este orden' : 'Archivo'} · {cuentaArchivos(archivos.map((a) => a.clase))}</span>
              {archivos.map((a, i) => (
                <FilaArchivo
                  key={a.id} a={a} i={i} total={archivos.length} tipo={s.tipo} forma={s.forma} bloqueada={bloqueada || pendiente} arrastrado={arrastrado === i}
                  alMover={mover} alAcomodar={(ac) => empezar(async () => aplicar(await accionAcomodarArchivo(s.id, a.id, ac)))}
                  alSacar={() => empezar(async () => aplicar(await accionSacarArchivo(s.id, a.id)))}
                  alArrastrar={setArrastrado}
                />
              ))}
              {!bloqueada && archivos.length > 1 && <p className="texto-chico">Arrastrá las filas o usá las flechas para cambiar el orden.</p>}
            </div>
          )}
        </section>

        <section className="tarjeta subida-lateral" aria-label="Datos">
          <label className="campo">
            <span className="rotulo-columna">Nombre (para encontrarla después)</span>
            <input className="input" value={titulo} maxLength={80} onChange={(e) => setTitulo(e.target.value)} onBlur={() => titulo.trim() !== s.titulo && cambiar({ titulo })} />
          </label>
          {(s.tipo === 'foto' || s.tipo === 'carrusel') && (
            <div className="campo">
              <span className="rotulo-columna">Forma {s.tipo === 'carrusel' ? 'del carrusel' : 'de la foto'}</span>
              <div className="segmentado" role="radiogroup" aria-label="Forma">
                {(Object.keys(FORMAS) as FormaSubida[]).filter((f) => f !== 'original' || s.tipo === 'foto').map((f) => (
                  <button key={f} type="button" role="radio" aria-checked={s.forma === f} disabled={bloqueada || pendiente} className={s.forma === f ? 'segmentado-activo' : ''} onClick={() => s.forma !== f && cambiar({ forma: f })}>{FORMAS[f]}</button>
                ))}
              </div>
              <span className="texto-chico">{s.tipo === 'carrusel' ? 'Instagram recorta todo el carrusel a la misma forma: la elegís acá y cada archivo se acomoda.' : s.forma === 'original' ? 'Sale con su forma, si está entre 4:5 (vertical) y 1,91:1 (apaisada); si no, se acomoda.' : 'La foto se acomoda a esta forma.'}</span>
            </div>
          )}
          {(s.tipo === 'reel' || s.tipo === 'historias') && <p className="texto-chico">{s.tipo === 'reel' ? 'El reel sale en 1080×1920 (vertical).' : 'Cada historia sale en 1080×1920 (vertical).'} Lo que no tiene esa forma se acomoda como elijas en cada archivo.</p>}

          <div className="campo">
            <span className="rotulo-columna">Productos que aparecen (opcional)</span>
            <span className="texto-chico">Para encontrarla después y para que la IA sepa qué se ve al escribir el texto.</span>
            {s.productos.length > 0 && (
              <div className="fila-chips">
                {s.productos.map((p) => (
                  <span key={p.id} className="chip chip-editable">{p.nombre}<button type="button" aria-label={`Sacar ${p.nombre}`} onClick={() => cambiar({ productos: s.productos.filter((x) => x.id !== p.id).map((x) => x.id) })}><Icono nombre="close" tamano={14} /></button></span>
                ))}
              </div>
            )}
            <Buscador listaId={3} presentes={new Set(s.productos.map((p) => p.id))} buscar={buscarParaPromo} textoBoton="Sumar" placeholder="Buscar productos…" cerrarAlSumar alSumar={async (ids) => {
              const info = await accionInfoProductos(ids)
              const r = await accionCambiarSubida(s.id, { productos: [...s.productos.map((p) => p.id), ...info.map((x) => x.id)] })
              aplicar(r)
            }} />
          </div>

          <span className="rotulo-columna publicar-rotulo">Antes de publicar</span>
          <ul className="lista-pruebas">
            {problemas.length ? problemas.map((p, i) => <li key={i} className="prueba-mal"><Icono nombre="error" tamano={18} />{p}</li>)
              : <li><Icono nombre="check_circle" tamano={18} />{cuentaArchivos(s.archivos.map((a) => a.clase))}, {s.tipo === 'reel' ? 'listo para el reel' : s.tipo === 'historias' ? `${s.archivos.length === 1 ? 'lista para la historia' : 'listas para las historias'}` : 'listo para el feed'}</li>}
          </ul>
          {problemas.length || hayQueEsperar
            ? <button type="button" className="btn btn-pri publicar-boton" disabled><Icono nombre="send" />{bloqueada ? 'Publicar de nuevo' : 'Seguir a publicar'}</button>
            : <Link prefetch={false} className="btn btn-pri publicar-boton" href={`/publicaciones/nueva?subida=${s.id}`}><Icono nombre="send" />{bloqueada ? 'Publicar de nuevo' : 'Seguir a publicar'}</Link>}
          <p className="texto-chico">En la pantalla siguiente ves cómo queda, escribís el texto (o lo escribe la IA mirando las fotos) y elegís dónde y cuándo sale.</p>
        </section>
      </div>

      {s.publicaciones.length > 0 && (
        <section className="tarjeta subida-registro" aria-label="Registro">
          <h2 className="titulo-seccion">Registro</h2>
          <p className="texto-chico">Creada el {fechaHora(s.creadoEn)}. Todo lo que salió queda acá con sus archivos.</p>
          {s.publicaciones.map((p) => (
            <article key={p.id} className="registro-publicacion">
              <div className="fila-separada">
                <span><span className={`chip ${p.estado === 'publicada' ? 'chip-ok' : p.estado === 'error' ? 'chip-error' : p.estado === 'cancelada' ? '' : 'chip-en_cola'}`}>{ESTADO_PUB[p.estado] ?? p.estado}</span> <span className="texto-chico">{p.terminadoEn ? fechaHora(p.terminadoEn) : `para el ${fechaHora(p.programadaPara)}`}</span></span>
                <span className="fila-chips">
                  {p.promocionable && <Link prefetch={false} className="btn btn-chico" href={`/pautas/nueva?publicacion=${p.id}`}><Icono nombre="campaign" tamano={16} />Promocionar</Link>}
                  <Link prefetch={false} className="btn btn-chico" href={`/publicaciones?nueva=${p.id}`}><Icono nombre="open_in_new" tamano={16} />En Publicaciones</Link>
                </span>
              </div>
              <ul className="registro-destinos">
                {p.destinos.map((d, i) => (
                  <li key={i}>
                    <span className={`destino-icono destino-${d.red}`} aria-hidden="true">{d.red === 'instagram' ? <Icono nombre="photo_camera" /> : <b>f</b>}</span>
                    <span>{d.red === 'instagram' ? 'Instagram' : 'Facebook'} · {LUGAR[d.ubicacion] ?? d.ubicacion}{d.placas.length > 1 ? ` (${d.placas.length})` : ''}</span>
                    <span className={`chip chip-mini chip-destino-${d.estado}`}>{d.estado === 'ok' ? 'salió' : d.estado === 'error' ? 'falló' : d.estado}</span>
                    {d.enlace && <a className="enlace texto-chico" href={d.enlace} target="_blank" rel="noreferrer">Ver en {d.red === 'instagram' ? 'Instagram' : 'Facebook'}</a>}
                    {d.error && <span className="texto-chico texto-error-suave">{d.error}</span>}
                  </li>
                ))}
              </ul>
              {p.texto && <details className="texto-chico"><summary>Texto del posteo</summary><p className="registro-texto">{p.texto}</p></details>}
              {p.archivos.length > 0 && (
                <div className="fila-chips">
                  <span className="texto-chico">{p.estado === 'publicada' || p.estado === 'parcial' ? 'Lo que salió:' : 'Archivos preparados:'}</span>
                  {p.archivos.map((u, i) => <a key={i} className="btn btn-chico" href={u} download><Icono nombre="download" tamano={16} />{u.endsWith('.mp4') ? `Video ${i + 1}` : `Foto ${i + 1}`}</a>)}
                </div>
              )}
            </article>
          ))}
        </section>
      )}

      {eligiendo && <ElegirDeMisVideos alCerrar={() => setEligiendo(false)} maximo={t.maximo - activos} alElegir={async (ids) => { const r = await accionSumarDeMisVideos(s.id, ids); aplicar(r); if (!('error' in r)) setEligiendo(false); return 'error' in r ? r.error : null }} />}
    </div>
  )
}

function FilaArchivo({ a, i, total, tipo, forma, bloqueada, arrastrado, alMover, alAcomodar, alSacar, alArrastrar }: {
  a: ArchivoVista; i: number; total: number; tipo: TipoSubida; forma: FormaSubida; bloqueada: boolean; arrastrado: boolean
  alMover: (desde: number, hasta: number) => void; alAcomodar: (a: AcomodoSubida) => void; alSacar: () => void; alArrastrar: (i: number | null) => void
}) {
  const original = a.ancho && a.alto ? { ancho: a.ancho, alto: a.alto } : null
  const destino = medidaDestino(tipo, forma, original)
  const hace = a.estado === 'lista' && necesitaAcomodo(original, destino)
  return (
    <div
      className={`subida-archivo ${arrastrado ? 'subida-archivo-arrastrado' : ''}`}
      draggable={!bloqueada && total > 1}
      onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)); alArrastrar(i) }}
      onDragEnd={() => alArrastrar(null)}
      onDragOver={(e) => { if (!e.dataTransfer.types.includes('Files')) e.preventDefault() }}
      onDrop={(e) => { const desde = Number(e.dataTransfer.getData('text/plain')); if (Number.isInteger(desde) && !e.dataTransfer.files.length) { e.preventDefault(); alMover(desde, i) } }}
    >
      {!bloqueada && total > 1 && <span className="subida-archivo-asa" aria-hidden="true"><Icono nombre="drag_indicator" /></span>}
      <div className="subida-archivo-vista">
        {a.estado === 'lista' && a.miniatura
          ? <VistaAcomodo imagen={a.miniatura} original={original} destino={destino} acomodo={a.acomodo} />
          : <span className="subida-archivo-vacia"><Icono nombre={a.estado === 'error' ? 'error' : a.clase === 'video' ? 'movie' : 'image'} tamano={28} /></span>}
        {a.clase === 'video' && a.duracion != null && <span className="tarjeta-video-dur">{mmss(a.duracion)}</span>}
      </div>
      <div className="subida-archivo-cuerpo">
        <b className="subida-archivo-nombre">{tipo === 'carrusel' || tipo === 'historias' ? `${i + 1}. ` : ''}{a.nombre}</b>
        <span className="texto-chico">
          {a.clase === 'video' ? 'Video' : 'Foto'}
          {original ? ` · ${original.ancho}×${original.alto}` : ''}
          {a.peso ? ` · ${mb(a.peso)}` : ''}
          {a.deMisVideos ? ' · de Mis videos' : ''}
        </span>
        {a.estado === 'preparando' && (
          <>
            <span className="texto-chico">{a.clase === 'video' ? `Preparando la copia en 1080p… ${a.avance} %` : 'Preparando…'}</span>
            <div className="barra-avance barra-avance-naranja"><i style={{ width: `${a.clase === 'video' ? a.avance : 50}%` }} /></div>
          </>
        )}
        {a.estado === 'subiendo' && <span className="texto-chico texto-aviso">La subida se cortó: sacalo y subilo de nuevo.</span>}
        {a.estado === 'error' && <span className="texto-chico texto-error">{a.error ?? 'No se pudo subir.'}</span>}
        {hace && original && (
          <div className="subida-acomodo">
            <span className="texto-chico">{textoAcomodo(tipo, original, destino)}</span>
            <div className="segmentado" role="radiogroup" aria-label={`Cómo acomodar ${a.nombre}`}>
              {(Object.keys(ACOMODOS) as AcomodoSubida[]).map((k) => (
                <button key={k} type="button" role="radio" aria-checked={a.acomodo === k} disabled={bloqueada} className={a.acomodo === k ? 'segmentado-activo' : ''} onClick={() => a.acomodo !== k && alAcomodar(k)}>{ACOMODOS[k]}</button>
              ))}
            </div>
          </div>
        )}
        {a.estado === 'lista' && !hace && <span className="texto-chico"><Icono nombre="check_circle" tamano={14} /> Ya tiene la forma justa{tipo === 'reel' || tipo === 'historias' ? ' (vertical)' : ''}.</span>}
      </div>
      {!bloqueada && (
        <div className="subida-archivo-acciones">
          {total > 1 && <button type="button" className="btn btn-chico btn-solo-icono" disabled={i === 0} onClick={() => alMover(i, i - 1)} aria-label={`Subir ${a.nombre}`} title="Antes"><Icono nombre="arrow_upward" tamano={18} /></button>}
          {total > 1 && <button type="button" className="btn btn-chico btn-solo-icono" disabled={i === total - 1} onClick={() => alMover(i, i + 1)} aria-label={`Bajar ${a.nombre}`} title="Después"><Icono nombre="arrow_downward" tamano={18} /></button>}
          <button type="button" className="btn btn-chico btn-solo-icono" onClick={() => { if (confirm(`¿Sacar «${a.nombre}»?`)) alSacar() }} aria-label={`Sacar ${a.nombre}`} title="Sacar"><Icono nombre="delete" tamano={18} /></button>
        </div>
      )}
    </div>
  )
}

function ElegirDeMisVideos({ maximo, alElegir, alCerrar }: { maximo: number; alElegir: (ids: number[]) => Promise<string | null>; alCerrar: () => void }) {
  const [lista, setLista] = useState<VideoBiblioteca[] | null>(null)
  const [elegidos, setElegidos] = useState<number[]>([])
  const [q, setQ] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pendiente, empezar] = useTransition()
  useEffect(() => { void accionMisVideosListos().then(setLista) }, [])
  const texto = q.trim().toLowerCase()
  const visibles = (lista ?? []).filter((v) => !texto || v.nombre.toLowerCase().includes(texto))
  return (
    <div className="dialogo-fondo" role="dialog" aria-modal="true" aria-label="Elegir de Mis videos" onClick={(e) => e.target === e.currentTarget && alCerrar()}>
      <div className="dialogo dialogo-ancho">
        <h2 className="titulo-seccion">Elegir de Mis videos</h2>
        <p className="texto-chico">Van tal cual, sin la marca encima (se copian: si después borrás el video de la biblioteca, la subida no lo pierde).</p>
        <label className="filtro-busqueda"><Icono nombre="search" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre" aria-label="Buscar videos" /></label>
        {!lista ? <p className="texto-suave">Cargando…</p> : !visibles.length ? <p className="texto-suave">{lista.length ? 'No hay videos con ese nombre.' : 'Todavía no subiste videos a Mis videos.'}</p> : (
          <div className="elegir-videos">
            {visibles.map((v) => {
              const si = elegidos.includes(v.id)
              return (
                <label key={v.id} className={`elegir-video ${si ? 'opcion-activa' : ''}`}>
                  <input type="checkbox" checked={si} disabled={!si && elegidos.length >= maximo} onChange={() => setElegidos((xs) => (si ? xs.filter((x) => x !== v.id) : [...xs, v.id]))} />
                  {v.miniatura ? <img {...imagenMini(v.miniatura, 96)} alt="" loading="lazy" /> : <span className="subida-archivo-vacia"><Icono nombre="movie" /></span>}
                  <span><b>{v.nombre}</b><small>{v.duracion != null ? mmss(v.duracion) : ''}{v.ancho && v.alto ? ` · ${v.alto > v.ancho ? 'vertical' : v.alto === v.ancho ? 'cuadrado' : 'horizontal'}` : ''}</small></span>
                </label>
              )
            })}
          </div>
        )}
        {error && <p className="texto-error" role="alert">{error}</p>}
        <div className="fila-chips dialogo-botones">
          <button type="button" className="btn" onClick={alCerrar}>Cancelar</button>
          <button type="button" className="btn btn-pri" disabled={!elegidos.length || pendiente} onClick={() => empezar(async () => setError(await alElegir(elegidos)))}><Icono nombre={pendiente ? 'sync' : 'video_library'} className={pendiente ? 'girando' : ''} />Sumar {elegidos.length || ''}</button>
        </div>
      </div>
    </div>
  )
}
