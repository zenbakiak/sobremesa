# PRD-11 — Álbum de la receta, pegar un recuerdo, guardados y corazones

- Estado: terminado 2026-11-14 (issue #21, foco de la grabadora, cerrado 2026-11-29)
- Depende de: PRD-07 (plataforma, flujo editorial de `notes`, moderación). Reemplaza a PRD-04 (`/memorias` y `/memorias/[slug]`).
- Diseño (Claude Design; sin nodo de Figma, no gasta lecturas), analizado en `docs/diseno/contexto/album-y-recuerdos.md`
  y `docs/diseno/contexto/pegar-un-recuerdo.md`:
  - Álbum: `capturas/Álbum de la receta@1x.png`, `capturas/Álbum en teléfono@1x.png`.
  - Todos los álbumes: `capturas/Memorias, todos los álbumes@1x.png`.
  - Tarjeta y visor: `capturas/Entrada (componente)@1x.png`, `capturas/Visor de recuerdo, escritorio@1x.png`,
    `capturas/Visor de recuerdo, teléfono@1x.png`.
  - Formulario: `capturas/Pegar un recuerdo@1x.png`.
  - Cada una con su exportación HTML en `assets/<nombre de la pantalla>/` (marcado, estilos y lógica de referencia).

## Objetivo
Cada receta tiene un **álbum** donde la gente pega recuerdos: memorias, poemas, frases, fotos, ilustraciones, videos y
audios (grabados desde el teléfono o subidos). Todo pasa por moderación. Cada recuerdo recibe corazones y se puede
guardar, y la persona ve sus guardados y sus corazones en una lista. `/memorias` junta los recuerdos de todos los álbumes.

## Decisiones (usuario, 2026-11-14)
1. Editar: `/plataforma/recetas/[slug]/memorias/[id]/edit`. Sustituye a `/plataforma/memorias/[id]/editar`.
2. Mis memorias pierde el botón "Nueva": un recuerdo siempre nace desde el álbum de una receta.
3. El campo de texto (memoria, versos, frase o transcripción) admite hasta **10 000** caracteres.
4. Video MP4 ≤ **30 MB** (sin MOV); audio ≤ **10 MB**; grabación ≤ **5 minutos**.
5. El álbum vive en `/recetas/[slug]/memorias`; "Volver al álbum" del formulario lleva ahí.
6. Botón provisional "Pegar un recuerdo" al final de las instrucciones de la receta (además del que trae el álbum).
7. Moderan `editor` y `admin`; no hay rol nuevo.
8. Sin SVG en ilustraciones (puede llevar código).
9. Cualquier persona con sesión puede pegar, incluido el rol `reader`.
10. Varias fotos o ilustraciones: la tarjeta es un carrusel pequeño con un punto por imagen.
11. Video en la tarjeta: el primer cuadro del MP4 o la miniatura de YouTube/Vimeo.
12. Cinta naranja en memoria y poema, azul en los demás; el giro sale del id (estable al recargar) y se quita con
    "reducir movimiento".
13. La cabecera del sitio no cambia (el "Nosotros" del mock queda fuera).
14. Cada recuerdo tiene su página, `/memorias/[slug]`, con la misma tarjeta en grande.
15. Un editor o admin no sube archivos a un recuerdo ajeno: solo su autor (regla actual de `media`).
16. El foco perdido de la grabadora tras el corte automático o un error queda aceptado; se corrige en el issue #21.

## Rutas
| Ruta | Quién | Qué |
|---|---|---|
| `/recetas/[slug]/memorias` | público | **Álbum de la receta**: recuerdos `published` de esa receta, filtro por tipo, desplazamiento infinito, visor. |
| `/memorias/[slug]` | público | **Un recuerdo**: la tarjeta en grande (como en el visor) con "Del álbum de <receta>"; 404 si no está publicado. |
| `/memorias` | público | **Todos los álbumes**: lo mismo con todas las recetas; cada tarjeta dice "Del álbum de <receta>". Sustituye al marcador de "Próximamente". |
| `/plataforma/recetas/[slug]/memorias/new` | con sesión | **Pegar un recuerdo**. La receta sale del `slug` (publicada); si no existe o no está publicada, 404. Sin sesión → `/entrar?next=…`. |
| `/plataforma/recetas/[slug]/memorias/[id]/edit` | autor de la nota, editor, admin | El mismo formulario con la nota cargada; solo en `draft`. |
| `/plataforma/memorias` | con sesión | Mis memorias (PRD-07) con la receta de cada fila (enlace a su álbum), "Editar" a la ruta de arriba y sin "Nueva". |
| `/plataforma/guardados` | con sesión | Pestañas **Guardados** y **Corazones**. |

`/plataforma/memorias/new` y `/plataforma/memorias/[id]/editar` desaparecen (la segunda redirige a la nueva ruta).

## Requisitos

### 1. Tipos de recuerdo (`notes.kind`)
Valores: `story` (solo notas viejas; el formulario no lo ofrece), `memory`, `poem`, `quote`, `photo_set`,
`illustration_set`, `video`, `audio`.

| Botón | `kind` | Obligatorio para enviar | Archivos (`media`) | Otros campos |
|---|---|---|---|---|
| Memoria | `memory` | título, cuerpo | — | — |
| Poema | `poem` | título, cuerpo | — | origen ("¿De quién es el poema?") |
| Frase | `quote` | cuerpo | — | origen ("¿Quién la decía?"); sin título |
| Foto | `photo_set` | 1–5 imágenes con `alt` | JPG, PNG, WebP; ≤ 3 MB c/u | pie y descripción por imagen |
| Ilustración | `illustration_set` | 1–5 imágenes con `alt` | JPG, PNG, WebP; ≤ 3 MB c/u | pie y descripción por imagen |
| Video | `video` | un archivo **o** un enlace | MP4 ≤ 30 MB | enlace de YouTube o Vimeo (`embeds`); pie |
| Audio | `audio` | un archivo | MP3, WAV o grabado en el navegador (WebM/Opus o MP4/AAC); ≤ 10 MB | título; transcripción (cuerpo) |

Todos llevan **firma** (opcional; si queda vacía se muestra el nombre de la persona).

### 2. Esquema y reglas (servidor, migración `9b_…`)
- `notes`: `kind` con los valores de arriba; nuevos `attribution` (≤ 200, el origen de poema y frase) y `signature` (≤ 120).
- `notes.body`: Markdown, **≤ 10 000** caracteres. Se valida solo cuando el cuerpo cambia, así una nota vieja más larga
  se puede seguir editando en lo demás.
- `media`: nuevo `alt` (≤ 300). `title` es el pie.
- `notes.CreateRule`: cualquier persona con sesión (se quita `role != "reader"`), siempre como autora de su nota y con
  una receta **publicada** obligatoria en las notas nuevas. Las notas viejas sin receta siguen válidas.
- Límites de archivo según el `kind` de la nota, en el hook de `media` de `server/notes.go` (no solo en la web):
  tipo MIME, tamaño y cantidad (5 imágenes; 1 video; 1 audio). Lo que se pase → 400 con mensaje claro.
- `embeds` de un `video`: solo `youtube` o `vimeo` (el normalizador ya los reconoce); otro proveedor → 400; archivo y
  enlace a la vez → 400.
- `noteMissing` (lo que falta para enviar a revisión) depende del `kind`, según la tabla del requisito 1.

**Relaciones de `media` (verificado):** `media.note` es obligatoria, con borrado en cascada y orden por `sort`, y el
archivo ya admite imágenes, audio (`audio/mpeg`, `audio/mp4`, `audio/wav`, `audio/webm`, `audio/ogg`) y video. Alcanza
para todos los tipos; solo faltan `alt` y los límites por tipo. Como `media` solo se toca con la nota en `draft`, el
formulario crea la nota en borrador, sube los archivos y al final la manda a revisión.

### 3. Lectura pública de los álbumes (servidor)
Para no exponer `author` completo ni hacer una consulta por tarjeta:
`GET /api/sobremesa/memories?recipe=<slug>&kind=<kind>&before=<cursor>` → hasta 20 recuerdos `published`, del más
reciente al más viejo (`published_at`), cada uno con su `media`, su firma (o nombre del autor), su receta (título y
slug) y sus contadores; más `next` (cursor) y, con `recipe`, el resumen "N recuerdos de M personas". Sin `recipe`,
todas las recetas. Se documenta en `docs/api.md`.

### 4. Álbum de la receta y Todos los álbumes (`apps/sobremesa-app`)
Según el diseño y `contexto/album-y-recuerdos.md`:
- Encabezado: "Volver a la receta" (solo en el álbum), título "El álbum de <receta>" / "Memorias", subtítulo, texto de
  introducción. En el álbum: botón "Pegar un recuerdo" y "N recuerdos de M personas". En `/memorias`, al final: "Para
  pegar un recuerdo, entra al álbum de su receta."
- Filtro por tipo: Todo, Memorias, Poemas, Frases, Fotos, Ilustraciones, Videos, Audios, como enlaces con
  `aria-current`; el tipo va en la URL (`?tipo=`). En el teléfono, fila desplazable.
- Tablero blanco con las tarjetas en 3 columnas (escritorio; 2 en tableta, 1 en teléfono), cada una con un giro leve
  y una cinta. Desplazamiento infinito: al acercarse al final se pide la siguiente página y se ve "Buscando recuerdos
  anteriores…" (`role="status"`); también un botón para quien no usa desplazamiento.
- En el teléfono, el botón "Pegar un recuerdo" queda fijo abajo.
- Tiempo real (`useLive`) sobre `notes`: un recuerdo recién aprobado aparece arriba.
- `generateMetadata` con `siteOpenGraph`/`siteTwitter`; título "El álbum de <receta>".

### 5. Tarjeta del recuerdo ("Entrada")
Un solo componente con variante por `kind` (colores, cinta y contenido en el contexto de diseño):
- Fecha arriba; luego, según el tipo: foto/ilustración (carrusel pequeño con un punto por imagen, botones accesibles
  y deslizar en el teléfono; pie en Reenie Beanie tinta), video (primer cuadro del MP4 con `preload="metadata"` o la
  miniatura de YouTube/Vimeo, ▶ y duración, que solo se muestra en archivos subidos), audio (▶, barras decorativas y duración), frase (fondo cobalto, comillas, origen), memoria y poema
  (título y texto; el poema centrado, fondo durazno).
- Pie de la tarjeta: "Del álbum de <receta>" (solo en `/memorias`), ícono del tipo + firma, ♥ y Guardar.
- ♥ con `aria-pressed` y un globo con el número al pasar o enfocar (usa `POST /api/sobremesa/like` y `stats` que ya
  existen; `target = "notes/<id>"`). Guardar con `aria-pressed` y `aria-label="Guardar en mi perfil"`; sin sesión, lleva
  a entrar.
- Toda la tarjeta abre el **visor** (un botón que la cubre, sin `div` con `onClick`); se cuenta una impresión al
  listarla y una vista al abrirla (`/api/sobremesa/track`).

### 6. Visor del recuerdo
`Dialog` de shadcn con velo oscuro: la tarjeta en grande (todas las imágenes del recuerdo, el video o el audio se
reproducen ahí, el texto completo en Markdown), "Cerrar", y "Más reciente" / "Anterior en el tiempo" para recorrer la
lista cargada (pide la siguiente página si hace falta). Teclado: Esc cierra, ← y → navegan (dentro del carrusel, sus
propios botones). Al abrirlo, la URL cambia a `/memorias/[slug]` (sin recargar), así se puede compartir; al cerrar,
vuelve. La página `/memorias/[slug]` muestra la misma tarjeta en grande, con `generateMetadata` (imagen: la primera
foto o la portada de la receta).

### 7. Formulario "Pegar un recuerdo"
- Igual que el mock: selector de tipo (botones con `aria-pressed`) y la tarjeta con los campos del tipo. En el
  teléfono, el selector va arriba en una fila desplazable.
- Cambiar de tipo conserva lo escrito en los campos compartidos (título, cuerpo, firma).
- Cuerpo en Markdown con alternar "Vista previa" / "Continuar escribiendo" (como el cuerpo de las recetas) y contador
  `n / 10 000`.
- Foto e Ilustración: zona de arrastre de hasta 5 archivos, con miniaturas, quitar y reordenar; cada imagen con pie y
  descripción (obligatoria). Se comprimen en el navegador como la portada de recetas; si aun así pasan de 3 MB, se
  rechazan con mensaje.
- Video: zona de arrastre (MP4) **o** "Enlace de YouTube o Vimeo"; uno excluye al otro.
- Audio, al estilo de WhatsApp: tocar el micrófono pide permiso y empieza a grabar; se ve el tiempo y un botón para
  detener; a los 5 minutos se detiene solo; al terminar se puede escuchar, volver a grabar o quitar. Si se niega el
  permiso o el navegador no tiene `MediaRecorder`, se explica y queda "Subir un audio".
- "Pegar en el álbum": valida con `zod` (mismos límites que el servidor), crea la nota en borrador, sube los archivos
  con progreso y la manda a revisión. Termina en "Tu recuerdo ya está en camino al álbum", con "Volver al álbum" y
  "Pegar otro". Si algo falla a medio camino, la nota queda en borrador y se avisa; se reintenta desde Mis memorias.
- Editar: solo en `draft`. Una nota devuelta muestra su `review_note` arriba.
- Botón provisional "Pegar un recuerdo" al final de las instrucciones de `/recetas/[slug]` (decisión 6).

### 8. Moderación
El flujo no cambia (editor y admin, `/plataforma/moderacion/memorias`). La vista previa usa la misma tarjeta y el
visor, así que muestra los tipos nuevos tal como se verán en el álbum.

### 9. Guardados y corazones
- **Corazones**: ya se registran por persona (`likes`, `liker = "u:<id>"`). Falta listarlos:
  `GET /api/sobremesa/likes/mine?type=recipes|notes&page=n` (solo con sesión; los corazones anónimos no se listan).
- **Guardados**: colección nueva `bookmarks`: `user` (relación, obligatoria, cascada), `target` (≤ 300, mismo formato
  que `stats`: `recipes/<id>`, `notes/<id>`, `media/<id>`), `created`; índice único `(user, target)`. Cada quien lista,
  crea y borra solo los suyos; no se actualizan. El servidor valida que el `target` exista y sea visible para quien
  guarda (`resolveTarget` de `server/stats.go`).
- Botón Guardar en la tarjeta del recuerdo y junto al ♥ del detalle de receta.
- `/plataforma/guardados`: pestañas Guardados y Corazones, con tarjetas de recetas y recuerdos (25 por página). Lo que
  dejó de estar publicado no aparece. Nuevo enlace "Guardados" en el menú de cuenta.

## Fuera del alcance
- Transcribir audio en automático, recortar video, editar imágenes, miniaturas de video en el servidor.
- `apps/web` (congelada).

## Criterios de aceptación
**Servidor** (`server/*_test.go` con `newEnv(t)`):
- La migración deja los 8 `kind` y los campos nuevos; en una base con notas viejas no cambia su contenido.
- Un `reader` crea una nota sobre una receta publicada (200); sobre una en borrador ajena, 400/403; sin receta, 400.
- Por cada `kind`: enviar a revisión sin lo obligatorio → 400 que nombra lo que falta; completo → 200.
- `photo_set`: el sexto archivo → 400; una imagen de 3.1 MB → 400; un MP3 → 400. `video`: MP4 de 31 MB → 400; MOV → 400;
  archivo y enlace a la vez → 400; enlace de Instagram → 400; de Vimeo → 200. `audio`: 11 MB → 400; un segundo → 400.
- `body` de 10 001 caracteres → 400; una nota vieja de 15 000 se edita sin tocar el cuerpo → 200.
- `memories`: solo `published`, en orden, filtra por receta y tipo, pagina con el cursor, y no expone correo ni
  campos privados del autor; "N recuerdos de M personas" cuenta bien.
- `bookmarks`: el mismo `target` dos veces → 400; otra persona no los lista ni los borra; un `target` de una nota
  ajena en borrador → 400. `likes/mine`: solo lo de la persona, en orden; 401 sin sesión.

**Web** (Vitest + Testing Library):
- Esquema `zod` por tipo (límites, archivos, 10 000, `alt` obligatorio, video archivo-o-enlace).
- Selector de tipo: cambia los campos y conserva lo escrito.
- Grabadora con `MediaRecorder` simulado: grabar → detener → escuchar → volver a grabar; corte a los 5 min; permiso
  negado → mensaje y "Subir un audio".
- Tarjeta: cada `kind` muestra lo suyo; ♥ y Guardar con `aria-pressed`; "Del álbum de…" solo cuando se pide.
- Visor: Esc, ← y →, y foco que vuelve a la tarjeta al cerrar.

**e2e** (Playwright, contra `make dev-server`):
- Un `reader` entra desde el botón provisional de la receta, pega una Frase y ve el mensaje; aparece en Mis memorias
  con su receta y en la cola de moderación; un editor la aprueba y se ve en `/recetas/<slug>/memorias` y en `/memorias`.
- Pega una Foto con dos imágenes y la edita mientras está en borrador.
- En el álbum: filtrar por "Frases" deja solo frases y cambia la URL; abrir una tarjeta abre el visor y "Anterior en
  el tiempo" pasa a la siguiente; recargar con esa URL abre `/memorias/[slug]` con el mismo recuerdo.
- Una Foto con dos imágenes muestra dos puntos y el segundo punto cambia la imagen.
- Guarda un recuerdo y le da ♥; ambos aparecen en `/plataforma/guardados`.

**QA**: con `curl` y el token de otra persona, no se pueden leer ni borrar guardados ajenos ni subir archivos a una
nota ajena o fuera de borrador; `/api/sobremesa/memories` no devuelve borradores.

## Orden sugerido de tareas
1. ingeniero-api: migración (`kind`, `attribution`, `signature`, `media.alt`, `bookmarks`, regla de creación),
   límites por tipo, 10 000, `noteMissing` por tipo; con pruebas.
2. ingeniero-api: `GET /api/sobremesa/memories` y `likes/mine`, validación de `bookmarks.target`; `docs/api.md` y tipos
   en `packages/shared`.
3. ingeniero-app: tarjeta "Entrada" y visor (con historias o una página de prueba).
4. ingeniero-app: `/recetas/[slug]/memorias`, `/memorias` y `/memorias/[slug]`.
5. ingeniero-app: formulario "Pegar un recuerdo" (texto, imágenes, video), rutas `new`/`edit` y botón provisional.
6. ingeniero-app: grabadora de audio.
7. ingeniero-app: Mis memorias, moderación con la tarjeta nueva, `/plataforma/guardados` y menú de cuenta.
