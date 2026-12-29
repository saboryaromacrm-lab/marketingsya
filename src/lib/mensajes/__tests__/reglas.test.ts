import { createHmac } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import {
  comentarioDeApi, enlaceApp, fechaMeta, leerAviso, limpiarEtiqueta, limpiarGuardadas, mensajeDeApi, palabrasParaBuscar,
  hrefBandeja, leerFiltrosBandeja, privadoPosible, quedaVentana, resumenImportacion, textoVentana, vistaPrevia, VENTANA_MS,
} from '../reglas'
import { firmaValida } from '../firma'

const ids = { pagina: '111', instagram: '999' }

describe('firma de los avisos', () => {
  it('acepta solo el HMAC SHA-256 del cuerpo tal cual con el secreto de la app', () => {
    const cuerpo = '{"object":"page","entry":[]}'
    const firma = `sha256=${createHmac('sha256', 'secreto').update(cuerpo).digest('hex')}`
    expect(firmaValida(cuerpo, firma, 'secreto')).toBe(true)
    expect(firmaValida(cuerpo, firma.toUpperCase().replace('SHA256', 'sha256'), 'secreto')).toBe(true)
    expect(firmaValida(`${cuerpo} `, firma, 'secreto')).toBe(false)
    expect(firmaValida(cuerpo, firma, 'otro')).toBe(false)
    expect(firmaValida(cuerpo, null, 'secreto')).toBe(false)
    expect(firmaValida(cuerpo, 'sha1=abc', 'secreto')).toBe(false)
    expect(firmaValida(cuerpo, firma, '')).toBe(false)
  })
})

describe('mensajes directos', () => {
  it('lee un mensaje de Instagram con foto y la respuesta a una historia', () => {
    const ev = leerAviso({
      object: 'instagram',
      entry: [{ id: '999', time: 1, messaging: [{
        sender: { id: 'ig-ana' }, recipient: { id: '999' }, timestamp: 1798000000000,
        message: { mid: 'm1', text: '¿Tienen granola sin azúcar?', reply_to: { story: { id: 's1', url: 'https://cdn/historia.mp4' } }, attachments: [{ type: 'image', payload: { url: 'https://cdn/foto.jpg' } }] },
      }] }],
    }, ids)
    expect(ev).toEqual([{
      clase: 'mensaje', red: 'instagram', persona: 'ig-ana', autor: 'cliente', externo: 'm1', texto: '¿Tienen granola sin azúcar?',
      adjuntos: [{ tipo: 'historia', url: 'https://cdn/historia.mp4' }, { tipo: 'imagen', url: 'https://cdn/foto.jpg', titulo: null }],
      en: new Date(1798000000000),
    }])
  })

  it('el eco (contestaste desde el celular) va a la persona y como «app»; reacciones y «visto» no cuentan', () => {
    const ev = leerAviso({
      object: 'page',
      entry: [{ id: '111', messaging: [
        { sender: { id: '111' }, recipient: { id: 'psid-juan' }, timestamp: 1, message: { mid: 'm2', text: 'Sí, hay', is_echo: true } },
        { sender: { id: 'psid-juan' }, recipient: { id: '111' }, timestamp: 2, read: { watermark: 1 } },
        { sender: { id: 'psid-juan' }, recipient: { id: '111' }, timestamp: 3, reaction: { mid: 'm2', action: 'react' } },
        { sender: { id: 'psid-juan' }, recipient: { id: '111' }, timestamp: 4, message: { mid: 'm3', is_deleted: true } },
      ] }],
    }, ids)
    expect(ev.map((e) => e.clase === 'mensaje' && [e.persona, e.autor, e.externo, e.borrado ?? false])).toEqual([['psid-juan', 'app', 'm2', false], ['psid-juan', 'cliente', 'm3', true]])
  })

  it('menciones en historias, posteos compartidos y lo que Meta no deja ver', () => {
    const [a, b, c] = leerAviso({
      object: 'instagram',
      entry: [{ id: '999', messaging: [
        { sender: { id: 'ig-1' }, recipient: { id: '999' }, timestamp: 1, message: { mid: 'a', attachments: [{ type: 'story_mention', payload: { url: 'https://cdn/m.jpg' } }, { type: 'ig_reel', payload: { url: 'https://cdn/r.mp4', title: 'Receta' } }] } },
        { sender: { id: 'ig-1' }, recipient: { id: '999' }, timestamp: 2, message: { mid: 'b', is_unsupported: true } },
        // Un link compartido es la dirección que eligió la persona: se muestra para abrir, nunca se baja
        { sender: { id: 'ig-1' }, recipient: { id: '999' }, timestamp: 3, message: { mid: 'c', attachments: [{ type: 'fallback', payload: { url: 'https://otro.sitio/x', title: 'Mirá' } }] } },
      ] }],
    }, ids)
    expect(a.adjuntos).toEqual([{ tipo: 'mencion', url: 'https://cdn/m.jpg', titulo: null }, { tipo: 'compartido', titulo: 'Receta', url: 'https://cdn/r.mp4' }])
    expect(b.texto).toMatch(/no deja ver/)
    expect(c.adjuntos).toEqual([{ tipo: 'compartido', titulo: 'Mirá', enlace: 'https://otro.sitio/x' }])
  })

  it('ignora otras cuentas, la prueba del panel de Meta y objetos que no son mensajes', () => {
    expect(leerAviso({ object: 'page', entry: [{ id: '0', messaging: [{ sender: { id: '1' }, recipient: { id: '0' }, message: { mid: 'x', text: 'test' } }] }] }, ids)).toEqual([])
    expect(leerAviso({ object: 'whatsapp_business_account', entry: [{ id: '111' }] }, ids)).toEqual([])
    expect(leerAviso('basura', ids)).toEqual([])
    expect(leerAviso({ object: 'page', entry: 'x' }, ids)).toEqual([])
  })

  it('la importación lee mensajes de la API con sus adjuntos', () => {
    const m = mensajeDeApi('facebook', ids, 'psid-1', {
      id: 'mid.1', created_time: '2026-12-20T10:00:00+0000', from: { id: 'psid-1' }, message: 'Hola',
      attachments: { data: [{ mime_type: 'image/jpeg', image_data: { url: 'https://cdn/i.jpg' } }, { mime_type: 'audio/mpeg', file_url: 'https://cdn/a.mp3', name: 'audio.mp3' }] },
    })
    expect(m).toMatchObject({ autor: 'cliente', texto: 'Hola', en: new Date('2026-12-20T10:00:00Z') })
    expect(m?.adjuntos.map((x) => x.tipo)).toEqual(['imagen', 'audio'])
    expect(mensajeDeApi('instagram', ids, 'ig-1', { id: 'x', from: { id: '999' }, message: 'Gracias!' })?.autor).toBe('app')
    expect(mensajeDeApi('instagram', ids, 'ig-1', { id: 'x', from: { id: 'ig-1' } })).toBeNull()
  })
})

describe('comentarios', () => {
  it('Instagram: comentario, respuesta (va en el hilo de arriba) y lo que escribiste vos', () => {
    const ev = leerAviso({
      object: 'instagram',
      entry: [{ id: '999', changes: [
        { field: 'comments', value: { id: 'c1', text: 'Precio?', from: { id: 'ig-ana', username: 'ana.sana' }, media: { id: 'post-1' } } },
        { field: 'comments', value: { id: 'c2', parent_id: 'c1', text: 'Te escribimos', from: { id: '999', username: 'saboryaroma__' }, media: { id: 'post-1' } } },
        { field: 'mentions', value: { media_id: 'x' } },
      ] }],
    }, ids)
    expect(ev.map((e) => e.clase === 'comentario' && [e.externo, e.hilo, e.autor, e.usuario])).toEqual([['c1', 'c1', 'cliente', 'ana.sana'], ['c2', 'c1', 'app', 'saboryaroma__']])
  })

  it('Facebook: comentarios del feed con su acción; lo que no es comentario no cuenta', () => {
    const ev = leerAviso({
      object: 'page',
      entry: [{ id: '111', changes: [
        { field: 'feed', value: { item: 'comment', verb: 'add', comment_id: 'p_c1', post_id: '111_p', parent_id: '111_p', from: { id: 'u1', name: 'Juan Pérez' }, message: 'Hacen envíos?', created_time: 1798000000, photo: 'https://cdn/f.jpg' } },
        { field: 'feed', value: { item: 'comment', verb: 'add', comment_id: 'p_c2', post_id: '111_p', parent_id: 'p_c1', from: { id: 'u2', name: 'Ana' }, message: 'Yo también quiero saber' } },
        { field: 'feed', value: { item: 'comment', verb: 'hide', comment_id: 'p_c1', post_id: '111_p', parent_id: '111_p' } },
        { field: 'feed', value: { item: 'reaction', verb: 'add', post_id: '111_p' } },
      ] }],
    }, ids)
    expect(ev.map((e) => e.clase === 'comentario' && [e.accion, e.externo, e.hilo, e.nombre])).toEqual([['nuevo', 'p_c1', 'p_c1', 'Juan Pérez'], ['nuevo', 'p_c2', 'p_c1', 'Ana'], ['oculto', 'p_c1', 'p_c1', '']])
    expect(ev[0]).toMatchObject({ en: new Date(1798000000 * 1000), adjuntos: [{ tipo: 'imagen', url: 'https://cdn/f.jpg' }] })
  })

  it('la importación lee comentarios ocultos y respuestas', () => {
    expect(comentarioDeApi('instagram', ids, 'post', { id: 'c', text: 'Hola', username: 'pepe', from: { id: 'ig-p' }, hidden: true, timestamp: '2026-12-01T00:00:00+0000' }))
      .toMatchObject({ accion: 'nuevo', oculto: true, hilo: 'c', usuario: 'pepe', nombre: 'pepe', autor: 'cliente' })
    expect(comentarioDeApi('facebook', ids, 'post', { id: 'r', message: 'Listo', from: { id: '111', name: 'Sabor y Aroma' } }, 'c')).toMatchObject({ hilo: 'c', autor: 'app' })
  })
})

describe('plazos y textos', () => {
  const ahora = new Date('2026-12-28T15:00:00Z')
  it('ventana de 24 h para mensajes directos', () => {
    expect(quedaVentana(null, ahora)).toBe(0)
    expect(quedaVentana(new Date(ahora.getTime() - VENTANA_MS - 1), ahora)).toBe(0)
    expect(textoVentana(quedaVentana(new Date(ahora.getTime() - 3600_000), ahora))).toBe('23 h para contestar')
    expect(textoVentana(39 * 60_000 + 1)).toBe('40 min para contestar')
    expect(textoVentana(0)).toMatch(/24 h/)
  })

  it('privado: una sola vez y dentro de los 7 días', () => {
    expect(privadoPosible(new Date(ahora.getTime() - 6 * 86400_000), null, ahora)).toBe(true)
    expect(privadoPosible(new Date(ahora.getTime() - 8 * 86400_000), null, ahora)).toBe(false)
    expect(privadoPosible(new Date(ahora.getTime() - 3600_000), ahora, ahora)).toBe(false)
  })

  it('vista previa, fechas y link a la app', () => {
    expect(vistaPrevia('cliente', '  Hola\n¿precio? ', [])).toBe('Hola ¿precio?')
    expect(vistaPrevia('plataforma', '', [{ tipo: 'tarjeta' }])).toBe('Vos: 🛒 Producto')
    expect(vistaPrevia('cliente', '', [{ tipo: 'historia', url: 'https://x' }])).toBe('Respondió a tu historia')
    expect(fechaMeta('1798000000')).toEqual(new Date(1798000000000))
    expect(fechaMeta('no', new Date(5))).toEqual(new Date(5))
    expect(enlaceApp('instagram', 'ana.sana', '111')).toBe('https://ig.me/m/ana.sana')
    expect(enlaceApp('facebook', null, '111')).toBe('https://business.facebook.com/latest/inbox/all?asset_id=111')
  })

  it('etiquetas, respuestas guardadas y palabras para buscar en el catálogo', () => {
    expect(limpiarEtiqueta({ nombre: '  Cliente   fiel ', color: 'violeta' })).toEqual({ nombre: 'Cliente fiel', color: 'violeta' })
    expect(limpiarEtiqueta({ nombre: 'X', color: 'fucsia' })?.color).toBe('gris')
    expect(limpiarEtiqueta({ nombre: '  ' })).toBeNull()
    expect(limpiarGuardadas([{ titulo: 'Horarios', texto: 'De 8 a 20' }, { titulo: 'horarios', texto: 'repetida' }, { titulo: '', texto: 'sin título' }, 'x']))
      .toEqual([{ titulo: 'Horarios', texto: 'De 8 a 20' }])
    expect(palabrasParaBuscar(['Hola, buenas tardes', '¿Tienen avena arrollada y pasta de maní? Precio x kilo'])).toEqual(['avena', 'arrollada', 'pasta', 'mani'])
  })
})

describe('filtros de la bandeja', () => {
  it('lee la dirección con valores seguros y la arma sin lo que está de entrada', () => {
    const f = leerFiltrosBandeja({ ver: 'sinleer', red: 'instagram', etiqueta: '3', q: '  avena ', c: '12', mas: '99' })
    expect(f).toEqual({ ver: 'sinleer', red: 'instagram', etiqueta: 3, q: 'avena', c: 12, mas: 20 })
    expect(leerFiltrosBandeja({ ver: 'x', red: 'otra', etiqueta: '-1', c: 'a' })).toEqual({ ver: 'todos', red: null, etiqueta: null, q: '', c: null, mas: 1 })
    expect(hrefBandeja(f, { c: null, mas: 1 })).toBe('/mensajes?ver=sinleer&red=instagram&etiqueta=3&q=avena')
    expect(hrefBandeja(leerFiltrosBandeja({}))).toBe('/mensajes')
  })
})

describe('cartel del final de la importación', () => {
  const base = { partes: 4, fallidas: [], fallas: 0, primerError: '' }
  it('todo bien: «Listo»', () => {
    expect(resumenImportacion(base)).toEqual({ estado: 'lista', detalle: 'Listo' })
  })
  it('una parte falló: lo demás vale y se nombra lo que dijo Meta', () => {
    const r = resumenImportacion({ ...base, fallidas: [{ parte: 'Mensajes de Instagram', error: 'Meta tuvo un problema momentáneo. (Meta dijo: «x»)' }], fallas: 2, primerError: 'sin permiso' })
    expect(r.estado).toBe('lista')
    expect(r.detalle).toBe('Listo, menos: Mensajes de Instagram (Meta tuvo un problema momentáneo. (Meta dijo: «x»)) · 2 que Meta no dejó leer (sin permiso)')
  })
  it('fallaron todas: error', () => {
    const fallidas = ['a', 'b'].map((parte) => ({ parte, error: 'e' }))
    expect(resumenImportacion({ ...base, partes: 2, fallidas })).toEqual({ estado: 'error', detalle: 'No se pudo importar: a (e) · b (e)' })
  })
})
