import 'server-only'
import { desc, eq, inArray } from 'drizzle-orm'
import { db, esquema } from '@/lib/db'
import { leerConfig } from '@/lib/configuracion'
import { buscarParaPiezas } from '@/lib/catalogo/buscar-piezas'
import { ErrorIA, llamarClaude } from '@/lib/ia/claude'
import { sistemaMarca } from '@/lib/ia/contexto'
import { MAX_COMENTARIO, MAX_TEXTO, palabrasParaBuscar, REDES, vistaPrevia } from './reglas'

// «Sugerir respuesta»: la IA lee la charla, lo que sabés del contacto y los productos del catálogo que nombró la persona
// (con el precio de la lista), y propone un texto. Lucas lo revisa antes de mandarlo: nunca sale solo.

const { charlas, contactos, mensajes, etiquetas } = esquema

export async function sugerirRespuesta(id: number, borrador: string): Promise<string> {
  const [ch] = await db.select({ red: charlas.red, tipo: charlas.tipo, posteo: charlas.posteo, nombre: contactos.nombre, usuario: contactos.usuario, nota: contactos.nota, etiquetas: contactos.etiquetas })
    .from(charlas).innerJoin(contactos, eq(contactos.id, charlas.contactoId)).where(eq(charlas.id, id))
  if (!ch) throw new ErrorIA('Esa charla ya no existe.')
  const ultimos = (await db.select({ autor: mensajes.autor, texto: mensajes.texto, adjuntos: mensajes.adjuntos, de: mensajes.de }).from(mensajes)
    .where(eq(mensajes.charlaId, id)).orderBy(desc(mensajes.creadoEn), desc(mensajes.id)).limit(20)).reverse()
  if (!ultimos.some((m) => m.autor === 'cliente')) throw new ErrorIA('Todavía no hay nada de la persona para contestar.')

  const c = await leerConfig()
  const palabras = palabrasParaBuscar(ultimos.filter((m) => m.autor === 'cliente').slice(-4).map((m) => m.texto))
  const encontrados = new Map<number, string>()
  for (const p of palabras) {
    for (const r of (await buscarParaPiezas(p, c.piezas.listaId, 3)).resultados) {
      if (encontrados.size < 10 && !encontrados.has(r.id)) encontrados.set(r.id, `${r.nombre}${r.precio ? `: ${r.precio}` : ''}`)
    }
  }
  const nombresEtiquetas = ch.etiquetas.length ? (await db.select({ nombre: etiquetas.nombre }).from(etiquetas).where(inArray(etiquetas.id, ch.etiquetas))).map((e) => e.nombre) : []
  const quien = [ch.nombre, ch.usuario ? `@${ch.usuario}` : ''].filter(Boolean).join(' ') || 'alguien'
  const publico = ch.tipo === 'comentario'
  const max = publico ? Math.min(MAX_COMENTARIO, 600) : Math.min(MAX_TEXTO, 600)

  const pedido = `Contestás, en nombre de Sabor y Aroma, ${publico ? `un comentario en un posteo de ${REDES[ch.red]} (la respuesta es pública: la ven todos)` : `un mensaje directo de ${REDES[ch.red]}`}.
Persona: ${quien}.${nombresEtiquetas.length ? ` Etiquetas: ${nombresEtiquetas.join(', ')}.` : ''}${ch.nota.trim() ? ` Nota de Lucas sobre esta persona: «${ch.nota.trim().slice(0, 500)}».` : ''}
${publico && ch.posteo?.texto ? `El posteo dice: «${ch.posteo.texto.slice(0, 300)}»\n` : ''}La charla, de lo más viejo a lo más nuevo:
${ultimos.map((m) => `${m.autor === 'cliente' ? (m.de || 'Persona') : 'Sabor y Aroma'}: ${vistaPrevia('cliente', m.texto, m.adjuntos).slice(0, 400)}`).join('\n')}
${encontrados.size ? `Productos del catálogo que pueden ser lo que busca (precio de la lista de la tienda; no uses otros precios):\n${[...encontrados.values()].map((x) => `- ${x}`).join('\n')}\n` : 'No encontré en el catálogo productos que coincidan con lo que escribió.\n'}${borrador.trim() ? `Lucas empezó a escribir esto (mejoralo, no lo copies): «${borrador.trim().slice(0, 800)}»\n` : ''}
Escribí la respuesta: corta (2 a 4 renglones), cálida, con voseo, que conteste lo que preguntó. Si pregunta por algo que no está en la lista de productos, no lo inventes: decí que lo consultás o que escriba al WhatsApp (${c.contacto.whatsapp}). Para comprar: la tienda (${c.contacto.web}, sin mínimo de compra) o el WhatsApp. No inventes horarios, direcciones, envíos, stock ni promociones.${publico ? ' Como es pública, si es un pedido o un dato personal, invitala a seguir por mensaje privado.' : ''} Máximo ${max} letras, sin hashtags.
Respondé solo con el texto de la respuesta, sin comillas ni explicaciones.`
  const { texto } = await llamarClaude({ tipo: 'respuesta', system: sistemaMarca(c), mensajes: [{ role: 'user', content: pedido }], maxTokens: 2000 })
  return texto.trim().slice(0, max)
}
