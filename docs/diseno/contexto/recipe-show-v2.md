# Detalle de receta, versión 2 ("RecipeShowV2")

Fuente: `../capturas/RecipeShowV2.png` (1440 × 3532, escritorio), exportada por diseño; sin nodo de Figma, no gasta lecturas.
Reemplaza a `recipe-show.md` (v1) como referencia del detalle. No hay versión móvil.
El texto se leyó de la imagen: tamaños y colores son aproximados (medidos sobre la captura de 1440).

## Estructura (de arriba abajo, y en px de la captura)

1. **Cabecera y cenefa** (y 0–160): las de inicio. La cenefa no muestra sombra (la sombra en relieve es un pedido posterior).
2. **Hero** (y ≈ 162–790), dos columnas sin separación:
   - Izquierda (x 0–670, antes 580): foto de portada a sangre.
   - Derecha (x 670–1440): panel vino `#874d4a` con patrón de talavera, margen ~50 px. De arriba abajo:
     - Título serif itálica (~80 px), `#faf6f0`.
     - Resumen (~22 px, justificado).
     - "Compartida por {autor}" (~18 px).
     - Chips con borde blanco (términos), **repartidos a lo ancho** (`justify-between`), no juntos a la izquierda.
     - **Barra de tiempos** (nuevo): tres celdas iguales entre una línea superior e inferior blancas, separadas por
       líneas verticales. Cada celda: ícono de línea a la izquierda (gorro de chef, sartén, reloj) y dos renglones
       centrados, semibold ~22 px: "Preparación / 45 min", "Cocción / 45 min", "Tiempo total / 1 h y 35 min".
   - **Ya no hay chip de dificultad.**
3. **Cuerpo** sobre crema `#fcf9e9`, texto café `#5f4e3a`; dos columnas (x 30–532 y 593–1410) separadas por una
   **línea vertical** de 1 px dorada `#956821` (las horizontales, `#a27a3a`):
   - **Ingredientes** (izquierda):
     - Título "Ingredientes" serif itálica semibold ~34 px en **ocre `#d3a372`**.
     - Línea, luego "🍴 6 personas" (ícono de cubiertos, ya no de personas) y otra línea.
     - Cada ingrediente es una fila entre líneas horizontales (1 px `#a27a3a`), texto ~22 px regular,
       con una **casilla cuadrada a la derecha** (para tachar lo que ya se tiene).
     - Grupo ("Para la salsa"): subtítulo serif itálica ocre ~28 px, con aire arriba.
     - La columna termina con una línea inferior que cierra la caja (borde derecho = la línea vertical).
   - **Preparación** (derecha):
     - Título "Preparación" serif itálica ocre ~40 px, con línea inferior a todo lo ancho de la columna.
     - **Cada paso con su encabezado** "Paso 1", "Paso 2"… (serif itálica ocre ~28 px) y debajo el párrafo
       (~22 px, interlineado ~1.4, alineado a la izquierda, ya no justificado).
4. **Recetas relacionadas** (nuevo, y ≈ 2307–2975): banda a todo lo ancho en azul cielo apagado `#80a2c0` con
   patrón de flores de talavera en un tono más oscuro `#6d88a3`.
   - "Recetas relacionadas" serif itálica blanca ~40 px; debajo "Si te gustó esta receta, estas opciones te van a
     fascinar." (~26 px).
   - Tres tarjetas (450 × ~330 de foto, 56 px de separación): foto, etiqueta de categoría arriba a la izquierda sobre
     la foto (bloque de color plano con texto blanco itálico: "Antojitos" naranja, "Guisados" rojo ladrillo,
     "Postres" azul marino) y título debajo en serif itálica blanca ~30 px.
5. **Pie**: el de inicio.

## Colores nuevos (muestreados de la captura)

| Uso | Color |
|---|---|
| Títulos del cuerpo (Ingredientes, Preparación, grupos, "Paso N") | ocre `#d3a372` |
| Líneas del cuerpo (filas, separador vertical) | vertical `#956821`, filas `#a27a3a` |
| Banda de relacionadas | `#80a2c0`, patrón `#6d88a3` |
| Etiquetas de categoría | naranja `#c26901`, ladrillo `#983511`, marino `#040b39` |

Ocre `#d3a372` sobre crema da ~2.2:1 de contraste: **no pasa AA** ni como texto grande. Usarlo solo en títulos grandes y confirmar
con diseño o oscurecerlo (p. ej. `#a8773d` ≈ 3.7:1 pasa AA para texto grande).
El blanco sobre `#80a2c0` da ~2.7:1: igual, solo títulos grandes, o confirmar un tono más oscuro.

## Datos

Todo existe en el esquema salvo lo marcado:
- Tiempos, personas, ingredientes y grupos: igual que v1.
- "Paso N": sale de las `instructions` (Markdown con lista numerada, como las genera el parser `1. …\n2. …`). Cada
  elemento `<li>` del `<ol>` se pinta con el encabezado "Paso N"; si las instrucciones no son una lista, se muestran
  como hoy.
- Casillas de ingredientes: solo estado local en el navegador (no se guarda). Pendiente de confirmar si debe recordarse.
- **Recetas relacionadas**: no hay consulta. Opciones: (a) mismas clasificaciones (`terms`) con PocketBase, sin servidor
  nuevo; (b) similitud por embeddings, que ya calcula `server/graph.go` (`graphNeighbors`), expuesta en una ruta nueva.
- **Etiqueta de categoría** de la tarjeta: ¿qué taxonomía es "Antojitos/Guisados/Postres" y de dónde sale su color?
  Hoy no hay color por término. Preguntar a diseño.

## Diferencias con lo construido (2026-11-07)

Lo construido sigue v1 (`features/recetas/components/`, `app/(publico)/recetas/[slug]/page.tsx`).

| Zona | Construido (v1) | v2 | Cambio |
|---|---|---|---|
| Hero, proporción | foto 580 / panel 860 | foto 670 / panel 770 | `RecipeHeader`: columnas `670fr 770fr` |
| Dificultad | chip arriba a la derecha | no aparece | quitar el chip (o confirmar con diseño) |
| Chips de términos | juntos a la izquierda (`gap-x-6`) | repartidos a lo ancho | `RecipeTerms`: `justify-between` en `lg` |
| Tiempos | en el cuerpo, uno por renglón (`RecipeTimes`) | barra de 3 celdas con íconos dentro del hero | mover `RecipeTimes` al panel; íconos de `lucide-react` (`ChefHat`, `CookingPot`, `Timer`) |
| Título "Ingredientes" | sans semibold 36 px, café | serif itálica ocre | token ocre nuevo + `font-receta italic` |
| Personas | ícono de personas | ícono de cubiertos, entre líneas | `UtensilsIcon` |
| Lista de ingredientes | texto corrido sin líneas | filas con línea y casilla a la derecha | `IngredientList` como cliente pequeño con `<input type="checkbox">` y `<label>` (estado local) |
| Grupos | sans semibold 30 px | serif itálica ocre 28 px | estilos |
| Separador de columnas | espacio (`gap-27`) | línea vertical dorada | `border-r` en la columna de ingredientes |
| "Preparación" | sans semibold 20 px | serif itálica ocre 40 px con línea inferior | estilos |
| Pasos | `<ol>` numerado, justificado | "Paso N" como encabezado de cada paso, sin justificar | `Markdown` con `components.li` propio solo para las instrucciones |
| Recetas relacionadas | no existe | banda azul con 3 tarjetas | consulta nueva + componente; ver "Datos" |
| Historia, nutrición, galería, memorias, variantes, corazón | debajo del cuerpo | no aparecen | se quedan debajo hasta que diseño diga otra cosa |
| Cenefa | con sombra en relieve | sin sombra | se queda la sombra (pedido del usuario) |

Lo que ya coincide: panel vino con talavera, título serif itálica, resumen, "Compartida por", chips con borde blanco,
fondo crema, texto café, ancho máximo del contenido, cabecera y pie.

### Decisiones (usuario, 2026-11-07)
1. **Contraste**: diseño ajusta los colores; no se oscurecen en código. El fondo del cuerpo es
   `../assets/recipe-show/background.png` (mosaico de flores doradas) con un **velo de color translúcido** encima; el ocre
   de los títulos sale de ese velo. El color del velo será dinámico (se define después), así que velo y acento van en
   variables CSS (`--color-receta-velo`, `--color-receta-acento`) con los valores muestreados por ahora.
2. **Recetas relacionadas**: por similitud de contenido (embeddings de `graph.go`) más región y ocasión compartidas.
   Ruta nueva `GET /api/sobremesa/recipes/{id}/related?limit=3`.
3. **Etiqueta de categoría**: sale de la taxonomía de la receta (tipo de platillo, `dish_type`); los términos tienen
   una columna nueva `color` (hex). Sin color, la etiqueta usa el vino del panel.
4. **Dificultad**: sin respuesta; se sigue el mock (no se muestra en el hero).
5. **Casillas**: se recuerdan en `localStorage` por receta.

## Menú de cuenta con sesión (`HamburgerMenuSesión.png`, 644 × 1024)

Es idéntica, píxel por píxel, a la captura de `357:3947` (ya implementado en `components/layout/AccountSheet.tsx`).
**Decisión**: se abre como hoja lateral también en escritorio (igual que el menú de hamburguesa), en lugar del
desplegable `AccountDropdown`. Por lo demás: "Mis eventos" y "Calendario" siguen fuera de alcance y la ortografía se corrige en la UI. Lo construido usa
las mismas fuentes (Poppins), tamaños y líneas.
