// «Frase subrayada» (del borrador aprobado con la captura del postre): rayas anchas crema y verde claro, frase chica
// arriba y la grande en cursiva con un trazo naranja abajo, y el producto en una tarjeta blanca inclinada.
// Escrita como la escribiría la IA. Se cargó en la plataforma con la migración 0020 (junto con «Pregunta en cinta»).

export const PLANTILLA_FRASE = {
  nombre: 'Frase subrayada',
  explicacion: 'Tomé las rayas anchas de fondo, la frase chica arriba y la grande en cursiva subrayada con un trazo, y el producto en una tarjeta blanca inclinada.',
  letra: 'fraunces',
  mayusculas: false,
  fondo: 'repeating-linear-gradient(90deg, #F6EFDF 0 135px, #DBE8C9 135px 270px)',
  css: `
.cabeza { position: absolute; left: 70px; top: 110px; width: 940px; }
.chica { font-family: Nunito; font-weight: 600; font-size: 58px; line-height: 1.1; color: #0b3b2e; width: 940px; }
.grande { font-family: Titulos; font-style: italic; font-weight: 800; font-size: 150px; line-height: 1; color: #0b3b2e; width: 940px; }
.trazo { display: block; margin-top: -4px; }
.tarjeta { position: absolute; border-radius: 48px; background: #ffffff; box-shadow: 0 28px 56px rgba(11, 59, 46, 0.18); }
.foto { position: absolute; }
.al-lado { position: absolute; font-family: Fraunces; font-style: italic; font-weight: 700; font-size: 44px; line-height: 1.1; color: #0b3b2e; }
.num { position: absolute; left: 70px; top: 880px; width: 260px; font-family: Titulos; font-weight: 800; font-size: 160px; line-height: 1; color: #ff8f00; }
.nombre { position: absolute; left: 680px; top: 540px; width: 350px; font-family: Fraunces; font-weight: 800; font-size: 50px; line-height: 1.04; color: #0b3b2e; }
.linea { position: absolute; left: 680px; top: 800px; width: 350px; font-weight: 700; font-size: 28px; color: #137a52; }
.precio-uno { position: absolute; left: 70px; top: 1100px; width: 940px; display: flex; justify-content: flex-start; --precio: 64px; }
.pie-pos { position: absolute; left: 0; right: 0; bottom: 34px; }
.fila3 { position: absolute; left: 50px; right: 50px; top: 470px; display: flex; justify-content: center; gap: 30px; }
.prod3 { width: 300px; display: flex; flex-direction: column; align-items: center; gap: 14px; }
.tarjeta3 { width: 300px; height: 300px; border-radius: 36px; background: #ffffff; padding: 22px; box-shadow: 0 18px 36px rgba(11, 59, 46, 0.16); }
.nombre3 { width: 300px; text-align: center; font-family: Fraunces; font-weight: 800; font-size: 32px; line-height: 1.08; color: #0b3b2e; }
.precio3 { --precio: 40px; }
.linea3 { position: absolute; left: 60px; top: 900px; width: 960px; text-align: center; font-weight: 800; font-size: 28px; color: #137a52; }
.qr-caja { position: absolute; left: 290px; top: 470px; width: 500px; height: 500px; padding: 50px; border-radius: 48px; background: #ffffff; box-shadow: 0 28px 56px rgba(11, 59, 46, 0.18); transform: rotate(3deg); }
.bajada { position: absolute; left: 70px; top: 380px; width: 940px; font-weight: 700; font-size: 32px; color: #137a52; }
.contacto-c { position: absolute; left: 70px; top: 1020px; width: 940px; display: flex; flex-direction: column; align-items: center; gap: 10px; font-weight: 900; font-size: 42px; color: #0b3b2e; }
.contacto-c div { width: 940px; text-align: center; }
.contacto-c .chico { font-size: 28px; font-weight: 800; color: #137a52; }
.logo-c { position: absolute; left: 490px; top: 1220px; width: 100px; height: 100px; }
`,
  placas: {
    portada: `<div class="cabeza">
  <div class="chica">{{titulo1}}</div>
  <div class="grande titulo">{{titulo2}}</div>
  <svg class="trazo" width="620" height="40" viewBox="0 0 600 40" preserveAspectRatio="none"><path d="M8 28 C 150 6, 330 6, 592 22" stroke="#ff8f00" stroke-width="12" stroke-linecap="round" fill="none"/></svg>
</div>
<div class="al-lado" style="left: 70px; top: 620px; width: 330px">{{titulo3}}</div>
<div class="num">{{numero}}</div>
<div class="tarjeta" style="left: 410px; top: 520px; width: 590px; height: 590px; transform: rotate(5deg)"></div>
<div class="foto" style="left: 455px; top: 565px; width: 500px; height: 500px; transform: rotate(5deg)">{{foto}}</div>
<div class="pie-pos">{{pie}}</div>`,
    uno: `<div class="cabeza" style="top: 90px">
  <div class="chica">{{frase1}}</div>
  <div class="grande titulo">{{frase2}}</div>
  <svg class="trazo" width="600" height="40" viewBox="0 0 600 40" preserveAspectRatio="none"><path d="M8 28 C 150 6, 330 6, 592 22" stroke="#ff8f00" stroke-width="12" stroke-linecap="round" fill="none"/></svg>
  <div class="chica" style="font-size: 40px; margin-top: 8px">{{frase3}}</div>
</div>
<div class="tarjeta" style="left: 70px; top: 500px; width: 580px; height: 580px; transform: rotate(-4deg)"></div>
<div class="foto" style="left: 115px; top: 545px; width: 490px; height: 490px; transform: rotate(-4deg)">{{foto}}</div>
<div class="nombre" data-ajustar="30" data-lineas="4">{{nombre}}</div>
<div class="linea">{{linea}}</div>
<div class="precio-uno">{{precio}}</div>
<div class="pie-pos">{{pie}}</div>`,
    trio: `<div class="cabeza" style="top: 100px">
  <div class="chica">{{titulo1}}</div>
  <div class="grande titulo" style="font-size: 130px">{{titulo2}}</div>
  <svg class="trazo" width="600" height="40" viewBox="0 0 600 40" preserveAspectRatio="none"><path d="M8 28 C 150 6, 330 6, 592 22" stroke="#ff8f00" stroke-width="12" stroke-linecap="round" fill="none"/></svg>
</div>
<div class="fila3">{{#productos}}<div class="prod3"><div class="tarjeta3">{{foto}}</div><div class="nombre3">{{nombre}}</div><div class="precio3">{{precio}}</div></div>{{/productos}}</div>
<div class="linea3">{{linea}}</div>
<div class="pie-pos">{{pie}}</div>`,
    cierre: `<div class="cabeza">
  <div class="chica">{{titulo1}}</div>
  <div class="grande titulo">{{titulo2}}</div>
  <svg class="trazo" width="640" height="40" viewBox="0 0 600 40" preserveAspectRatio="none"><path d="M8 28 C 150 6, 330 6, 592 22" stroke="#ff8f00" stroke-width="12" stroke-linecap="round" fill="none"/></svg>
</div>
<div class="bajada">{{bajada}}</div>
<div class="qr-caja">{{qr}}</div>
<div class="contacto-c"><div>{{web}}</div><div class="chico">{{whatsapp}}</div><div class="chico">{{instagram}}</div></div>
<div class="logo-c">{{logo}}</div>`,
  },
  textos: [],
}
