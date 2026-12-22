import type { Metadata } from 'next'
import { FormularioIngreso } from './FormularioIngreso'
import { Logo } from '@/components/Logo'
import { leerAjuste } from '@/lib/ajustes'
import { hashDeClave } from '@/lib/auth/clave-guardada'
import { urlMedia } from '@/lib/media'

export const metadata: Metadata = { title: 'Ingresar' }
export const dynamic = 'force-dynamic'

export default async function PaginaIngreso({ searchParams }: { searchParams: Promise<{ volver?: string }> }) {
  const [{ volver }, hash, logo] = await Promise.all([searchParams, hashDeClave(), leerAjuste('logo')])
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
        {hash ? <FormularioIngreso volver={volver ?? '/'} /> : (
          // El PIN solo se carga a mano en el servidor (22/12/2026: sin código de instalación ni pantalla para crearlo)
          <p className="ingreso-error" role="alert">
            <span className="material-icons">error_outline</span>
            Todavía no hay un PIN cargado. Se carga a mano en el servidor.
          </p>
        )}
      </div>
    </main>
  )
}
