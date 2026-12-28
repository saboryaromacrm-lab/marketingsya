'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import type { EstadoBandeja } from '@/lib/mensajes/bandeja'

// Mientras la plataforma está abierta: el número de charlas sin leer del menú se actualiza solo y, si llega algo nuevo,
// suena y avisa el navegador (si Lucas dio permiso). En la bandeja mira más seguido y avisa cuando cambió algo
// (evento «mensajes:cambio») para que se refresque sola.

export const EVENTO_CAMBIO = 'mensajes:cambio'

let audio: AudioContext | null = null
// El navegador deja sonar recién después de que se tocó la página
function prepararSonido() {
  const crear = () => { audio ??= new AudioContext() }
  window.addEventListener('pointerdown', crear, { once: true })
  window.addEventListener('keydown', crear, { once: true })
}

function sonar() {
  if (!audio) return
  void audio.resume()
  const t = audio.currentTime
  for (const [frecuencia, desde] of [[880, 0], [1320, 0.12]] as const) {
    const o = audio.createOscillator(), g = audio.createGain()
    o.frequency.value = frecuencia
    g.gain.setValueAtTime(0.0001, t + desde)
    g.gain.exponentialRampToValueAtTime(0.18, t + desde + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, t + desde + 0.25)
    o.connect(g).connect(audio.destination)
    o.start(t + desde)
    o.stop(t + desde + 0.3)
  }
}

export function useMensajesSinLeer(inicial: EstadoBandeja): number {
  const ruta = usePathname()
  const router = useRouter()
  const [sinLeer, setSinLeer] = useState(inicial.sinLeer)
  // Se compara contra lo que había al armar la pantalla: lo que llegue antes de la primera consulta también avisa
  const previo = useRef(inicial)
  const enBandeja = ruta === '/mensajes'

  useEffect(() => setSinLeer(inicial.sinLeer), [inicial.sinLeer])
  useEffect(prepararSonido, [])

  useEffect(() => {
    let vivo = true
    let reloj: ReturnType<typeof setTimeout>
    async function mirar() {
      try {
        const r = await fetch('/api/mensajes/estado', { cache: 'no-store' })
        if (r.ok && vivo) {
          const e = (await r.json()) as EstadoBandeja
          const antes = previo.current
          previo.current = e
          setSinLeer(e.sinLeer)
          if (e.firma !== antes.firma) window.dispatchEvent(new Event(EVENTO_CAMBIO))
          if (e.mensajes > antes.mensajes && e.ultima) {
            sonar()
            if (typeof Notification !== 'undefined' && Notification.permission === 'granted' && (document.hidden || !enBandeja)) {
              const n = new Notification(e.ultima.nombre || 'Mensaje nuevo', { body: e.ultima.texto, tag: 'mensajes', icon: '/marca/circular-verde.svg' })
              const id = e.ultima.id
              n.onclick = () => { window.focus(); router.push(`/mensajes?c=${id}`); n.close() }
            }
          }
        }
      } catch { /* sin conexión: se prueba en la próxima vuelta */ }
      // En la bandeja cada 4 s; en otras pantallas cada 20 s; con la pestaña escondida, cada minuto
      if (vivo) reloj = setTimeout(mirar, document.hidden ? 60_000 : enBandeja ? 4_000 : 20_000)
    }
    reloj = setTimeout(mirar, enBandeja ? 1_000 : 5_000)
    const alVolver = () => { if (!document.hidden) { clearTimeout(reloj); void mirar() } }
    document.addEventListener('visibilitychange', alVolver)
    return () => { vivo = false; clearTimeout(reloj); document.removeEventListener('visibilitychange', alVolver) }
  }, [enBandeja, router])

  return sinLeer
}
