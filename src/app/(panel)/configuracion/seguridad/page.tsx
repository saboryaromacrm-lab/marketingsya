import { desc } from 'drizzle-orm'
import { db, esquema } from '@/lib/db'
import { entorno } from '@/lib/entorno'
import { CambiarClave } from '../CambiarClave'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Seguridad' }

const fecha = new Intl.DateTimeFormat('es-AR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Argentina/Cordoba' })

export default async function Seguridad() {
  const intentos = await db.select().from(esquema.intentosIngreso).orderBy(desc(esquema.intentosIngreso.creadoEn)).limit(10)
  return (
    <>
      <section className="tarjeta">
        <h2 className="titulo-seccion">PIN de ingreso</h2>
        {entorno.pin ? (
          <p>
            El PIN está en <b>Dokploy › Marketing › plataforma › Environment</b>, en la línea <code>PIN=…</code>. Para cambiarlo,
            editalo ahí, guardá y tocá <b>Deploy</b>. Si te lo olvidás, lo mirás ahí mismo.
          </p>
        ) : <CambiarClave />}
        <p className="texto-chico">
          La sesión dura {entorno.sesionDias} días en cada dispositivo. Al cambiar el PIN, los dispositivos que ya entraron siguen adentro.
          {!entorno.pin && ' También lo podés escribir en Dokploy › Environment (PIN=…) y tocar Deploy: desde ahí manda ese.'}
        </p>
      </section>
      <section className="tarjeta">
        <h2 className="titulo-seccion">Últimos ingresos</h2>
        <div className="tabla-marco">
          <table className="tabla">
            <thead><tr><th>Fecha</th><th>Resultado</th><th>IP</th><th>Navegador</th></tr></thead>
            <tbody>
              {intentos.map((i) => (
                <tr key={i.id}>
                  <td>{fecha.format(i.creadoEn)}</td>
                  <td><span className={`chip ${i.exitoso ? '' : 'chip-rojo'}`}>{i.exitoso ? 'Ingresó' : 'PIN incorrecto'}</span></td>
                  <td>{i.ip}</td>
                  <td className="texto-suave celda-corta">{i.navegador}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}
