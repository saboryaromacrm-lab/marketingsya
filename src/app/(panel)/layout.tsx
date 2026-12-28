import { cookies } from 'next/headers'
import type { ReactNode } from 'react'
import { Armazon } from '@/components/Armazon'
import { MonitorSincronizacion } from '@/components/sincronizacion/MonitorSincronizacion'
import { sincronizacionActiva } from '@/lib/catalogo/iniciar'
import { productosSinFoto } from '@/lib/catalogo/consultas'
import { leerAjuste } from '@/lib/ajustes'
import { urlMedia } from '@/lib/media'
import { estadoBandeja } from '@/lib/mensajes/bandeja'

export const dynamic = 'force-dynamic'

export default async function LayoutPanel({ children }: { children: ReactNode }) {
  const [galletas, activa, sinFoto, logo, mensajes] = await Promise.all([cookies(), sincronizacionActiva(), productosSinFoto(), leerAjuste('logo'), estadoBandeja()])
  const plegada = galletas.get('sya_barra')?.value === '1'
  return (
    <Armazon
      plegadaInicial={plegada}
      // Por defecto, el logo circular blanco de la marca (queda bien sobre el verde de la barra)
      logo={logo ? urlMedia(logo) : '/marca/circular-blanco.svg'}
      contadores={{ '/catalogo': sinFoto }}
      mensajes={mensajes}
      avisos={<MonitorSincronizacion inicial={activa && { id: activa.id, estado: activa.estado, etapa: activa.etapa, avance: activa.avance, resumen: activa.resumen, error: activa.error }} />}
    >
      {children}
    </Armazon>
  )
}
