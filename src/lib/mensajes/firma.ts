import { createHmac, timingSafeEqual } from 'node:crypto'

/** La firma de Meta («X-Hub-Signature-256: sha256=…»): HMAC SHA-256 del cuerpo tal cual llegó, con el secreto de la app. */
export function firmaValida(cuerpo: string, cabecera: string | null, secreto: string): boolean {
  const m = /^sha256=([0-9a-f]{64})$/i.exec(cabecera?.trim() ?? '')
  if (!m || !secreto) return false
  const esperada = createHmac('sha256', secreto).update(cuerpo, 'utf8').digest()
  return timingSafeEqual(esperada, Buffer.from(m[1], 'hex'))
}
