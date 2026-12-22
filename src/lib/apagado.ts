import 'server-only'

// Cuando Docker apaga el servidor (por ejemplo, al instalar una versión nueva) manda SIGTERM: Next.js termina los
// pedidos en curso y sale, y Playwright cierra Chromium en el acto. Lo que se estaba armando no tiene que quedar como
// error: queda en espera y lo retoma el servidor nuevo. Esto solo anota que se está apagando (no frena la salida).

const g = globalThis as unknown as { apagando?: boolean; escuchandoApagado?: boolean }

export function escucharApagado() {
  if (g.escuchandoApagado) return
  g.escuchandoApagado = true
  for (const senal of ['SIGTERM', 'SIGINT'] as const) {
    process.on(senal, () => {
      if (!g.apagando) console.log(`[servidor] ${senal}: se está apagando; lo que se estaba armando queda para el servidor nuevo`)
      g.apagando = true
    })
  }
}

export const estaApagando = () => g.apagando === true

/** Espera, pero corta antes si el servidor se empieza a apagar. */
export async function esperarSalvoApagado(ms: number) {
  const fin = Date.now() + ms
  while (!estaApagando() && Date.now() < fin) await new Promise((r) => setTimeout(r, Math.min(500, fin - Date.now())))
}
