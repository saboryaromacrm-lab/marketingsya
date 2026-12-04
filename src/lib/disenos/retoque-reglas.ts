// Retoques escritos (Creación › Diseños, parte 2, paso 2): Lucas escribe «títulos más grandes y fondo crema»
// y la IA lo pasa a las perillas del diseño. Acá van las partes puras: qué se le muestra a la IA, el esquema
// de la respuesta y cómo se aplica (siempre pasa por limpiarAjustes: la IA nunca sale de las opciones de la marca).

import { limpiarPlantilla } from './plantilla-ia'
import { COLORES, defDe, describirCambios, ESCALA, FONDOS, LETRAS, limpiarAjustes, NOMBRE_COLOR, type Ajustes, type BaseDiseno } from './reglas'

const pct = (x: number) => `${Math.round(x * 100)} %`

/** Las perillas del diseño, con su valor actual y las opciones, en texto para la IA. */
export function describirPerillas(base: BaseDiseno, a: Ajustes): string {
  const d = defDe(base, a.plantilla, a.forma)
  const pl = a.plantilla
  const colores = Object.keys(COLORES).map((c) => `${c} (${NOMBRE_COLOR[c as keyof typeof COLORES]})`).join(', ')
  const fondos = Object.entries(FONDOS[d.grupoFondo]).map(([k, f]) => `${k} (${f.nombre})`).join(', ')
  return [
    `Diseño de base «${d.nombre}».`,
    `- destacado: color destacado (en el diseño aprobado es ${NOMBRE_COLOR[d.roles.destacado].toLowerCase()}). Ahora: ${a.destacado}. Opciones: ${colores}.`,
    `- principal: color principal (en el aprobado es ${NOMBRE_COLOR[d.roles.principal].toLowerCase()}). Ahora: ${a.principal}. Mismas opciones.`,
    ...(pl ? [] : [`- fondo: ahora ${a.fondo}. Opciones: ${fondos}.`]),
    `- letra: letra de los títulos. Ahora ${a.letra}. Opciones: ${Object.entries(LETRAS).map(([k, l]) => `${k} (${l.nombre})`).join(', ')}. «barlow» es la letra angosta.`,
    `- mayusculas: títulos en mayúscula. Ahora ${a.mayusculas ? 'sí' : 'no'}.`,
    `- escalaTitulo: tamaño de títulos y nombres, de ${ESCALA.titulo.min} a ${ESCALA.titulo.max} (1 = como el aprobado). Ahora ${a.escalaTitulo} (${pct(a.escalaTitulo)}).`,
    ...(d.conPrecio ? [`- escalaPrecio: tamaño del precio, de ${ESCALA.precio.min} a ${ESCALA.precio.max}. Ahora ${a.escalaPrecio} (${pct(a.escalaPrecio)}).`] : []),
    ...(pl ? [] : [`- adornos (true = se ven): ${d.adornos.map((x) => `${x.clave} = ${x.nombre} (ahora ${a.adornos[x.clave] !== false ? 'sí' : 'no'})`).join('; ')}.`]),
    `- textos fijos: ${d.textos.map((t) => `${t.clave} = ${t.nombre}, hasta ${t.max} letras (ahora «${a.textos[t.clave] ?? t.defecto}»)`).join('; ')}.`,
    ...(pl ? [
      '- plantilla: este diseño lo armó la IA y tiene su propia distribución (fondo, css, el HTML de las placas portada, uno, trio y cierre',
      '  con sus lugares {{…}}, y sus textos fijos). Si el pedido es de distribución (mover la foto, otro fondo, otra forma, cambiar de lugar',
      '  un texto), devolvé la plantilla entera cambiada con las mismas reglas con que se armó (colores de la marca, sin textos propios,',
      '  todos los lugares obligatorios). Si alcanza con las otras perillas, devolvé null. Ahora:',
      plantillaTexto(pl),
    ] : []),
  ].join('\n')
}

/** Esquema de la respuesta: todas las perillas (las que no se tocan vuelven igual), la explicación y lo que no se pudo. */
export function esquemaRetoque(base: BaseDiseno, a?: Ajustes): Record<string, unknown> {
  const d = defDe(base, a?.plantilla, a?.forma)
  const colores = { type: 'string', enum: Object.keys(COLORES) }
  const s = { type: 'string' }
  const objeto = (props: Record<string, unknown>) => ({ type: 'object', properties: props, required: Object.keys(props), additionalProperties: false })
  return objeto({
    destacado: colores,
    principal: colores,
    ...(a?.plantilla ? {} : { fondo: { type: 'string', enum: Object.keys(FONDOS[d.grupoFondo]) } }),
    letra: { type: 'string', enum: Object.keys(LETRAS) },
    mayusculas: { type: 'boolean' },
    escalaTitulo: { type: 'number' },
    escalaPrecio: { type: 'number' },
    ...(a?.plantilla ? {} : { adornos: objeto(Object.fromEntries(d.adornos.map((x) => [x.clave, { type: 'boolean' }]))) }),
    textos: objeto(Object.fromEntries(d.textos.map((t) => [t.clave, { type: 'string' }]))),
    ...(a?.plantilla ? {
      plantilla: { anyOf: [objeto({ fondo: s, css: s, placas: objeto({ portada: s, uno: s, trio: s, cierre: s }), textos: { type: 'array', items: objeto({ clave: s, nombre: s, defecto: s, max: { type: 'integer' } }) } }), { type: 'null' }] },
    } : {}),
    explicacion: { type: 'string', description: 'Qué cambiaste, en una o dos frases, con voseo rioplatense.' },
    noSePuede: { type: 'string', description: 'Lo que pidió y no se puede hacer con estas perillas (vacío si se pudo todo).' },
  })
}

export type RespuestaRetoque = Partial<Omit<Ajustes, 'plantilla'>> & { explicacion?: string; noSePuede?: string; plantilla?: unknown }

const plantillaTexto = (p: NonNullable<Ajustes['plantilla']>) => JSON.stringify({ fondo: p.fondo, css: p.css, placas: p.placas, textos: p.textos })
export type Retoque = { ajustes: Ajustes; cambios: string; explicacion: string; noSePuede: string }

/** Aplica lo que devolvió la IA sobre los ajustes actuales, sin salirse de las opciones. */
export function aplicarRetoque(base: BaseDiseno, actuales: Ajustes, r: RespuestaRetoque): Retoque {
  const { explicacion, noSePuede, plantilla: nueva, ...resto } = r ?? {}
  // Diseños de la IA: la distribución cambia solo si la que devolvió sirve (si no, queda la de antes y se avisa)
  let plantilla = actuales.plantilla
  let noPudo = ''
  if (actuales.plantilla && nueva && typeof nueva === 'object') {
    const l = limpiarPlantilla(nueva)
    if (l.plantilla) plantilla = l.plantilla
    else noPudo = `La distribución nueva vino incompleta (${l.problemas.join('; ')}): quedó la de antes.`
  }
  const ajustes = limpiarAjustes(base, {
    ...actuales, ...resto, plantilla,
    // Los adornos de la biblioteca no los mueve la IA
    colocados: actuales.colocados,
    adornos: { ...actuales.adornos, ...(resto.adornos ?? {}) },
    textos: { ...actuales.textos, ...(resto.textos ?? {}) },
  })
  // Un texto fijo que la IA deja vacío vuelve al de siempre (limpiarAjustes ya lo hace con los que faltan)
  return {
    ajustes,
    cambios: describirCambios(base, actuales, ajustes),
    explicacion: String(explicacion ?? '').trim().slice(0, 400),
    noSePuede: [String(noSePuede ?? '').trim().slice(0, 400), noPudo].filter(Boolean).join(' '),
  }
}

/** La nota de la versión: la frase de Lucas (como la escribió), recortada. */
export const notaRetoque = (frase: string) => `«${frase.trim().replace(/\s+/g, ' ').slice(0, 180)}»`
