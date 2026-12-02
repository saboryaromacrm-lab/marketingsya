// Retoques escritos (Creación › Diseños, parte 2, paso 2): Lucas escribe «títulos más grandes y fondo crema»
// y la IA lo pasa a las perillas del diseño. Acá van las partes puras: qué se le muestra a la IA, el esquema
// de la respuesta y cómo se aplica (siempre pasa por limpiarAjustes: la IA nunca sale de las opciones de la marca).

import { COLORES, DEF_BASES, describirCambios, ESCALA, FONDOS, LETRAS, limpiarAjustes, NOMBRE_COLOR, type Ajustes, type BaseDiseno } from './reglas'

const pct = (x: number) => `${Math.round(x * 100)} %`

/** Las perillas del diseño, con su valor actual y las opciones, en texto para la IA. */
export function describirPerillas(base: BaseDiseno, a: Ajustes): string {
  const d = DEF_BASES[base]
  const colores = Object.keys(COLORES).map((c) => `${c} (${NOMBRE_COLOR[c as keyof typeof COLORES]})`).join(', ')
  const fondos = Object.entries(FONDOS[d.grupoFondo]).map(([k, f]) => `${k} (${f.nombre})`).join(', ')
  return [
    `Diseño de base «${d.nombre}».`,
    `- destacado: color destacado (en el diseño aprobado es ${NOMBRE_COLOR[d.roles.destacado].toLowerCase()}). Ahora: ${a.destacado}. Opciones: ${colores}.`,
    `- principal: color principal (en el aprobado es ${NOMBRE_COLOR[d.roles.principal].toLowerCase()}). Ahora: ${a.principal}. Mismas opciones.`,
    `- fondo: ahora ${a.fondo}. Opciones: ${fondos}.`,
    `- letra: letra de los títulos. Ahora ${a.letra}. Opciones: ${Object.entries(LETRAS).map(([k, l]) => `${k} (${l.nombre})`).join(', ')}. «barlow» es la letra angosta.`,
    `- mayusculas: títulos en mayúscula. Ahora ${a.mayusculas ? 'sí' : 'no'}.`,
    `- escalaTitulo: tamaño de títulos y nombres, de ${ESCALA.titulo.min} a ${ESCALA.titulo.max} (1 = como el aprobado). Ahora ${a.escalaTitulo} (${pct(a.escalaTitulo)}).`,
    ...(d.conPrecio ? [`- escalaPrecio: tamaño del precio, de ${ESCALA.precio.min} a ${ESCALA.precio.max}. Ahora ${a.escalaPrecio} (${pct(a.escalaPrecio)}).`] : []),
    `- adornos (true = se ven): ${d.adornos.map((x) => `${x.clave} = ${x.nombre} (ahora ${a.adornos[x.clave] !== false ? 'sí' : 'no'})`).join('; ')}.`,
    `- textos fijos: ${d.textos.map((t) => `${t.clave} = ${t.nombre}, hasta ${t.max} letras (ahora «${a.textos[t.clave] ?? t.defecto}»)`).join('; ')}.`,
  ].join('\n')
}

/** Esquema de la respuesta: todas las perillas (las que no se tocan vuelven igual), la explicación y lo que no se pudo. */
export function esquemaRetoque(base: BaseDiseno): Record<string, unknown> {
  const d = DEF_BASES[base]
  const colores = { type: 'string', enum: Object.keys(COLORES) }
  const objeto = (props: Record<string, unknown>) => ({ type: 'object', properties: props, required: Object.keys(props), additionalProperties: false })
  return objeto({
    destacado: colores,
    principal: colores,
    fondo: { type: 'string', enum: Object.keys(FONDOS[d.grupoFondo]) },
    letra: { type: 'string', enum: Object.keys(LETRAS) },
    mayusculas: { type: 'boolean' },
    escalaTitulo: { type: 'number' },
    escalaPrecio: { type: 'number' },
    adornos: objeto(Object.fromEntries(d.adornos.map((x) => [x.clave, { type: 'boolean' }]))),
    textos: objeto(Object.fromEntries(d.textos.map((t) => [t.clave, { type: 'string' }]))),
    explicacion: { type: 'string', description: 'Qué cambiaste, en una o dos frases, con voseo rioplatense.' },
    noSePuede: { type: 'string', description: 'Lo que pidió y no se puede hacer con estas perillas (vacío si se pudo todo).' },
  })
}

export type RespuestaRetoque = Partial<Ajustes> & { explicacion?: string; noSePuede?: string }
export type Retoque = { ajustes: Ajustes; cambios: string; explicacion: string; noSePuede: string }

/** Aplica lo que devolvió la IA sobre los ajustes actuales, sin salirse de las opciones. */
export function aplicarRetoque(base: BaseDiseno, actuales: Ajustes, r: RespuestaRetoque): Retoque {
  const { explicacion, noSePuede, ...resto } = r ?? {}
  const ajustes = limpiarAjustes(base, {
    ...actuales, ...resto,
    adornos: { ...actuales.adornos, ...(resto.adornos ?? {}) },
    textos: { ...actuales.textos, ...(resto.textos ?? {}) },
  })
  // Un texto fijo que la IA deja vacío vuelve al de siempre (limpiarAjustes ya lo hace con los que faltan)
  return {
    ajustes,
    cambios: describirCambios(base, actuales, ajustes),
    explicacion: String(explicacion ?? '').trim().slice(0, 400),
    noSePuede: String(noSePuede ?? '').trim().slice(0, 400),
  }
}

/** La nota de la versión: la frase de Lucas (como la escribió), recortada. */
export const notaRetoque = (frase: string) => `«${frase.trim().replace(/\s+/g, ' ').slice(0, 180)}»`
