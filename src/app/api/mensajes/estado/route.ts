import { estadoBandeja } from '@/lib/mensajes/bandeja'

// Lo que mira la pantalla cada tanto: cuántas charlas hay sin leer (el número del menú, el sonido y el aviso del navegador)
// y una firma chica que cambia cuando llega o sale algo (la bandeja se actualiza sola).
export async function GET() {
  return Response.json(await estadoBandeja(), { headers: { 'cache-control': 'no-store' } })
}
