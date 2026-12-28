// Precios de la API de Claude (USD por millón de tokens), para el contador de gasto.
// Fuente: tabla de precios de Anthropic (noviembre de 2026). Escritura de caché: 1,25 × entrada.

import type { ModeloIA } from '@/lib/configuracion-tipos'

export const PRECIOS: Record<ModeloIA, { entrada: number; salida: number; cacheLectura: number }> = {
  'claude-opus-5-5': { entrada: 4, salida: 20, cacheLectura: 0.2 },
  'claude-sonnet-5-5': { entrada: 2, salida: 10, cacheLectura: 0.1 },
  'claude-haiku-5-5': { entrada: 0.1, salida: 0.5, cacheLectura: 0.01 },
}

// Búsqueda en internet de la IA (cualidades): US$ 10 cada 1.000 búsquedas, aparte de los tokens
export const PRECIO_BUSQUEDA = 0.01

export type Uso = { entrada: number; salida: number; cacheLectura: number; cacheEscritura: number; busquedas?: number }

export function costo(modelo: string, u: Uso): number {
  // Si respondió otro modelo (respaldo ante un rechazo), se cobra al precio de Opus 5.5 por las dudas
  const p = PRECIOS[modelo as ModeloIA] ?? PRECIOS['claude-opus-5-5']
  return (u.entrada * p.entrada + u.salida * p.salida + u.cacheLectura * p.cacheLectura + u.cacheEscritura * p.entrada * 1.25) / 1_000_000 + (u.busquedas ?? 0) * PRECIO_BUSQUEDA
}

// Tokens típicos de cada pedido, para mostrar cuánto sale aproximadamente antes de apretar
const TIPICO: Record<TipoPedido, Uso> = {
  sugerencias: { entrada: 12000, salida: 3000, cacheLectura: 0, cacheEscritura: 0 },
  semana: { entrada: 12000, salida: 4000, cacheLectura: 0, cacheEscritura: 0 },
  receta: { entrada: 10000, salida: 3000, cacheLectura: 0, cacheEscritura: 0 },
  texto: { entrada: 1500, salida: 700, cacheLectura: 0, cacheEscritura: 0 },
  chat: { entrada: 4000, salida: 1200, cacheLectura: 0, cacheEscritura: 0 },
  pauta: { entrada: 3000, salida: 900, cacheLectura: 0, cacheEscritura: 0 },
  retoque: { entrada: 4500, salida: 700, cacheLectura: 0, cacheEscritura: 0 },
  // Retoque de un diseño de la IA (puede devolver la distribución entera)
  retoqueIA: { entrada: 9000, salida: 8000, cacheLectura: 0, cacheEscritura: 0 },
  // Importar captura: con las imágenes (~1.600 tokens cada una)
  capturaAjuste: { entrada: 9000, salida: 900, cacheLectura: 0, cacheEscritura: 0 },
  capturaNuevo: { entrada: 12000, salida: 16000, cacheLectura: 0, cacheEscritura: 0 },
  // Cualidades de un producto (siempre con Haiku): resultados de 3 búsquedas en internet y la foto del envase
  cualidades: { entrada: 30000, salida: 2000, cacheLectura: 0, cacheEscritura: 0, busquedas: 3 },
  // Web y redes oficiales de una marca (la primera vez)
  fuentesMarca: { entrada: 20000, salida: 800, cacheLectura: 0, cacheEscritura: 0, busquedas: 2 },
  // Cualidades de toda la línea de una marca: 3 búsquedas, hasta 3 envases y la lista de sus productos
  cualidadesMarca: { entrada: 40000, salida: 2500, cacheLectura: 0, cacheEscritura: 0, busquedas: 3 },
  // Texto del posteo de una subida propia, mirando hasta 4 fotos achicadas (~300 tokens cada una)
  textoFotos: { entrada: 3500, salida: 600, cacheLectura: 0, cacheEscritura: 0 },
  // Respuesta sugerida en el centro de mensajes: la charla, el contacto y los productos del catálogo que nombró
  respuesta: { entrada: 3000, salida: 400, cacheLectura: 0, cacheEscritura: 0 },
}
export type TipoPedido = 'sugerencias' | 'semana' | 'receta' | 'texto' | 'chat' | 'pauta' | 'retoque' | 'retoqueIA' | 'capturaAjuste' | 'capturaNuevo' | 'cualidades' | 'fuentesMarca' | 'cualidadesMarca' | 'textoFotos' | 'respuesta'
export const costoEstimado = (modelo: ModeloIA, tipo: TipoPedido) => costo(modelo, TIPICO[tipo])

export const dolares = (n: number) => `US$ ${n.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
export const aprox = (n: number) => `≈ ${n < 0.01 ? 'US$ 0,01' : dolares(n)}`
