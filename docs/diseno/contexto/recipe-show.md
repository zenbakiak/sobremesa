# Detalle de receta ("Recipe Show")

> **Reemplazado por `recipe-show-v2.md`** (2026-11-07). Se conserva como historial; implementa contra v2.

Fuente: `Recipe Show.pdf`, exportado de Figma por diseño (no está en el archivo de Figma; sin nodo, no gasta lecturas).
Captura: `../capturas/recipe-show.png` (1440 × 2597, escritorio). Imágenes incrustadas: `../assets/recipe-show/`
(`img-002.jpg` es la foto de ejemplo del pozole; `img-000.jpg` es otra foto). No hay versión móvil.

El texto del PDF está convertido a curvas: fuentes y colores se leyeron de la imagen, no de datos.

## Estructura (de arriba abajo, medidas en px de la captura de 1440)

1. **Cabecera y cenefa**: las mismas de inicio (`247-92274-header.md`, `247-92284-cenefa.md`).
2. **Hero** (y ≈ 162–790, ~630 px de alto), dos columnas sin separación:
   - Izquierda (x 0–580): foto de portada (`cover`) a sangre, `object-fit: cover`.
   - Derecha (x 580–1440): panel color vino `#874d4a` con patrón de flores de talavera en `#7c3e36` (sutil, repetido en rejilla).
     Contenido, alineado a la izquierda con ~50 px de margen:
     - Arriba a la derecha: chip con borde blanco "Dificultad Intermedia" (texto en negritas).
     - Título en serif **itálica** grande (~70 px), color `#faf6f0`.
     - Resumen (~18 px, justificado), color `#faf6f0`.
     - "Compartida por {nombre del autor}".
     - Fila de chips con borde blanco (pill, ~1 px) con los términos de taxonomía: "Mexicana", "Nuevo Leon", "Hervido", "Todo el año".
   - Nota: en la captura se ven dos rectángulos de otro tono dentro del panel (arriba a la derecha y abajo); parecen restos de capas de Figma, no se implementan.
3. **Cuerpo** sobre fondo crema `#fcf9e9`, texto café `#5f4e3a`, dos columnas:
   - Izquierda (x ≈ 70–430):
     - Tiempos, uno por renglón, semibold: "Preparación 45 min", "Cocción 45 min", "Tiempo total 1 h y 35 min".
     - "Ingredientes" (título ~34 px) y debajo ícono de personas + "6 personas".
     - Lista de ingredientes sin viñetas, un renglón por línea (`ingredient_lines[].text`).
     - Subtítulos de grupo ("Para la salsa", ~28 px) que salen de `ingredient_lines[].group`.
   - Derecha (x ≈ 540–1400): "Preparación" (título pequeño) y las instrucciones en párrafos justificados (~20 px, interlineado ~1.5).
4. **Pie**: el mismo de inicio (`337-5843-footer.md`).

## Colores medidos

| Uso | Color |
|---|---|
| Fondo de página | `#fcf9e9` (el mismo crema de inicio) |
| Fondo de cabecera | `#fefdfb` |
| Panel del hero | `#874d4a` |
| Patrón del panel | `#7c3e36` |
| Texto sobre el panel | `#faf6f0` (chips con borde `#ffffff`) |
| Texto del cuerpo | `#5f4e3a` (el mismo café del pie) |

El vino `#874d4a` es color nuevo: no está en la paleta de `218:92`. Agregarlo como token (`--wine` o similar).
Contraste de `#faf6f0` sobre `#874d4a` ≈ 6.1:1 y del café `#5f4e3a` sobre crema ≈ 7.5:1 (ambos pasan AA para texto chico).

## Tipografía

- Logotipo, navegación y pie: igual que inicio (Reenie Beanie, Playfair Display).
- **Hero y cuerpo**: la forma de las letras (serif de transición, "g" de dos pisos, itálica cursiva) **no es Playfair**;
  parece **Source Serif 4** (Google Fonts). Confirmar con diseño antes de agregar la fuente.
  - Título: itálica regular. Chips y tiempos: semibold. Cuerpo: regular.

## Correspondencia con los datos (`recipes`)

| Diseño | Campo |
|---|---|
| Foto | `cover` (miniatura `1200x800`) |
| Dificultad | `difficulty` (`easy` / `intermediate` / `advanced` → texto de `es.json`) |
| Título | `title` |
| Resumen | `summary` |
| Compartida por | `author` → `users.name` |
| Chips | `terms` (expandir; nombre del término) |
| Preparación / Cocción / Total | `prep_minutes`, `cook_minutes`, suma de ambos |
| Personas | `servings` |
| Ingredientes y grupos | `ingredient_lines[].text`, `ingredient_lines[].group` |
| Preparación | `instructions` (Markdown) |

Todo lo del diseño ya existe en el esquema: no hace falta migración.

## No aparece en el diseño (PRD-03 sí lo pide)

Historia (`story`), tabla de nutrición, memorias relacionadas, variantes y corazón. Decidir con diseño dónde van;
mientras tanto, debajo del cuerpo en una sola columna.
