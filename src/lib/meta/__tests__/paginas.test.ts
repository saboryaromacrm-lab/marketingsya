import { describe, expect, it } from 'vitest'
import { ErrorMeta, traducirError } from '../errores'
import type { Graph } from '../graph'
import { LIMITE_MINIMO, recorrer } from '../paginas'

type Pedido = Record<string, unknown>

/** Un Graph de prueba: `responder` decide, pedido por pedido, qué contesta Meta. */
function graphFalso(responder: (p: Pedido, n: number) => unknown) {
  const pedidos: Pedido[] = []
  const g = {
    get: async (_ruta: string, p: Pedido = {}) => {
      pedidos.push(p)
      const r = responder(p, pedidos.length)
      if (r instanceof Error) throw r
      return r
    },
  } as unknown as Graph
  return { g, pedidos }
}
const momentaneo = () => new ErrorMeta(traducirError({ error: { code: 1, message: 'Please reduce the amount of data you\'re asking for, then retry your request' } }, 500))
const todos = async <T,>(it: AsyncGenerator<T>) => { const xs: T[] = []; for await (const x of it) xs.push(x); return xs }

describe('recorrer listas de Meta', () => {
  it('«pedí menos datos»: reintenta la misma página con la mitad, hasta el mínimo', async () => {
    const { g, pedidos } = graphFalso((p, n) => (n < 4 ? momentaneo() : { data: [1, 2] }))
    expect(await todos(recorrer(g, 'x', { limit: 25 }, 100, [0, 0, 0]))).toEqual([1, 2])
    expect(pedidos.map((p) => p.limit)).toEqual([25, 12, 6, LIMITE_MINIMO])
  })
  it('después de los reintentos, el error sigue con lo que dijo Meta', async () => {
    const { g, pedidos } = graphFalso(() => momentaneo())
    await expect(todos(recorrer(g, 'x', { limit: 50 }, 100, [0, 0]))).rejects.toMatchObject({ original: expect.stringMatching(/reduce the amount/) })
    expect(pedidos).toHaveLength(3)
  })
  it('el token vencido no se reintenta', async () => {
    const { g, pedidos } = graphFalso(() => new ErrorMeta(traducirError({ error: { code: 190 } }, 400)))
    await expect(todos(recorrer(g, 'x', { limit: 50 }, 100, [0, 0]))).rejects.toMatchObject({ token: true })
    expect(pedidos).toHaveLength(1)
  })
  it('sigue con el cursor después de un error en la segunda página, y corta en el tope', async () => {
    const { g, pedidos } = graphFalso((p, n) => {
      if (!p.after) return { data: [1, 2], paging: { next: 'u', cursors: { after: 'c2' } } }
      if (n === 2) return momentaneo()
      return { data: [3, 4, 5], paging: { next: 'u', cursors: { after: 'c3' } } }
    })
    expect(await todos(recorrer(g, 'x', { limit: 10 }, 4, [0]))).toEqual([1, 2, 3, 4])
    expect(pedidos.map((p) => [p.after ?? null, p.limit])).toEqual([[null, 10], ['c2', 10], ['c2', 5]])
  })
})
