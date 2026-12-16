// Textos de entrada de los títulos que escribe cada pieza (editor a mano de los diseños, 16/12/2026).
// El diseño puede cambiar el texto con que arranca, por ejemplo, el título del cierre («Pedilos / hoy»):
// si la pieza todavía tiene el de siempre, sale el del diseño; si Lucas escribió otro en la pieza, queda el suyo.
// Cada uno dice en qué tipo de placa (lugar) y en qué parte (data-el) se ve, para el panel del editor.

import type { BaseDiseno } from './reglas'

export type Entrada = { ruta: string; nombre: string; lugar: string; el: string; max: number }

const e = (ruta: string, nombre: string, lugar: string, el: string, max = 80): Entrada => ({ ruta, nombre, lugar, el, max })

export const ENTRADAS: Partial<Record<BaseDiseno, Entrada[]>> = {
  hojas: [
    e('portada.titulo', 'Título de la portada', 'portada', 'titulo'),
    e('cierre.titulo', 'Título del cierre', 'cierre', 'titulo'),
    e('cierre.bajada', 'Bajada del cierre', 'cierre', 'bajada'),
  ],
  lanzamiento: [
    e('portada.kicker', 'Arriba del título de la portada', 'portada', 'kicker'),
    e('portada.titulo', 'Título de la portada', 'portada', 'titulo'),
    e('portada.pastilla', 'Pastilla de la portada', 'portada', 'pastilla'),
    e('portada.pie', 'Abajo de la portada', 'portada', 'pie'),
    e('productos.titulo', 'Título de los productos', 'productos', 'titulo'),
    e('productos.subtitulo', 'Subtítulo de los productos', 'productos', 'subtitulo', 120),
    e('productos.pie', 'Abajo de los productos', 'productos', 'pie'),
    e('comoComprar.titulo', 'Título de «Cómo comprar»', 'comoComprar', 'titulo'),
    e('porQue.titulo', 'Título de «¿Por qué?»', 'porQue', 'titulo'),
    e('cierre.titulo', 'Título del cierre', 'cierre', 'titulo'),
    e('cierre.pie', 'Abajo del cierre', 'cierre', 'pie'),
  ],
  nutriofertas: [
    e('portada.titulo', 'Título de la portada', 'portada', 'titulo'),
    e('portada.bajada', 'Bajada de la portada', 'portada', 'bajada'),
    e('portada.destacado', 'Destacado de la portada', 'portada', 'destacado'),
    e('portada.texto', 'Texto de la portada', 'portada', 'texto', 120),
    e('portada.boton', 'Botón de la portada', 'portada', 'boton'),
    e('portada.sello', 'Sello de la portada', 'portada', 'sello'),
    e('cierre.titulo', 'Título del cierre', 'cierre', 'titulo'),
    e('cierre.bajada', 'Bajada del cierre', 'cierre', 'bajada'),
  ],
  recetas: [
    e('portada.bajada', 'Bajada de la portada', 'portada', 'bajada'),
    e('portada.destacado', 'Destacado de la portada', 'portada', 'destacado'),
    e('portada.texto', 'Texto de la portada', 'portada', 'texto', 120),
    e('portada.boton', 'Botón de la portada', 'portada', 'boton'),
    e('portada.sello', 'Sello de la portada', 'portada', 'sello'),
    e('ingredientes.titulo', 'Título de los ingredientes', 'ingredientes', 'titulo'),
    e('ingredientes.sello', 'Sello de los ingredientes', 'ingredientes', 'sello'),
    e('preparacion.titulo', 'Título de la preparación', 'preparacion', 'titulo'),
    e('porQue.titulo', 'Título de «¿Por qué te hace bien?»', 'porQue', 'titulo'),
    e('porQue.sello', 'Sello de «¿Por qué te hace bien?»', 'porQue', 'sello'),
    e('cierre.titulo', 'Título del cierre', 'cierre', 'titulo'),
    e('cierre.bajada', 'Bajada del cierre', 'cierre', 'bajada'),
  ],
}

/** La entrada que se edita en una parte de una placa (o undefined). */
export const entradaDe = (base: BaseDiseno, lugar: string, el: string) => ENTRADAS[base]?.find((x) => x.lugar === lugar && x.el === el)
