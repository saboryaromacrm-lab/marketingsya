# Plataforma de marketing · Sabor y Aroma

Plataforma propia para generar carruseles y promos desde el catálogo del ERP, publicarlos
en Instagram y Facebook, y lanzar campañas pagas. Un solo usuario: Lucas Lorenzo, el dueño.

## Forma de trabajo (importante, respetar siempre)

- **Antes de desarrollar, hacer todas las preguntas necesarias** (grandes y chicas) y **esperar el ok**.
- **Preguntar antes de instalar** cualquier programa, paquete o herramienta.
- **Primero borrador barato** (captura o PNG), después la versión final.
- Priorizar lo **dinámico**: todo se carga solo desde la API, nada hardcodeado.
- Hablar en **español rioplatense, con voseo** («elegí», «pedí», «aprobás»).

## Negocio

- Sabor y Aroma: distribuidora y dietética de productos saludables en **Formosa Capital**.
- 4 sucursales: Distribuidora (id 1), Express 1 (id 2), Express 3 (id 4), Fontana (id 5).
- Tienda online minorista: `tiendaonline.saboryaroma.com`. Sin mínimo de compra, se entra con WhatsApp.
- Vende a minorista y a mayorista.
- Instagram: `@saboryaroma__`. Una sola cuenta para todo.

## API del catálogo

`GET https://api.saboryaroma.com/api/catalogo-externo` — JSON público, sin autenticación.

Devuelve todo en una sola respuesta, sin paginación:

- `cantidad`: ~2150 productos
- `sucursales[]`: `id`, `nombre`
- `listas[]`: Minorista (id 3), Lista 1 / Mayorista (id 1), Promo (id 23)
- `marcas[]`: `id`, `nombre`, `logo` (URL o vacío), `productos` (cantidad)
- `productos[]`: `id`, `nombre`, `descripcion`, `codigo`, `codigoBarras`, `dun`, `marcaId`,
  `marca`, `categoria`, `subcategoria`, `etiquetas[]`, `tipo`, `unidad`, `estado`, `iva`,
  `imagen`, `precios[]`, `stock` (objeto indexado por id de sucursal), `presentaciones[]`
- `precios[]`: `listaId`, `lista`, `modalidad`, `precio`, `unidades`, `precioFormato`,
  `unidadesMinimas`, `codigoBarras`

Imágenes bajo `api.saboryaroma.com/api/tienda/imagenes/` con parámetro `?v=`. WebP 800×800, fondo blanco.

**Cosas a tener en cuenta:**

- La sincronización es **manual**: un botón, no un cron. Así lo pidió el cliente.
- Hay **errores de codificación** en varios nombres («MAÃ‘ANITA» por «MAÑANITA»). Corregir al importar.
- Muchos productos **no tienen imagen** y varias marcas no tienen logo. Las fotos las sube el cliente.
- Los stocks son **unidades reales**.
- Los productos a granel **no tienen marca**: se usan igual.
- Stock: al principio se ignoraba; desde el 22/11/2026 se guarda para **ordenar** la lista de Creación (de entrada no se filtra).
- Solo productos **saludables** en las piezas: excluir gaseosas y golosinas comunes.
- Marcas sin logo en el catálogo: La Serenísima, Arcor, Saint Gottard.

## Diseño de la interfaz

La plataforma tiene que verse como el ERP Sabor y Aroma. **Los tokens, componentes y medidas
están en `DISENO.md`: leerlo antes de tocar cualquier pantalla.**

Van dos paletas separadas: la **interfaz** usa los colores del ERP (`DISENO.md`) y las **piezas
generadas** (carruseles, promos, placas) usan la paleta de marca del manual. No mezclarlas.

## Marca (solo para las piezas generadas)

**Resuelto (15/11/2026):** las piezas usan la **paleta de los carruseles aprobados** (columna derecha). El fucsia **no** entra.
**Letra (15/12/2026):** Anton para títulos y precios, Roboto Condensed para textos y la cursiva Fraunces solo en los detalles
(ver «Letra de la marca»). Utendo y Bluestars ya no se usan; la tabla de abajo queda como historia.

| | Manual de identidad | Carruseles aprobados |
| --- | --- | --- |
| Títulos | Utendo | Fraunces (cursiva 800) |
| Textos | Utendo | Nunito |
| Cursiva | Bluestars | Fraunces itálica |
| Verde principal | `#086633` | `#0b3b2e` |
| Verde secundario | `#3ed1a1` | `#137a52` |
| Verde claro | `#c0e67d` | `#6E9A35` |
| Naranja | `#ff8f00` | `#ff8f00` (coincide) |

Utendo y Bluestars son tipografías comerciales, no de Google Fonts: hacen falta los archivos
y una licencia que permita render en servidor.

**Reglas del manual:** se escribe «Sabor y Aroma», nunca «Sabor Y Aroma», «Sabor & Aroma» ni
«Aroma y Sabor». No modificar, rotar, distorsionar ni recolorear el logo, ni usarlo como máscara
de imágenes, ni aplicarle sombras o degradados.

**Slogans aprobados:** «Distribuimos bienestar.» · «Lo que hace bien, conviene.» ·
«Donde lo saludable conviene.» · «Más natural. Más ahorro.» · «Precios sanos. Productos reales.» ·
«Natural que rinde.» · «Calidad consciente.» · «Tu proveedor natural.» · «Natural + Ahorro.» ·
«Natural siempre.» · «Elegí sano.»

**Reglas de diseño que pidió el cliente:** que predomine el producto con fotos grandes, texto
grande y legible en el celular, nada recargado, los carruseles parecidos pero no iguales,
y la URL siempre bien visible.

## Los 3 estilos de carrusel (Instagram, 1080×1350, 5 placas)

(Desde el 02/12/2026 hay un 4.º, «Hojas y letra grande»: ver «Diseños, parte 3». Desde el 04/12/2026 Hojas y Lanzamiento son
los **principales** y NutriOfertas, Recetas y Promos se dibujan parecidos: ver «Estilos principales».)

Son HTML, hechos antes en claude.ai. El cliente los tiene que pasar al repo.

1. **Lanzamiento, orgánico:** papel crema con textura, manchas de acuarela, ramita de olivo
   panorámica que continúa de una placa a la otra, fotos en formas orgánicas, etiquetas tipo washi.
2. **NutriOfertas, ondas:** fondo blanco cálido, onda durazno, trazo de pincel texturado que abraza
   un plato redondo con la foto, sello circular con hojitas. Naranja de acento. Lleva lugar para el precio.
   (Desde el 03/12/2026, con más de 8 productos, placas de 2 o 3: ver «Hasta 20 productos por pieza».)
3. **Recetas, ondas en verde lima:** mismo sistema que el 2 pero en lima/salvia.

## Infraestructura

- **VPS Hostinger** KVM 4: 4 CPU, 16 GB RAM, 200 GB disco, Ubuntu 24.04 con **Dokploy**.
  Comparte servidor con el ERP, así que la plataforma va en contenedor aparte con límite de memoria.
- **Dominio:** `marketing.saboryaroma.com` (ya creado).
- **Repo:** `github.com/saboryaromacrm-lab/marketingsya`
- Backups del VPS: semanales. Falta decidir si se suma uno diario.

## Stack

TypeScript de punta a punta: Next.js para interfaz y API, PostgreSQL para la copia del catálogo
y las promos, cola de tareas para sincronización, render y publicación. Las piezas se arman con
los estilos HTML y un navegador sin pantalla que exporta **JPEG** (Instagram rechaza PNG).
Las imágenes se sirven desde el subdominio porque Meta necesita una URL pública.

## Etapas

1. Base y catálogo: login con contraseña, importar los 2150 productos, buscador y botón de sincronizar.
2. Motor de carruseles: los 3 estilos como plantillas que se llenan desde el catálogo.
3. Promos: % off, 2x1, combos, packs, liquidación. Con vigencia, precio tachado y público.
   **Solo diseñan, no tocan precios en el ERP.**
4. Asesor con IA (API de Claude): qué promocionar, calendario de contenido, copys.
5. Publicación a Instagram y Facebook, siempre con aprobación previa del cliente.
6. Pautado en Meta: presupuesto y objetivo configurables, siempre confirmando el monto.

Las etapas 1 a 4 no dependen de Meta. El trámite de Meta arranca en paralelo desde el día uno.

## Meta

Publicamos solo en cuentas propias y el cliente es dueño de la app, así que probablemente
alcance con acceso estándar y nos ahorremos la revisión larga (2 a 4 semanas).
Límite: 100 posteos por día; un carrusel cuenta como uno solo.
El Instagram tiene que estar como cuenta de **empresa**, no de creador.

## Presupuesto de IA

Tope de **30 USD por mes** entre la API de Claude y la IA de imágenes.
Poner contador visible y corte automático al llegar al tope.

## Decisiones tomadas (14/11/2026)

- **Interfaz:** fuente Nunito Sans (vía `next/font`) e íconos Material Icons rellenos, como el ERP.
  Solo modo claro, con vista para celular (la barra lateral pasa a ser un cajón).
- **Menú:** las etapas que todavía no existen se muestran en gris con «ETAPA n» (desde el 20/11/2026 están todas habilitadas). Desde el 21/11, «Creación» agrupa Carruseles y Promos (y desde el 02/12, Diseños). Desde el 04/12, Hojas y Lanzamiento van primero como «Principal».
- **Precio en piezas:** Minorista (lista 3) por defecto, con opción de elegir otra lista.
- **Sucursales:** la id 3 (Express 2) cerró; son solo las 4 del catálogo.
- **Cola de tareas:** `pg-boss`, guardada en el mismo PostgreSQL (sin Redis).
- **Imágenes:** quedan públicas solo las de `/media` (las necesita Meta); todo lo demás pide sesión.
- **Recetas:** el contenido es mezcla: la IA propone a partir del catálogo y Lucas edita.
- **Login:** un **PIN numérico de 4 a 8 dígitos** (pedido de Lucas, 18/11/2026; hash scrypt en la tabla `ajustes`),
  sesión de 30 días por dispositivo. Dos frenos: 5 fallos en 15 min por IP, y **freno general** de 20 fallos
  en una hora desde cualquier IP (sin él, un PIN de 4 dígitos se adivina rápido con muchas IP). La IP es la
  última de `X-Forwarded-For` (la agrega Traefik; las anteriores se pueden falsificar). El PIN se crea en
  la pantalla de ingreso con el `CODIGO_INSTALACION`; se cambia en Configuración; se recupera con
  `REINICIAR_CLAVE=si` + publicar. Antes de conectar Meta (etapas 5 y 6), recomendar un PIN más largo.
  El secreto de sesión se genera solo.
  **Desde el 22/12/2026 (pedido de Lucas: «solamente dejame el PIN de ingreso»):** se sacaron el `CODIGO_INSTALACION`, la pantalla
  de crear PIN y `REINICIAR_CLAVE`. El PIN está solo en la base (`clave_hash`) y se cambia en Configuración › Seguridad; sin PIN, la
  pantalla de ingreso solo avisa. Instalación nueva u olvido: se carga a mano (`npm run clave -- 123456` da el `INSERT` para psql;
  `docs/INSTALACION.md`, «Cambiar el PIN»). `CLAVE_HASH` del entorno solo vale en desarrollo. Los dos frenos siguen igual.
  **Desde el 22/12/2026, más tarde (Lucas: «crear un pin en environments nomás, fácil y práctico»):** variable **`PIN`** en
  Dokploy › Environment (4 a 8 números; `entorno.pin`, `origenPin`/`pinCorrecto` en `src/lib/auth/clave-guardada.ts`). Si está,
  **manda**: se cambia ahí + Deploy, y Configuración › Seguridad no deja cambiarlo (lo dice). Mal escrita, no se entra y la pantalla
  avisa (nunca cae al de la base sin decir). Sin la variable, vale el de la base. Cambiar el PIN no cierra las sesiones abiertas.
- **Catálogo:** campo «nombre para piezas» editable con sugerencia automática; el nombre del ERP no se toca.
  Etiquetas y subcategorías repetidas se unifican al importar. Los productos que desaparecen de la API
  se marcan «dado de baja», no se borran. Si Lucas sube una foto, gana la suya y se guardan las dos.
  Las fotos subidas van al disco del VPS, en un volumen de Dokploy.
- **Sincronización:** manual (botón), en segundo plano con `pg-boss`, una sola a la vez (índice único en la base).
  Copia las fotos al servidor. Historial de cambios por 6 meses. Si el ERP devuelve menos de la mitad
  de los productos, no aplica nada (protege de dar de baja medio catálogo por una respuesta cortada).
- **Búsqueda del catálogo:** columna `busqueda` (nombre, sugerido, marca, categoría, etiquetas y códigos,
  en minúscula y sin tildes) con índice `pg_trgm`. Primero exacta (palabras de ≤3 letras, enteras);
  si no hay nada, por parecido (`word_similarity` ≥ 0,4) y avisa. El orden suma similitud estricta,
  si la palabra está en el nombre y si es la primera palabra del nombre (probado con el catálogo real).
  Filtros en la dirección de la página (`/catalogo?q=…&marca=…`). 50 por página.
- **Fotos propias:** una por producto, reemplazable. Se guardan dos WebP en `MEDIA_DIR/propias/productos/`:
  la original (hasta 1600 px, girada según el celular) y una cuadrada de 1200×1200 con fondo blanco para las piezas.
  Foto efectiva = propia cuadrada, si no la del ERP. Tope 20 MB; HEIC del iPhone se rechaza con explicación
  (sharp no lo abre). Se suben por `POST /api/productos/[id]/foto` (las acciones de servidor cortan en 1 MB)
  y `proxyClientMaxBodySize` está en 25 MB (por defecto Next corta en 10 MB sin avisar).
- **Fotos en lote:** el nombre del archivo se busca como código de barras (del producto, fraccionados o DUN),
  después código interno, después ID. Vista previa antes de subir; repetidas y ambiguas no se suben.
- **«No usar en piezas»:** interruptor por producto y acción masiva sobre lo filtrado (solo con búsqueda exacta).
  La sincronización nunca pisa foto propia, nombre para piezas ni exclusión.
- **Precio de granel en pantallas:** el propio por kilo si lo tiene; si no, el fraccionado de 1 kg.
- **Instalación:** Dokploy, un solo Docker Compose (`docker-compose.yml`): `app` (1 GB), `db` PostgreSQL 16 propia
  (512 MB) y `respaldo` (pg_dump diario 4 h de Formosa, 14 días, espera a que existan las tablas).
  Migraciones al arrancar (`instrumentation.ts`). Imagen Debian slim por sharp. Guía: `docs/INSTALACION.md`.
  Probado entero en Docker: instalación nueva, sincronización real (~6 min la primera), reinicio, recuperación
  de contraseña y restauración de la copia. Uso medido: app ~110 MB, base ~55 MB.
- **Logo:** se sube desde Configuración (PNG/SVG, hasta 512 px, sin recortar ni deformar).
- **Etapa 2 (carruseles), decidido el 15/11/2026:**
  - Paleta de los carruseles aprobados: `#0b3b2e`, `#137a52`, `#6E9A35`, naranja `#ff8f00`. Sin fucsia.
  - Tipografías: Fraunces + Nunito y también Utendo + Bluestars (archivos pendientes).
  - De 1 a 3 productos por placa, según la placa.
  - Granel: Lucas elige en cada pieza si va el precio por kilo o el de un fraccionado.
  - Siempre visibles: `tiendaonline.saboryaroma.com`, WhatsApp **370 462-1563** y `@saboryaroma__`.
  - Variación: cada carrusel cambia detalles solo y además se puede elegir la variante.
  - Textos: los escribe Lucas (con los slogans aprobados para elegir); el nombre sale de «nombre para piezas».
  - Fotos con su fondo blanco, como vienen (sin quitar fondo por ahora).
  - Flujo: estilo → casillas en el catálogo → 5 placas en vivo → editar textos → .zip con los JPEG.
  - Se guardan los carruseles (borradores y terminados).
  - Render: Chromium sin pantalla (`playwright-core`) dentro de la imagen; tope de memoria de `app` a ~2 GB.
  - **Hecho el 19/11/2026** con los 15 HTML que pasó Lucas (5 placas por estilo), pasados a plantillas en
    `src/lib/carruseles/plantillas.ts` y servidos en `/render/carrusel/[id]?placa=N`:
    - **Lanzamiento:** portada (2 fotos), productos (hasta 6, etiqueta washi desde la categoría), cómo comprar,
      ¿por qué Sabor y Aroma? y cierre con QR. Las 3 del medio se pueden sacar. Sin precio.
    - **NutriOfertas:** portada, una placa por producto (1 a 6, platos alternados solos) y cierre. Precio = lista
      elegida − % (0 de entrada) con «antes» tachado si hay descuento; granel «el kg» y línea «A granel · 90 g, 250 g y 1 kg».
    - **Recetas:** portada, ingredientes (hasta 5, con cantidad), preparación (2 a 4 pasos, «En N pasos» solo),
      ¿por qué te hace bien? (se puede sacar; hasta 4) y cierre. Sin precio. Lucas escribe la receta (IA en etapa 4).
    - Recursos creados por nosotros porque no venían (`public/piezas/`): papel crema, panorámica de acuarelas y
      ramita de olivo de 5400 px (continúa de placa en placa), trazos de pincel verde y lima, y el QR de la tienda
      (generado sin bibliotecas; **Lucas confirmó el 19/11 que escanea bien**). Fraunces (OFL) en `public/fuentes/`.
    - Textos automáticos desde el catálogo: nombre en la placa (sin marca ni medida, minúscula de oración, 2 renglones),
      línea chica, etiqueta, frase sugerida por categoría. La frase que escribe Lucas se guarda en `productos.frase_piezas`.
    - Fotos: granel ampliado llenando la forma; envasado completo con margen. Textos que se achican solos sin «…».
    - Editor igual al de promos: placa elegida en la tira → panel de esa placa; buscador para elegir cada producto;
      revisión antes de exportar (falta producto o foto, pasos vacíos); texto del posteo automático y editable.
    - Las casillas del catálogo sirven para promos y carruseles («Armar carrusel» en la barra de abajo).

- **Etapa 3 (promos), adelantada el 18/11/2026.** Flyer igual al de referencia que pasó Lucas, con su marca:
  - Formatos: historia/WhatsApp 1080×1920, feed 1080×1350 y «uno por producto» 1080×1350. Si no entra, se parte
    solo en varias placas con la misma cabeza (los grupos largos, por líneas de 4, con «(sigue)»).
  - Dos diseños: 1 logo verde en círculo con aro naranja; 2 cinta verde a todo el ancho con logo blanco y logo
    horizontal en el pie. Cada promo nueva alterna; se elige con su miniatura. Logos en `public/marca/` (vectores).
  - Reglas: «X6 -15%» = llevando 6 o más, 15 % c/u; «-10%» = sin mínimo. Precio promo = lista elegida − %, con
    centavos («$ 6.797,45»). Tachado «antes» solo en «uno por producto». **Solo diseña: nunca toca el ERP.**
  - Las promos de la lista **Promo del ERP** se suman solas (precio fijo del ERP, sin descuento editable).
  - Filas: producto, variantes (un precio, varios sabores) o grupo (columnas con precio cada uno). Lucas las arma
    juntando y separando; títulos sugeridos y editables; nombres cortos automáticos y editables.
  - Elegir productos: casillas en el catálogo (tabla `seleccion`, no se pierde al cambiar de página) y barra fija
    abajo con «Armar promo». Sin foto, dado de baja o «no va en piezas» no se pueden elegir.
  - Editor con guardado automático, vista previa en vivo (la misma página que exporta el motor) y .zip con
    `historia-1.jpg`, `feed-1.jpg`, `uno-1.jpg`… La placa declara su tamaño con `<meta name="pieza-tamano">`.
  - Historial en `/promos` con estado vigente / por empezar / vencida, duplicar y descargar el último .zip.
  - **Revisión del 18/11/2026 (pedida por Lucas):**
    - Precio con su unidad: «c/u»; granel **por kilo** de entrada («el kg») o la medida del fraccionado («x250 g»).
    - Variantes con precios distintos: el más bajo con «desde». Grupos: cada producto con su precio.
    - Promos del ERP por cantidad: un solo precio, «3 × $ 2.300» (etiqueta «PROMO»). Sin foto **no se suman**:
      el editor avisa con enlace para subirla.
    - Sin «,00» cuando el precio es entero; los centavos solo cuando existen.
    - Título hasta 24 letras: se achica solo. Nombres sin «…»: la letra baja hasta entrar; la medida en su renglón.
    - Con pocos productos las filas crecen (hasta ×1,5) y el resto se reparte; las placas se parten parejas.
    - Nunca se exporta con productos sin foto ni sin formatos (cuadro «Para exportar falta» / «Antes de exportar»).
    - Buscador dentro del editor para sumar productos (solo los que tienen foto y van en piezas).
    - «Sorprendeme» se sacó: dos diseños con miniatura y cada promo nueva alterna sola.

- **Etapa 4 (asesor con IA), hecha el 19/11/2026:**
  - **Claude Opus 5.5** por defecto (se elige en Configuración: Opus 5.5, Sonnet 5.5 o Haiku 5.5), con el paquete oficial
    `@anthropic-ai/sdk`. Profundidad rápida/normal/a fondo = effort low/medium/high. En Opus y Sonnet va el respaldo del
    servidor ante rechazos (`fallbacks: "default"`, beta `server-side-fallback-2026-07-01`).
  - **Clave:** Lucas la pega en Configuración › Asesor IA; se prueba (gratis, `models.retrieve`) y se guarda cifrada
    (AES-256-GCM con llave derivada de `SESION_SECRETO`, ajuste `ia_clave`). Solo se ven los últimos 4. Si no hay, usa `ANTHROPIC_API_KEY`.
  - **Gasto:** cada pedido queda en `ia_consumos` con su costo (precios en `src/lib/ia/precios.ts`). Tope total 30 USD,
    20 para texto (10 reservados para imágenes), aviso al 80 % y corte automático al tope (mes calendario de Formosa).
    Contador visible en el asesor, en Inicio y en Configuración. Cada botón muestra el costo aproximado.
  - **Asesor (`/asesor`):** calendario semanal según los días de Configuración (con fechas especiales de Argentina,
    Pascua y domingos móviles calculados) y «Armar borrador» (carrusel, promo, o receta escrita por la IA); qué promocionar
    (nuevos sin contar la primera importación, bajaron de precio, época, sin usar en piezas) → armar promo o carrusel;
    recetas solo con productos del catálogo con foto → carrusel Recetas lleno; chat con historial (`ia_chat`).
  - **Textos:** «Mejorar con IA» en el texto del posteo de carruseles y promos (las promos ahora tienen texto del posteo,
    `promos.texto_posteo`), y «Sugerir» en frases y títulos de los carruseles.
  - **Reglas para la IA (en las instrucciones, en caché):** voz de la marca, voseo, slogans tal cual, «Sabor y Aroma» bien
    escrito, lista «nunca decir» (sin promesas medicinales), solo saludables, no inventar precios ni productos (por id).
  - **Configuración** ahora tiene secciones: General (logo y **datos de contacto**, que salen en todas las placas; el **QR
    se genera solo** con la dirección de la tienda, `src/lib/piezas/qr.ts`, idéntico al probado), Piezas (lista, descuento,
    vigencia y formatos de entrada), Asesor IA (conexión, modelo, profundidad, presupuesto, voz, calendario, criterios),
    Seguridad (PIN e ingresos) y Motor. Todo se guarda en el ajuste `configuracion` y se valida en `limpiarConfig`.
  - **Pruebas sin gastar:** un servidor de prueba imita la API (`ANTHROPIC_BASE_URL`); la prueba de punta a punta no usa IA real.

- **Etapa 5 (publicación en Instagram y Facebook), hecha el 19/11/2026:**
  - **Conexión:** token del **usuario del sistema** del portafolio comercial (no vence), pegado en Configuración › Meta,
    probado contra Meta y guardado cifrado (AES-256-GCM, llave propia derivada de `SESION_SECRETO`, ajuste `meta_token`).
    Página e Instagram de empresa se detectan solos con `me/accounts` (ajuste `meta_cuentas`; si hay varias páginas, se elige).
    «Probar conexión»: token, vencimiento, permisos, cupo del día (`content_publishing_limit`) y que la dirección pública responda.
    Sin paquetes: pedidos HTTP a la Graph API (`src/lib/meta/`), versión configurable (v24.0 de entrada).
  - **Destinos:** carrusel → feed de Instagram (carrusel) + página de Facebook (un posteo con todas las fotos). Promo: feed y «uno por
    producto» al feed; historias a historias de Instagram y de Facebook (cada historia es un destino aparte). Interruptores por publicación;
    los de entrada, en Configuración. Primero Instagram, después Facebook. Si Facebook rechaza la historia, lo demás sale igual.
  - **Pantalla «Publicar»** (`/publicaciones/nueva?carrusel=N` o `?promo=N`, botón «Publicar» en los editores y en el calendario del asesor):
    imágenes en orden (se pueden destildar), texto del posteo (el mismo del editor; lo editado acá queda en la pieza), «Mejorar con IA»,
    texto alternativo automático editable, Ahora (con confirmación) o Programar (día y hora de Formosa, UTC−3; programar ya es la aprobación).
    Horas sugeridas 10:00 feed y 19:00 historias (Configuración); desde el calendario propone el día de la idea. Hasta 75 días adelante.
  - **Revisión antes de aprobar** (pantalla y servidor): productos con foto y no dados de baja, 1 a 10 imágenes por posteo en Instagram,
    texto ≤ 2.200 letras, ≤ 30 hashtags y ≤ 20 menciones, Meta conectado, hora futura.
  - **Imágenes al día:** cada exportación guarda la **huella** del HTML de sus placas. Si la pieza, un precio, una foto o el contacto cambiaron,
    al aprobar se exporta de nuevo; si no, se reusa. Meta descarga los JPEG desde `/media` en la dirección pública (Configuración › Meta › Avanzado).
  - **Motor** (`src/lib/publicaciones/motor.ts`): tablas `publicaciones` y `publicacion_destinos` (estado por destino). Una revisión cada 20 s
    manda a la cola `publicar-meta` (pg-boss) lo que ya tiene que salir; la publicación se toma de forma atómica (nunca dos a la vez).
    Reintentos: 3 de entrada, cada 5 minutos (configurable 0 a 5), **solo de lo que falló**. No se reintenta: token vencido o revocado
    (corta todo y pide cargar otro), falta de permisos, tope de 100 por día, medida rechazada. Si la conexión se corta justo al publicar
    (o el servidor se reinicia en ese momento), queda «no sabemos si salió» y no se reintenta solo: así nunca sale dos veces.
  - **Historial** (`/publicaciones`): programada / publicando / reintentando / publicada / salió en parte / falló / cancelada, con el motivo,
    enlaces «Ver en Instagram/Facebook», cancelar programadas y «Reintentar» (solo lo que falló). Se actualiza solo mientras algo está en curso.
    En el celular, tarjetas. Inicio muestra las fallas de la semana y la próxima programada. Instagram no deja borrar por la API.
  - **Política de privacidad pública** en `/privacidad` (la pide Meta para el modo «Activo»), con el contacto de Configuración.
  - Arreglado de paso: el navegador de render se podía cerrar por inactividad en medio de una exportación que arrancaba justo a los 3 minutos.
  - **Pruebas sin Meta real:** un servidor que imita la Graph API (`META_GRAPH_URL`) y descarga las imágenes como Meta. La prueba final
    es la primera publicación de verdad. Fuera de alcance por ahora: etiquetar productos, ubicación, colaboradores y comentarios.

- **Etapa 6 (pautas en Meta), hecha el 20/11/2026:**
  - **Qué se pauta:** solo posteos del **feed ya publicados** desde la plataforma (botón «Promocionar» en Publicaciones y en `/pautas`).
    El anuncio usa el mismo posteo de Instagram (`source_instagram_media_id`, se muestra también en Facebook) y suma sus me gusta;
    si salió solo en Facebook, se usa ese posteo y solo se puede «Alcance» (a un posteo de Facebook no se le suma botón).
  - **Objetivos:** Mensajes por WhatsApp (de entrada; `OUTCOME_ENGAGEMENT`, conversaciones, destino WhatsApp, botón «Enviar mensaje»),
    Tráfico a la tienda (`OUTCOME_TRAFFIC`, clics, botón «Comprar» con `utm_source=meta&utm_medium=pauta&utm_campaign=…`) y Alcance.
  - **Presupuesto siempre total con fecha de fin** (`lifetime_budget` en el conjunto, en centavos): Meta nunca gasta más de lo confirmado.
    Por día × días (de entrada $3.000 × 7), mínimo diario que informa la cuenta (`min_daily_budget`), hasta 90 días.
  - **Confirmación del monto:** cuadro «Vas a gastar como máximo $X» con el IVA aproximado aparte (21 %, configurable). Desde $50.000 hay que
    escribir el monto. El servidor recalcula el total y lo compara con el confirmado (si la pantalla quedó vieja, pide confirmar de nuevo).
    Cambiar el presupuesto también se confirma igual.
  - **Tope del mes** ($100.000 sin impuestos, corte automático configurable): las pautas que todavía pueden gastar cuentan por su total; las
    terminadas, rechazadas o fallidas, por lo gastado. Cada pauta se carga al mes de su inicio. Se recomienda el mismo límite en la cuenta de Meta.
  - **Lanzar:** campaña en pausa → conjunto → creativo → anuncio → recién al final se activa la campaña. Si algo falla en el medio, se borra
    la campaña (nunca queda una a medias gastando). Los errores de Meta vienen en español (`locale=es_LA` en todos los pedidos).
  - **Seguimiento:** estado del anuncio (en revisión, programada, activa, pausada, con problemas, rechazada con el motivo, terminada) y resultados
    (gastado, alcance, clics, conversaciones de WhatsApp, costo por resultado) desde los insights. Se piden a Meta al abrir `/pautas` si pasaron
    15 minutos, cada 2 minutos mientras haya pautas en revisión, cada 15 minutos desde el servidor, y con «Actualizar ahora». Lo gastado nunca baja.
    Pausar, reanudar, terminar (la campaña se archiva) y cambiar presupuesto. Inicio muestra el gasto del mes y los rechazos.
  - **Públicos guardados** en Configuración › Pautas: «Minorista Formosa» (Formosa Capital + 15 km, 18 a 65+, Advantage+, intereses de vida sana)
    y «Mayoristas provincia» (provincia de Formosa, 25 a 65+). Radio alrededor de un punto o provincia (se busca en Meta al lanzar), edades,
    géneros, intereses por nombre (se buscan en Meta) y Advantage+ (con él Meta exige edad máxima 65+ y mínima hasta 25). «Probar en Meta» los valida.
    Ubicaciones: Instagram y Facebook (feed, historias y reels), o solo una de las dos.
  - **Cuenta publicitaria** detectada sola con el mismo token (`me/adaccounts`, ajuste `meta_publicidad`): tiene que estar en pesos.
    El WhatsApp vinculado a la página se intenta leer; si no se puede, se avisa pero no frena.
  - **IA «¿Qué pauto?»:** mira los me gusta y comentarios de los posteos de Instagram, las pautas anteriores y lo que queda del tope, y propone
    posteo, objetivo y monto (se revisa y se ajusta al tope). Solo sugiere: lanzar sigue pidiendo confirmación. Cuesta unos centavos.
  - Tabla `pautas`; código en `src/lib/pautas/` (reglas puras con pruebas, motor e IA) y `src/lib/meta/anuncios.ts`.
  - **Pruebas sin gastar:** el servidor que imita a Meta suma la API de anuncios. Fuera de esta etapa: anuncios con texto o imagen nuevos,
    pruebas A/B, públicos de visitantes de la tienda (necesitan el píxel) y catálogo de productos en Meta.
  - **Conexión real hecha el 20/11/2026** (todo en verde en Probar conexión). Lo que hizo falta está en `docs/INSTALACION.md`, pasos 6 y 7:
    app propia «Plataforma marketing SyA» (tipo Negocio) en modo **Activo**, usuario del sistema **administrador** con la página, el Instagram,
    la cuenta publicitaria y la app asignados, y el token revisado en el depurador de Meta (una vez se cayó `pages_manage_posts`).

- **Creación (fase 1), hecha el 21/11/2026:**
  - **Menú «Creación»** (`/creacion`) en lugar de Carruseles y Promos (que siguen en sus páginas y se llegan desde ahí):
    «Nueva pieza» (asistente), «Mis piezas» (todo junto, con pestañas Todas / Carruseles / Historias / Reels / Promos, búsqueda y estado
    borrador / lista / programada / publicada), Carruseles y Promos. En el catálogo, la barra de elegidos suma «Seguir en Creación».
  - **Un contenido, varios formatos:** cada carrusel guarda `formatos` (carrusel, historia en imagen, reel, historia en video, video de feed)
    y cada promo suma reel, historia en video y video de feed a sus formatos. Los de entrada se eligen en Configuración › Creación.
  - **Asistente:** qué comunicás (NutriOfertas, Lanzamiento, Receta, Promo, Producto destacado = Hojas con 1 producto desde el 04/12 y una sola imagen desde el 12/12; antes NutriOfertas, Fecha especial =
    Lanzamiento con la próxima fecha), dónde sale (formatos) y qué productos (la selección del catálogo o «Que la IA elija», con las sugerencias del asesor).
  - **Historias en imagen de los carruseles:** la placa en el medio de 1080×1920, con franja arriba (qué es) y abajo (WhatsApp y tienda)
    (`src/lib/carruseles/historia.ts`, `/render/carrusel/N?formato=historia`). Se exportan junto con las placas (`historia-N.jpg`).
  - **Videos con motion graphics** (`src/lib/video/`): las escenas salen del mismo contenido (portada → un producto por escena, o lista de
    ingredientes y pasos en Recetas, o una fila por escena en Promos → cierre con QR, tienda, WhatsApp e Instagram), con los 4 estilos
    (NutriOfertas, Recetas, Lanzamiento y la cinta verde de Promos). Animaciones CSS en pausa en una sola línea de tiempo: el motor las mueve
    cuadro por cuadro (30 por segundo) en Chromium y le pasa cada cuadro a **ffmpeg** (instalado en la imagen), que arma el MP4 H.264 + AAC
    (2 hilos, el servidor se comparte con el ERP). Reel e historia en video 1080×1920, video de feed 1080×1350. Un reel de ~12 s tarda ~50 s.
  - **Ajustes del video:** duración máxima 8/15/20/30 s (si no entra, las escenas del medio se acortan hasta un mínimo y después quedan afuera
    los últimos productos, con aviso; la historia en video dura hasta 8 s), ritmo suave o dinámico, variante automática o 1/2/3 (de qué lado
    va la foto y cómo entra la escena), música y segundo de la portada. Vista previa en vivo en el editor (`/render/video/...&vista=1`).
    «Armar videos» arma los que no están al día (huella del HTML + música + portada), con avance y descarga del MP4.
  - **Biblioteca de música** (tabla `musica`, Configuración › Creación): Lucas sube temas libres de derechos (MP3, M4A, AAC, WAV u OGG, hasta
    15 MB; se revisan con ffprobe). Va con fundido al empezar y al terminar. Ayuda en pantalla para bajar de la biblioteca de YouTube o Pixabay.
    Sin tema elegido, el video lleva una pista de audio en silencio.
  - **Publicar videos:** en «Publicar» se elige qué: «Carrusel e historias», «Reel», «Historia en video» o «Video de feed».
    Reel → reel de Instagram (con «también en el feed» y la portada) + reel de la página de Facebook (subida en 3 pasos con el token de la página);
    historia en video → historias de Instagram y Facebook; video de feed → reel en el feed de Instagram + video en la página. Si el video no
    está al día se arma solo antes de publicar. Los reels de Instagram se pueden promocionar en Pautas.
  - `/media` ahora sirve MP4 y audios, con pedidos por pedazos (Range, 206), como piden los reproductores del celular.
  - **Pruebas:** servidor que imita a Meta con reels, historias en video y la subida de Facebook; la prueba de punta a punta arma videos de
    verdad con ffmpeg (38 de 38). Fases que siguen: videos propios de Lucas con la marca encima (fase 2) y voz en off / extras de IA (fase 3).

- **Creación (fase 2: videos propios con la marca encima), hecha el 21/11/2026:**
  - **Mis videos** (`/creacion/videos`, tabla `videos`): Lucas sube MP4, MOV o WEBM desde la computadora o el celular (galería o cámara),
    hasta 300 MB y 3 minutos. Subida en pedazos de 8 MB (`POST /api/videos` → `PUT /api/videos/N?desde=…` → `POST /api/videos/N`); un pedazo
    fuera de orden se rechaza y dice desde dónde seguir. A medias queda en `MEDIA_DIR/tmp/subidas/*.part` (no se sirve). En la cola (la misma
    del render, de a uno) se revisa con ffprobe, se comprime a 1080p H.264 (lado largo hasta 1920, 30 cuadros, tono corregido si viene en HDR
    del iPhone con zscale) con miniatura, y se borra el original. Cada video: nombre, productos que aparecen (para buscar y para sugerir las
    franjas), «Conservar», en cuántas piezas está. Sin usar 90 días → se borra solo (limpieza cada hora; aviso desde 14 días antes). Un video
    que está en una pieza no se puede borrar.
  - **La pieza** (tabla `piezas_video`, editor en `/creacion/videos/N`, guardado automático): hasta 5 clips recortados (desde/hasta) unidos
    con un corte suave de 0,3 s; video con otra forma: fondo desenfocado (de entrada) o recortar al centro; sonido original, música o los dos
    (música al 25 %); estilo de la marca (NutriOfertas, Recetas, Lanzamiento o Promo); apertura animada de 2,4 s (título, «/» corta el renglón)
    y cierre con QR de 2,8 s (las mismas escenas de los reels de la fase 1); logo y tienda siempre visibles; hasta 3 franjas de producto
    (nombre, línea chica, precio de la lista menos el %, «antes» tachado, sello «-10 %» u «Oferta», granel por kilo o fraccionado) y hasta
    3 textos cortos, cada uno en los segundos que se elijan (cuentan desde el comienzo de los clips; «desde acá» toma el momento de la
    vista previa). Se revisa que no se pisen. Formatos: reel (hasta 90 s), historia en video (hasta 60 s) y video de feed 4:5 (hasta 90 s).
  - **Vista previa en vivo** (`ReproductorPropio`): los clips en un `<video>`, el fondo desenfocado en un canvas, y la apertura, el cierre y
    las capas en iframes (`/render/video/propio/N?formato=…&parte=apertura|cierre|capas[&vista=1]`) cuyas animaciones mueve la pantalla.
  - **Armado** (`src/lib/video/propios/armar.ts`): Chromium graba la apertura y el cierre, saca cada capa como PNG transparente en su lugar
    final, y **ffmpeg** une todo en un solo comando (`argumentosFfmpeg`, pura y probada): clips con xfade y acrossfade, capas animadas con
    expresiones (franjas desde la izquierda, textos desde arriba, sellos que aparecen), apertura y cierre con xfade, audio original corrido
    después de la apertura. El reel y la historia en video tienen la misma huella: si uno está armado, el otro se copia. Un video de 20 s con
    dos clips tarda ~75 s (el 4:5 aparte, ~40 s).
  - **Publicar y pautar:** `/publicaciones/nueva?video=N` (tipo `video` en `publicaciones`), igual que los reels de la fase 1; los reels de
    Instagram se pueden promocionar en Pautas. En Mis piezas, pestaña «Videos propios». La IA sugiere el título de la apertura y los textos.
  - **Pruebas:** 29 de reglas puras (tiempos, límites, revisión, limpieza y el comando de ffmpeg) y una de punta a punta (50 de 50): sube dos
    videos de más de 8 MB (uno 4K vertical), los etiqueta, arma la pieza con dos clips y música, arma reel, historia (copiada) y feed, y la
    publica contra el servidor que imita a Meta.

- **Lista de productos en Creación › Nueva pieza, hecha el 22/11/2026** (paso «¿Qué productos?», pedido de Lucas):
  - **Stock guardado:** la sincronización ahora guarda `productos.stock` (por sucursal) y `stock_total` (las 4 juntas). En granel suma el
    suyo y los fraccionados pasados a kilos (3 de 500 g = 1,5 kg). Va aparte de la huella: no cuenta como cambio del producto ni llena el
    historial. `VERSION_NORMALIZACION` 4 (así la primera sincronización después de publicar reprocesa todo y trae el stock).
  - **Lista** (`src/lib/catalogo/lista-piezas.ts`, reglas puras en `lista-piezas-reglas.ts`): solo los que sirven para piezas (con foto, activos,
    no excluidos), 20 por página con páginas numeradas, tarjetas con casilla, foto, marca, nombre, precio de la lista de Configuración (granel
    «el kg» o «x1 kg») y stock («48 u.», «6,75 kg», «sin stock» en rojo). Marcar usa la misma selección del catálogo (aparece arriba en «elegidos»).
  - **Filtros:** buscador (el del catálogo; buscando, primero los que tienen las palabras en el nombre), marca con búsqueda adentro, categoría,
    sucursal (las 4 o una), orden (mayor stock, nombre, precio, más nuevos), «Nuevos» (altas de los últimos 30 días sin la primera importación),
    «Bajaron de precio» (30 días, compara el Minorista), «Solo con stock», Todos / Envasados / A granel. Los sin stock siempre al final.
    Quedan en la dirección de la página (`/creacion?tipo=…&marca=…`): si salís y volvés, siguen. En el celular, botón «Filtros (n)».
  - **Según el tipo:** Lanzamiento y Fecha especial arrancan con «Nuevos» (si no hay, avisa y muestra los de mayor stock); Receta, a granel;
    el resto, mayor stock. Topes (desde el 03/12/2026): 20 en NutriOfertas, Lanzamiento, Fecha especial, Receta y Destacados; Producto destacado 1; Promo sin tope (también en el servidor).
  - Abajo: «hay N sin foto que no se pueden usar» con enlace al catálogo. Arriba: «Stock al … (última sincronización)».
  - Pruebas: 15 de reglas y una de punta a punta (26 de 26) con el stock real del ERP.

- **Borrar piezas en Mis piezas, hecho el 24/11/2026** (pedido de Lucas):
  - Cada tarjeta tiene su botón de borrar y una casilla; con casillas elegidas aparece la barra de abajo («Elegir las N», «Ninguna»,
    «Borrar las N»). Antes de borrar, el cuadro de confirmación (aclara cuántas ya se publicaron: en Instagram y Facebook quedan).
  - Reglas (`src/lib/creacion/borrar-reglas.ts`, con pruebas): **no** se borra si tiene una publicación programada, publicando o
    reintentando (hay que cancelarla en Publicaciones), una pauta que todavía está en Meta (creando, en revisión, programada, activa,
    pausada o con problemas) o una exportación en curso. Lo frenado vuelve con el motivo y el enlace a dónde resolverlo.
  - Lo publicado sí se borra: el registro queda en Publicaciones como «Pieza borrada», sin enlace ni «Reintentar».
  - Se borran también sus exportaciones y los archivos (JPEG, MP4 y .zip) para liberar espacio. Los clips de «Mis videos» quedan.
  - Los botones de borrar de los editores (carrusel, promo y video propio) usan las mismas reglas (`borrarPieza` en `src/lib/creacion/borrar.ts`).

- **Rendimiento, paso 1 de la auditoría (24/11/2026)** (informe con los números en el artifact «¿Por qué tarda la plataforma de marketing?»):
  - **Pantallas de carga:** `loading.tsx` en `(panel)`, `catalogo`, `configuracion` y `creacion` con el componente `Esqueleto`. El menú precarga
    ese esqueleto: al tocar una sección la pantalla responde en ~60–130 ms (antes quedaba quieta 230–530 ms en el celular con 4G).
  - **Precarga:** solo el menú lateral (`Armazon`) y los submenús (`Submenu`) precargan; los demás `<Link>` llevan `prefetch={false}`
    (filas, tarjetas, pestañas y botones: antes cada pantalla disparaba 20–29 precargas). Al sumar enlaces nuevos, ponerles `prefetch={false}`.
  - **Acciones frecuentes sin `revalidatePath`:** en una acción, cualquier `revalidatePath` hace que todas las páginas visitadas se pidan de nuevo
    (y se vuelvan a precargar). Marcar y sacar productos en Nueva pieza devuelven los elegidos (`elegidosVista`) y la pantalla se actualiza
    con eso: 1 pedido y 5 consultas por casilla (antes 16 y 37). El catálogo revalida solo `/catalogo`. La lógica de marcar está en `lib/seleccion.ts`.
  - **Publicaciones** ya no recarga la página cada 5 s: mira una firma chica del estado (`firmaPublicaciones`) cada 30 s si algo sale en el día,
    cada 5 s si algo se publica o sale en menos de 10 min (`cadaCuantoMirar`), nunca con la pestaña oculta, y recarga solo si cambió.
  - **Caché del navegador:** `staleTimes.dynamic: 30` (volver a una sección vista hace menos de 30 s no la pide de nuevo). Las páginas cuyos
    datos cambian solos o desde otra pantalla llevan `export const unstable_dynamicStaleTime = 0` (Catálogo, Nueva pieza, Mis videos,
    Publicaciones, Pautas y los tres editores).
- **Rendimiento, paso 2: miniaturas (24/11/2026):**
  - `/media/mini/<ancho>/<ruta>`: la misma imagen de `/media` achicada (anchos 96, 160, 320 y 640; WebP calidad 80, girada según la foto,
    nunca agrandada). Se genera con sharp la primera vez que se pide (~20 ms una foto, ~140 ms una placa) y queda en `MEDIA_DIR/mini/`;
    después se sirve con caché permanente (los nombres llevan versión). Pedidos simultáneos generan una sola vez. SVG, anchos no permitidos
    y rutas fuera de la carpeta dan 404. La limpieza de cada hora borra las miniaturas cuya original ya no existe.
  - En pantalla: `imagenMini(url, píxeles que ocupa)` (`src/lib/miniaturas.ts`) da `src` y `srcSet` (1x y 2x para el celular). Lo usan las
    filas del catálogo, la lista de Nueva pieza, Mis piezas, Publicaciones, Pautas, los buscadores y chips de los editores. Las vistas grandes
    (la foto del producto, la vista previa de Publicar) siguen con la original. Al sumar imágenes chicas, usar `imagenMini`.
  - Medido: Catálogo 921 → 52 KB, Nueva pieza 807 → 81 KB, Mis piezas 6.131 → 483 KB, Publicaciones 1.053 → 9 KB.
- **Rendimiento, paso 3: ajustes finos (24/11/2026):**
  - **Prioridad baja para lo pesado** (`src/lib/render/prioridad.ts`): ffmpeg con `os.setPriority(pid, 10)` y Chromium lanzado por un guion
    con `nice -n 10` (en `os.tmpdir()`). En Docker corre como usuario `node`, que no puede subirse la prioridad: comprobado que los procesos
    de Chromium quedan en 10. Con el servidor saturado, las páginas mejoran 0–17 % (el resto es competencia por memoria).
  - **Ajustes leídos una vez por pedido** (`src/lib/ajustes.ts`): la tabla se lee entera con `cache()` de React (una consulta en lugar de hasta 6);
    guardar o borrar un ajuste cambia la versión y la lectura siguiente va a la base. Inicio pasó de 17 a 11 consultas y Pautas de 15 a 10.
  - **Caché de un día** para `/marca`, `/piezas`, `/fuentes` e `/interfaz` (`headers()` en `next.config.ts`).
  - **Catálogo:** la lista de precios por defecto es la de Configuración › Piezas (`leerFiltros(p, listaPorDefecto)`), ya no la Minorista fija.
  - **Fuente de íconos recortada** (aprobado por Lucas, con fontTools instalado solo en el entorno de trabajo, no en el servidor):
    `src/styles/fuentes/material-icons-sya.woff2` (~8 KB, unos 120 íconos; la completa pesaba 125 KB), cargada desde `src/styles/iconos.css`.
    La genera `scripts/iconos/recortar.py` (busca en el código los textos que son nombres de ícono). **Al usar un ícono nuevo** la prueba
    `src/lib/__tests__/iconos.test.ts` falla y dice cuál falta: correr `python3 -m pip install fonttools brotli` y `python3 scripts/iconos/recortar.py`.

- **Diseños, parte 1 (Creación › Diseños), hecha el 02/12/2026** (pedido de Lucas: ir cambiando los diseños con el tiempo):
  - **Qué es un diseño:** una base (NutriOfertas, Lanzamiento, Recetas o el flyer de Promos, con su variante 1/2) + versiones de
    **ajustes**: color destacado y principal (solo los 4 de la marca), fondo (durazno, lima, verde claro, crema…), letra de títulos
    (Fraunces, **Barlow Condensed** —la «letra angosta», OFL en `public/fuentes/`— o Nunito) y mayúsculas, tamaño de títulos y de precio
    (80–130 % y 80–140 %), adornos (hojas, puntos, pincel, sellos; ramita y marcos en Lanzamiento) y textos fijos («Precio NutriOferta»,
    sellos, cierre, título de la historia, textos del video de promos…). Tablas `disenos` y `disenos_versiones` (migración 0015).
  - **Cómo se aplica** (`src/lib/disenos/reglas.ts`, puro y con pruebas): las plantillas siguen escribiendo los colores aprobados y
    `aplicarTema` los cambia **una sola vez** sobre el HTML terminado (de una pasada: un intercambio naranja ↔ verde no se deshace); la
    familia `Titulos` sale de `cssTitulos`; tamaños con `tema.t()`/`tema.p()`, adornos con `tema.adorno()`, textos con `tema.texto()`.
    El papel de Lanzamiento lleva el color elegido encima de la textura. Vale para placas, historias, flyer y videos (los videos solo toman
    colores, letra, adornos y textos). Los videos propios usan el diseño de entrada del estilo elegido.
  - **Originales protegidos:** los 5 aprobados no se cambian (se duplican); se pueden ocultar si no son los de entrada; las copias se borran
    solo si ninguna pieza las usa. Uno «de entrada» por base. Ajuste `disenos_alternar`: carruseles nuevos con el de entrada (de entrada) y
    promos alternando entre los visibles (como antes con los dos diseños).
  - **Versiones:** «Guardar versión» crea una nueva con una nota automática de lo que cambió; «Volver a esta» crea otra copiando la vieja.
    **Lo exportado o publicado queda fijo** en su versión (`diseno_version`, se fija en `encolarExportacion`); los borradores siguen la actual.
    El editor de la pieza avisa «Ya se exportó con la versión N» y ofrece «Usar la versión nueva».
  - **Pantallas:** `/creacion/disenos` (por base, pestañas Todos / Carruseles / Promos / Ocultos, miniaturas armadas solas en la cola con
    exportaciones tipo `diseno`, una por versión) y `/creacion/disenos/N` (perillas, vista en vivo de placas, historia y reel con
    `/render/diseno/N?placa=…&a=<ajustes en base64url>`, productos de prueba difíciles elegidos solos —nombre más largo, uno corto y uno a
    granel— y cambiables, nombre, de entrada, ocultar, borrar y versiones). En los editores de carrusel y promo, el selector de diseño
    con miniaturas reemplaza a los botones «1 / 2».
  - Sigue: parte 2 (importar una captura y que la IA la adapte a la marca, retoques escritos, biblioteca de adornos y prueba automática
    de desbordes), en ese orden al revés: primero la prueba de desbordes.

- **Diseños, parte 2 (pedida el 02/12/2026; Lucas aprobó todo como se propuso).** Cuatro pasos, cada uno se sube probado:
  prueba de desbordes → retoques escritos con IA → importar captura → biblioteca de adornos.
  - Importar captura: modo A (la IA mueve las perillas de un diseño existente, ~US$ 0,06) y modo B «Diseño nuevo con IA»
    (distribución nueva con el contenido de Destacados: portada, uno/trío, cierre con QR, precio opcional; carrusel e historia,
    sin videos; ~US$ 0,40). Hasta 3 capturas (JPG, PNG o WebP, 10 MB), guardadas privadas; colores solo de la marca, letras
    nuestras, nunca se copia logo ni texto de la captura. Se aprueba al lado de la captura y queda oculto hasta marcarlo visible.
    Borrador aprobado con las dos capturas de Lucas (café → «Pregunta en cinta», postre → «Frase subrayada»).
  - Retoques: cuadro en el editor del diseño («títulos más grandes, fondo crema»), antes/después, se guarda como versión con
    la frase como nota (~US$ 0,03). En los originales y copias solo mueve perillas; en los de IA también la distribución.
  - Adornos: pestaña en Diseños, PNG/WebP/SVG hasta 5 MB, se arrastran sobre la vista (tamaño, giro, transparencia), por tipo
    de placa, hasta 4 por placa, detrás del texto (o adelante de la foto), SVG de un color se pintan con la marca, sin videos.
    **Adornos con IA de imágenes: descartado** (Lucas, 02/12/2026: no se desarrolla).
  - Todo con el modelo de Configuración, dentro del tope de texto, y usable desde el celular.
- **Prueba de desbordes (parte 2, paso 1), hecha el 02/12/2026:**
  - **Medidor** (`src/lib/piezas/desbordes.ts`): código JS en texto (`MEDIR`) que corre adentro de la placa armada, en Chromium del
    servidor (`MEDIR_EN_PAGINA`) o en un iframe de la pantalla (`medirDocumento`): cada renglón de texto (recortado por sus cajas),
    su letra real (con la escala), si lo corta una caja, si tiene fondo propio, y dónde está el producto en cada foto (píxeles que
    no son blancos, en un lienzo de 64×64). Las reglas (`analizar`, puras y con pruebas): **cortado**, **afuera** de la placa,
    **encima** de otro texto (núcleo del renglón, así el interlineado 0,9 no cuenta), **sobre el producto** (si el texto no tiene
    fondo propio, como las etiquetas washi), **letra chica** (menos de 18 px: los aprobados llevan «c/u» y contacto en 20–24),
    **foto que no carga**; y en toda la pieza, **tienda** y **WhatsApp** en alguna placa del feed.
  - **En Diseños:** cada versión se revisa sola en la cola del motor (al guardar, o al abrir el diseño si nunca se revisó; las que
    quedan colgadas más de 15 min se piden de nuevo) con los productos de prueba, todas las placas y sus historias. Botón «Probar
    con los 20 nombres más largos» (de a 5 por tanda, ~35 s, gratis). Resultado en `disenos_versiones.revision` y
    `revision_largos` (migración 0017); cuadro «Prueba de desbordes» que se actualiza solo cada 2 s; tocar un aviso muestra esa
    placa (con esos productos) y lo marca en rojo (`VistaPlaca` con `marcas`).
  - **En los editores de carrusel y promo:** en vivo, 1 s después de cada cambio, con un iframe escondido por placa (y las historias
    del carrusel si sale como historia), sin servidor (`useRevisionEnVivo`, `AvisosDesbordes`). La placa elegida muestra sus marcas.
    Con avisos de placas, «Exportar» pregunta primero («Exportar igual» / «Revisar»). Los de toda la pieza (tienda, WhatsApp) se
    muestran pero no frenan: dependen del estilo.
  - **Lo que encontró en los aprobados** (con el producto de nombre más largo): el nombre «Citrato de magnesio…» queda cortado en
    NutriOfertas, Recetas y los dos flyers; en los flyers, los nombres del grupo de 4 tocan la foto; y **NutriOfertas, Lanzamiento
    y Recetas no muestran el WhatsApp en ninguna placa del feed** (solo en sus historias), aunque la regla dice que va siempre.
  - Pruebas: 9 de reglas (`desbordes.test.ts`) y una de punta a punta (24 de 24).
  - **Arreglado el 02/12 (Lucas aprobó todo):** el cierre de NutriOfertas, Lanzamiento y Recetas lleva WhatsApp e Instagram; el nombre
    largo pasa a un renglón más antes de cortarse (NutriOfertas hasta 3, «¿Por qué?» de Recetas hasta 2; flyers hasta 20 px); en Hojas la
    frase grande y el nombre se achican hasta no tapar el producto. Dos opciones nuevas de `AJUSTE` (`src/lib/piezas/html.ts`):
    `data-soltar="N:M"` (si no entra, hasta N renglones y M px) y `data-evitar="#foto"` (se achica hasta no quedar encima de lo que no es
    blanco en esa foto, como mide la prueba). El medidor ahora recorta el producto por su caja (la tarjeta gris del flyer).
    Con los 20 nombres más largos quedan sin avisos NutriOfertas, Lanzamiento y Recetas; quedan los grupos de 4 de los flyers con nombres de
    más de ~40 letras (se acortan con el nombre corto del editor) y un caso extremo de Hojas (foto ancha con nombre largo).
- **Retoques escritos con IA (parte 2, paso 2), hecho el 02/12/2026:**
  - Cuadro «Retoque escrito» arriba de las perillas en `/creacion/disenos/N` (con ejemplos para tocar). Lucas escribe «títulos más grandes y
    fondo crema» y la IA devuelve **todas las perillas** (esquema JSON con las opciones de la base: colores de la marca, fondos, letras,
    escalas, adornos y textos fijos) más qué hizo y qué no se puede (`src/lib/disenos/retoque-reglas.ts`, puro y con pruebas;
    `retoque.ts` llama a la IA). Lo devuelto pasa siempre por `limpiarAjustes`: nunca sale de las opciones.
  - La propuesta queda como cambios sin guardar: «Antes / Después» en la vista, «Guardar como versión» (nota = la frase de Lucas entre
    comillas, y la versión pasa sola por la prueba de desbordes) o «Descartar». En los originales se puede probar, pero para guardar hay
    que duplicar. Si la IA no cambia nada, lo dice en lugar de proponer. Tipo de pedido `retoque` (~US$ 0,03 con Opus), dentro del tope de texto.
  - Pruebas: 5 de reglas (`retoque.test.ts`) y una de punta a punta (23 de 23) contra el servidor que imita la IA.

- **Importar captura (parte 2, paso 3), hecho el 02/12/2026:**
  - **Pantalla** `/creacion/disenos/importar` (botón «Importar captura» en Diseños y «Ajustar con una captura» en el editor de un diseño):
    qué hacer, de 1 a 3 capturas (JPG, PNG o WebP, hasta 10 MB; el celular las achica antes de subir a ~1,15 megapíxeles) y qué le gusta
    a Lucas (opcional). Se suben por `POST /api/disenos/capturas` (multipart), se guardan en JPEG en `MEDIA_DIR/privado/capturas/` y van
    a la cola **`ia-disenos`** (pg-boss, aparte del render). La pantalla sigue el pedido cada 2 s y, cuando está, lleva al diseño.
    Tabla `capturas_ia` (migración 0018): modo, diseño de origen, archivos, pedido, estado, error, diseño que salió, explicación, avisos y costo.
  - **Privadas:** `/media` y `/media/mini` no sirven nada de `privado/` (`esPrivada` en `src/lib/media.ts`); se ven con sesión por
    `/api/disenos/capturas/N/i`. Al descartar o borrar el diseño se borran las capturas; las que no dieron diseño, a los 7 días (limpieza de cada hora).
  - **Modo «ajustar»** (~US$ 0,05, tipo `capturaAjuste`): la IA mira la captura y mueve las perillas de un diseño (mismo esquema que el retoque).
    Sale una **copia oculta** («… · captura»); el original no se toca. Lo que no se puede con perillas se dice y sugiere el modo nuevo.
  - **Modo «nuevo»** (~US$ 0,35, tipo `capturaNuevo`): la IA escribe una **distribución nueva** para Destacados (base `hojas`, origen `ia`,
    oculto): fondo, CSS y el HTML de las 4 placas (portada, uno, trío y cierre) con lugares `{{…}}` (`src/lib/disenos/plantilla-ia.ts`) y sus
    textos fijos (`{{t:clave}}`, se editan como los de cualquier diseño). Queda en `ajustes.plantilla` y la dibuja `hojasIA`
    (`src/lib/carruseles/plantilla-ia-hojas.ts`) con el mismo contenido que Hojas; la historia es la envoltura de siempre. Sin videos.
  - **Lo que escribe la IA pasa siempre por `limpiarPlantilla`** (también al leerlo de la base; limpiar dos veces da lo mismo): solo etiquetas
    de texto y SVG simple, sin eventos ni enlaces ni imágenes, CSS sin @reglas ni imágenes de afuera (solo papel y pincel nuestros), colores
    llevados al más parecido de la marca (hex, rgb, hsl y nombres, con su transparencia), letras solo las nuestras, títulos grandes con la
    perilla de tamaño, y **ningún texto propio**: lo que no es un lugar se borra (así nunca se copia el texto ni el logo de la captura).
    Foto, precio, QR, logo y pie con contacto los ponemos nosotros. Cada caja de texto se achica sola (AJUSTE) y en «uno» y portada no tapa
    el producto. Si falta un lugar obligatorio (foto, nombre, precio, QR, tienda, WhatsApp…) no se crea el diseño y se avisa.
  - **Seguridad extra:** las placas de la IA llevan `<meta name="pieza-ia">` y `respuestaHtml` les agrega una política (CSP) que solo deja correr
    el script del ajuste (por su huella sha256), sin conexiones ni recursos de afuera.
  - **Aprobar:** el editor del diseño muestra la captura **al lado de la vista** («Ver la captura al lado», de entrada mientras está oculto), la
    explicación de la IA y «Aprobar y mostrar» / «Descartar» (borra diseño y captura). Pasa sola por la prueba de desbordes.
  - **Retoques de los diseños de la IA** (~US$ 0,20, tipo `retoqueIA`): además de las perillas, la IA puede devolver la distribución entera
    cambiada («la foto más grande», «fondo crema liso»); si viene incompleta queda la de antes y se avisa. Sin perillas de fondo ni adornos.
    La distribución propuesta no viaja en la dirección de la vista (es larga): queda en memoria (`disenos/borradores.ts`) y se pide con `?pl=`.
  - Pruebas: 15 de reglas (`plantilla-ia.test.ts`, con intentos de meter scripts) y una de punta a punta (57 de 57) contra el servidor que
    imita la IA (diseño nuevo, incompleto, ajustar, retoque con distribución, aprobar, descartar, privacidad y celular).
  - **Los dos del borrador, cargados (02/12/2026, pedido de Lucas):** «Pregunta en cinta» (captura del café) y «Frase subrayada» (captura del
    postre) están en la plataforma, **visibles**, en la base de Destacados (migración 0020, sin gastar IA; si ya existe uno con ese nombre no
    se repite). Sus plantillas están en `__tests__/plantilla-ejemplo.ts` y `plantilla-frase.ts`; `disenos-cargados.test.ts` comprueba que
    pasan la limpieza sin avisos y que la migración tiene lo mismo. Pasaron la prueba de desbordes sin avisos.
- **Biblioteca de adornos (parte 2, paso 4), hecha el 02/12/2026** (Lucas aprobó las 20 recomendaciones y el borrador):
  - **Biblioteca** compartida en la pestaña «Adornos» de Diseños (`/creacion/disenos?ver=adornos`, `Biblioteca.tsx`), tabla `adornos`
    (migración 0019): 6 de la marca precargados (rama de hojas, hojitas, ramita de olivo, trazos de pincel verde y lima, mancha de acuarela;
    SVG en `public/piezas/adornos/`) y los que sube Lucas. Buscador, renombrar, ocultar (los diseños que lo usan siguen igual), «Está en» con
    enlaces y borrar solo si no lo usa la versión actual de ningún diseño **ni una versión fija de una pieza exportada** (los de la marca no se borran).
  - **Subir** (`POST /api/adornos`, de a uno por pedido; también desde la ventana «Sumar adorno» del editor): PNG, WebP o SVG hasta 5 MB; JPG se
    rechaza explicando que no tiene transparencia. Todo se pasa a **WebP con transparencia** (`src/lib/disenos/adornos.ts`): el SVG se limpia
    (`limpiarSvg`: sin scripts, eventos, entidades ni enlaces de afuera) y se dibuja a ~1600 px, se recorta el borde transparente y queda hasta
    1600 px en `MEDIA_DIR/adornos/`. Nunca se sirve un SVG subido. «Se pinta» si es de un solo color con transparencia (`esDeUnColor`).
  - **En el diseño** (`ajustes.colocados`, reglas puras en `src/lib/disenos/adornos-reglas.ts`): por tipo de placa (`LUGARES`: portada, placas de
    producto, cierre…; en Destacados «uno» y «trío»; en promos por formato), hasta 4 por placa, con una copia de lo necesario para dibujarlo (así
    las versiones quedan fijas). Cada uno: lugar (centro en fracciones, puede quedar cortado por el borde), ancho en px de 1080, giro, transparencia,
    capa **detrás** o **adelante** y color (como el destacado, un color de la marca, blanco u original). Solo en copias (los aprobados se duplican);
    cambiarlos crea versión con nota («adornos (portada, cierre)»). El retoque con IA no los mueve. **No van en videos**; en la historia van adentro
    de la placa del medio (la historia propia de Destacados no los lleva).
  - **Dibujo:** `aplicarTema(html, tema, lugar)` los suma al final (después del cambio de colores) como cajas con la imagen de fondo o pintadas con
    máscara CSS (no son `<img>`: no cuentan como fotos). El `AJUSTE` (`src/lib/piezas/html.ts`) los acomoda: los de atrás antes de lo primero con
    contenido (y lo que va en el flujo pasa a `position: relative` para quedar arriba); los de adelante con z-index 50 y los textos, logo y QR a 60.
  - **Editor del diseño** (`[id]/Adornos.tsx`): panel «Adornos · placa» arriba de las perillas, chips, «Sumar adorno» (ventana con buscador; en el
    celular, hoja desde abajo), arrastrar sobre la vista (o flechas, Shift = 5 %), tamaño, giro, transparencia, capa, color, Centrar, Copiar a las
    otras placas y Sacar. La vista se mueve en vivo (`moverEnVista`) y se recarga al soltar. En el celular la vista queda arriba de las perillas.
  - **Prueba de desbordes:** mide cada adorno por su parte visible y avisa si uno **adelante** tapa más de ¼ del producto (`adorno-tapa`).
  - Pruebas: 11 de reglas (`adornos.test.ts`) y una de punta a punta (52 de 52): subir (PNG, SVG con script, JPG rechazado), renombrar, buscar,
    ocultar, duplicar, sumar, arrastrar, perillas, copiar, subir desde la ventana, guardar versión, render, aviso de desbordes, borrar bloqueado
    por uso o por pieza exportada, y celular.
- **Diseños, parte 3: estilo «Hojas y letra grande», hecho el 02/12/2026** (el de la prueba inspirada en la grilla que pasó Lucas, con su marca):
  - **4.º estilo de carrusel** (`hojas`, `src/lib/carruseles/plantilla-hojas.ts`): fondo verde claro con ramas de hojas, títulos enormes en la
    letra angosta (Barlow Condensed) en mayúscula, foto grande con fondo blanco fundido (`mix-blend-mode: multiply`). **Sin videos** (lo pidió
    Lucas): solo carrusel e historia en imagen (`sinVideos`, `limpiarFormatosCarrusel(…, estilo)`; el armado de video lo rechaza).
  - **Placas:** portada (número grande = cantidad de productos, sale solo y se puede sacar; 3 renglones al lado, el último en naranja; botón
    «Deslizá y conocelos →»), de 1 a 6 placas de producto y cierre con QR (tienda en cartel verde con borde naranja, WhatsApp e Instagram).
    Cada placa de producto es **«uno»** (frase de 3 renglones con el del medio enorme y naranja, foto grande inclinada que cambia de lado sola,
    nombre, línea chica y precio) o **«trío»** (título de 2 renglones, 3 productos con nombre corto y precio, línea de abajo). Al crear: una
    placa por producto; con más de 6, las primeras se juntan de a tres (hasta 18 productos).
  - **Textos que salen solos:** frase grande por categoría (`fraseGrande`); en el trío, el título y los nombres salen de lo que tienen en común
    («Pasta de maní / para cada gusto», «Con coco») y la línea de abajo de la marca y medida compartidas. La frase que escribe Lucas queda en
    `productos.frase_grande` (migración 0016).
  - **Precio opcional** para todo el carrusel («Con precio / Sin precio»), lista elegible, % de descuento con «antes» tachado, granel por kilo
    o fraccionado. **Historia propia** de las placas de producto (cartel verde con la frase, nombre en cursiva, foto y precio); portada y cierre
    con las franjas de siempre.
  - **Diseño original** «Hojas y letra grande» (de entrada en su base): fondos verde claro, crema, durazno o blanco cálido (cada uno con su color
    de hojas), ramas sí/no, letra, mayúsculas (de entrada sí), colores, tamaños y textos fijos (botón de la portada, QR, historia).
  - **Dónde aparece:** Nueva pieza › «Destacados» (arranca con los de mayor stock, tope 18, solo carrusel e historia); editor de carrusel
    (4 estilos); Diseños; asesor IA: tipo «Destacados» en el calendario (Configuración) y «Armar borrador» con el título de la portada y las
    frases escritas por la IA (si la IA no está, sale igual con las automáticas); «Sugerir» de la frase grande.
  - Pruebas: 12 de reglas (`hojas.test.ts`) y una de punta a punta (45 de 45).

- **Hasta 20 productos por pieza, hecho el 03/12/2026** (pedido de Lucas; aprobó el borrador y «Facebook con las mismas placas»):
  - **Por qué 10 imágenes:** Instagram deja 20 fotos por carrusel en la app, pero **la API de Meta acepta 10** (y la revisión de Publicar
    lo controla). Con portada y cierre quedan 8 placas de producto, así que ningún carrusel pasa de 10 imágenes (ni de 10 historias).
  - **NutriOfertas** (`repartoNutri` en `src/lib/carruseles/tipos.ts`): de a uno hasta 8; con más, los primeros se juntan de a 3 (y uno de a 2
    si hace falta): 20 → 6 tríos y 2 sueltos, 19 → 5 tríos, un dúo y 2 sueltos. La lista de productos sigue siendo una sola; las placas se
    arman solas y con «Antes» / «Después» se elige quién va junto. Placa de grupo (`nutriGrupo` en `plantillas.ts`): ondas, sello, título y
    línea de lo que tienen en común (`textosGrupo` en `textos.ts`, editables por placa en `datos.grupos`), platos redondos en fila (el del
    medio más abajo), nombre sin lo que ya dice el título y precio con «antes». Los sueltos siguen alternando el plato de placa en placa.
  - **Lanzamiento:** la placa de productos se repite (`productos`, `productos-2`…), de a 6 y parejas (`repartoParejo`: 7 → 4 y 3; 20 → 5, 5, 5
    y 5), con lugares de fotos para 1 a 6. Subtítulo en la primera y «Abajo» en la última. Máximo 8 imágenes.
  - **Recetas:** la placa de ingredientes se repite (`ingredientes`, `ingredientes-2`…), de a 5 parejos, con el mismo título. En el video, una
    escena de lista por tanda. A la IA se le piden de 3 a 8 ingredientes.
  - **Destacados:** hasta 8 placas de producto (20 → 6 tríos y 2 sueltos: 10 imágenes).
  - Los adornos de las placas repetidas son los de la primera (`lugarDePlaca`). Facebook lleva las mismas imágenes que Instagram.
    Los videos no cambian: entran los productos que caben en la duración y los demás quedan afuera con aviso.
  - Pruebas: 6 de reglas (`reparto.test.ts`) y una de punta a punta con 20 productos en cada tipo, editor de la placa de grupo, exportación
    (10 placas y 10 historias) y celular.

- **Ofertas del ERP en Nueva pieza, hecho el 03/12/2026** (pedido de Lucas; aprobó todo y el borrador):
  - **ERP:** ruta nueva `GET /api/catalogo-externo/ofertas` en `crm-api` (`src/catalogo-externo/ofertas.ts`, pública y de solo lectura):
    las vigentes (activas y dentro de desde/hasta), sin combos ni de ticket, con cartel, mecánica, vigencia, días, sucursales, listas y los
    productos que alcanza uno por uno (las mismas reglas de la caja; el fraccionado con su `presentacionId`). Las de vencimiento (`porVencer`)
    suman sus registros sin procesar (fecha, sucursal, cantidad). Sin costos ni ventas. Aparte del catálogo (no le cambia el ETag), 60 s en memoria.
  - **Lectura** (`src/lib/ofertas-erp/leer.ts`): en vivo al abrir Nueva pieza y al crear la pieza (no se guardan en la base); 30 s en memoria
    para filtros y casillas. Dirección: `OFERTAS_URL` o la del catálogo + `/ofertas`. Si el ERP no responde o no tiene la ruta, la lista
    funciona igual y avisa. Reglas puras con pruebas en `src/lib/ofertas-erp/reglas.ts`.
  - **Lista:** chip «En oferta en el ERP (N)», prendido de entrada en NutriOfertas, Promo y Producto destacado (si no hay ofertas, se apaga
    solo y avisa; solo al entrar o al cambiar de tipo, nunca después de tocar un filtro). Casilla «Mostrar las de vencimiento (N)»
    (de entrada no). Solo las ofertas que corren en la lista de Configuración › Piezas. Cada tarjeta: cartel («25 % OFF», «3×2», «Precio especial»,
    «2.ª unidad 50 % OFF», «3 x $ 5.000»; el de vencimiento en rojo), una línea («sáb. y dom. · hasta 15/12 · Distribuidora» o «Vence en 12 días ·
    Fontana · hasta agotar stock») y el precio con oferta y el «antes» tachado si la mecánica da un precio. Con varias, la de precio más bajo.
    Filtros en la dirección (`oferta=1`, `venc=1`).
  - **Al crear la pieza** (las de vencimiento solo si la casilla estaba tildada):
    - NutriOfertas y Producto destacado: el % va como descuento; el precio especial como `precioFijo` del producto (campo nuevo, manda sobre
      el descuento; en el editor, «Usar descuento» lo saca); 3×2, 2.ª unidad y pack van como `oferta` del producto, en grande (desde el 05/12: ver «Oferta en grande»); vencimiento
      suma «Hasta agotar stock» a la línea; el fraccionado de la oferta queda elegido.
    - Promo: el % como «-25%»; precio especial, 3×2, 2.ª unidad y pack como fila del ERP («3 × $ 3.260», el total de la cantidad). Vigencia desde
      hoy hasta que termina la primera oferta; si son todas de vencimiento, título «HASTA AGOTAR STOCK».
  - **Solo con un medio de pago** (04/12/2026; en el ERP cualquier mecánica puede ser «solo en efectivo», campo `mediosPago`/`medios`):
    la tarjeta dice «solo efectivo» en su línea; en NutriOfertas y Producto destacado va pegado al precio (desde el 07/12: ver «Medio de pago pegado al precio»);
    en Promo va en el flyer junto al precio (desde el 07/12) y en el texto del posteo («💵 Pagando en efectivo: …», antes de la línea de la tienda).
  - La ruta del ERP está en producción desde el 04/12/2026 (crm-api PR #1). De las ~120 ofertas reales casi todas son de vencimiento
    (precio especial por sucursal): solo se ven tildando «Mostrar las de vencimiento».
  - Pruebas: 14 de reglas (`ofertas-erp/__tests__/reglas.test.ts`), las de la lista y una de punta a punta (42 de 42) con un servidor que imita al ERP.

- **Estilos principales, hecho el 04/12/2026** (pedido de Lucas: «Hojas» y «Lanzamiento» son los que más le gustan; aprobó las
  15 recomendaciones y el borrador):
  - **Forma del diseño** (`ajustes.forma`, `FORMAS` y `DEF_FORMAS` en `src/lib/disenos/reglas.ts`): una distribución distinta para la misma
    base, con sus valores de entrada (fondo, letra, adornos, textos). No es una perilla: se guarda al crear el original y `guardarVersion`
    la conserva (copias, versiones y retoques la heredan). `defDe(base, plantilla, forma)` da los valores; `formaDe(tema)` la lee.
    - `nutriofertas:hojas` → `plantilla-nutri-hojas.ts`: fondo durazno con ramas, títulos en la letra angosta en mayúscula, «NutriOferta» en
      Fraunces cursiva naranja, sello «-25 % off» / «hasta X % off», pastilla naranja grande con el «antes» tachado, sin plato ni ondas.
      Placas de grupo (2 o 3) como el trío de Hojas. Cierre de Hojas.
    - `recetas:papel` → `plantilla-recetas-papel.ts`: papel crema, acuarela y ramita panorámica de Lanzamiento, Fraunces con el último renglón
      en verde cursiva, fotos en formas orgánicas, cintas con la cantidad, pasos en manchas numeradas y cierre de Lanzamiento
      (`cierreLanzamiento` en `plantillas.ts`). Ojo: este archivo y `plantillas.ts` se importan entre sí: nada de constantes de nivel
      superior que usen lo importado (dio «Cannot access before initialization» al armar).
    - `promo:hojas` → `cssHojas` y `cabezaHojas` en `src/lib/promos/flyer.ts`: verde claro con ramas, títulos y precios en la letra angosta,
      nombres en Nunito, tarjetas blancas sin borde. Variante 1: título en dos renglones (el último naranja; `dosRenglones`) con la fecha en
      pastilla oscura y el logo a la derecha. Variante 2: cartel verde oscuro con borde naranja, logo blanco y título en un renglón, y la
      fecha en Fraunces cursiva. Pie oscuro. Cabeza más alta: `ALTO.cabeza.h1/h2` y `claveCabeza(variante, forma)` en `calculo.ts`
      (la paginación la usa). Promos del ERP: «PROMO» y «3 × $ 5.000».
    - Historias: `envolverHistoria` toma el fondo de la forma. Videos (`escenas.ts`): Recetas papel se ve como Lanzamiento; NutriOfertas y
      Promos hojas llevan ramas, sin olas ni cinta, foto fundida con el fondo, pastilla naranja y «NutriOferta» en Fraunces. Las animaciones
      no cambian. Los videos propios toman lo mismo (usan el diseño de entrada).
  - **Originales** (migración 0021): «NutriOfertas hojas», «Recetas lanzamiento», «Promo hojas 1» (de entrada) y «Promo hojas 2». Los
    originales viejos quedan **ocultos** (se pueden mostrar). Lo exportado o publicado no cambia (versión fija); los borradores viejos
    siguen con su diseño. Hojas y Lanzamiento no se tocaron, ni los diseños de IA.
  - **Orden:** `ESTILOS` (en `tipos.ts`) empieza con Hojas y Lanzamiento, con `principal` (chip «PRINCIPAL» en Nuevo carrusel y en el
    editor); en Nueva pieza › «¿Qué comunicás?», Destacados y Lanzamiento primero. Miniaturas nuevas en `public/interfaz/` (`?v=20261204`).
  - **Producto destacado** ahora es un carrusel **Hojas** con una placa «uno», con precio, portada sin número («Producto / destacado / de
    la semana») y la oferta del ERP en el producto. Sin videos (como Destacados). (Desde el 12/12 es **una sola imagen**, sin portada ni cierre.)
  - Prueba de desbordes con los 20 nombres más largos: NutriOfertas hojas 2 avisos (nombre larguísimo cerca de la foto, como Hojas),
    Recetas lanzamiento 0, flyers 24 (los grupos de 4 con nombres de más de ~40 letras, igual que los viejos, que tenían 36).
  - Pruebas: 14 de reglas (`carruseles/__tests__/estilos-principales.test.ts`) y punta a punta: Producto destacado, diseños de entrada
    de cada tipo y orden (12 de 12), y ofertas del ERP (42 de 42).
- **Link directo a la oferta, hecho el 05/12/2026** (pedido de Lucas: «la oferta crea un link directo para ir a la oferta y comprar
  online»; aprobó las 14 recomendaciones y el borrador). Tocó los tres repos:
  - **Tienda** (`saboryaroma-web`): `/tienda?ofertas=25,31` muestra solo los productos de esas ofertas (`src/lib/ofertasLink.ts`);
    si ya terminaron, «Esta oferta ya terminó. Mirá las que siguen vigentes 👇» y las vigentes. Siempre minorista. El ingreso con
    WhatsApp es un cuadro que refresca la misma página: el visitante vuelve a la oferta.
  - **ERP** (`crm-api`): `POST /api/catalogo-externo/links` crea un **link medible** de la tienda minorista (`/l/<código>`), solo con la
    clave de servicio (`X-Clave-Servicio` = `MARKETING_CLAVE_LINKS`; sin la variable, 401 siempre). Si ya hay uno activo con el mismo
    nombre y destino, devuelve ese (reintentar no repite). Contrato en `docs/contrato-marketing-links.md` del ERP.
  - **Plataforma:** columna `enlace` (jsonb) en `carruseles` y `promos` (migración 0022): destino (la oferta / toda la tienda / un
    producto), ofertas, ruta, código medible y para qué ruta se creó, y el error si no se pudo. Reglas puras en `src/lib/enlaces/reglas.ts`
    (con pruebas); base y ERP en `src/lib/enlaces/piezas.ts` y `erp.ts` (`ERP_CLAVE_LINKS`, `LINKS_URL`; 8 s de espera).
  - **Cuándo:** las piezas de Nueva pieza armadas con ofertas del ERP (NutriOfertas, Producto destacado, Destacados y Promo) nacen con el
    link a sus ofertas (hasta 8). Las demás, sin link propio (como siempre). Antes de exportar, armar videos o publicar, si falta el
    medible se pide de nuevo (`asegurarEnlace`). Sin clave o con el ERP caído va el **link directo largo** y el editor avisa.
  - **Dónde sale:** el contacto de la pieza lleva `enlace` (`conEnlace`): el **QR** del cierre lleva al link; al lado del QR, el link
    (`bloqueEnlace`, la tienda grande sigue); en Lanzamiento y Recetas el botón dice «Ir a la oferta» / «Ver el producto»; historias
    «La oferta en …» abajo; flyer en el pie (diseño 1 en dos renglones); cierre de los videos; texto del posteo «👉 Comprala/Compralas
    acá: https://…» antes de la tienda. Si Lucas escribió el texto, al cambiar el link se cambia solo el link adentro (`reemplazarEnlace`).
    Los diseños de IA conservan la tienda.
  - **Editor** (carrusel y promo): cuadro «Link de la pieza» (`creacion/enlace/CuadroEnlace.tsx`) con a dónde lleva, Copiar link, Abrir,
    las ofertas (y si alguna ya no está vigente), «Link medible del ERP» o el aviso con «Reintentar».
  - **Pautas de Tráfico:** el botón «Comprar» lleva a la página de la oferta (la ruta directa, con sus utm), no al medible.
  - Pruebas: 9 de reglas (`enlaces/__tests__/enlaces.test.ts`), una de punta a punta (33 de 33) con un ERP de prueba, y en el ERP y la tienda las suyas.
- **Oferta en grande y sacar portada y cierre, hecho el 05/12/2026** (pedido de Lucas: «el precio de la oferta me pone chiquitito y el de
  lista grande»; aprobó las recomendaciones y el borrador):
  - **Mecánica de la oferta** (`src/lib/carruseles/mecanica.ts`, puro y con pruebas): campo `oferta` del producto (NutriOfertas y Hojas)
    con pack, N×M o 2.ª unidad (`mecanicaDe` en `ofertas-erp/reglas.ts` la saca de la oferta del ERP). `precioMecanica` da lo grande y lo chico:
    pack «6 x $ 12.000» en la pastilla, «antes $ 15.750» tachado (6 × lista) y «$ 2.000 c/u» abajo, sello «6 x / $ 12.000»; 3×2 «3x2» y abajo
    «Llevá 3, pagá 2 · $ X c/u»; 2.ª unidad «2.ª al 50 %» y abajo «$ lista c/u · la 2.ª a $ Y». `PrecioPieza` suma `detalle` y `sello`;
    lo usan NutriOfertas (ondas y hojas, también la placa de grupo si todos tienen la misma), Hojas, los diseños de IA y los videos.
  - **Piezas viejas:** al leerlas, `mecanicaDeLinea` saca «6 por $ 12.000», «Llevá 3, pagá 2» o «2.ª unidad al 50 %» de la línea chica y lo pasa
    a `oferta` (no hay que rehacerlas). En el editor: «ERP Oferta: 6 x $ 12.000 · $ 2.000 c/u» con «Quitar la oferta».
  - **Portada y cierre opcionales** (`datos.extremos`, de entrada los dos; en los 4 estilos): casillas «Portada» y «Cierre (tienda y QR)» en el
    editor del carrusel. Lo sacado no se exporta ni se publica (`placasDe`); nunca queda sin placas. **Sin cierre**, el pie de cada placa lleva
    el link de la oferta en lugar de la tienda (si la pieza tiene link). Los videos siguen con su apertura y su cierre.
  - **Publicar:** abajo de la vista grande, «Sacar esta» / «Sumar esta» y «Solo esta»; miniaturas más grandes; con una sola imagen en el feed
    avisa que sale como foto suelta, no como carrusel.
  - Pruebas: 6 de reglas (`carruseles/__tests__/oferta-grande.test.ts`) y una de punta a punta (17 de 17).
- **Medio de pago pegado al precio, hecho el 07/12/2026** (pedido de Lucas: «la forma de pago tiene que ir cerca de la oferta, no separado»;
  aprobó las recomendaciones y el borrador):
  - **Carruseles:** campo `pago` del producto (NutriOfertas y Hojas; `limpiarPago`, `pagoDeLinea` y `renglonDetalle` en `mecanica.ts`).
    Va en el renglón de abajo de la pastilla, en mayúscula, junto a lo que sale cada uno: «$ 2.000 c/u · PAGANDO EN EFECTIVO».
    `PrecioPieza` suma `pago` (lo pone `precioNutri`). Vale para NutriOfertas (ondas, hojas y grupo), Hojas (uno, trío e historia propia;
    en «uno» nombre y precio suben 50 px y en la historia el precio sube 60 y la foto se achica, así no tocan el logo) y los diseños de IA.
    `nutriDesdeOferta` lo devuelve aparte (`textoMedios`) y la línea chica queda con la automática (o «Hasta agotar stock»). Las piezas viejas
    se arreglan solas al leerlas (`conMecanica`); quitado (null) no vuelve. Editor: campo «Medio de pago» con «Quitar». **Los videos no lo
    muestran** (Lucas no lo pidió).
  - **Promos:** columna `promo_filas.pago` (migración 0023), cargada desde la oferta del ERP al crear desde Nueva pieza y editable por fila.
    En el flyer va con la unidad, abajo del precio («c/u · en efectivo», `pagoCorto`/`renglonUnidad` en `flyer.ts`); si todas las filas
    tienen el mismo (`pagoComun`), una sola vez al lado de la fecha («DEL 05/12 AL 09/12 · PAGANDO EN EFECTIVO»). El posteo lo sigue aclarando.
- **Borrar desde las listas de Carruseles y Promos, hecho el 07/12/2026** (pedido de Lucas): casilla por fila, «Borrar» al lado de «Duplicar»
  y la barra de abajo («Elegir los N», «Ninguno», «Borrar los N»), con las mismas reglas y confirmación que Mis piezas (`accionBorrarPiezas`).
  Componente `creacion/BorrarEnLista.tsx` (con `femenino` para «las promos»); `idsPublicados` en `lib/creacion/borrar.ts` para avisar que lo
  publicado queda en Instagram y Facebook.
- **Elegir todas, hecho el 16/12/2026** (pedido de Lucas): en Mis piezas, casilla «Elegir todas (N)» arriba de las tarjetas, siempre
  visible; elige solo las que se ven (con la pestaña, la búsqueda y el estado puestos) y queda a medias si hay algunas. En Carruseles y Promos,
  la misma casilla en la cabecera de la tabla. Componente `components/CasillaTodas.tsx` (y `CasillaBorrarTodas` en `BorrarEnLista.tsx`).
- **Formatos de entrada sin video (09/12/2026, pedido de Lucas):** Nueva pieza, Carruseles › Nuevo, el asesor y las promos arrancan con
  Carrusel + Historia (promos: Historia + Feed), sin Reel. Valor de entrada en `configuracion-tipos.ts` y la migración 0024 pasó el ajuste
  guardado una sola vez; se cambia en Configuración › Creación.
- Pruebas de las dos: 8 de reglas en `oferta-grande.test.ts` y una de punta a punta (31 de 31): borrar uno, varios con uno publicado y uno
  programado (frenado con su motivo), promos, el campo en los dos editores, el flyer con filas iguales y distintas, y celular.
- **Diseño «Ahorrá y festejá», hecho el 10/12/2026 (borrado el 15/12/2026: ver más abajo)** (pedido de Lucas con un flyer de referencia de otra cadena: se tomó la idea,
  nunca su marca; aprobó el borrador «inversa»). Forma `fiesta` (`FORMAS` en `src/lib/disenos/reglas.ts`) en **Promos y NutriOfertas**:
  - **Dibujo** (`src/lib/piezas/fiesta.ts`, puro, compartido): fondo verde oscuro (degradé `#137a52` → `#0b3b2e`) con ramas de hojas en las
    esquinas y ramitas de olivo al lado del título; **título de dos renglones** partido por «/» (`renglonesFiesta`): el primero en Fraunces
    cursiva crema con borde oscuro, el segundo en Nunito 1000 mayúscula con borde naranja (de entrada «Ahorrá / y festejá», `TITULO_FIESTA`).
    Panel crema (`#FBF5E6`, grupo de fondo `panel`) con «Tu precio en *Sabor y Aroma*», casilleros en **zigzag** (`lugaresFiesta`: foto a la
    izquierda, el de la derecha más abajo; uno suelto al medio; uno solo más grande): nombre en Barlow 800 mayúscula, precio en Nunito 1000
    con «$» arriba y «c/u» / «el kg», «Precio regular» y el de lista tachado con una raya naranja (solo con descuento), «Llevando N o más»
    (`notaOferta`) y el medio de pago. Abajo «Hasta agotar stock» (con la vigencia en Promos), la tienda en pastilla y WhatsApp · Instagram.
    Sin tarjeta de logo ni precio por kilo. Textos fijos editables: subtítulo, «Precio regular», «Hasta agotar stock».
  - **Promos** (`flyerFiesta` en `flyer.ts`, `planFiesta` en `promos/datos.ts`): historia con hasta 6 casilleros, feed con 4 (parejos, con
    «1/2»), «uno por producto» con la misma cabeza y el producto grande. En los grupos va un casillero por producto; las variantes, uno con «desde».
  - **NutriOfertas** (`plantilla-nutri-fiesta.ts`): **sin portada**; placas de hasta 4 productos parejas (`repartoNutriDe`, `POR_PLACA_FIESTA`),
    cada una con la cabeza, y cierre con QR (se puede sacar). El título va en `portada.titulo` (`datosParaForma` pasa «Nutri / Ofertas» a
    «Ahorrá / y festejá» si no se cambió). La historia es la misma placa en 1080×1920 (sin la envoltura). Editor: «Título de arriba» en cada placa.
  - **Sin videos** (`FORMAS_SIN_VIDEO`, `formaSinVideo`): el editor del diseño no muestra «Video», el render de video da 404, `sinVideos(estilo, forma)`
    y `limpiarFormatosCarrusel(…, forma)` sacan Reel e historias/videos de feed, las promos se quedan sin formatos de video y armar un video lo
    rechaza. En Nueva pieza, los tipos cuyo diseño de entrada no lleva videos no ofrecen Reel (`sinVideo` del asistente). Al cambiar de diseño en
    los editores, se sacan los videos y el título cambia solo entre el de entrada de cada uno (`inicioPromo` en `promos/editor.ts`).
  - **Originales** (migración 0025): «Ahorrá y festejá» en NutriOfertas y en Promos, **de entrada** en las dos. Las promos nuevas **ya no alternan**
    (`disenos_alternar.promo` en falso): salen siempre con el de entrada; se vuelve a prender en Diseños.
  - La forma viaja con el diseño (`DisenoLista.forma`, `disenoParaNueva`, `formaElegida` en `ElegirDiseno`); `placasDe(estilo, datos, forma)`.
  - Pruebas: 10 de reglas (`piezas/__tests__/fiesta.test.ts`) y una de punta a punta (29 de 29): diseños sin video, prueba de desbordes sin avisos
    (también con los 20 nombres más largos), NutriOfertas y Promo desde Nueva pieza, título editable, cambio de diseño y celular.
- **Una sola imagen, hecho el 12/12/2026** (pedido de Lucas: «publicar un producto con su oferta, sin carrusel»; aprobó el borrador):
  - **Qué es:** un carrusel con `datos.una.activa` (NutriOfertas, Hojas y Lanzamiento; Recetas y Promos no). `placasDe` da una sola placa
    (`clave: 'una'`), sin portada ni cierre, y `soloUno` deja un producto (también al leer). Reglas en `tipos.ts` (`esUna`, `cambiarUna`,
    `productoUna`, `productosParaUna`) y `una.ts` (título automático, `conOferta`, `muestraPrecio`), con pruebas (`__tests__/una.test.ts`).
  - **Dibujo** (`plantilla-una.ts`, `htmlUna`): feed 1080×1350 e historia **propia** 1080×1920 (sin la envoltura). Hojas (frase de 3 renglones),
    NutriOfertas hojas («NutriOferta / de la semana», sello y pastilla), «Ahorrá y festejá» (`htmlFiesta` con `grande` y el sello naranja)
    y Lanzamiento (papel, foto en forma orgánica, etiqueta «Nuevo»). **Sin QR:** la tienda (o el link de la oferta) en pastilla grande y
    abajo WhatsApp · Instagram. La foto se achica sola según lo que ocupan nombre, línea y precio (`altoBloque`, `lugarFoto`): nunca los tapa.
    En el feed de «Ahorrá y festejá», cada renglón de más bajo el precio (c/u, medio de pago) achica la foto 45 px. Sin adornos de la biblioteca (desde el 16/12/2026 sí: ver «Editor a mano»).
  - **Nueva pieza:** «¿Cuántas imágenes? Carrusel / Una sola imagen» en NutriOfertas, Destacados, Lanzamiento y Fecha especial. Con 1 producto se
    prende sola (si se suma otro, vuelve a carrusel); elegida a mano, tope 1 y tocar otro lo reemplaza. **Producto destacado** es siempre una
    imagen (Hojas con precio). El nombre de la pieza lleva «· imagen dd/mm». Formatos: «Foto de feed» e Historia, **sin videos**.
  - **Lanzamiento:** el producto va aparte (`una.producto`, al volver a carrusel sigue todo) y «Con precio» es opcional, apagado de entrada.
  - **Título:** automático y editable (`una.titulo`). Hojas: la frase de la placa, «La / oferta / de la semana» con oferta, o la frase de la
    categoría; NutriOfertas: el del diseño; Lanzamiento: «¡Llegó a / la tienda!» o «¡Llegó / en oferta!» (o el de la portada si se cambió).
  - **Editor:** «Cuántas imágenes» solo mientras no se exportó (el servidor también lo frena; para cambiarla hay que duplicar). Con varios productos
    pregunta cuál queda. Panel «Imagen»: título (con «Sugerir»), producto, nombre, línea chica y precio u oferta.
  - **Posteo:** corto y automático (`textoPosteoUna`): título y producto, precio u oferta, medio de pago, link o tienda, WhatsApp y hashtags.
  - **Publicar:** sale como foto suelta en el feed más su historia. **Mis piezas:** pestaña «Una imagen» (no aparecen en Carruseles).
  - Pruebas: 11 de reglas y una de punta a punta (39 de 39): asistente, Producto destacado, Lanzamiento con precio, pasar un carrusel de 3 a una
    imagen, título propio, desbordes, exportar (feed 1080×1350 e historia 1080×1920), Publicar, Mis piezas y celular.

- **Catálogo de marca, hecho el 15/12/2026** (pedido de Lucas: «Somos distribuidores de CACHAFAZ, con todos los productos de esa marca
  bien acomodados, sin precio, solo con los nombres»; aprobó las respuestas y el borrador 2, sin fondo blanco detrás de los productos):
  - **Estilo nuevo** `catalogo` (carrusel o una imagen, sin videos; también base de Diseños: «Catálogo de marca», migración 0026, de entrada).
    Reglas puras en `src/lib/carruseles/catalogo.ts` (con pruebas): por categoría (las de más productos primero, «Otros» al final), placas
    parejas de 1 a 6 (1–3 en fila, 4 en 2×2, 5–6 en 3×2; 7 → 4 y 3), título por categoría y «(sigue)», hasta 8 placas de productos; si no
    entran, las categorías chicas se juntan en «Y mucho más» (la más grande nunca), y lo que igual no entra queda afuera (`entranEnCatalogo`).
    Hasta 6 productos sale **una sola imagen** (se cambia a mano). Tope 48 productos: los de más stock.
  - **Dibujo** (`plantilla-catalogo.ts`): papel crema, letra angosta, fotos fundidas con el papel (multiply) con sombra de piso, nombre sin la
    marca y la medida abajo. Portada con dos modelos («Somos distribuidores de» / «Encontrá toda la línea»), frase y título editables
    (`{marca}` pone el nombre), el logo, cantidad y categorías. Cierre con dos tarjetas iguales: «Comprá online» (QR y link a la tienda con
    solo esa marca, sin mínimo) y «Mayoristas, consultá precios por WhatsApp»; abajo «Somos distribuidores de [logo] · @saboryaroma__».
    Historias propias en 1080×1920.
  - **Logo de la marca:** el propio (se sube desde el paso de la marca en Nueva pieza, `POST /api/marcas/N/logo`, PNG/SVG/WebP hasta 5 MB,
    se guarda en PNG recortado, columna `marcas.logo_propio`, la sincronización no lo pisa) o el del ERP **recortado** la primera vez
    (`src/lib/catalogo/logos.ts`, `MEDIA_DIR/recortes/`: varios vienen chicos en un lienzo grande). Sin logo, el nombre en letra grande.
  - **Dónde:** Nueva pieza › «Catálogo de marca» (paso «¿Qué marca?» con buscador, logo o iniciales y cuántos productos con foto; al elegirla
    se tildan sus productos y avisa cuántos quedaron afuera) y botón «Armar catálogo» en el Catálogo al filtrar por marca
    (`/creacion?tipo=catalogo&marca=N&armar=1`). Solo entran los de la marca más repetida entre los elegidos.
  - **Link:** destino nuevo `marca` (`/tienda?marca=N`, medible del ERP como los demás). La tienda y el ERP ya lo aceptaban: no se tocaron.
  - **Editor:** sin selector de estilo (no se pasa a otro ni al revés, también en el servidor); paneles de portada (modelo, frase, título,
    nombre de la marca, categorías sí/no), de cada placa (título de la categoría, nombres, sacar y sumar productos) y del cierre. Avisa si
    hay productos que no entran. Mis piezas tiene la pestaña «Catálogos». Posteo automático con una categoría por renglón y los mayoristas.
  - Pruebas: 9 de reglas (`catalogo.test.ts`), la del link a la marca y una de punta a punta (19 de 19): desde el Catálogo, Cachafaz en
    carrusel, editar, exportar, Publicar, La Serenísima (87 productos, sin logo, subir logo), Lilen en una imagen, Mis piezas y celular.

- **Cambiar de estilo sin perder el precio, arreglado el 15/12/2026** (Lucas: «al cambiar diseños y estilos me elimina los precios
  de ofertas»): cambiar de **diseño** nunca tocó los datos; el problema era cambiar de **estilo** en el editor del carrusel, que armaba
  todo de nuevo y solo guardaba los productos. Ahora cada producto lleva al estilo nuevo su oferta, medio de pago, precio especial,
  descuento, fraccionado, nombre y línea chica (`detallesDe` / `conDetalles` / `muestraPrecios` / `tieneOfertas` en `tipos.ts`, con
  pruebas en `cambiar-estilo.test.ts`). Si venía con precio, «Con precio» se prende solo en Hojas y en la imagen de Lanzamiento.
  El editor guarda en memoria lo de todos los estilos por los que pasó: pasar a Recetas (sin precios) avisa antes, y si se vuelve a
  otro estilo sin salir del editor, la oferta vuelve. Los títulos sí vuelven a los del estilo nuevo.
- **Letra de la marca, hecha el 15/12/2026** (pedido de Lucas con una captura; aprobó el borrador): en **las piezas** (no en la
  interfaz, que sigue como el ERP) los títulos y precios van en **Anton** y los textos en **Roboto Condensed** (regular y negrita);
  la **cursiva Fraunces** queda solo en los detalles («NutriOferta», «de la semana», «tienda online!», «Sabor y Aroma»). Las dos son
  de Google Fonts con licencia OFL (sirven para el servidor y piezas comerciales), en `public/fuentes/` con su licencia; **reemplazan
  a Utendo y Bluestars**, que ya no se esperan.
  - **Cómo:** las plantillas siguen escribiendo Nunito, Fraunces y Barlow, y `cambiarLetras` (en `aplicarTema`, `disenos/reglas.ts`)
    cambia de qué archivo sale cada una: Nunito → Roboto Condensed; Barlow y Fraunces derecha → la letra de títulos; la cursiva Fraunces
    queda. Los precios grandes (`.precio b`, `.pastilla b`) van con la de títulos. Anton va al **84 %** (`size-adjust`): es más alta
    que las otras (mayúscula 0,86 em contra 0,70) y así entra en las cajas para las que se armaron las plantillas, y un título con una
    parte en cursiva no se achica de más. Los renglones recortados (`.una`) dejan ver la tilde de arriba («DÍA»).
  - **Perilla:** «Letra de títulos» suma Anton (primera; las otras quedan para probar en una copia). Su cursiva es la de Fraunces.
    La letra de los textos no es perilla: ajuste `letraTextos` (`roboto`; las versiones guardadas sin el campo son `nunito`).
  - **Diseños:** la migración 0027 le suma a cada diseño (originales, copias y los de IA) una versión con Anton y Roboto Condensed.
    Lo exportado o publicado queda en su versión (con la letra de antes); los borradores y las piezas nuevas toman la nueva.
    Los diseños nuevos (duplicar, captura, IA) salen con la letra de la marca (`ajustesIniciales`).
  - Pruebas: la de reglas (`reglas.test.ts`) y la prueba de desbordes de todos los diseños con la letra nueva.
- **La cursiva solo en los detalles chicos (15/12/2026, pedido de Lucas: «la cursiva es para detalles mínimos, no como título
  principal»):** con la letra de la marca, `cambiarLetras` agrega `<meta name="cursiva-max" content="64">` (`CURSIVA_MAX`) y el `AJUSTE`
  (`src/lib/piezas/html.ts`), antes de acomodar los textos, pasa a derecha todo lo que va en cursiva y mide más de 64 px; la Fraunces
  derecha sale de la letra de títulos (Anton), así el texto queda en Anton **con su color** («tienda online!», «saludable», «San Lucas»,
  los títulos de los diseños de IA, el nombre de la historia de Hojas). Quedan en cursiva «NutriOferta» (52 px), «de la semana» (60),
  fechas, «Para 1 bowl» y demás detalles, y lo marcado con `data-cursiva` aunque sea grande («Somos distribuidores de» del catálogo, que
  Lucas pidió dejar). Vale para todos los diseños, también los de IA; lo exportado queda como estaba. Prueba de desbordes sin cambios.
- **«Ahorrá y festejá» borrado del todo, el 15/12/2026** (Lucas: «esto es horrible, eliminalo»), en NutriOfertas y Promos: se borró
  el código (`piezas/fiesta.ts`, `plantilla-nutri-fiesta.ts`, el flyer y la imagen sola de ese diseño) y la migración 0028 borra sus
  diseños, pasa sus piezas a «NutriOfertas hojas» y «Promo hojas 1» (que vuelven a ser los de entrada) y cambia el título
  «Ahorrá / y festejá» por el de siempre. Lo publicado sigue en Instagram y Facebook. Queda el mecanismo de formas sin videos
  (`FORMAS_SIN_VIDEO`, hoy vacío). Las promos nuevas siguen sin alternar (salen con el de entrada).
- **Editor a mano de los diseños, hecho el 16/12/2026** (pedido de Lucas: «mover textos, modificar títulos, eliminar o agregar
  elementos»; aprobó las respuestas y el borrador):
  - **Dónde:** pestaña «Editar a mano» en Creación › Diseños › el diseño (al lado de «Perillas»). Vale para todas las piezas que usan
    ese diseño, en todos los estilos: Hojas, Lanzamiento, NutriOfertas (ondas y hojas), Recetas (y papel), Catálogo, flyer de Promos,
    diseños de la IA y la imagen sola (lugar nuevo `una` en `LUGARES`: ahora también lleva adornos de la biblioteca). Solo computadora.
    Se edita **por tipo de placa** (portada, placas de producto, cierre…), sobre la plantilla: producto, precio, oferta, link y contacto
    siguen saliendo del catálogo. Los originales se duplican primero, como siempre.
  - **Modelo** (`ajustes.libre`, reglas puras en `src/lib/disenos/libre-reglas.ts`, con pruebas en `__tests__/libre.test.ts`):
    por lugar, `cambios` de cada parte (correr, tamaño, giro, transparencia, ocultar, bloquear, capa, color —los de la marca primero y
    «Otro» libre—, letra —las de la marca primero y las demás instaladas—, mayúsculas y alineación), `copias` (duplicar una parte, hasta 6)
    y `sumados` (hasta 12: texto con `{tienda}`, `{whatsapp}`, `{instagram}` y `{link}`, slogan de Configuración, formas —cinta, círculo,
    sello dentado, recuadro, flecha, subrayado—, sellos armados, foto subida o de un producto fijo del catálogo, logo y QR). Todo pasa por
    `limpiarLibre` (límites, letra mínima 18 px, QR mínimo 170 px, el logo no se gira ni se pinta, fotos solo nuestras).
  - **Partes de la plantilla:** cada plantilla marca sus partes con `el('clave')` → `data-el` (los diseños de la IA las marca solo
    `marcarLugaresIA` por sus `{{lugares}}`). Al sumar partes nuevas a una plantilla, marcarlas con `el()`.
  - **Dibujo:** `aplicarTema(html, tema, lugar, { contexto, historiaPropia, espejo })` pone al final el CSS (`#libre-css`, con
    `translate`/`scale`/`rotate` sueltos e `!important`), los datos del ajuste (`#libre-datos`: copias, alineación y lo que se mueve,
    que pasa a `inline-block`) y los sumados (`#libre-sumados`). Placas espejadas (`data-espejo`): lo corrido a los costados va al revés.
    La historia copia la placa del feed (en las historias propias lo corrido para abajo va en proporción 1920/1350); el flyer de historia
    es su propio lugar. Los videos no lo llevan. Lo exportado o publicado queda en su versión, como siempre.
  - **Textos de entrada** (`ajustes.entradas`, `src/lib/disenos/entradas.ts` y `carruseles/entradas.ts`): el diseño cambia con qué título
    arranca (por ejemplo, el del cierre); si la pieza todavía tiene el de siempre sale el del diseño, si Lucas escribió otro queda el suyo.
  - **Pantalla** (`[id]/AMano.tsx`): tocar para elegir (Shift varias, Alt la de afuera; lo que ocupa casi toda la placa, como las ramas,
    se elige último), arrastrar con imán y guías (Alt lo apaga, Shift fija el eje), manijas de tamaño y de giro, flechas (Shift = 10 px),
    Supr, Ctrl+D, deshacer y rehacer (Ctrl+Z / Ctrl+Shift+Z), alinear con la placa o entre ellas, repartir, capas (al frente, subir,
    bajar, al fondo, ocultar, bloquear) y «como venía» por parte o toda la placa. La vista sin guardar viaja como borrador en memoria
    (`?lb=`, `guardarBorradorLibre`). Guardar crea versión con nota («edición a mano: Portada (movió 1, ocultó 2, sumó texto)») y pasa
    por la prueba de desbordes (si se oculta la tienda o el WhatsApp de todas las placas, avisa).
  - **Fotos sumadas:** `POST /api/disenos/fotos` (JPG, PNG o WebP hasta 10 MB; HEIC se rechaza) → WebP en `MEDIA_DIR/disenos/fotos/`;
    o la foto de un producto (`accionFotoProducto`). La prueba de desbordes no las cuenta como foto del producto.
    **Limpieza** (cada hora, `limpiarFotosLibre`): se borran las subidas que no usa ninguna versión de ningún diseño (aunque sea vieja:
    lo exportado no pierde su foto) a los 7 días (`fotosParaBorrar`, con prueba). Volver a subir la misma reinicia el plazo.
- **Buscar cualidades, hecho el 22/12/2026** (pedido de Lucas: «buscar info del producto para destacar cualidades y que yo elija
  cuál va al diseño»; aprobó las respuestas y el borrador; probado con CARILO):
  - **Dónde:** cuadro «Cualidades» en el editor del carrusel (todos los estilos menos Recetas) y en el de la promo, con «Buscar cualidades de
    N productos» (≈ US$ 0,03 por producto; desde el 24/12/2026 se busca **por marca**: ver «Cualidades de la marca»). Lo elegido se guarda **en el producto** (`productos.pastillas`, hasta 3, y `productos.uso_piezas`):
    sirve para todas las piezas donde aparezca. Lo encontrado queda en `productos.cualidades` (jsonb) y las fuentes de la marca en
    `marcas.fuentes` (migración 0029).
  - **Qué busca:** «Sellos y beneficios» (Sin TACC, Sin azúcar agregada, Fuente de fibra…) y «Usos y momentos» («Ideal para el desayuno y la
    merienda»). La IA es **Haiku fija** (la más barata, esfuerzo bajo, sin respaldo: Haiku no lo acepta) con la búsqueda de internet de
    Anthropic (`web_search`, llamada directa, ubicación Formosa; US$ 0,01 por búsqueda, sumado al gasto en `ia_consumos` con los tipos
    `cualidades` y `fuentesMarca`) y la **foto del envase** (la propia o la del ERP), que cuenta como fuente oficial. Va por la cola `ia-disenos`
    (de a uno, hasta 30 por pedido); la pantalla mira cada 2 s y lo que queda colgado más de 10 min pasa a error.
  - **Fuentes de la marca:** la primera vez se buscan solas la web, el Instagram, el Facebook y el nombre que dice el envase (CARILO → Molinos del
    Bosque). Lucas las confirma o las corrige en el cuadro; confirmadas, lo que sale de ahí dice «de la web oficial» / «de las redes oficiales».
  - **Reglas** (`src/lib/cualidades/reglas.ts`, puras y con pruebas): solo cuentan las fuentes que **vinieron de la búsqueda** (resultados y citas,
    nunca una dirección que la IA escribió: `investigarConClaude` en `src/lib/ia/claude.ts`); «del envase» solo si se mandó foto; lo que no tiene
    fuente se descarta; **las promesas de salud se descartan** (colesterol, cura, previene, defensas, digestión… más las palabras prohibidas de
    Configuración) y se avisa cuántas; sinónimos juntos (Sin T.A.C.C. = libre de gluten = apto celíacos). También suma las del ERP (nombre y
    etiquetas: Integral, Light, Sin sal…). Cada una dice de dónde salió: escrita por vos, del envase, de la web oficial, del ERP, «en N sitios» o
    «1 solo sitio: revisá el envase», con sus enlaces. Se pueden escribir a mano (pasan por las mismas reglas).
  - **En las piezas** (`src/lib/piezas/pastillas.ts`): pastillas chicas verde oscuro en mayúscula. Hojas uno (encima del nombre), trío (la
    primera de cada uno) e historias; NutriOfertas ondas y hojas (y la primera en las placas de grupo); la imagen sola (encima del nombre, la foto
    se achica sola); Lanzamiento (la primera, abajo de la forma de la foto); Catálogo (la primera, abajo de la medida); flyer de Promos (la
    primera en las filas de producto y variantes; hasta 3 en «uno por producto»; los grupos no llevan). El **uso** reemplaza la línea chica
    (`lineaPieza` en `textos.ts`) y **no va en el texto del posteo**. Los videos no los llevan. Con las pastillas, la prueba de desbordes da
    todo bien en todas las piezas de prueba.
  - Pruebas: 10 de reglas (`cualidades/__tests__/cualidades.test.ts`) y una de punta a punta (57 de 57) contra un servidor que imita la API
    (búsqueda pausada que sigue sola, fuente inventada, promesa de salud, sinónimos, confirmar fuentes, elegir, a mano, falla y reintento, gasto,
    todas las plantillas, la promo y celular). **La búsqueda real con Haiku se prueba en producción** (acá no hay clave).
- **Reintento del navegador, hecho el 22/12/2026** (Lucas: la publicación «Catálogo Carilo · imagen» falló con «browserType.launch: Target
  page, context or browser has been closed»; causa: Dokploy reinició la plataforma al instalar una versión nueva justo mientras armaba las
  imágenes, y a Meta no había llegado nada). Aprobó «Programalo así»:
  - **Si Chromium se cae** (reinicio o falta de memoria) en medio de una exportación (exportar, publicar o armar videos), se vuelve a abrir y se
    reintenta la pieza hasta 2 veces, a los 30 s (`REINTENTOS_NAVEGADOR`, `ESPERA_REINTENTO_MS` en `src/lib/render/reintento.ts`, puro y con
    pruebas). Lo demás (placa que no carga, 500) no se reintenta. Si falla igual, el error en castellano («Se cerró el navegador que arma las
    imágenes (el servidor se reinició o se quedó sin memoria), también en los 2 reintentos»); el aviso de la publicación sale solo entonces.
  - **Al apagarse** (SIGTERM/SIGINT, `src/lib/apagado.ts`): lo que se estaba armando vuelve a «en cola» (`dejarParaElServidorNuevo`), la
    publicación no empieza ni sigue con el destino siguiente y no se revisan vencidas. Al arrancar, `recuperarExportaciones` retoma las de los
    últimos 15 min que se empezaron menos de 3 veces (columna `exportaciones.intentos`, migración 0030; así una pieza que tumba el servidor no lo
    hace reiniciar sin fin) y marca las demás «Se interrumpió porque se reinició el servidor». Una publicación que quedó «publicando» sin nada
    mandado a Meta sigue enseguida (`recuperarAlArrancar`), sin esperar los 5 min de un reintento. Nunca sale dos veces.
  - **Nada queda trabado** (`src/lib/render/navegador.ts`): abrir Chromium tiene 60 s de límite (antes 3 min); abrir contexto o página y cerrar
    (que en Playwright no tienen límite) cortan a los 20 s (`aTiempo`, `nuevaPagina`, `cerrarContexto`); si el navegador se cae en medio, el turno
    se corta enseguida. Un Chromium trabado se mata por su número de proceso (lo anota el guion de `nice`, `pidDeChromium`, comprobando que sea un
    Chromium) y el próximo render abre otro; un navegador viejo que termina de cerrarse no hace olvidar al nuevo; uno muerto no se reusa. Esperar
    fuentes y fotos tiene tope de 20 s. En los videos, si se corta, ffmpeg se mata (antes quedaba esperando cuadros para siempre).
  - Arreglado de paso: el avance de las exportaciones y de Mis videos no se guardaba (Drizzle no manda el pedido con `void` solo): la barra quedaba
    en 5 % hasta el final. Ahora `avanzar()` con `.catch`, y solo mientras corre.
  - Pruebas: 4 de reglas (`render/__tests__/reintento.test.ts`) y una de punta a punta (26 de 26, dos veces seguidas) contra un Meta de prueba:
    publicar «Ahora» y apagar el servidor con SIGTERM mientras arma (retoma sola y publica los 12 destinos una sola vez), matar Chromium en medio
    (reintenta y termina), matarlo siempre (error en castellano a los ~62 s) y el arranque con exportaciones viejas o con 3 intentos. Un reel real
    se arma bien y, matando Chromium en medio, se reintenta sin dejar ffmpeg colgado.
- **Cabecera del catálogo de marca y logos del ERP, hecho el 22/12/2026** (Lucas, con el catálogo de Cuarto Creciente: «eliminame la
  palabra catálogo, que quede la categoría y el logo un poco más grande»; aprobó las respuestas y el borrador):
  - **Placas de productos** (`productos()` en `plantilla-catalogo.ts`, feed e historia): sin la línea «Catálogo {marca}» (se sacó el texto
    fijo `catalogo` del diseño), la categoría grande arriba con el subrayado y «2/10» al lado, el logo en un lugar de **300 × 200** pegado
    arriba a la derecha (`logoMarca(…, { arribaDerecha })`) y la grilla de productos empieza más arriba (270 en el feed, 440 en la historia).
    La portada, el cierre y la imagen sola no cambiaron de lugar.
  - **Logos del ERP** (`src/lib/catalogo/logos.ts`, regla pura `cajaDelLogo` en `logos-reglas.ts` con pruebas): además del borde vacío, se
    saca el **recuadro finito** con blanco adentro (Cuarto Creciente) y el **blanco alrededor** (Natuzen y otros; en las placas el logo va con
    `multiply`, así que el blanco no se veía igual). Un logo blanco sobre transparente o que ya llega al borde queda como viene. Si queda
    chico se **agranda** con buen filtro hasta 600 px del lado largo (la placa no agranda imágenes: un logo de 182 px quedaba chico en su
    lugar). Los recortes llevan `-r2` en el nombre, así se rehacen solos. De los 76 logos del ERP cambian 40 (revisados uno por uno).
    El logo propio que sube Lucas no se toca.
  - Prueba de desbordes sin avisos en tres catálogos (Cuarto Creciente, Natuzen y Vitaminway sin logo, 52 placas).
- **Cualidades de la marca, hecho el 24/12/2026** (pedido de Lucas: «las cualidades las comparten todos los productos, buscar la marca en
  general para todos, y si quiero algún producto en especial, buscar por producto»; aprobó las respuestas y el borrador):
  - **Cuadro:** una tarjeta por marca de la pieza (en el orden de la pieza) con sus productos abajo; los de granel sin marca van aparte y se
    buscan de a uno. Sin el botón grande «Buscar cualidades de N productos».
  - **Buscar la marca** («Buscar cualidades de CARILO», ≈ US$ 0,05 una sola vez, ≈ 0,06 la primera porque suma su web y sus redes): Haiku con
    la búsqueda de internet, la **lista de los productos** de la marca (hasta 25, los de la pieza primero) y **hasta 3 envases** de la pieza;
    pide solo lo que vale para **toda la línea** (lo de algunas variedades se busca por producto). Cada cosa dice «en N envases» (nunca más que
    las fotos mandadas), «del envase», «de la web oficial», «en N sitios»… con las mismas reglas de siempre (sin fuente no va, sin promesas de
    salud). Tipo de pedido `cualidadesMarca`; va por la cola `ia-disenos` (`ejecutarCualidadesMarca` en `src/lib/cualidades/buscar.ts`).
  - **Lo elegido en la marca** (hasta 3 pastillas y el uso de la línea chica) lo llevan **todos sus productos**, en esta pieza y en las que se
    armen después; lo exportado queda como estaba. Base: `marcas.cualidades`, `marcas.pastillas`, `marcas.uso_piezas` y
    `productos.cualidades_propias` (migración 0031; lo que ya estaba elegido producto por producto quedó como «cambiado en este producto»).
  - **Cada producto:** «Como la marca» (muestra las pastillas de la marca) con «Cambiar en este producto» y «Buscar solo este producto»
    (≈ US$ 0,03). Al marcar algo queda «Cambiado en este producto» (lo suyo: puede mezclar lo de la marca —chip «de la marca»—, lo del ERP
    —que ahora se ve sin buscar— y lo de su envase; hasta 3 en total) y «Volver a lo de la marca» lo devuelve. Si la marca cambia después,
    los «como la marca» cambian solos y los cambiados no.
  - **Reglas puras** (`src/lib/cualidades/reglas.ts`, con pruebas): `efectivas` / `eleccionDe` (lo que lleva cada producto en las piezas;
    las usan `carruseles/datos.ts` y `promos/datos.ts`), `eleccionValida` (solo se elige lo que está en las listas del producto, del ERP o
    de la marca), `marcaEligio` y `muestraMarca` (qué envases y qué nombres van a la búsqueda).
  - Pruebas: 4 de reglas y una de punta a punta (59 de 59) contra la IA de prueba: buscar CARILO, elegir en la marca y verlo en Hojas,
    Lanzamiento y Catálogo, cambiar un producto, cambiar la marca, volver, buscar un producto solo, escribir a mano en la marca, tres marcas
    en una NutriOfertas (con una falla y reintento), granel en una promo y celular. Prueba de desbordes sin avisos en todas.
- **Subidas propias, hechas el 28/12/2026** (pedido de Lucas: «subir videos y fotos que no son de nuestra app, pero usar la app para
  subirlas y que quede registro de todo»; aprobó las respuestas y el borrador):
  - **Dónde:** botón «Subir fotos o videos» en Publicaciones → `/publicaciones/subir` (qué publicás: **Foto suelta**, **Carrusel** de 2 a 10
    fotos y videos mezclados, **Reel** o **Historias**, una por archivo) → la subida en `/publicaciones/subir/N` → «Seguir a publicar»
    (`/publicaciones/nueva?subida=N`). En Mis piezas, pestaña «Subidas» (busca también por los productos). Tablas `subidas` y
    `subida_archivos` (migración 0032); `publicaciones.tipo` suma `subida`. Reglas puras con pruebas en `src/lib/subidas/reglas.ts`.
  - **Tal cual, sin la marca encima.** Fotos JPG, PNG o WebP hasta 20 MB (HEIC se rechaza explicando); videos MP4, MOV o WEBM hasta 300 MB y
    3 minutos (en carrusel e historias, de 3 a 60 s, como pide Instagram; sin recortar: si dura más, se avisa). Se sube en pedazos de 8 MB
    (`POST /api/subidas/N/archivos` → `PUT …/archivos/A?desde=` → `POST …/archivos/A`; a medias en `MEDIA_DIR/tmp/propias/`). Se guarda
    **la preparada**: la foto en JPEG derecha según el celular (hasta 2160 px) y el video en 1080p (la cola del render, como Mis videos), con
    miniatura; el original se borra. También se suman videos de **Mis videos** (se copian: la subida no depende de la biblioteca).
  - **Forma:** el feed sale en 4:5 (de entrada) o cuadrado; la foto suelta también «Como viene» (entre 4:5 y 1,91:1). Reels e historias en
    1080×1920. Lo que no tiene la forma pide **cómo acomodarlo**, archivo por archivo: recortar al centro, fondo blanco o fondo desenfocado
    (de entrada). La vista lo muestra con CSS (`VistaAcomodo`) y al publicar se arma de verdad en la cola (exportación tipo `subida`,
    `src/lib/subidas/armar.ts`: fotos con sharp, videos con `argumentosAcomodar`; lo que ya tiene la medida justa va tal cual). Cada video
    lleva al lado su cuadro de portada en JPEG (`posterDe`): portada del reel y miniatura en Publicaciones y Pautas. Sin sonido, va una pista en silencio.
  - **Publicar** (`crearPublicacionSubida`, mismas revisiones que las piezas): Instagram lleva el carrusel mezclado (los videos como hijos
    `VIDEO`, `instagramFeed(…, videos)`); **Facebook no deja mezclar**: un posteo con las fotos y cada video en un posteo aparte con el mismo
    texto. Historias en video (Instagram y Facebook) y reels con «también en el feed», como los de las piezas. El motor reconoce los videos
    por la extensión del archivo exportado; a una subida se le espera la preparación hasta 45 min; «Reintentar» vuelve a armar lo mismo.
  - **Texto:** lo escribe Lucas, o «**Escribir con IA (mira las fotos)**» (`src/lib/subidas/ia.ts`, tipo `textoFotos`, ≈ US$ 0,03 con Opus):
    van hasta 4 imágenes achicadas a 512 px (de los videos, su miniatura) y los productos que se marcaron. También «Mejorar con IA».
    Las historias no llevan texto. Lo escrito queda en la subida. Productos opcionales: para buscar y como contexto para la IA.
  - **Registro para siempre:** con algo publicado o programado la subida queda **cerrada** (tipo, forma, archivos y acomodo fijos; nombre,
    texto y productos sí). Muestra cada publicación con sus destinos, enlaces, «Promocionar» y los archivos que salieron para bajar. «Duplicar»
    copia los archivos (para publicarlos de otra forma) y «Publicar de nuevo» usa los mismos. **Solo se borra lo que nunca salió**
    (`bloqueoSubida`; también desde Mis piezas). La limpieza de cada hora borra solo subidas a medias (más de un día) y borradores vacíos;
    lo listo nunca. Al reiniciar, los videos que se estaban preparando siguen solos (`recuperarSubidas`).
  - Pruebas: 14 de reglas (`subidas/__tests__/subidas.test.ts`) y una de punta a punta (83 de 83) contra un Meta y una IA de prueba: archivos
    que no sirven, foto girada del celular, acomodo y orden, video largo frenado en el carrusel, productos, IA mirando las 4 fotos, carrusel
    mezclado (Instagram 4 hijos con un video; Facebook 3 fotos y el video aparte, todo en 1080×1350), registro, duplicar como historias
    (1080×1920), reel de 70 s, Mis videos en un carrusel cuadrado programado, «Como viene», borrar, celular y un reinicio en medio de un video.
- **Centro de mensajes, hecho el 28/12/2026** (pedido de Lucas: «que me lleguen los mensajes de Instagram, Facebook y WhatsApp»; aprobó las
  respuestas y el borrador). **WhatsApp queda afuera** hasta conectar el número a la API (el bot del ERP no está conectado y la coexistencia pide un BSP).
  - **Qué llega** (menú «Mensajes», `/mensajes`, arriba de Publicaciones): mensajes directos de Instagram y Messenger (con fotos, videos, audios,
    archivos, respuestas y menciones en historias, posteos compartidos y lo que Meta no deja ver), y los comentarios de todos los posteos (también
    los de las pautas), cada hilo en su charla. Tablas `contactos`, `charlas`, `mensajes` y `etiquetas` (migración 0033). Reglas puras con pruebas
    en `src/lib/mensajes/reglas.ts`; guardar, completar e importar en `datos.ts`; contestar en `enviar.ts`; lo de la pantalla en `bandeja.ts`;
    los pedidos a Meta en `src/lib/meta/mensajes.ts` (mensajes y lo de Facebook con el token de la página, comentarios de Instagram con el del usuario del sistema).
  - **Cómo llega:** avisos (webhooks) de Meta en `/api/meta/avisos` (público en `proxy.ts`): GET verifica con el token de verificación (ajuste
    `mensajes`, se crea solo) y POST exige la **firma** `X-Hub-Signature-256` con la clave secreta de la app (ajuste `meta_secreto`, cifrado,
    se prueba con `appsecret_proof`); sin firma válida, 403. Solo cuenta lo de nuestra página o nuestro Instagram. Los repetidos no se duplican
    (índice único por charla y id de Meta; el eco de lo que mandamos solo marca el autor). Los avisos pueden llegar desordenados: lo que
    escribe la cuenta pone los no leídos en cero solo si es lo último de la charla. El cuerpo se corta en 1 MB antes de leerlo. Después de cada
    aviso, la cola **`mensajes`** (pg-boss, de a uno por tipo) baja los adjuntos (hasta 25 MB, solo https, también al seguir las redirecciones de
    Meta; los links compartidos no se bajan) y las fotos de perfil a **`MEDIA_DIR/privado/mensajes/`** (se ven solo con sesión por
    `/api/mensajes/archivo/…`, nunca por `/media`; lo que no es de un tipo conocido queda como archivo para bajar), y la imagen y el texto del
    posteo de cada comentario (una vez por posteo). Lo completado refresca la charla abierta. Lo que Meta ya no tiene queda «Ya no estaba
    disponible». Los archivos se guardan para siempre. Al arrancar, lo que el servidor anterior dejó a medias en la cola se libera y se pide de nuevo.
  - **Conectar** (Configuración › Meta › Mensajes, 5 pasos con tilde): permisos del token (los 6 de `PERMISOS_MENSAJES`), clave secreta, URL y
    token de verificación con «Copiar», «Permitir acceso a los mensajes» de Instagram y **«Conectar mensajes»**: suscribe la página
    (`subscribed_apps`: messages, message_echoes, feed) e **importa los últimos 30 días** en la cola (avance en pantalla; lo importado de antes
    de conectar no cuenta como sin leer; si el servidor se reinicia, sigue solo). Muestra el último aviso que llegó. Guía en `docs/INSTALACION.md`, paso 10.
  - **Bandeja:** pestañas Todos / No leídos / Mensajes / Comentarios / Archivo, filtros por red y etiqueta, buscar por nombre o texto (en la
    dirección de la página), de a 50 con «Ver más». Abrir una charla la marca como leída (Meta **no** le avisa a la persona que la viste);
    «No leída» la vuelve a marcar (y la saca del archivo). Con la pestaña escondida la bandeja no se refresca (marcaría leído lo que nadie vio):
    se refresca al volver. **Archivar:** si la persona escribe de nuevo, vuelve sola. Panel del contacto: foto, perfil, **etiquetas**
    (Lucas las crea, cambia y borra; de entrada Mayorista, Pedido, Consulta y Reclamo con su color) y **nota** que se guarda sola.
    En el celular, la lista o la charla con flecha para volver.
  - **Contestar** por mensaje directo: texto, **foto** (`POST /api/mensajes/N/foto`, hasta 8 MB, se guarda pública en `mensajes/enviados/`
    porque Meta la baja), **producto** del catálogo (tarjeta con foto, nombre, precio de la lista de Configuración › Piezas y botón «Ver en la
    tienda») y **respuestas guardadas** (ajuste `mensajes_guardadas`, hasta 40, se editan desde la caja). **Ventana de 24 h:** pasado ese plazo
    desde el último mensaje de la persona Meta no deja contestar por la API: lo avisa y trae «Abrir en Instagram/Messenger». Comentarios:
    **en público** o **por privado** (una sola vez y dentro de 7 días, como pide Meta; abre la charla por mensaje directo), **ocultar / mostrar**
    y **borrar** (con confirmación; queda en el registro como borrado). Lo que contestás desde el celular también aparece («desde la app»).
  - **«Sugerir respuesta» con IA** (`ia.ts`, tipo `respuesta`, ≈ US$ 0,02): la charla (últimos 20), el contacto con sus etiquetas y nota, el
    posteo y los productos del catálogo que se nombran (con precio); no inventa datos. Queda en la caja para editar antes de mandar.
  - **Avisos:** número de charlas sin leer en el menú (y en Inicio) que se actualiza solo (`useMensajesSinLeer` en
    `components/avisos-mensajes.ts`: `/api/mensajes/estado` cada 20 s, cada 4 s en la bandeja, cada minuto con la pestaña escondida); si sube la
    cantidad de mensajes sin leer, **suena** y, con permiso, **aviso del navegador** (botón en la bandeja). La bandeja se refresca sola cuando
    cambia la firma. Sin la plataforma abierta no avisa. `/privacidad` dice ahora que lee los mensajes y comentarios.
  - **Ojo con Meta:** con el acceso estándar, Meta puede mandar los avisos solo de las personas con un rol en la app; si no llegan los de los
    clientes, hay que pedir el acceso avanzado de `pages_messaging`, `instagram_manage_messages` e `instagram_manage_comments`.
  - De paso: `/media` y los archivos privados usan el mismo `servirArchivo` (`src/lib/servir.ts`, con pedidos por pedazos); el buscador de
    productos de las promos quedó en `src/lib/catalogo/buscar-piezas.ts` (lo usa también la bandeja); la prueba de íconos no mira `__tests__`.
  - Pruebas: 14 de reglas (`mensajes/__tests__/reglas.test.ts`; la firma en `firma.ts`, aparte: la pantalla importa las reglas) y una de punta
    a punta (107 de 107) contra un Meta, un CDN https y una IA de prueba: permisos, clave secreta equivocada y buena, verificación, firmas
    inválidas, avisos de más de 1 MB, importar 30 días (adjuntos, perfiles y posteos), carpeta
    privada (sin sesión, `/media` y «..»), avisos firmados, número del menú, Inicio, bandeja y filtros, contestar (sin duplicar el eco), foto,
    producto, guardadas, IA, etiquetas, nota, archivar y volver, 24 h, comentarios (público, privado, ocultar, mostrar, borrar), aviso del
    navegador, refresco solo, ecos desordenados, foto que tarda en bajar, redirecciones (https sí, http no) y celular.
- **Importación de mensajes que no se corta, arreglada el 29/12/2026** (Lucas: «Conectar mensajes» terminaba en «Meta tuvo un problema
  momentáneo»; aprobó el arreglo): las listas de Meta se recorren con `recorrer` (`src/lib/meta/paginas.ts`, con pruebas): ante un error que
  se puede reintentar (caída, límite de pedidos o «Please reduce the amount of data», código 1, que Meta da con las conversaciones) espera
  5, 15 y 30 s y vuelve a pedir la misma página con la mitad (hasta 5 por página). Conversaciones de a 25 y solo los **20 mensajes más
  nuevos** de cada charla (Meta no da el detalle de los anteriores). La importación va por partes (mensajes y comentarios de cada red): si
  una falla igual, las demás siguen y el cartel dice «Listo, menos: Comentarios de Instagram (… (Meta dijo: «…»))» (`resumenImportacion`);
  si fallan todas, error. Lo traído de una charla antes de un corte se guarda. `ErrorMeta.original` guarda lo que dijo Meta y `conDetalle`
  lo suma al mensaje (también en los errores de Configuración › Meta). Prueba de punta a punta 112 de 112 (Meta que pide menos datos y que
  se cae con los posteos de Instagram).

## Lo que muestra el catálogo real (relevado el 14/11/2026)

- 2.184 productos, 260 marcas (77 con logo), 27 categorías; 26 productos sin categoría.
- 139 productos sin foto; 13 sin precio minorista en ningún lado.
- El único nombre mal codificado es la marca «MAÃ‘ANITA»: es doble codificación **cp1252**
  (no latin1), así que el arreglo tiene que usar la tabla cp1252.
- 246 productos a granel: el precio está en `presentaciones[]` (fraccionados de 1 kg, 500 g, 150 g),
  cada una con su precio, código de barras y stock. 6 granel no tienen fraccionados.
- El mayorista a veces se vende por bulto: `unidades: 12` → `precio` es por unidad y `precioFormato` por bulto.
- La lista Promo (23) tiene un solo producto. `descripcion` casi siempre repite el nombre en mayúsculas.
- La API responde con `ETag` estable y contesta `304` a `If-None-Match`: si no cambió, no se reprocesa.
  Se guarda como `v<VERSION_NORMALIZACION>:<etag>`; subir esa versión en `normalizar.ts` cuando cambien
  las reglas de limpieza, así se reprocesa todo aunque el ERP no haya cambiado.
- **El ERP limita los pedidos:** con ~1.200 fotos en un minuto empezó a responder `429`. La copia de fotos
  va a 8 pedidos por segundo, y ante un 429 frena todo, espera (Retry-After o 20 s) y reintenta hasta 5 veces.
- Fotos y logos copiados ocupan ~65 MB (2.045 fotos + 77 logos), en `MEDIA_DIR/erp/`.

## Decisiones pendientes (bloquean el arranque)

- [x] Paleta: la de los carruseles aprobados
- [x] Tipografías: desde el 15/12/2026 Anton + Roboto Condensed (con la cursiva Fraunces en los detalles); Utendo y Bluestars ya no van
- [x] El fucsia no entra
- [x] Los 3 HTML de los carruseles (recibidos el 19/11; los recursos los creamos nosotros)
- [ ] Backup fuera del servidor: ¿el de Hostinger (24.799 ARS/mes) o uno gratuito hacia Google Drive? (la copia diaria local ya está)
- [x] DNS: registro A `marketing` creado; la plataforma ya anda en `marketing.saboryaroma.com`
- [ ] ¿Qué servicio de IA de imágenes?
- [x] Credenciales de Meta: token del usuario del sistema cargado en Configuración › Meta el 20/11/2026, con publicación y anuncios (guía en `docs/INSTALACION.md`, pasos 6 y 7)
