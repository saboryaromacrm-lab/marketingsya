'use server'

import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { entorno } from '@/lib/entorno'
import { origenPin, pinCorrecto } from '@/lib/auth/clave-guardada'
import { COOKIE_SESION, crearToken } from '@/lib/auth/sesion'
import { minutosDeBloqueo, registrarIntento } from '@/lib/auth/limite'
import { asegurarSecretoDeSesion } from '@/lib/arranque'

export type EstadoIngreso = { error?: string }

// Solo se vuelve a rutas internas: evita que un enlace armado
// mande a Lucas a otro sitio después de ingresar.
function destinoSeguro(valor: FormDataEntryValue | null): string {
  const v = typeof valor === 'string' ? valor : ''
  return v.startsWith('/') && !v.startsWith('//') ? v : '/'
}

async function quienEs() {
  const h = await headers()
  // La IP real es la ÚLTIMA de X-Forwarded-For: la agrega nuestro propio proxy (Traefik en Dokploy).
  // Las anteriores las puede escribir cualquiera, y con eso saltearía el freno por IP.
  const cadena = (h.get('x-forwarded-for') ?? '').split(',').map((x) => x.trim()).filter(Boolean)
  return { ip: cadena.at(-1) || h.get('x-real-ip') || 'local', navegador: h.get('user-agent') }
}

async function abrirSesion() {
  // Por si alguien entra en el primer segundo, antes de que termine el arranque
  await asegurarSecretoDeSesion()
  const { token, vence } = crearToken(entorno.sesionSecreto, entorno.sesionDias)
  ;(await cookies()).set(COOKIE_SESION, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires: vence,
  })
}

const mensajeBloqueo = (min: number) => `Hubo demasiados intentos fallidos y el ingreso quedó frenado por seguridad. Probá de nuevo en ${min} ${min === 1 ? 'minuto' : 'minutos'}.`

export async function ingresar(_previo: EstadoIngreso, form: FormData): Promise<EstadoIngreso> {
  const { ip, navegador } = await quienEs()
  const bloqueo = await minutosDeBloqueo(ip)
  if (bloqueo > 0) return { error: mensajeBloqueo(bloqueo) }

  const origen = await origenPin()
  if (origen === 'ninguno') return { error: 'Todavía no hay un PIN cargado. Escribilo en Dokploy › Environment (PIN=…) y tocá Deploy.' }
  if (origen === 'entorno-mal') return { error: 'El PIN de Dokploy › Environment tiene que tener de 4 a 8 números.' }
  const ok = await pinCorrecto(String(form.get('clave') ?? ''))
  await registrarIntento(ip, ok, navegador)
  if (!ok) return { error: 'El PIN no es correcto.' }

  await abrirSesion()
  redirect(destinoSeguro(form.get('volver')))
}
