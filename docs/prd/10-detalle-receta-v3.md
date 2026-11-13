# PRD-10 — Detalle de receta v3 y postal de la receta

- Estado: terminado 2026-11-13
- Depende de: PRD-03 (detalle de receta), PRD-07 (campo `memory`), PRD-08 y PRD-09 (▶ y avisos por paso, que se conservan)
- Diseño (sin nodo de Figma; no gasta lecturas):
  - Detalle: `docs/diseno/capturas/RecipeDetail-v3.png`, analizada en `docs/diseno/contexto/recipe-show-v3.md`.
  - Postal: `docs/diseno/capturas/PostalAnimada.png` (frente) y `PostalAnimada2.png` (reverso), con sus recursos en
    `docs/diseno/assets/postal/` (`fondo.png`, `timbre.png`, `sello.png`).

## Objetivo
Llevar `/recetas/[slug]` de la versión 2 a la 3 del diseño. Son sobre todo cambios de fuentes, tamaños y colores, y
el panel del hero toma un color propio de cada receta. Se agrega la **postal**: la foto de portada se abre en grande y,
al voltearla, muestra la memoria de quien compartió la receta escrita a mano. La lectura en voz alta no se pierde.

## Decisiones (usuario, 2026-11-13)
1. **Color de la receta**: el salvia del mock es solo un ejemplo. Cada receta tiene su propio color (con
   transparencia), y ese color se pinta como velo sobre la imagen `docs/diseno/assets/recipe-show/background.png`
   (es la misma que `public/receta-fondo.png`). **Nadie lo elige**: es el color predominante de la foto de portada,
   que calcula el servidor. Sin portada o sin color, se usa `rgba(124, 62, 54, 0.70)`.
2. **Cuerpo**: se quita la imagen de fondo. Queda liso `#feeee2`.
3. **Títulos del cuerpo**: los títulos de las instrucciones ("Paso N" y los `####`) son un poco más grandes que en v2.
4. **Relacionadas**: hasta **5** recetas, en una fila que se desplaza en horizontal (la tercera se corta a propósito).
5. **Contraste**: se implementa con los valores del mock (la decisión del 2026-11-07 deja a diseño el ajuste de colores).
   La etiqueta de categoría de las tarjetas sí mantiene el texto claro, porque el texto oscuro sobre marino no se lee.
6. **▶ de voz**: se conserva en todos los títulos (PRD-08/09).
7. **Memoria pública**: `memory` (PRD-07) deja de ser privada y se muestra en el reverso de la postal.
8. **Memoria larga**: si no cabe, el texto se desplaza dentro de la postal.
9. **Fuente**: Reenie Beanie en peso 400 (Google Fonts no tiene 500).

## Alcance
- `apps/sobremesa-app`, ruta `/recetas/[slug]`: `RecipeHeader`, `RecipeTerms`, `RecipeTimes`, `RecipeBody`,
  `RecipeSteps`, `RelatedRecipes`, un componente nuevo para la postal, los tokens de `app/globals.css` y
  `app/layout.tsx` (fuente).
- `server/`: migración nueva para el color de la receta, su cálculo en el hook de guardado y su relleno para las
  recetas existentes (requisito 1).
- Fuera del alcance: cabecera y pie del sitio, `IngredientList` (no cambia en v3) y `apps/web`.

## Requisitos

### 1. Color de la receta (servidor)
- Migración nueva `server/migrations/N_recipe_color.go`: campo de texto `color` en `recipes`, opcional, con formato
  `rgba(r, g, b, a)`. La migración también **rellena** el color de las recetas que ya tienen portada.
- **Lo calcula el servidor en Go**, como la nutrición: cuando se crea una receta o cambia su `cover`, se lee la imagen
  (jpeg, png, webp; `golang.org/x/image` y `disintegration/imaging` ya están en `go.mod`), se reduce a una miniatura
  pequeña y se toma el **color predominante**: el balde más poblado de un histograma cuantizado, ignorando píxeles casi
  blancos, casi negros y grises (poca saturación), para que el fondo de un plato blanco no gane. Se guarda con
  alfa `0.70`. Si la foto no tiene un color predominante (todo gris) o falla la lectura, queda vacío y se registra el
  error con contexto (no detiene el guardado).
- **Legibilidad**: el texto del panel es papel `#faf6f0`. Antes de guardar, el color se oscurece (se baja su luminosidad
  en HSL) hasta que el papel sobre el velo compuesto con el fondo dé al menos 3:1 (texto grande). Así una foto clara
  (arroz con leche) no deja el título ilegible. El tono se respeta.
- El campo **no se edita por la API**: el hook ignora o sobrescribe cualquier `color` que mande un usuario (autor o
  editor). Solo lo escribe el servidor.
- El cálculo va en un paquete o archivo propio (`server/recipecolor/` o `server/color.go`) con pruebas de la lógica pura:
  una imagen roja da un rojo; una imagen mitad blanca y mitad azul da azul; una imagen toda gris da vacío; un color
  claro se oscurece hasta 3:1.
- En la web, el valor se valida en la frontera (`queries.ts`) y llega a la página como variable CSS
  (`--color-receta-panel`) en el `<article>`. Si falta o no es válido, se usa el valor por defecto de `globals.css`:
  `--color-receta-panel: rgba(124, 62, 54, 0.70)`. El mismo color sirve de respaldo para la etiqueta de categoría
  sin color en las relacionadas (hoy es `bg-vino`).

### 2. Hero (`RecipeHeader`, `RecipeTerms`, `RecipeTimes`)
- Columnas foto/panel `594fr 846fr` en `lg` (hoy `670fr 770fr`).
- Fondo del panel: `background.png` (se reusa `public/receta-fondo.png`) con el velo `--color-receta-panel` encima.
  Se quitan `bg-vino` y la talavera del panel. El texto sigue en papel `#faf6f0`.
- Resumen: ~24 px, interlineado ~38 px, espaciado entre letras ~0.1em, justificado en `md`.
- "Compartida por" y fuente: ~18 px, peso normal, mismo espaciado entre letras.
- Chips de términos: peso normal (hoy `font-semibold`), mismo espaciado entre letras.
- Barra de tiempos: rótulos y valores en peso normal, con espaciado entre letras. Las tres celdas y sus íconos no cambian.
- La foto se convierte en un botón que abre la postal (requisito 6).

### 3. Cuerpo (`RecipeBody`, `RecipeSteps`, `.receta-fondo`)
- Fondo liso `#feeee2`: `.receta-fondo` deja de cargar la imagen y `--color-receta-velo` pasa a `#feeee2`.
- "Preparación": serif semibold **sin itálica**, ~40 px, ocre, con su línea inferior.
- "Paso N" y `####` de las instrucciones: serif semibold **sin itálica**, ocre, **un poco más grandes que en v2**:
  ~30 px en `md` (`md:text-[1.875rem]`, v2 era `md:text-3xl` en itálica) y `text-2xl` en móvil.
- Texto de los pasos: **sans Poppins** (`font-cuenta`), ~22 px, interlineado ~38 px, café. Los cinco pasos del mock se
  ven igual (los pasos 4 y 5 del mock están a medio actualizar).
- "Ingredientes", sus grupos y la lista no cambian.

### 4. Conservar la lectura en voz alta (PRD-08/09)
- El ▶ (`SpeakTitle`/`SpeakButton`) sigue junto a "Ingredientes", cada grupo, "Preparación", cada "Paso N" y cada
  `####`, centrado en vertical con el título y su nuevo tamaño.
- La casilla "Avísame cuando termines este paso" (`StepTimer`) sigue bajo cada paso con tiempo, con la fuente del texto.
- El resaltado de la sección que se está leyendo (`speakingSection`) se sigue viendo sobre el fondo nuevo.

### 5. Recetas relacionadas (`RelatedRecipes`, `queries.ts`)
- Hasta 5: `RELATED_LIMIT = 5` en la web. El servidor ya acepta `?limit=` hasta 12; no cambia.
- Banda lisa `#f7f9f7` (`--color-relacionadas`), sin flores: se quitan `talavera` y `talavera-cielo` de la banda, y se
  borran `.talavera-cielo` y `--color-relacionadas-patron` si quedan sin uso.
- Textos casi negro `#181908` (token nuevo, no `text-white`). Título "Recetas relacionadas" serif itálica semibold
  ~40 px; subtítulo ~24 px, peso normal.
- Espaciado (en `md`): ~100 px de la orilla de la banda al título, ~50 px del subtítulo a las tarjetas, 56 px entre
  tarjetas, ~15 px de la foto al título de la tarjeta.
- Tarjetas de 450 px de ancho con foto de 450 × 234 (`--aspect-relacionada: 450 / 234`); título serif itálica semibold
  ~28 px en el color oscuro.
- **Fila con desplazamiento horizontal**: una lista `flex` con `overflow-x-auto` y `scroll-snap`. Empieza alineada con
  el contenido (x 30) y llega hasta la orilla derecha de la ventana. Con el teclado se recorre con Tab (cada tarjeta es
  un enlace). En móvil, tarjetas de ~80 % del ancho para que se asome la siguiente.
- Etiqueta de categoría: fondo del color del término (o `--color-receta-panel`), texto papel.

### 6. Postal de la receta (componente nuevo, `features/recetas/components/RecipePostcard.tsx`)
**Abrir**
- La foto de portada del hero es un `<button>` con nombre accesible ("Ver la postal de {título}"). Sin portada, no
  hay botón.
- Abre un `Dialog` de shadcn (foco atrapado; se cierra con Esc, con un clic fuera o con un botón de cerrar) con un velo
  más oscuro que el de los otros diálogos (~`bg-black/80`).
- La postal mide 1128 × 716 (aspecto `1128 / 716`), centrada, hasta ~90 % del ancho y del alto de la ventana.

**Frente** (`PostalAnimada.png`)
- La foto de portada a sangre (`object-cover`) con un oscurecido leve, para que se lea el texto.
- Arriba a la derecha, el **título de la receta**; abajo a la izquierda, la **región**: "{municipio}, {estado}", o solo
  el estado si no hay municipio. Los dos en **Reenie Beanie**, color papel `#fcf9e9`: el título ~48 px, la región ~24 px.
- Abajo a la derecha, un **ícono de voltear** (p. ej. `RotateCwIcon` o `Repeat2Icon` de lucide) que indica que la
  postal se voltea. Toda la postal es un `<button>` "Voltear la postal" (con `aria-pressed`).

**Voltear**
- Al hacer clic, la postal gira 180° sobre el eje vertical (CSS `transform: rotateY` con `perspective` y
  `backface-visibility: hidden`, ~0.8 s, *ease-in-out*). Otro clic la regresa al frente.
- Con `prefers-reduced-motion`, se cambia de cara con un fundido corto, sin giro.
- Si la receta no tiene `memory`, no hay ícono ni volteo (solo el frente).

**Reverso** (`PostalAnimada2.png`)
- Fondo: `assets/postal/fondo.png` (papel envejecido, vertical: se gira 90° o se usa con `object-cover`; se copia a
  `public/postal/` en webp).
- Arriba a la izquierda, el timbre (`timbre.png`); arriba al centro, "Tarjeta Postal" (sans negrita negra, espaciado
  amplio, ~32 px) y debajo "Carte Postale" (serif ~18 px, `#2c2a29`). Encima del título, el matasellos (`sello.png`)
  semitransparente. Los textos fijos van en `messages/es.json`.
- La **memoria** (`recipe.memory`) entre comillas, en **Reenie Beanie**, azul tinta `#335695`, ~34 px, con mucho
  espaciado entre letras (~0.25em) y justificada, como en la captura. Peso 400. Si no cabe, el área del texto
  (debajo del encabezado) desplaza en vertical dentro de la postal (`overflow-y-auto`, enfocable con teclado), sin
  cambiar el tamaño de la postal ni de la letra.
- El reverso se lee completo con lector de pantalla (el texto es real, no una imagen).

**Datos**
- `memory` ya existe (PRD-07, 100–1000 caracteres) y la API ya lo entrega en recetas publicadas. Hasta ahora la
  página pública no lo mostraba; con este PRD se hace público (decisión 7). Se actualiza el comentario de
  `moderacion/components/PrivateFields.tsx` (la memoria ya no es "lo que el público no ve") y la fila de PRD-07.
- El municipio y el estado salen de `terms` (taxonomía de región, como `recipeRegion` en `server/recipes.go`).

### 7. Móvil
No hay diseño móvil. Se conserva el comportamiento actual a 402 px (hero apilado, ingredientes antes que pasos) con
las nuevas fuentes, tamaños y colores. La postal ocupa el ancho de la ventana (menos márgenes) y mantiene su aspecto;
la letra de la memoria se escala con el ancho de la postal y el texto desplaza dentro de ella.

## Criterios de aceptación
- **Go**:
  - Pruebas de la lógica pura del color (las cuatro del requisito 1).
  - Prueba de API (`server/*_test.go`, `newEnv(t)`): crear una receta con una portada roja deja `color` rojizo con
    alfa 0.70; cambiar la portada por una azul lo recalcula; un `color` enviado por el autor se ignora; sin portada,
    `color` queda vacío.
- **Vitest + Testing Library** (junto a cada componente):
  - `RecipeHeader`: con `color` válido, el `<article>` o el panel lleva `--color-receta-panel` con ese valor; sin
    color o inválido, no la sobrescribe. El panel no tiene `bg-vino` ni `talavera`. Sin portada, no hay botón de postal.
  - `RecipeSteps`: "Paso N" sin `italic`; el párrafo con `font-cuenta`; con audio, cada "Paso N" conserva su ▶; un
    paso con tiempo conserva la casilla de aviso.
  - `RelatedRecipes`: muestra hasta 5; la banda no tiene `talavera`; la etiqueta sin color usa el color de la receta.
  - `RecipePostcard`: el frente muestra título y "{municipio}, {estado}" (o solo el estado); "Voltear la postal"
    muestra la memoria y cambia `aria-pressed`; sin `memory` no hay botón de voltear; Esc cierra el diálogo; el área
    de la memoria tiene `overflow-y-auto` y es enfocable.
  - Se ajustan las pruebas que afirmen clases de v2 (`bg-vino`, `text-white`, `italic` en pasos).
- **Playwright** (`e2e/`), con una receta sembrada que tenga portada, memoria, color y audio, a 1440 px:
  - el panel del hero mide ~846 px de ancho;
  - el ▶ de "Ingredientes", "Preparación" y "Paso 1" se ve;
  - la fila de relacionadas desplaza en horizontal y tiene hasta 5 tarjetas;
  - clic en la portada → se ve la postal con el título; clic en la postal → se ve la memoria; Esc → se cierra.
  - A 402 px no hay desborde horizontal de la página (`scrollWidth ≤ clientWidth`; la fila de relacionadas desplaza
    dentro de sí).
- **QA** compara capturas a 1440 px y 402 px con `RecipeDetail-v3.png`, `PostalAnimada.png` y `PostalAnimada2.png`,
  y anota cualquier diferencia mayor a ~4 px de fuente, tamaño o espaciado.
- `make check` en verde.
