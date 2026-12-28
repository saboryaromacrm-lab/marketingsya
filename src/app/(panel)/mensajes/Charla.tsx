'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useLayoutEffect, useRef, useState, useTransition } from 'react'
import { Icono } from '@/components/Icono'
import { BotonIA } from '@/components/piezas/IA'
import { Buscador } from '@/components/piezas/Editor'
import { cuando } from '@/lib/formato'
import type { AdjuntoVista, CharlaVista, MensajeVista } from '@/lib/mensajes/bandeja'
import { MAX_COMENTARIO, MAX_TEXTO, REDES, textoVentana, type Guardada } from '@/lib/mensajes/reglas'
import { buscarParaPromo } from '../promos/acciones'
import { accionArchivar, accionBorrarComentario, accionEnviar, accionEnviarProducto, accionGuardadas, accionMarcarSinLeer, accionOcultar, accionSugerir } from './acciones'
import { Avatar, nombreDe } from './Bandeja'

type Modo = 'mensaje' | 'publico' | 'privado'
type Resultado = { ok: true } | { error: string }

const RESPONDIO: Partial<Record<AdjuntoVista['tipo'], string>> = { historia: 'Respondió a tu historia', mencion: 'Te mencionó en su historia', compartido: 'Compartió' }

function Medio({ a }: { a: AdjuntoVista }) {
  if (a.pendiente) return <span className="adjunto-nota"><Icono nombre="sync" className="girando" tamano={14} /> Bajando…</span>
  if (a.falla || !a.src) return a.tipo === 'compartido' ? null : <span className="adjunto-nota"><Icono nombre="image_not_supported" tamano={14} /> Ya no estaba disponible en Meta</span>
  const video = a.tipo === 'video' || a.mime?.startsWith('video/')
  if (a.tipo === 'audio' || a.mime?.startsWith('audio/')) return <audio controls preload="none" src={a.src} />
  if (video) return <video controls preload="metadata" src={a.src} />
  if (a.tipo === 'archivo' || (a.mime && !a.mime.startsWith('image/'))) return <a className="enlace" href={a.src} download><Icono nombre="download" tamano={14} /> {a.titulo || 'Archivo'}</a>
  return <a href={a.src} target="_blank" rel="noreferrer"><img src={a.src} alt={a.titulo ?? ''} loading="lazy" /></a>
}

function Adjunto({ a }: { a: AdjuntoVista }) {
  if (a.tipo === 'tarjeta') {
    return (
      <span className="tarjeta-producto">
        {a.src && <img src={a.src} alt="" loading="lazy" />}
        <b>{a.titulo}</b>
        {a.detalle && <small>{a.detalle}</small>}
        {a.enlace && <a className="enlace" href={a.enlace} target="_blank" rel="noreferrer">Ver en la tienda</a>}
      </span>
    )
  }
  return (
    <span className={`adjunto adjunto-${a.tipo}`}>
      {RESPONDIO[a.tipo] && <small className="adjunto-rotulo">{RESPONDIO[a.tipo]}{a.tipo === 'compartido' && a.titulo ? `: ${a.titulo}` : ''}</small>}
      <Medio a={a} />
      {a.tipo === 'compartido' && a.enlace && <a className="enlace texto-chico" href={a.enlace} target="_blank" rel="noreferrer">Abrir <Icono nombre="open_in_new" tamano={12} /></a>}
    </span>
  )
}

function Burbuja({ m, charla, comentario, alHacer }: { m: MensajeVista; charla: number; comentario: boolean; alHacer: (f: () => Promise<Resultado>) => void }) {
  const mio = m.autor !== 'cliente'
  const borrado = m.estado === 'borrado'
  return (
    <div className={`burbuja ${mio ? 'burbuja-mia' : 'burbuja-cliente'} ${borrado ? 'burbuja-borrada' : ''}`}>
      {comentario && !mio && m.de && <small className="burbuja-de">{m.de}</small>}
      {m.adjuntos.map((a, i) => <Adjunto key={i} a={a} />)}
      {m.texto && <p>{m.texto}</p>}
      <small className="burbuja-pie">
        {m.estado === 'oculto' && <span className="chip chip-oculto">Oculto</span>}
        {borrado && <span className="chip chip-rojo">Borrado</span>}
        {m.autor === 'app' && <span>desde la app</span>}
        <span>{cuando(new Date(m.en))}</span>
      </small>
      {comentario && !borrado && (
        <span className="burbuja-acciones">
          {!mio && (
            <button type="button" className="enlace texto-chico" onClick={() => alHacer(() => accionOcultar(charla, m.id, m.estado !== 'oculto'))}>
              <Icono nombre={m.estado === 'oculto' ? 'visibility' : 'visibility_off'} tamano={14} /> {m.estado === 'oculto' ? 'Mostrar de nuevo' : 'Ocultar'}
            </button>
          )}
          <button type="button" className="enlace texto-chico texto-error" onClick={() => {
            if (confirm(`¿Borrar ${mio ? 'tu respuesta' : 'este comentario'} del posteo? No se puede deshacer (acá queda como borrado).`)) alHacer(() => accionBorrarComentario(charla, m.id))
          }}>
            <Icono nombre="delete" tamano={14} /> Borrar
          </button>
        </span>
      )}
    </div>
  )
}

function Guardadas({ lista, alElegir }: { lista: Guardada[]; alElegir: (texto: string) => void }) {
  const router = useRouter()
  const [abierto, setAbierto] = useState(false)
  const [editando, setEditando] = useState<Guardada[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pendiente, empezar] = useTransition()
  return (
    <span className="guardadas" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setAbierto(false) }}>
      <button type="button" className="btn btn-chico" aria-expanded={abierto} onClick={() => setAbierto((a) => !a)}><Icono nombre="list" tamano={16} /> Guardadas</button>
      {abierto && (
        <span className="guardadas-menu">
          {lista.map((g) => <button key={g.titulo} type="button" onClick={() => { alElegir(g.texto); setAbierto(false) }}><b>{g.titulo}</b><small>{g.texto}</small></button>)}
          {!lista.length && <small className="texto-suave">Todavía no guardaste respuestas.</small>}
          <button type="button" className="enlace texto-chico" onClick={() => { setEditando(lista.length ? lista : [{ titulo: '', texto: '' }]); setAbierto(false) }}><Icono nombre="edit" tamano={14} /> Editar respuestas guardadas</button>
        </span>
      )}
      {editando && (
        <div className="dialogo-fondo" role="dialog" aria-modal="true" aria-label="Respuestas guardadas" onClick={(e) => e.target === e.currentTarget && setEditando(null)}>
          <div className="dialogo dialogo-ancho">
            <h2 className="titulo-seccion">Respuestas guardadas</h2>
            <p className="texto-suave">Las tocás en «Guardadas» y se pegan en la caja para editarlas antes de mandar.</p>
            {editando.map((g, i) => (
              <div key={i} className="guardada-editar">
                <input className="input" value={g.titulo} maxLength={40} placeholder="Título (por ejemplo: Horarios)" aria-label="Título" onChange={(e) => setEditando(editando.map((x, k) => (k === i ? { ...x, titulo: e.target.value } : x)))} />
                <textarea className="input area" value={g.texto} maxLength={MAX_TEXTO} rows={3} placeholder="El texto de la respuesta" aria-label="Texto" onChange={(e) => setEditando(editando.map((x, k) => (k === i ? { ...x, texto: e.target.value } : x)))} />
                <button type="button" className="btn btn-chico" aria-label={`Sacar ${g.titulo || 'esta respuesta'}`} onClick={() => setEditando(editando.filter((_, k) => k !== i))}><Icono nombre="delete" tamano={16} /></button>
              </div>
            ))}
            <button type="button" className="btn btn-chico" onClick={() => setEditando([...editando, { titulo: '', texto: '' }])}><Icono nombre="add" tamano={16} /> Sumar otra</button>
            {error && <p className="texto-error" role="alert">{error}</p>}
            <div className="fila dialogo-botones">
              <button type="button" className="btn" onClick={() => setEditando(null)}>Cancelar</button>
              <button type="button" className="btn btn-pri" disabled={pendiente} onClick={() => empezar(async () => {
                const r = await accionGuardadas(editando)
                if ('error' in r) return setError(r.error)
                setEditando(null)
                router.refresh()
              })}>Guardar</button>
            </div>
          </div>
        </div>
      )}
    </span>
  )
}

export function Charla({ charla: c, volver, guardadas, listaId }: { charla: CharlaVista; volver: string; guardadas: Guardada[]; listaId: number }) {
  const router = useRouter()
  const comentario = c.tipo === 'comentario'
  const [modo, setModo] = useState<Modo>(comentario ? 'publico' : 'mensaje')
  const [texto, setTexto] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [eligiendo, setEligiendo] = useState(false)
  const [pendiente, empezar] = useTransition()
  const lista = useRef<HTMLDivElement>(null)
  const foto = useRef<HTMLInputElement>(null)
  const abajo = useRef(true)
  const cerrada = !comentario && c.queda <= 0
  const max = modo === 'publico' ? MAX_COMENTARIO : MAX_TEXTO

  // Al abrir y cuando llega algo, al final (salvo que estés leyendo más arriba)
  useLayoutEffect(() => {
    const el = lista.current
    if (el && abajo.current) el.scrollTop = el.scrollHeight
  }, [c.mensajes.length])

  // La ventana de 24 h corre sola: se vuelve a dibujar cada minuto
  const [, setReloj] = useState(0)
  useEffect(() => { const t = setInterval(() => setReloj((n) => n + 1), 60_000); return () => clearInterval(t) }, [])

  function hacer(f: () => Promise<Resultado>, alSalir?: () => void) {
    empezar(async () => {
      setError(null)
      const r = await f()
      if ('error' in r) { setError(r.error); return }
      alSalir?.()
      abajo.current = true
      router.refresh()
    })
  }
  function enviar() {
    if (!texto.trim() || pendiente) return
    hacer(() => accionEnviar(c.id, texto, modo), () => setTexto(''))
  }

  function mandarFoto(archivo: File) {
    empezar(async () => {
      setError(null)
      const datos = new FormData()
      datos.set('foto', archivo)
      const r = await fetch(`/api/mensajes/${c.id}/foto`, { method: 'POST', body: datos }).then((x) => x.json()).catch(() => ({ error: 'No se pudo subir la foto.' }))
      if (r.error) { setError(r.error); return }
      abajo.current = true
      router.refresh()
    })
  }

  return (
    <section className="bandeja-charla tarjeta" aria-label={`Charla con ${nombreDe(c.contacto)}`}>
      <header className="charla-cabeza">
        <Link prefetch={false} href={volver} className="btn btn-chico charla-volver" aria-label="Volver a la lista"><Icono nombre="arrow_back" tamano={18} /></Link>
        <Avatar foto={c.contacto.foto} nombre={nombreDe(c.contacto)} red={c.red} chico />
        <span className="charla-cabeza-nombre">
          <b>{nombreDe(c.contacto)}</b>
          <small className="texto-suave">{c.contacto.usuario && c.contacto.nombre ? `@${c.contacto.usuario} · ` : ''}{comentario ? `Comentario en ${REDES[c.red]}` : `Mensaje de ${REDES[c.red]}`}</small>
        </span>
        <span className="charla-cabeza-acciones">
          <button type="button" className="btn btn-chico" title="Marcar como no leída" onClick={() => hacer(() => accionMarcarSinLeer(c.id), () => router.push(volver))}><Icono nombre="circle" tamano={14} /><span className="ocultar-movil">No leída</span></button>
          <button type="button" className="btn btn-chico" onClick={() => hacer(() => accionArchivar(c.id, !c.archivada), () => !c.archivada && router.push(volver))}>
            <Icono nombre={c.archivada ? 'replay' : 'done_all'} tamano={16} /><span className="ocultar-movil">{c.archivada ? 'Sacar del archivo' : 'Archivar'}</span>
          </button>
          <a className="btn btn-chico" href={comentario && c.posteo?.enlace ? c.posteo.enlace : c.enlaceApp} target="_blank" rel="noreferrer" title={`Abrir en ${REDES[c.red]}`}><Icono nombre="open_in_new" tamano={16} /></a>
        </span>
      </header>

      {comentario && c.posteo && (
        <a className="charla-posteo" href={c.posteo.enlace ?? undefined} target="_blank" rel="noreferrer">
          {c.posteo.imagen && <img src={c.posteo.imagen} alt="" />}
          <span><small className="texto-suave">En el posteo</small>{c.posteo.texto || 'Ver el posteo'}</span>
        </a>
      )}

      <div className="charla-mensajes" ref={lista} onScroll={(e) => { const el = e.currentTarget; abajo.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80 }}>
        {c.hayAnteriores && <p className="texto-suave texto-chico">Se muestran los últimos 300 mensajes.</p>}
        {c.mensajes.map((m) => <Burbuja key={m.id} m={m} charla={c.id} comentario={comentario} alHacer={(f) => hacer(f)} />)}
      </div>

      <div className="charla-caja">
        {comentario && (
          <div className="segmentado" role="radiogroup" aria-label="Cómo contestás">
            <button type="button" role="radio" aria-checked={modo === 'publico'} className={modo === 'publico' ? 'segmentado-activo' : ''} onClick={() => setModo('publico')}><Icono nombre="chat" tamano={16} /> En público</button>
            <button type="button" role="radio" aria-checked={modo === 'privado'} className={modo === 'privado' ? 'segmentado-activo' : ''} disabled={!c.privado?.posible} title={c.privado?.enviadoEn ? 'Ya le escribiste por privado (Meta deja una sola vez)' : c.privado?.posible ? '' : 'Pasaron más de 7 días del comentario'} onClick={() => setModo('privado')}>
              <Icono nombre="lock" tamano={16} /> Por privado
            </button>
          </div>
        )}
        {comentario && c.privado?.enviadoEn && <small className="texto-suave">Le escribiste por privado {cuando(new Date(c.privado.enviadoEn))}: si contesta, sigue en Mensajes.</small>}
        {cerrada ? (
          <div className="aviso aviso-ambar">
            <div><b>Pasaron más de 24 h desde su último mensaje:</b> <span className="aviso-detalle">Meta no deja contestar desde acá. Seguí la charla en la app.</span></div>
            <div className="aviso-accion"><a className="btn btn-chico" href={c.enlaceApp} target="_blank" rel="noreferrer"><Icono nombre="open_in_new" tamano={16} /> Abrir en {c.red === 'instagram' ? 'Instagram' : 'Messenger'}</a></div>
          </div>
        ) : (
          <>
            <textarea
              className="input area"
              value={texto}
              maxLength={max}
              rows={3}
              placeholder={modo === 'publico' ? 'Respuesta pública…' : modo === 'privado' ? 'Mensaje privado (uno solo)…' : 'Escribí tu respuesta…'}
              aria-label="Tu respuesta"
              onChange={(e) => setTexto(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); enviar() } }}
            />
            <div className="charla-caja-botones">
              {!comentario && (
                <>
                  <input ref={foto} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { const a = e.target.files?.[0]; e.target.value = ''; if (a) mandarFoto(a) }} />
                  <button type="button" className="btn btn-chico" disabled={pendiente} onClick={() => foto.current?.click()}><Icono nombre="add_photo_alternate" tamano={16} /> Foto</button>
                  <button type="button" className="btn btn-chico" disabled={pendiente} onClick={() => setEligiendo(true)}><Icono nombre="storefront" tamano={16} /> Producto</button>
                </>
              )}
              <Guardadas lista={guardadas} alElegir={(t) => setTexto((x) => (x.trim() ? `${x.trimEnd()}\n${t}` : t))} />
              <BotonIA texto="Sugerir respuesta" pedir={() => accionSugerir(c.id, texto)} alObtener={setTexto} />
              <span className="charla-caja-queda">
                {!comentario && <><Icono nombre="schedule" tamano={14} /> {textoVentana(c.queda)}</>}
                <small>{texto.length}/{max}</small>
              </span>
              <button type="button" className="btn btn-pri btn-chico" disabled={pendiente || !texto.trim()} onClick={enviar}>
                <Icono nombre={pendiente ? 'sync' : 'send'} className={pendiente ? 'girando' : ''} tamano={16} /> Enviar
              </button>
            </div>
          </>
        )}
        {error && <p className="texto-error" role="alert">{error}</p>}
      </div>

      {eligiendo && (
        <div className="dialogo-fondo" role="dialog" aria-modal="true" aria-label="Mandar un producto" onClick={(e) => e.target === e.currentTarget && setEligiendo(false)}>
          <div className="dialogo">
            <h2 className="titulo-seccion">Mandar un producto</h2>
            <p className="texto-suave">Le llega como tarjeta con la foto, el nombre, el precio y el botón «Ver en la tienda».</p>
            <Buscador listaId={listaId} presentes={new Set()} buscar={buscarParaPromo} textoBoton="Mandar" placeholder="Buscar el producto…" enfocar cerrarAlSumar
              alSumar={async ([id]) => { setEligiendo(false); hacer(() => accionEnviarProducto(c.id, id)) }} />
            <div className="fila dialogo-botones"><button type="button" className="btn" onClick={() => setEligiendo(false)}>Cancelar</button></div>
          </div>
        </div>
      )}
    </section>
  )
}
