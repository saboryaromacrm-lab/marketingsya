'use client'

import { useEffect, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Cabecera } from '@/components/Cabecera'
import { Icono } from '@/components/Icono'
import { BotonIA, ContextoIA, type DisponibilidadIA } from '@/components/piezas/IA'
import type { SubidaVista } from '@/lib/subidas/datos'
import { cuentaArchivos, detalleFacebook, medidaDestino, problemasSubida, TIPOS } from '@/lib/subidas/reglas'
import { aInstante, contarTexto, MAX_HASHTAGS, MAX_TEXTO, problemasDelTexto, textoCuando } from '@/lib/publicaciones/reglas'
import { mmss } from '@/lib/video/propios/reglas'
import { accionMejorarTexto } from '../../asesor/acciones'
import { cuotaHoy } from '../acciones'
import { accionEscribirConIA, accionPublicarSubida } from '../subir/acciones'
import { VistaAcomodo } from '../subir/VistaAcomodo'
import { Destino } from './Publicar'

type Props = {
  subida: SubidaVista
  altInicial: string | null
  redesIniciales: { instagram: boolean; facebook: boolean }
  sugerencia: { fecha: string; hora: string }
  horas: { feed: string; historia: string }
  meta: { conectada: boolean; pagina: string | null; instagram: string | null }
  ia: DisponibilidadIA
  costoFotos: string
}

type Chequeo = { ok: boolean; texto: React.ReactNode }

// Publicar una subida propia: lo mismo que «Publicar» de las piezas (revisión, dónde, cuándo), con los archivos tal cual.
export function PublicarSubida({ subida: s, altInicial, redesIniciales, sugerencia, horas, meta, ia, costoFotos }: Props) {
  const router = useRouter()
  const sinIg = !meta.instagram
  const [redes, setRedes] = useState({ instagram: redesIniciales.instagram && !sinIg, facebook: redesIniciales.facebook })
  const [compartirFeed, setCompartirFeed] = useState(true)
  const inicialTexto = s.texto ?? ''
  const [texto, setTexto] = useState(inicialTexto)
  const [alt, setAlt] = useState(s.textoAlt ?? altInicial)
  const [modo, setModo] = useState<'ahora' | 'programar'>('ahora')
  const [fecha, setFecha] = useState(sugerencia.fecha)
  const [hora, setHora] = useState(sugerencia.hora)
  const [vista, setVista] = useState(0)
  const [cuota, setCuota] = useState<{ usadas: number; total: number } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pendiente, empezar] = useTransition()
  const [ahora, setAhora] = useState(() => Date.now())
  useEffect(() => { const t = setInterval(() => setAhora(Date.now()), 30_000); return () => clearInterval(t) }, [])
  useEffect(() => { if (meta.conectada) void cuotaHoy().then(setCuota).catch(() => null) }, [meta.conectada])

  const t = TIPOS[s.tipo]
  const clases = s.archivos.map((a) => a.clase)
  const conTexto = s.tipo !== 'historias'
  const cuenta = contarTexto(texto)
  const instante = modo === 'programar' ? aInstante(fecha, hora) : null
  const problemaHora = modo === 'programar' ? (!instante ? 'Elegí el día y la hora.' : instante.getTime() < ahora + 2 * 60_000 ? 'Esa hora ya pasó (o falta menos de 2 minutos): elegí otra o publicá ahora.' : null) : null
  const problemasArchivos = problemasSubida(s.tipo, s.forma, s.archivos.map((a) => ({ ...a })))
  const problemasTexto = conTexto ? problemasDelTexto(texto) : []

  const medida = (x: (typeof s.archivos)[number]) => medidaDestino(s.tipo, s.forma, x.ancho && x.alto ? { ancho: x.ancho, alto: x.alto } : null)
  const m0 = s.archivos[0] ? medida(s.archivos[0]) : null
  const chequeos: Chequeo[] = [
    ...(problemasArchivos.length ? problemasArchivos.map((p) => ({ ok: false, texto: <>{p} <Link prefetch={false} href={`/publicaciones/subir/${s.id}`}>Volver a la subida</Link></> }))
      : [{ ok: true, texto: `${cuentaArchivos(clases)}${m0 ? ` de ${m0.ancho}×${m0.alto}` : ''}` }]),
    ...(conTexto ? [problemasTexto.length ? { ok: false, texto: problemasTexto[0] } : { ok: true, texto: 'Texto del posteo listo' }] : []),
    meta.conectada ? { ok: true, texto: `Meta conectado${meta.pagina ? ` (${meta.pagina})` : ''}` } : { ok: false, texto: <>Meta no está conectado: <Link prefetch={false} href="/configuracion/meta">cargá el token</Link></> },
    ...(cuota ? [{ ok: cuota.usadas < cuota.total, texto: `Hoy: ${cuota.usadas} de ${cuota.total} publicaciones permitidas en Instagram` }] : []),
    ...(redes.instagram || redes.facebook ? [] : [{ ok: false, texto: 'Elegí dónde publicarlo.' }]),
    ...(problemaHora ? [{ ok: false, texto: problemaHora }] : []),
  ]
  const bloquea = chequeos.some((c) => !c.ok)
  const nombresRedes = [...(redes.instagram ? ['Instagram'] : []), ...(redes.facebook ? ['Facebook'] : [])]
  const textoBoton = modo === 'ahora' ? 'Publicar ahora' : instante ? `Programar para ${textoCuando(instante, new Date(ahora))}` : 'Programar'
  const a = s.archivos[vista] ?? s.archivos[0]
  const conVideos = clases.includes('video')
  const conAlt = alt != null && (s.tipo === 'foto' || s.tipo === 'carrusel') && clases.includes('foto')

  function aprobar() {
    if (modo === 'ahora' && !confirm(`¿Publicar ahora en ${nombresRedes.join(' y ')}? Instagram no deja borrar publicaciones desde la plataforma (se borran desde la app).`)) return
    empezar(async () => {
      setError(null)
      const r = await accionPublicarSubida({ id: s.id, texto, alt: conAlt ? alt : null, redes, compartirFeed, programar: modo === 'programar' ? { fecha, hora } : null })
      if ('error' in r) setError(r.error)
      else router.push(`/publicaciones?nueva=${r.id}`)
    })
  }

  return (
    <ContextoIA.Provider value={ia}>
      <div className="contenido">
        <Cabecera
          titulo={<>Publicar · {s.titulo} <span className="chip chip-titulo">SUBIDA</span></>}
          subtitulo="Revisá exactamente lo que va a salir. Nada se publica sin tu confirmación."
          miga={[{ texto: 'Publicaciones', href: '/publicaciones' }, { texto: s.titulo, href: `/publicaciones/subir/${s.id}` }, { texto: 'Publicar' }]}
          acciones={<Link prefetch={false} className="btn" href={`/publicaciones/subir/${s.id}`}><Icono nombre="edit" />Volver a la subida</Link>}
        />
        <div className="publicar">
          <section className="tarjeta publicar-imagenes" aria-label="Archivos">
            {a && (
              <div className="publicar-grande">
                <VistaAcomodo
                  key={a.id}
                  imagen={a.clase === 'foto' ? a.url : a.miniatura}
                  video={a.clase === 'video' ? a.url : null}
                  original={a.ancho && a.alto ? { ancho: a.ancho, alto: a.alto } : null}
                  destino={medida(a)}
                  acomodo={a.acomodo}
                  controles
                />
              </div>
            )}
            {s.archivos.length > 1 && (
              <div className="campo">
                <span className="rotulo-columna">{s.tipo === 'historias' ? `${s.archivos.length} historias, en este orden` : `Carrusel · ${s.archivos.length} en este orden`}</span>
                <div className="publicar-tira">
                  {s.archivos.map((x, i) => (
                    <div key={x.id} className={`publicar-mini ${vista === i ? 'publicar-mini-activa' : ''}`}>
                      <button type="button" className="publicar-mini-boton" onClick={() => setVista(i)} aria-label={`Ver ${x.nombre}`}>
                        {x.miniatura ? <VistaAcomodo imagen={x.miniatura} original={x.ancho && x.alto ? { ancho: x.ancho, alto: x.alto } : null} destino={medida(x)} acomodo={x.acomodo} /> : <span className="subida-archivo-vacia"><Icono nombre="image" /></span>}
                      </button>
                      <span className="publicar-mini-pie">{i + 1}{x.clase === 'video' && x.duracion != null ? ` · ${mmss(x.duracion)}` : ''}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <p className="texto-chico">Así sale: los archivos se acomodan a la medida de cada lugar al confirmar (los videos tardan un poco más). Para cambiar el orden, la forma o cómo se acomodan, volvé a la subida.</p>
          </section>

          <section className="tarjeta" aria-label="Texto">
            <span className="rotulo-columna">Texto del posteo</span>
            {conTexto ? (
              <>
                <textarea className="input area publicar-texto" value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Texto del posteo" placeholder="Escribí el texto o pedíselo a la IA, que mira las fotos." />
                <div className={`cuenta-letras ${cuenta.letras > MAX_TEXTO || cuenta.hashtags > MAX_HASHTAGS ? 'texto-error' : ''}`}>
                  {cuenta.letras.toLocaleString('es-AR')} de {MAX_TEXTO.toLocaleString('es-AR')} · {cuenta.hashtags} hashtags de {MAX_HASHTAGS}
                </div>
                <div className="fila-chips">
                  <BotonIA texto="Escribir con IA (mira las fotos)" costo={costoFotos} pedir={() => accionEscribirConIA(s.id, texto)} alObtener={setTexto} />
                  {texto.trim() && <BotonIA texto="Mejorar con IA" pedir={() => accionMejorarTexto(`subida «${s.titulo}» (${t.nombre.toLowerCase()} con ${cuentaArchivos(clases)})`, s.productos.map((p) => p.id), texto)} alObtener={setTexto} />}
                  {texto !== inicialTexto && inicialTexto && <button type="button" className="enlace texto-chico" onClick={() => setTexto(inicialTexto)}>Volver al texto guardado</button>}
                </div>
                <p className="texto-chico">Sale igual en Instagram y en Facebook. Queda guardado en la subida.{conVideos ? ' La IA ve un cuadro de cada video.' : ''}</p>
              </>
            ) : (
              <p className="texto-suave">Las historias no llevan texto: solo las fotos y los videos.</p>
            )}
            {conAlt && (
              <label className="campo">
                <span className="rotulo-columna">Texto alternativo (para lectores de pantalla)</span>
                <textarea className="input area" rows={3} maxLength={1000} value={alt ?? ''} onChange={(e) => setAlt(e.target.value)} />
                {altInicial && alt !== altInicial && <button type="button" className="enlace texto-chico" onClick={() => setAlt(altInicial)}>Volver al automático</button>}
              </label>
            )}
          </section>

          <section className="tarjeta" aria-label="Dónde y cuándo">
            <span className="rotulo-columna">Dónde</span>
            <Destino
              red="instagram"
              titulo={`Instagram · ${s.tipo === 'reel' ? 'reel' : s.tipo === 'historias' ? 'historias' : 'feed'}`}
              detalle={sinIg ? 'La página no tiene Instagram vinculado' : `@${meta.instagram} · ${s.tipo === 'carrusel' ? `carrusel de ${cuentaArchivos(clases)}` : s.tipo === 'foto' ? 'foto sola' : s.tipo === 'reel' ? 'reel' : `${s.archivos.length} ${s.archivos.length === 1 ? 'historia' : 'historias'}`}`}
              valor={redes.instagram} deshabilitado={sinIg} alCambiar={(v) => setRedes((r) => ({ ...r, instagram: v }))}
            />
            {s.tipo === 'reel' && redes.instagram && <label className="opcion-formato"><input type="checkbox" checked={compartirFeed} onChange={(e) => setCompartirFeed(e.target.checked)} /><span>También en el feed de Instagram</span></label>}
            <Destino red="facebook" titulo={`Facebook · ${s.tipo === 'historias' ? 'historias' : s.tipo === 'reel' ? 'reel' : 'página'}`} detalle={detalleFacebook(s.tipo, clases)} valor={redes.facebook} alCambiar={(v) => setRedes((r) => ({ ...r, facebook: v }))} />

            <span className="rotulo-columna publicar-rotulo">Cuándo</span>
            <label className="opcion-radio"><input type="radio" name="cuando" checked={modo === 'ahora'} onChange={() => setModo('ahora')} /> Ahora</label>
            <label className="opcion-radio"><input type="radio" name="cuando" checked={modo === 'programar'} onChange={() => setModo('programar')} /> Programar</label>
            {modo === 'programar' && (
              <>
                <div className="publicar-fecha">
                  <input className="input" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} aria-label="Día" />
                  <input className="input" type="time" value={hora} onChange={(e) => setHora(e.target.value)} aria-label="Hora" />
                </div>
                <div className="fila-chips">
                  {s.tipo !== 'historias' && hora !== horas.feed && <button type="button" className="enlace texto-chico" onClick={() => setHora(horas.feed)}>Hora del feed ({horas.feed})</button>}
                  {s.tipo === 'historias' && hora !== horas.historia && <button type="button" className="enlace texto-chico" onClick={() => setHora(horas.historia)}>Hora de las historias ({horas.historia})</button>}
                </div>
              </>
            )}

            <span className="rotulo-columna publicar-rotulo">Revisión</span>
            <ul className="lista-pruebas">
              {chequeos.map((c, i) => <li key={i} className={c.ok ? '' : 'prueba-mal'}><Icono nombre={c.ok ? 'check_circle' : 'error'} tamano={18} />{c.texto}</li>)}
            </ul>
            <button type="button" className="btn btn-pri publicar-boton" disabled={bloquea || pendiente} onClick={aprobar}>
              <Icono nombre={pendiente ? 'sync' : modo === 'ahora' ? 'send' : 'schedule_send'} className={pendiente ? 'girando' : ''} />
              {pendiente ? 'Guardando…' : textoBoton}
            </button>
            {error && <span className="texto-error" role="alert">{error}</span>}
            <p className="texto-chico">{modo === 'programar' ? 'Programarla ya es tu aprobación: a esa hora se publica sola. Podés cancelarla desde Publicaciones.' : `Sale en unos segundos${conVideos ? ' (con videos, unos minutos: Instagram los procesa)' : ''}. Después la ves en Publicaciones con su enlace.`}</p>
          </section>
        </div>
      </div>
    </ContextoIA.Provider>
  )
}
