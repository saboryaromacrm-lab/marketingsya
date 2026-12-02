'use client'

// Importar captura: Lucas elige qué hacer (ajustar un diseño o uno nuevo), sube de 1 a 3 capturas y la IA arma el diseño
// en la cola. La pantalla sigue el pedido y, cuando está, lleva al diseño (oculto) para compararlo con la captura y aprobarlo.

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Icono } from '@/components/Icono'
import type { DisponibilidadIA } from '@/lib/ia/disponibilidad'
import { MAX_CAPTURAS, medidaCaptura, PESO_MAXIMO_CAPTURA } from '@/lib/disenos/captura-reglas'
import { accionEstadoCaptura } from '../acciones'

type Modo = 'ajustar' | 'nuevo'
type DisenoOpcion = { id: number; nombre: string; base: string; oculto: boolean }
type Reciente = { id: number; modo: Modo; estado: string; error: string | null; disenoId: number | null; imagenes: number; nombre: string | null; creado: string }
type Elegida = { archivo: Blob; nombre: string; vista: string }

const fecha = (iso: string) => new Date(iso).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Argentina/Buenos_Aires' })
const ESTADO: Record<string, string> = { en_cola: 'En espera', corriendo: 'La IA está trabajando', lista: 'Listo', error: 'No salió' }

/** Achica la captura en el teléfono antes de subirla (sube más rápido con 4G); si no se puede, va como está. */
async function achicar(f: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(f)
    const m = medidaCaptura(bmp.width, bmp.height)
    if (m.ancho === bmp.width && f.size < 2 * 1024 * 1024) { bmp.close(); return f }
    const lienzo = document.createElement('canvas')
    lienzo.width = m.ancho; lienzo.height = m.alto
    const ctx = lienzo.getContext('2d')!
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, m.ancho, m.alto)
    ctx.drawImage(bmp, 0, 0, m.ancho, m.alto)
    bmp.close()
    return await new Promise<Blob>((ok) => lienzo.toBlob((b) => ok(b ?? f), 'image/jpeg', 0.9))
  } catch {
    return f
  }
}

export function Importar({ disenos, inicial, costos, recientes }: {
  disenos: DisenoOpcion[]; inicial: number | null; costos: Record<Modo, DisponibilidadIA>; recientes: Reciente[]
}) {
  const router = useRouter()
  const [modo, setModo] = useState<Modo>(inicial ? 'ajustar' : 'nuevo')
  const [disenoId, setDisenoId] = useState<number | null>(inicial ?? disenos.find((d) => !d.oculto)?.id ?? null)
  const [elegidas, setElegidas] = useState<Elegida[]>([])
  const [pedido, setPedido] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [enCurso, setEnCurso] = useState<number | null>(() => recientes.find((r) => r.estado === 'en_cola' || r.estado === 'corriendo')?.id ?? null)
  const [estado, setEstado] = useState<string | null>(null)
  const entrada = useRef<HTMLInputElement>(null)
  const ia = costos[modo]

  // Mientras la IA trabaja, se mira cada 2 s; cuando termina, se va al diseño
  useEffect(() => {
    if (!enCurso) return
    let vivo = true
    const mirar = async () => {
      const r = await accionEstadoCaptura(enCurso).catch(() => null)
      if (!vivo || !r) return
      setEstado(r.estado)
      if (r.estado === 'lista' && r.disenoId) { router.push(`/creacion/disenos/${r.disenoId}`); return }
      if (r.estado === 'error') { setError(r.error ?? 'No salió. Probá de nuevo.'); setEnCurso(null); router.refresh(); return }
      t = setTimeout(mirar, 2000)
    }
    let t = setTimeout(mirar, 1500)
    return () => { vivo = false; clearTimeout(t) }
  }, [enCurso, router])

  async function sumar(lista: FileList | null) {
    setError(null)
    const archivos = [...(lista ?? [])]
    if (!archivos.length) return
    if (elegidas.length + archivos.length > MAX_CAPTURAS) setError(`Hasta ${MAX_CAPTURAS} capturas: se tomaron las primeras.`)
    const nuevas: Elegida[] = []
    for (const f of archivos.slice(0, MAX_CAPTURAS - elegidas.length)) {
      if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { setError(`«${f.name}» no es JPG, PNG ni WebP.`); continue }
      if (f.size > PESO_MAXIMO_CAPTURA) { setError(`«${f.name}» pesa más de 10 MB.`); continue }
      const b = await achicar(f)
      nuevas.push({ archivo: b, nombre: f.name, vista: URL.createObjectURL(b) })
    }
    setElegidas((e) => [...e, ...nuevas])
    if (entrada.current) entrada.current.value = ''
  }

  const sacar = (i: number) => setElegidas((e) => { URL.revokeObjectURL(e[i].vista); return e.filter((_, j) => j !== i) })

  async function enviar() {
    setError(null); setEnviando(true)
    try {
      const datos = new FormData()
      datos.set('modo', modo)
      if (modo === 'ajustar' && disenoId) datos.set('diseno', String(disenoId))
      datos.set('pedido', pedido)
      elegidas.forEach((e, i) => datos.append('captura', e.archivo, `captura-${i + 1}.jpg`))
      const res = await fetch('/api/disenos/capturas', { method: 'POST', body: datos })
      const r = await res.json().catch(() => ({ error: 'No se pudo subir. Probá de nuevo.' }))
      if (!res.ok || r.error) return setError(r.error ?? 'No se pudo subir. Probá de nuevo.')
      elegidas.forEach((e) => URL.revokeObjectURL(e.vista))
      setElegidas([]); setPedido(''); setEstado('en_cola'); setEnCurso(r.id)
    } catch {
      setError('No se pudo subir: revisá la conexión y probá de nuevo.')
    } finally {
      setEnviando(false)
    }
  }

  const listo = elegidas.length > 0 && (modo === 'nuevo' || !!disenoId) && ia.disponible && !enviando && !enCurso

  return (
    <div className="importar-captura">
      {enCurso && (
        <section className="tarjeta importar-curso" role="status">
          <Icono nombre="sync" className="girando" tamano={22} />
          <div>
            <b>{estado === 'corriendo' ? 'La IA está armando el diseño…' : 'En espera…'}</b>
            <p className="texto-chico">Puede tardar hasta un par de minutos. Cuando esté, te llevamos al diseño para que lo compares con la captura. Podés salir de esta pantalla: queda en «Últimas capturas».</p>
          </div>
        </section>
      )}

      <section className="tarjeta" aria-label="Qué querés hacer">
        <span className="rotulo-columna">1. ¿Qué querés hacer?</span>
        <div className="opciones-captura" role="radiogroup" aria-label="Qué querés hacer">
          <button type="button" role="radio" aria-checked={modo === 'nuevo'} className={`opcion-captura ${modo === 'nuevo' ? 'opcion-activa' : ''}`} onClick={() => setModo('nuevo')}>
            <Icono nombre="auto_awesome" tamano={22} />
            <b>Diseño nuevo con IA</b>
            <span className="texto-chico">Arma una distribución nueva parecida a la captura, para un carrusel de Destacados (portada, un producto, tres productos y cierre con QR). Carrusel e historia, sin videos.</span>
            <span className="costo-ia">{costos.nuevo.costo}</span>
          </button>
          <button type="button" role="radio" aria-checked={modo === 'ajustar'} className={`opcion-captura ${modo === 'ajustar' ? 'opcion-activa' : ''}`} onClick={() => setModo('ajustar')}>
            <Icono nombre="tune" tamano={22} />
            <b>Ajustar un diseño que ya tengo</b>
            <span className="texto-chico">Mueve colores, fondo, letra, tamaños, adornos y textos de uno de tus diseños para que se parezca a la captura. La distribución queda igual.</span>
            <span className="costo-ia">{costos.ajustar.costo}</span>
          </button>
        </div>
        {modo === 'ajustar' && (
          <label className="campo">
            <span className="texto-chico">¿Cuál? (se hace una copia: el que elegís no cambia)</span>
            <select className="input" value={disenoId ?? ''} onChange={(e) => setDisenoId(Number(e.target.value) || null)}>
              {disenos.map((d) => <option key={d.id} value={d.id}>{d.base} · {d.nombre}{d.oculto ? ' (oculto)' : ''}</option>)}
            </select>
          </label>
        )}
      </section>

      <section className="tarjeta" aria-label="Capturas">
        <span className="rotulo-columna">2. Las capturas (hasta {MAX_CAPTURAS})</span>
        <p className="texto-chico">Capturas de pantalla de piezas de Instagram que te gusten (JPG, PNG o WebP, hasta 10 MB). Si subís varias, la IA toma lo que tienen en común.</p>
        <div className="captura-imagenes">
          {elegidas.map((e, i) => (
            <figure key={e.vista} className="captura-elegida">
              <img src={e.vista} alt={e.nombre} />
              <button type="button" className="btn btn-chico" aria-label={`Sacar ${e.nombre}`} onClick={() => sacar(i)}><Icono nombre="close" tamano={16} /></button>
            </figure>
          ))}
          {elegidas.length < MAX_CAPTURAS && (
            <button type="button" className="captura-sumar" onClick={() => entrada.current?.click()}>
              <Icono nombre="add_photo_alternate" tamano={30} />
              <span>Elegir captura</span>
            </button>
          )}
        </div>
        <input ref={entrada} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => void sumar(e.target.files)} />
      </section>

      <section className="tarjeta" aria-label="Qué tomar">
        <label className="campo">
          <span className="rotulo-columna">3. ¿Qué te gusta de la captura? (opcional)</span>
          <textarea className="input area" rows={2} maxLength={400} value={pedido} onChange={(e) => setPedido(e.target.value)} placeholder="Por ejemplo: la cinta con la pregunta arriba y el producto grande en el medio" />
        </label>
        <p className="texto-chico">Se usan solo los colores de la marca y nuestras letras. Nunca se copian el logo, los textos ni las fotos de la captura. El diseño queda oculto hasta que lo apruebes.</p>
        <button className="btn btn-pri boton-ia" disabled={!listo} title={ia.motivo ?? ''} onClick={enviar}>
          <Icono nombre={enviando ? 'sync' : 'auto_awesome'} className={enviando ? 'girando' : ''} tamano={18} />
          {enviando ? 'Subiendo…' : 'Armar el diseño'}{!enviando && ia.disponible && <small className="costo-ia">{ia.costo}</small>}
        </button>
        {!ia.disponible && ia.motivo && <p className="texto-chico">{ia.motivo}</p>}
        {error && <p className="texto-error" role="alert">{error}</p>}
      </section>

      {recientes.length > 0 && (
        <section className="tarjeta" aria-label="Últimas capturas">
          <span className="rotulo-columna">Últimas capturas</span>
          <ul className="lista-capturas">
            {recientes.map((r) => (
              <li key={r.id}>
                <img src={`/api/disenos/capturas/${r.id}/0`} alt="" loading="lazy" />
                <div>
                  <b>{r.modo === 'nuevo' ? 'Diseño nuevo' : 'Ajuste'}</b> <span className="texto-chico">· {fecha(r.creado)} · {r.imagenes === 1 ? '1 captura' : `${r.imagenes} capturas`}</span>
                  <div className="texto-chico">
                    {r.estado === 'lista' && r.disenoId
                      ? <Link prefetch={false} href={`/creacion/disenos/${r.disenoId}`}>{r.nombre ?? 'Ver el diseño'}</Link>
                      : r.estado === 'lista' ? 'El diseño se borró.' : r.estado === 'error' ? <span className="texto-error">{r.error ?? ESTADO.error}</span> : ESTADO[r.estado]}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
