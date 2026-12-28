import { notFound } from 'next/navigation'
import { verSubida } from '@/lib/subidas/datos'
import { Subida } from './Subida'

export const dynamic = 'force-dynamic'
// Siempre al día al volver: los videos se preparan en la cola y lo publicado cambia desde otra pantalla
export const unstable_dynamicStaleTime = 0
export const metadata = { title: 'Subida' }

export default async function PaginaSubida({ params }: { params: Promise<{ id: string }> }) {
  const s = await verSubida(Number((await params).id))
  if (!s) notFound()
  return <Subida key={s.id} inicial={s} />
}
