import type { Metadata } from 'next'
import { FormularioIngreso } from './FormularioIngreso'
import { Logo } from '@/components/Logo'
import { leerAjuste } from '@/lib/ajustes'
import { origenPin } from '@/lib/auth/clave-guardada'
import { urlMedia } from '@/lib/media'

export const metadata: Metadata = { title: 'Ingresar' }
export const dynamic = 'force-dynamic'

export default async function PaginaIngreso({ searchParams }: { searchParams: Promise<{ volver?: string }> }) {
  const [{ volver }, origen, logo] = await Promise.all([searchParams, origenPin(), leerAjuste('logo')])
  return (
    <main className="ingreso">
      <div className="ingreso-tarjeta">
        <div className="ingreso-marca">
          <Logo tamano={72} src={logo ? urlMedia(logo) : '/marca/circular-verde.svg'} />
          <div>
            <h1 className="ingreso-titulo">Plataforma de marketing</h1>
            <p className="texto-suave">Sabor y Aroma</p>
          </div>
        </div>
        {origen === 'entorno' || origen === 'base' ? <FormularioIngreso volver={volver ?? '/'} /> : (
          // El PIN se escribe en Dokploy › Environment (22/12/2026: sin código de instalación ni pantalla para crearlo)
          <p className="ingreso-error" role="alert">
            <span className="material-icons">error_outline</span>
            {origen === 'entorno-mal'
              ? 'El PIN de Dokploy › Environment tiene que tener de 4 a 8 números, sin letras ni espacios. Corregilo y tocá Deploy.'
              : 'Todavía no hay un PIN cargado. Escribilo en Dokploy › Environment (PIN=…) y tocá Deploy.'}
          </p>
        )}
      </div>
    </main>
  )
}
