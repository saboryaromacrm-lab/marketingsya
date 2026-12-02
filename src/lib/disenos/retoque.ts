import 'server-only'
import { leerConfig } from '@/lib/configuracion'
import { llamarClaude } from '@/lib/ia/claude'
import { sistemaMarca } from '@/lib/ia/contexto'
import { instruccionesNuevo } from './captura-reglas'
import { aplicarRetoque, describirPerillas, esquemaRetoque, type RespuestaRetoque, type Retoque } from './retoque-reglas'
import { limpiarAjustes, type BaseDiseno } from './reglas'

// Retoque escrito: la frase de Lucas → perillas del diseño, con la IA. Solo propone: se ve en la vista previa
// y se guarda como versión recién cuando Lucas aprueba.

const INSTRUCCIONES = `Sos quien ajusta los diseños de las piezas de Sabor y Aroma. Te paso las perillas de un diseño (con sus opciones
y su valor actual) y un pedido escrito por el dueño. Devolvé todas las perillas: cambiá solo lo que pide (o lo que hace falta para lo
que pide) y dejá el resto exactamente igual. Usá solo las opciones que se listan: los colores son los 4 de la marca y no hay otros.
Si pide «más grande» o «más chico» sin decir cuánto, mové el tamaño de a 10 o 15 puntos (0,1 o 0,15). Los textos fijos se escriben con
voseo rioplatense, cortos, sin promesas medicinales, y «Sabor y Aroma» siempre así escrito. Si algo no se puede hacer con estas perillas
(por ejemplo, mover la foto, cambiar el logo o usar otro color), no lo inventes: decilo en «noSePuede».`

export async function retocarDiseno(base: BaseDiseno, actuales: unknown, frase: string): Promise<Retoque> {
  const c = await leerConfig()
  const a = limpiarAjustes(base, actuales)
  const { json } = await llamarClaude<RespuestaRetoque>({
    tipo: 'retoque',
    system: [sistemaMarca(c), INSTRUCCIONES, ...(a.plantilla ? [`Reglas de la distribución de los diseños de la IA:\n${instruccionesNuevo()}`] : [])],
    mensajes: [{ role: 'user', content: `${describirPerillas(base, a)}\n\nPedido: «${frase.trim().slice(0, 400)}»` }],
    esquema: esquemaRetoque(base, a),
    // Los diseños de la IA pueden devolver la distribución entera (más larga y más cara)
    ...(a.plantilla ? { tipo: 'retoqueIA' as const, maxTokens: 20000 } : { maxTokens: 3000 }),
  })
  return aplicarRetoque(base, a, json ?? {})
}
