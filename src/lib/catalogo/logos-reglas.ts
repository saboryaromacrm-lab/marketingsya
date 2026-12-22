// Logos de marca con recuadro o con blanco alrededor (22/12/2026, pedido de Lucas con el catálogo de Cuarto Creciente). Algunos
// logos del ERP vienen adentro de un cuadrado blanco (Natuzen) o con un recuadro finito alrededor (Cuarto Creciente): en la
// placa el logo de verdad quedaba chico en el medio. En las placas el logo va con mix-blend-mode: multiply, así que el blanco
// ya no se veía: sacarlo no cambia cómo se ve, solo deja que el logo llene su lugar.
// Reglas puras (con pruebas en __tests__/logos.test.ts).

export type Caja = { left: number; top: number; width: number; height: number }

/** Píxel «vacío»: transparente o casi blanco. */
function claro(px: Uint8Array, i: number, canales: number): boolean {
  if (canales === 4 && px[i + 3] < 16) return true
  return px[i] > 235 && px[i + 1] > 235 && px[i + 2] > 235
}

/**
 * Si la imagen (ya sin el borde vacío) es un recuadro finito con el logo adentro y un margen claro en el medio, devuelve la
 * caja del logo (con un poco de aire). Si no lo es, null: un logo con fondo de color o un dibujo que llega al borde no se toca.
 */
export function adentroDelRecuadro(px: Uint8Array, ancho: number, alto: number, canales: number): Caja | null {
  if (ancho < 40 || alto < 40 || px.length < ancho * alto * canales) return null
  const vacio = (x: number, y: number) => claro(px, (y * ancho + x) * canales, canales)
  const llenoFila = (y: number) => { let n = 0; for (let x = 0; x < ancho; x++) if (!vacio(x, y)) n++; return n / ancho }
  const llenoCol = (x: number) => { let n = 0; for (let y = 0; y < alto; y++) if (!vacio(x, y)) n++; return n / alto }
  // El recuadro es una línea finita (hasta el 4 % del lado) que cruza casi todo el borde; antes puede haber 1 o 2 renglones vacíos
  const maxLinea = Math.max(2, Math.round(Math.min(ancho, alto) * 0.04))
  const borde = (lleno: (i: number) => number, desde: number, paso: number): number | null => {
    let i = 0
    while (i < 3 && lleno(desde + paso * i) < 0.05) i++
    let grosor = 0
    while (grosor <= maxLinea && lleno(desde + paso * (i + grosor)) >= 0.85) grosor++
    return grosor >= 1 && grosor <= maxLinea ? i + grosor : null
  }
  const arriba = borde(llenoFila, 0, 1), abajo = borde(llenoFila, alto - 1, -1)
  const izq = borde(llenoCol, 0, 1), der = borde(llenoCol, ancho - 1, -1)
  if (arriba == null || abajo == null || izq == null || der == null) return null
  // El logo de adentro: lo que no es vacío entre las líneas (un píxel más adentro por el borde suavizado)
  const x0 = izq + 1, x1 = ancho - der - 1, y0 = arriba + 1, y1 = alto - abajo - 1
  let l = Infinity, t = Infinity, r = -1, b = -1
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    if (vacio(x, y)) continue
    if (x < l) l = x
    if (x > r) r = x
    if (y < t) t = y
    if (y > b) b = y
  }
  if (r < 0) return null
  // Tiene que haber aire entre el recuadro y el logo: si no, el «recuadro» es parte del dibujo
  const aire = Math.max(2, Math.round(Math.min(ancho, alto) * 0.02))
  if (l - x0 < aire || x1 - 1 - r < aire || t - y0 < aire || y1 - 1 - b < aire) return null
  const w = r - l + 1, h = b - t + 1
  if (w < 8 || h < 8) return null
  const margen = Math.round(Math.max(w, h) * 0.03)
  const left = Math.max(x0, l - margen), top = Math.max(y0, t - margen)
  return { left, top, width: Math.min(x1, r + 1 + margen) - left, height: Math.min(y1, b + 1 + margen) - top }
}

/**
 * La caja del logo sin el recuadro ni el blanco de alrededor, o null si no hay nada que sacar (ya llega al borde, o es todo
 * blanco, como un logo blanco sobre transparente, que así queda como viene).
 */
export function cajaDelLogo(px: Uint8Array, ancho: number, alto: number, canales: number): Caja | null {
  const recuadro = adentroDelRecuadro(px, ancho, alto, canales)
  if (recuadro) return recuadro
  if (ancho < 8 || alto < 8 || px.length < ancho * alto * canales) return null
  let l = Infinity, t = Infinity, r = -1, b = -1
  for (let y = 0; y < alto; y++) for (let x = 0; x < ancho; x++) {
    if (claro(px, (y * ancho + x) * canales, canales)) continue
    if (x < l) l = x
    if (x > r) r = x
    if (y < t) t = y
    if (y > b) b = y
  }
  if (r < 0) return null
  const w = r - l + 1, h = b - t + 1
  if (w < 8 || h < 8) return null
  // Un poco de aire alrededor; si casi no hay nada que sacar, se deja como viene
  const margen = Math.round(Math.max(w, h) * 0.03)
  const left = Math.max(0, l - margen), top = Math.max(0, t - margen)
  const caja = { left, top, width: Math.min(ancho, r + 1 + margen) - left, height: Math.min(alto, b + 1 + margen) - top }
  return caja.width * caja.height > ancho * alto * 0.85 ? null : caja
}
