'use client'

import type { AcomodoSubida } from '@/lib/db/esquema'
import { necesitaAcomodo, type Medida } from '@/lib/subidas/reglas'

// Cómo va a quedar el archivo en su lugar (feed 4:5, cuadrada, historia…): la misma cuenta que hace el servidor, con CSS.
// Recortar = cubre el cuadro; fondo blanco = entra entero sobre blanco; desenfocado = entra entero sobre la misma imagen borrosa.

export function VistaAcomodo({ imagen, video, original, destino, acomodo, controles = false, ancho }: {
  imagen: string | null
  video?: string | null
  original: Medida | null
  destino: Medida
  acomodo: AcomodoSubida
  controles?: boolean
  ancho?: number
}) {
  const hace = necesitaAcomodo(original, destino)
  const modo = !hace || acomodo === 'recortar' ? 'cubrir' : acomodo
  const frente = video
    ? <video className={`vista-acomodo-frente vista-acomodo-${modo}`} src={video} poster={imagen ?? undefined} controls={controles} playsInline muted loop autoPlay={controles} preload="metadata" />
    : imagen ? <img className={`vista-acomodo-frente vista-acomodo-${modo}`} src={imagen} alt="" loading="lazy" /> : null
  return (
    <div className={`vista-acomodo ${modo === 'blanco' ? 'vista-acomodo-con-blanco' : ''}`} style={{ aspectRatio: `${destino.ancho} / ${destino.alto}`, width: ancho }}>
      {modo === 'desenfoque' && imagen && <img className="vista-acomodo-fondo" src={imagen} alt="" aria-hidden="true" />}
      {frente}
    </div>
  )
}
