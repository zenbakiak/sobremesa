# Modelo de datos

La fuente de verdad es `server/migrations/collections.json` (campos, índices y API rules) más
`server/migrations/1_initial.go` (extensión de `users`, tabla FTS5 y semilla). Este documento explica el porqué.

## Colecciones

### `users` (auth, de PocketBase)
Campos agregados: `role` (`reader` | `author` | `editor` | `admin`), `bio` y `locale`. Los perfiles son públicos
(nombre, avatar y bio); el correo solo se muestra si `emailVisibility` está activo.

### `taxonomies` y `terms`
Una clasificación (`dish_type`, `season`, `region`, …) y sus valores. `terms.key` es único **dentro** de su
taxonomía (`snack` existe en `dish_type` y en `meal`), por eso en la API los valores se nombran
`taxonomía:valor`. `terms.parent` permite jerarquías (regiones). `terms.meta` guarda datos libres por valor
(tipo, país y periodo de una temporada; la cocina de una región). `active = false` oculta un valor sin
romper las recetas que ya lo usan.

### `ingredients`
Catálogo canónico: `key`, `name` (i18n), `category` (un `term` de `ingredient_category`) y `aliases`
(`["machacado", "carne seca"]`). Lo editan los editores. Para la nutrición:
`nutrients` (por 100 g: `kcal`, `protein`, `carbs`, `sugars`, `fat`, `sat_fat`, `fiber`, `sodium_mg`; `null` = USDA
no lo reporta, se cuenta como 0), `units` (gramos por unidad casera: `{"taza": 125, "pieza": 110, "ml": 1.03}`) y
`nutrition_source` (`USDA FoodData Central #168894 — Wheat flour…`).

### `recipes`

| Campo | Tipo | Nota |
|---|---|---|
| `title`, `summary`, `story`, `instructions` | texto (Markdown en `story` e `instructions`) | |
| `slug` | texto, único | Lo genera el servidor a partir del título (`glorias-de-linares`, `-2` si se repite) |
| `ingredient_lines` | JSON | `[{group?, quantity?, unit?, ingredient?, text, note?}]`; `text` conserva lo que escribió la persona |
| `ingredients` | relación múltiple | **Derivada** por hook de `ingredient_lines[].ingredient`; sirve para filtrar |
| `terms` | relación múltiple | Todas las clasificaciones |
| `tags` | JSON (`string[]`) | Etiquetas libres |
| `difficulty` | select | Propiedad, no taxonomía |
| `prep_minutes`, `cook_minutes`, `servings`, `yield` | números / texto | Normalizados por el parser |
| `source` | texto | Atribución: "Doña Lupe, Linares, 1960" |
| `cover`, `gallery` | archivos | Miniaturas `600x400` y `1200x800` |
| `status`, `review_note`, `published_at` | | Flujo editorial |
| `author` | relación a `users` | Inmutable por API rule |
| `variant_of` | relación a `recipes` | Versiones familiares de una misma receta |
| `nutrition` | JSON | `{per_serving, per_100g, total_g, servings, counted, quantified, missing}`; la calcula el servidor al guardar |
| `nutrition_manual` | bool | `true` = la persona ajustó la tabla; el servidor ya no la recalcula |

### `notes`
`kind` (`story` | `poem` | `memory` | `photo` | `audio` | `video`), `title`, `body` (Markdown), `media`
(hasta 10 imágenes o audios de 50 MB), `video_url` y `sort`. Si se borra la receta, se borran sus notas.

### `imports`
`file` (protegido), `status` (`pending` → `processing` → `done` | `failed`), `recipe` (borrador creado),
`used_llm` y `error`.

### `recipe_index` (interna)
`recipe` (única), `text` (lo indexado), `hash` (sha256 del texto), `vector` (JSON `number[384]`) y `model`.
Solo la leen y escriben los superusuarios (servidor y worker).

### Tabla `recipes_fts` (no es colección)
`fts5(recipe_id UNINDEXED, title, body, tokenize='unicode61 remove_diacritics 2')`. La mantienen los hooks;
`bm25` pondera el título 5 veces más que el cuerpo.

## Cambiar el esquema

1. En desarrollo, edita en el dashboard (`make dev-server` → <http://127.0.0.1:8090/_/>): la migración en Go se
   genera sola en `server/migrations/` (automigrate). También se puede escribir a mano: `cd server && go run . migrate create nombre`.
2. Si cambian campos que usa TypeScript, actualiza `packages/shared/src/types.ts`.
3. Si cambian reglas, actualiza la matriz de [arquitectura §7](arquitectura.md#7-roles-permisos-y-flujo-editorial) y `docs/api.md`.
4. `make check`.

Los **datos** de la taxonomía no se cambian por migración: se editan en `/admin/taxonomia`. La semilla solo corre en instalaciones nuevas.
