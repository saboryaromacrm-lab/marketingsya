import { leerConfig } from '@/lib/configuracion'
import { estadoMeta } from '@/lib/meta/conexion'
import { estadoMensajes } from '@/lib/mensajes/datos'
import { FormMeta } from './FormMeta'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Meta' }

export default async function ConfigMeta() {
  const [config, estado, mensajes] = await Promise.all([leerConfig(), estadoMeta(), estadoMensajes()])
  return <FormMeta inicial={config.meta} estado={estado} mensajes={mensajes} />
}
