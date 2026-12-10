// NutriOfertas con «Ahorrá y festejá» (09/12/2026): sin portada; cada placa lleva la cabeza (el título de la portada)
// y hasta 4 productos en zigzag; al final, el cierre con el QR. La historia se dibuja en 1920 (6 lugares, no la envoltura).
// El dibujo es el mismo del flyer de Promos (src/lib/piezas/fiesta.ts).

import { htmlFiesta, type AltoFiesta, type CeldaFiesta } from '@/lib/piezas/fiesta'
import type { ContextoPlaca } from './plantillas'
import { repartoNutriDe, tandas, type DatosNutriofertas } from './tipos'

export function nutriFiesta(ctx: ContextoPlaca, alto: AltoFiesta = 1350): string {
  const d = ctx.datos as DatosNutriofertas
  const T = ctx.tema
  const base = { alto, titulo: d.portada.titulo, tema: T, contacto: ctx.contacto, abajo: T.texto('agotar') }
  if (ctx.placa.clave === 'cierre') return htmlFiesta({ ...base, cierre: { qr: ctx.qr, titulo: d.cierre.titulo, bajada: d.cierre.bajada } })
  const placa = Number(ctx.placa.clave.split('-')[1]) || 0
  const partes = tandas(repartoNutriDe(d.productos.length, 'fiesta'))
  const { desde, cuantos } = partes[placa] ?? partes[0]
  const celdas: CeldaFiesta[] = d.productos.slice(desde, desde + cuantos).map((it) => {
    const p = it.id != null ? ctx.productos.get(it.id) : undefined
    const precio = ctx.precio(it)
    return {
      nombre: it.nombre || p?.nombre || 'Producto',
      foto: p?.foto ?? null,
      falta: p ? 'Sin foto' : 'Elegí un producto',
      // Pack, 3×2 o 2.ª unidad: la mecánica en grande y abajo cuánto sale cada uno
      precio: precio ? { texto: precio.texto, unidad: precio.unidad, antes: precio.antes, nota: precio.detalle ?? null, pago: precio.pago ?? null } : null,
    }
  })
  return htmlFiesta({ ...base, celdas, numero: partes.length > 1 ? `${placa + 1}/${partes.length}` : undefined })
}
