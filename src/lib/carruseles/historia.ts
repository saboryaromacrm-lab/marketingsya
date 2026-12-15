// Historia (1080×1920) a partir de una placa del carrusel (1080×1350): la placa queda en el medio,
// con una franja arriba (qué es) y otra abajo (cómo comprar). Puro: transforma el HTML de la placa.

import { escaparHtml as e } from '@/lib/piezas/html'
import { enlaceResaltado } from '@/lib/piezas/enlace'
import type { ContactoPieza } from '@/lib/configuracion-tipos'
import type { EstiloCarrusel } from '@/lib/db/esquema'
import { formaDe, type Tema } from '@/lib/disenos/reglas'

// Los colores son los de los diseños aprobados: el diseño elegido los cambia al final (aplicarTema)
const FONDO: Record<EstiloCarrusel, { fondo: string; color: string; pastilla: string }> = {
  nutriofertas: { fondo: 'background:#FFF1DC', color: '#ff8f00', pastilla: '#137a52' },
  recetas: { fondo: 'background:#EAF3E1', color: '#6E9A35', pastilla: '#6E9A35' },
  hojas: { fondo: 'background:#DBE8C9', color: '#ff8f00', pastilla: '#0b3b2e' },
  lanzamiento: { fondo: "background-color:#F6EFDF;background-image:url('/piezas/papel.svg')", color: '#0b3b2e', pastilla: '#137a52' },
  // El catálogo de marca tiene su propia historia (no usa la envoltura)
  catalogo: { fondo: "background-color:#F6EFDF;background-image:url('/piezas/papel.svg')", color: '#0b3b2e', pastilla: '#137a52' },
}

// Con la forma nueva (04/12/2026): NutriOfertas como Hojas (durazno) y Recetas como Lanzamiento (papel)
const FORMA: Record<string, { fondo: string; color: string; pastilla: string }> = {
  'nutriofertas:hojas': { fondo: 'background:#FCE6CB', color: '#ff8f00', pastilla: '#0b3b2e' },
  'recetas:papel': FONDO.lanzamiento,
}

export function envolverHistoria(placa: string, estilo: EstiloCarrusel, contacto: ContactoPieza, tema: Tema): string {
  const t = FORMA[`${estilo}:${formaDe(tema)}`] ?? FONDO[estilo]
  const estilos = `<style>
body { height: 1920px !important; ${t.fondo}; }
.placa { margin-top: 285px; box-shadow: 0 0 0 0 transparent; }
.h-arriba { position: absolute; left: 0; right: 0; top: 0; height: 285px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; }
.h-arriba b { font-family: Titulos, Georgia, serif; font-style: italic; font-weight: 800; font-size: 72px; color: ${t.color}; }
.h-arriba span { font: 800 30px Nunito, sans-serif; letter-spacing: 4px; text-transform: uppercase; color: #3e564c; }
.h-abajo { position: absolute; left: 0; right: 0; bottom: 0; height: 285px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; font-family: Nunito, sans-serif; }
.h-abajo .wa { padding: 20px 46px; border-radius: 999px; background: ${t.pastilla}; color: #fff; font-size: 44px; font-weight: 900; }
.h-abajo .web { font-size: 34px; font-weight: 800; color: #0b3b2e; }
.h-abajo .web b { color: #ff8f00; font-weight: 900; }
</style>`
  const arriba = `<div class="h-arriba"><b>${e(tema.texto('historia'))}</b><span>${e(contacto.instagram)}</span></div>`
  const abajo = `<div class="h-abajo"><div class="wa">Pedí por WhatsApp ${e(contacto.whatsapp)}</div>${contacto.enlace ? `<div class="web">La oferta en ${enlaceResaltado(contacto.enlace)}</div>` : `<div class="web">${e(contacto.web)} · sin mínimo de compra</div>`}</div>`
  return placa
    .replace('<meta name="pieza-tamano" content="1080x1350">', '<meta name="pieza-tamano" content="1080x1920">')
    .replace('</head>', `${estilos}</head>`)
    .replace('<body>', `<body>${arriba}`)
    .replace('</body>', `${abajo}</body>`)
}
