import { ErrorMeta } from './errores'
import type { Graph } from './graph'

// Recorrer listas largas de Meta (conversaciones, mensajes, posteos, comentarios) sin que un error momentáneo corte todo.

/** Esperas antes de cada reintento de una página (después del último, el error sigue). */
export const ESPERAS_REINTENTO_MS = [5_000, 15_000, 30_000]
/** Lo menos que se pide por página: Meta a veces contesta «pedí menos datos» con páginas grandes. */
export const LIMITE_MINIMO = 5

type Pagina<T> = { data?: T[]; paging?: { next?: string; cursors?: { after?: string } } }

/**
 * Recorre una lista de Meta página por página (hasta `tope` elementos), con el cursor `after`.
 * Si Meta falla con algo que se puede reintentar (caída, límite de pedidos, «pedí menos datos»), espera y vuelve a pedir la
 * misma página con la mitad de elementos. Un error que no se reintenta (token, permisos) sigue enseguida.
 */
export async function* recorrer<T>(
  g: Graph, ruta: string, parametros: Record<string, string | number>, tope: number, esperas = ESPERAS_REINTENTO_MS,
): AsyncGenerator<T> {
  let despues: string | undefined
  let vistos = 0
  let limite = Number(parametros.limit) || 50
  let intento = 0
  for (;;) {
    let r: Pagina<T>
    try {
      r = await g.get<Pagina<T>>(ruta, { ...parametros, limit: limite, ...(despues ? { after: despues } : {}) })
    } catch (e) {
      if (!(e instanceof ErrorMeta) || !e.reintentable || intento >= esperas.length) throw e
      await new Promise((listo) => setTimeout(listo, esperas[intento++]))
      limite = Math.max(LIMITE_MINIMO, Math.floor(limite / 2))
      continue
    }
    intento = 0
    for (const x of r.data ?? []) {
      yield x
      if (++vistos >= tope) return
    }
    despues = r.paging?.next ? r.paging.cursors?.after : undefined
    if (!despues) return
  }
}
