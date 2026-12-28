import Link from 'next/link'
import { Cabecera } from '@/components/Cabecera'
import { Icono } from '@/components/Icono'
import { cuando } from '@/lib/formato'
import { urlMedia } from '@/lib/media'
import { imagenMini } from '@/lib/miniaturas'
import { listarSubidas } from '@/lib/subidas/datos'
import { cuentaArchivos, ORDEN_TIPOS, TIPOS } from '@/lib/subidas/reglas'
import { accionCrearSubida } from './acciones'

export const dynamic = 'force-dynamic'
export const unstable_dynamicStaleTime = 0
export const metadata = { title: 'Subir fotos o videos' }

// Subir fotos y videos que no armó la plataforma: se elige qué se publica y se pasa a la subida (archivos, forma, texto).
export default async function Subir() {
  const borradores = (await listarSubidas()).filter((s) => s.estado === 'borrador').slice(0, 6)
  return (
    <div className="contenido">
      <Cabecera
        titulo="Subir fotos o videos"
        subtitulo="Publicá fotos y videos tuyos (no armados acá) y que quede registro de todo."
        miga={[{ texto: 'Publicaciones', href: '/publicaciones' }, { texto: 'Subir fotos o videos' }]}
      />
      <section className="tarjeta subida-elegir" aria-label="Qué publicás">
        <h2 className="titulo-seccion">¿Qué publicás?</h2>
        <div className="subida-tipos">
          {ORDEN_TIPOS.map((k) => (
            <form key={k} action={accionCrearSubida}>
              <input type="hidden" name="tipo" value={k} />
              <button type="submit" className="opcion-captura subida-tipo">
                <Icono nombre={TIPOS[k].icono} />
                <b>{TIPOS[k].nombre}</b>
                <span className="texto-chico">{TIPOS[k].detalle}</span>
              </button>
            </form>
          ))}
        </div>
        <p className="texto-chico">Las fotos y videos van tal cual, sin la marca encima. Si no tienen la forma justa, elegís cómo acomodarlos (recortar, fondo blanco o desenfocado). Después lo cambiás si hace falta.</p>
      </section>
      {borradores.length > 0 && (
        <section className="tarjeta" aria-label="Sin publicar">
          <h2 className="titulo-seccion">Sin publicar todavía</h2>
          <ul className="subida-borradores">
            {borradores.map((s) => (
              <li key={s.id}>
                <Link prefetch={false} href={`/publicaciones/subir/${s.id}`}>
                  {s.miniatura ? <img {...imagenMini(urlMedia(s.miniatura), 56)} alt="" loading="lazy" /> : <span className="subida-archivo-vacia"><Icono nombre="image" /></span>}
                  <span><b>{s.titulo}</b><small>{TIPOS[s.tipo].nombre} · {cuentaArchivos(s.clases)} · {cuando(s.actualizadoEn)}</small></span>
                </Link>
              </li>
            ))}
          </ul>
          <Link prefetch={false} className="enlace texto-chico" href="/creacion/piezas?ver=subidas">Ver todas en Mis piezas</Link>
        </section>
      )}
    </div>
  )
}
