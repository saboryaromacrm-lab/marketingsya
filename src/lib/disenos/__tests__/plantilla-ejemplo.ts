// Un diseño nuevo como lo escribiría la IA: «Pregunta en cinta» (del borrador aprobado con la captura del café).
// Lo usan las pruebas y el servidor que imita a la IA.

export const PLANTILLA_EJEMPLO = {
  nombre: 'Pregunta en cinta',
  explicacion: 'Tomé la pregunta grande arriba con la segunda parte en una cinta y el producto en un plato blanco al centro.',
  letra: 'fraunces',
  mayusculas: false,
  fondo: 'radial-gradient(circle at 50% 58%, #FFF4E6 0%, #FBE1C4 48%, #F5C99A 100%)',
  css: `
.cinta { position: absolute; left: 60px; right: 60px; text-align: center; display: flex; flex-direction: column; align-items: center; }
.preg { font-family: Titulos; font-weight: 800; font-size: 100px; line-height: 1.02; color: #0b3b2e; text-align: center; }
.cinta-b { margin-top: 16px; padding: 6px 34px 16px; background: #137a52; border-radius: 18px; transform: rotate(-2deg); }
.cinta-b .preg { color: #ffffff; font-family: Fraunces; font-style: italic; font-size: 84px; }
.plato { position: absolute; border-radius: 50%; background: #ffffff; box-shadow: 0 30px 60px rgba(11, 59, 46, 0.16); }
.foto { position: absolute; }
.sello { position: absolute; right: 70px; top: 470px; width: 190px; height: 190px; border-radius: 50%; background: #ff8f00; color: #ffffff; display: flex; align-items: center; justify-content: center; transform: rotate(10deg); font-weight: 900; font-size: 30px; text-align: center; }
.num { position: absolute; left: 70px; top: 500px; width: 200px; font-family: Titulos; font-weight: 800; font-size: 150px; color: #ff8f00; }
.pie-pos { position: absolute; left: 0; right: 0; bottom: 34px; }
.nombre { position: absolute; left: 70px; top: 1080px; width: 520px; font-weight: 900; font-size: 36px; line-height: 1.1; color: #0b3b2e; }
.linea { position: absolute; left: 70px; top: 1170px; width: 520px; font-weight: 700; font-size: 24px; color: #3e564c; }
.precio-uno { position: absolute; left: 600px; top: 1080px; width: 420px; display: flex; justify-content: flex-end; --precio: 60px; }
.fila3 { position: absolute; left: 60px; right: 60px; top: 430px; display: flex; justify-content: center; gap: 24px; }
.prod3 { width: 300px; display: flex; flex-direction: column; align-items: center; gap: 12px; }
.foto3 { width: 280px; height: 280px; border-radius: 50%; background: #ffffff; padding: 26px; }
.nombre3 { width: 300px; text-align: center; font-weight: 900; font-size: 30px; line-height: 1.1; }
.precio3 { --precio: 40px; }
.precio3 .precio-ia { flex-direction: column; gap: 6px; }
.linea3 { position: absolute; left: 60px; top: 1110px; width: 960px; text-align: center; font-weight: 800; font-size: 28px; color: #137a52; }
.qr-caja { position: absolute; left: 380px; top: 520px; width: 320px; height: 320px; background: #ffffff; border-radius: 24px; padding: 18px; }
.bajada { position: absolute; left: 90px; top: 380px; width: 900px; text-align: center; font-weight: 700; font-size: 32px; }
.contacto-c { position: absolute; left: 90px; top: 890px; width: 900px; display: flex; flex-direction: column; align-items: center; gap: 12px; font-weight: 900; font-size: 40px; }
.contacto-c div { width: 900px; text-align: center; }
.logo-c { position: absolute; left: 480px; top: 1150px; width: 120px; height: 120px; }
`,
  placas: {
    portada: `<div class="cinta" style="top: 90px">
  <div class="preg titulo" style="width: 960px">{{titulo1}}</div>
  <div class="preg titulo" style="width: 960px">{{titulo2}}</div>
  <div class="cinta-b"><div class="preg" style="width: 760px">{{titulo3}}</div></div>
</div>
<div class="num">{{numero}}</div>
<div class="plato" style="left: 230px; top: 460px; width: 640px; height: 640px"></div>
<div class="foto" style="left: 290px; top: 520px; width: 520px; height: 520px">{{foto}}</div>
<div class="sello"><div style="width: 150px">{{t:sello}}</div></div>
<div class="pie-pos">{{pie}}</div>`,
    uno: `<div class="cinta" style="top: 60px">
  <div class="preg titulo" style="width: 960px; font-size: 92px">{{frase1}}</div>
  <div class="preg titulo" style="width: 960px; font-size: 92px">{{frase2}}</div>
  <div class="cinta-b"><div class="preg" style="width: 720px; font-size: 78px">{{frase3}}</div></div>
</div>
<div class="plato" style="left: 250px; top: 440px; width: 580px; height: 580px"></div>
<div class="foto" style="left: 300px; top: 490px; width: 480px; height: 480px">{{foto}}</div>
<div class="nombre">{{nombre}}</div>
<div class="linea">{{linea}}</div>
<div class="precio-uno">{{precio}}</div>
<div class="pie-pos">{{pie}}</div>`,
    trio: `<div class="cinta" style="top: 80px">
  <div class="preg titulo" style="width: 960px">{{titulo1}}</div>
  <div class="cinta-b"><div class="preg" style="width: 760px">{{titulo2}}</div></div>
</div>
<div class="fila3">{{#productos}}<div class="prod3"><div class="foto3">{{foto}}</div><div class="nombre3">{{nombre}}</div><div class="precio3">{{precio}}</div></div>{{/productos}}</div>
<div class="linea3">{{linea}}</div>
<div class="pie-pos">{{pie}}</div>`,
    cierre: `<div class="cinta" style="top: 110px">
  <div class="preg titulo" style="width: 960px">{{titulo1}}</div>
  <div class="cinta-b"><div class="preg" style="width: 760px">{{titulo2}}</div></div>
</div>
<div class="bajada">{{bajada}}</div>
<div class="qr-caja">{{qr}}</div>
<div class="contacto-c"><div>{{web}}</div><div>{{whatsapp}}</div><div>{{instagram}}</div></div>
<div class="logo-c">{{logo}}</div>`,
  },
  textos: [{ clave: 'sello', nombre: 'Sello de la portada', defecto: 'Elegidos', max: 14 }],
}
