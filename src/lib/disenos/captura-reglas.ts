// Importar captura (Creación › Diseños, parte 2, paso 3): partes puras (qué se le pide a la IA y cómo se aplica).
// - Modo «ajustar»: la IA mira la captura y mueve las perillas de un diseño que ya existe (mismo esquema que el retoque).
// - Modo «nuevo»: la IA escribe una distribución nueva para el contenido de Destacados (portada, uno, trío y cierre),
//   que pasa siempre por limpiarPlantilla: solo etiquetas y estilos permitidos, colores de la marca, nuestras letras y
//   ningún texto propio (todo sale de los lugares {{…}}), así nunca se copia el texto ni el logo de la captura.

import { coloresPermitidos, limpiarPlantilla, MAX_TEXTOS_IA, type PlantillaIA } from './plantilla-ia'
import { ajustesIniciales, LETRAS, type Ajustes, type Letra } from './reglas'

export const MAX_CAPTURAS = 3
export const PESO_MAXIMO_CAPTURA = 10 * 1024 * 1024
// Lo que la IA ve bien sin gastar de más (~1.600 tokens por imagen)
export const PIXELES_CAPTURA = 1_150_000
export const LADO_CAPTURA = 1568

/** Medidas a las que se achica una captura antes de mandarla (nunca se agranda). */
export function medidaCaptura(ancho: number, alto: number): { ancho: number; alto: number } {
  const f = Math.min(1, Math.sqrt(PIXELES_CAPTURA / Math.max(1, ancho * alto)), LADO_CAPTURA / Math.max(ancho, alto, 1))
  return { ancho: Math.max(1, Math.round(ancho * f)), alto: Math.max(1, Math.round(alto * f)) }
}

/** El pedido opcional de Lucas, limpio (una o dos frases). */
export const limpiarPedido = (t: unknown) => (typeof t === 'string' ? t.replace(/\s+/g, ' ').trim().slice(0, 400) : '')

// ---------------------------------------------------------------------------
// Modo «ajustar»
// ---------------------------------------------------------------------------
export const INSTRUCCIONES_AJUSTAR = `Sos quien ajusta los diseños de las piezas de Sabor y Aroma. Te paso una o más capturas de piezas de Instagram que le
gustaron al dueño y las perillas de uno de nuestros diseños (con sus opciones y su valor actual). Mové las perillas para que nuestro
diseño se acerque al clima de la captura, en lo que se pueda:
- colores: llevá los de la captura al más parecido de los 4 de la marca (no hay otros);
- fondo: el más parecido de las opciones;
- letra de los títulos: con serifa o cursiva elegante → fraunces; angosta o condensada → barlow; redonda sin serifa → nunito;
  mayúsculas si los títulos de la captura van en mayúscula;
- tamaños: más grandes o más chicos según cuánto pesan los títulos y el precio en la captura;
- adornos: prendé los que se parecen a lo que tiene la captura y apagá los que la recargarían;
- textos fijos: si la captura tiene un rótulo o sello que sirve, adaptalo con voseo rioplatense y corto.
Nunca copies marcas, nombres, precios ni textos de la captura: es de otro negocio. Devolvé todas las perillas (las que no tocás, igual).
En «explicacion» contá qué tomaste de la captura. En «noSePuede» contá lo que tiene la captura y no se puede hacer con perillas
(por ejemplo, otra distribución o la foto en otro lugar) y, si es lo principal, sugerí probar «Diseño nuevo con IA».`

// ---------------------------------------------------------------------------
// Modo «nuevo»
// ---------------------------------------------------------------------------
export function instruccionesNuevo(): string {
  const colores = coloresPermitidos().join(', ')
  return `Sos diseñador gráfico de Sabor y Aroma, una dietética de productos saludables. Te paso una o más capturas de piezas de Instagram
que le gustaron al dueño. Armá un diseño NUEVO para nuestro carrusel «Destacados» (placas de 1080 × 1350 px) inspirado en la distribución,
la jerarquía y el ritmo de la captura —no la copies—, con nuestra marca. Las piezas tienen que mostrar el producto en grande, con texto
grande y legible en el celular, sin recargar.

Devolvés:
- nombre: 2 a 4 palabras que describan el diseño (por ejemplo «Pregunta en cinta»).
- explicacion: qué tomaste de la captura, en una o dos frases, con voseo rioplatense.
- letra y mayusculas: la letra de los títulos (fraunces con serifa, barlow angosta, nunito redonda).
- fondo: el fondo de las placas, como valor de CSS background (un color o un degradado con los colores permitidos).
- css: reglas con clases (.algo { … }) que comparten las 4 placas. Sin @reglas, sin fuentes propias y sin imágenes, salvo
  url('/piezas/papel.svg') (textura de papel) y url('/piezas/pincel-verde.svg') o url('/piezas/pincel-lima.svg') (trazo de pincel).
- placas: el HTML de adentro de cada placa (una caja de 1080 × 1350 con position: relative). Usá position: absolute con medidas en px.
- textos: hasta ${MAX_TEXTOS_IA} textos fijos propios del diseño (un rótulo, un sello, una llamada): {clave, nombre, defecto, max}.
  Se ponen con {{t:clave}}. El dueño los puede cambiar después. Voseo rioplatense, cortos, sin promesas medicinales.

Reglas (lo que no las cumpla se borra solo):
1. Ningún texto escrito en el HTML: todo texto sale de los lugares {{…}}. Nunca copies textos, logos, marcas ni fotos de la captura.
2. Colores: solo ${colores}. Cualquier otro se cambia al más parecido.
3. Letras: font-family Titulos (la de los títulos, según «letra»), Nunito (textos), Fraunces (cursiva elegante) o "Barlow Condensed" (angosta).
   Las clases que usen Titulos llevan además la clase «titulo». Títulos grandes de 90 a 200 px.
4. Etiquetas: div, span, p, h1, h2, h3, b, strong, i, em, small, s, br y SVG simple (path, circle, rect, ellipse, line, polyline,
   polygon) para formas y adornos. Sin img, sin enlaces, sin scripts, sin eventos.
5. Cada lugar de texto va solo en su caja, y la caja tiene ancho fijo (width): si el texto no entra, se achica solo.
6. {{foto}} va solo adentro de una caja con width y height fijos: la foto se ajusta a la caja y su fondo blanco se funde con la placa.
   La foto es lo más importante: grande (en «uno», 600 px o más de lado). Ningún texto encima del producto.
7. {{precio}} es una píldora naranja que armamos nosotros: dejale una caja con width fijo de unos 480 px y lugar abajo para un
   segundo renglón (con descuento, el precio de antes tachado va abajo si no entra). Podés cambiar su tamaño con --precio: 72px.
8. Lugares de cada placa:
   - portada: {{titulo1}} {{titulo2}} {{titulo3}} (el título en 3 renglones de ~10 letras; el 3.º se destaca), {{numero}} (cuántos
     productos hay; puede venir vacío), {{foto}} (el primero). Obligatorio: {{titulo1}}.
   - uno (un producto): {{frase1}} {{frase2}} {{frase3}} (una frase corta en 3 renglones), {{foto}}, {{nombre}} (hasta 2 renglones),
     {{linea}} (marca y medida), {{precio}}. Obligatorios: {{foto}}, {{nombre}} y {{precio}}.
   - trio (tres productos): {{titulo1}} {{titulo2}}, {{linea}} y un bloque {{#productos}} … {{/productos}} que se repite por
     producto, con {{foto}}, {{nombre}} y {{precio}} adentro (la caja que lo contiene, con display: flex o grid; cada producto de
     unos 300 px de ancho). Obligatorios: el bloque, {{foto}}, {{nombre}} y {{precio}}.
   - cierre: {{qr}} (caja cuadrada de 260 a 340 px), {{titulo1}} {{titulo2}}, {{bajada}}, {{web}}, {{whatsapp}}, {{instagram}}.
     Obligatorios: {{qr}}, {{web}} y {{whatsapp}}.
   - En cualquier placa: {{logo}} o {{logo-blanco}} (nuestro logo circular, en una caja cuadrada de 90 a 140 px) y {{pie}} o
     {{pie-blanco}} (logo horizontal con la tienda, el WhatsApp y el Instagram; ocupa ~960 × 110 px). La tienda se ve en todas las
     placas: usá {{pie}} o {{web}}.
9. Aire: márgenes de 60 px o más; nada fuera de 1080 × 1350.
10. Las 4 placas parecidas pero no iguales, como un sistema.`
}

export function esquemaNuevo(): Record<string, unknown> {
  const s = { type: 'string' }
  const objeto = (props: Record<string, unknown>) => ({ type: 'object', properties: props, required: Object.keys(props), additionalProperties: false })
  return objeto({
    nombre: s,
    explicacion: s,
    letra: { type: 'string', enum: Object.keys(LETRAS) },
    mayusculas: { type: 'boolean' },
    fondo: s,
    css: s,
    placas: objeto({ portada: s, uno: s, trio: s, cierre: s }),
    textos: { type: 'array', items: objeto({ clave: s, nombre: s, defecto: s, max: { type: 'integer' } }) },
  })
}

export type RespuestaNuevo = {
  nombre?: string
  explicacion?: string
  letra?: string
  mayusculas?: boolean
  fondo?: string
  css?: string
  placas?: Record<string, string>
  textos?: unknown[]
}

export type DisenoNuevo = { nombre: string; explicacion: string; ajustes: Ajustes; avisos: string[] }

/** Lo que devolvió la IA → ajustes de un diseño de base «hojas» con su plantilla. null (con el motivo) si no sirve. */
export function aplicarNuevo(r: RespuestaNuevo): { ok: true; diseno: DisenoNuevo } | { ok: false; error: string } {
  const { plantilla, problemas } = limpiarPlantilla({ fondo: r?.fondo, css: r?.css, placas: r?.placas, textos: r?.textos })
  if (!plantilla) return { ok: false, error: `El diseño que armó la IA vino incompleto (${problemas.join('; ')}). Probá de nuevo.` }
  const ini = ajustesIniciales('hojas', plantilla)
  const letra = typeof r.letra === 'string' && r.letra in LETRAS ? (r.letra as Letra) : ini.letra
  const nombre = (typeof r.nombre === 'string' ? r.nombre.replace(/\s+/g, ' ').trim() : '').slice(0, 40) || 'Diseño nuevo con IA'
  return {
    ok: true,
    diseno: {
      nombre,
      explicacion: String(r.explicacion ?? '').trim().slice(0, 400),
      ajustes: { ...ini, letra, mayusculas: typeof r.mayusculas === 'boolean' ? r.mayusculas : ini.mayusculas },
      avisos: problemas,
    },
  }
}

/** Para los retoques de un diseño de la IA: la plantilla en texto, para que la IA la pueda cambiar. */
export const plantillaEnTexto = (p: PlantillaIA) => JSON.stringify({ fondo: p.fondo, css: p.css, placas: p.placas, textos: p.textos })
