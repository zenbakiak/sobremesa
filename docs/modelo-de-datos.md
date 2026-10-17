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
Artículos independientes (memorias, poemas, historias) que pueden pertenecer a **una** receta (`recipe`, opcional; una
receta tiene muchas notas). Si se borra la receta, la nota queda sin receta. Campos: `title`, `slug` (lo genera el
servidor), `kind` (`story` | `poem` | `memory`, opcional), `summary`, `body` (Markdown), `cover`, `embeds`, `terms`,
`tags`, y el flujo editorial de las recetas (`status`, `review_note`, `published_at`).
`embeds` es `[{url, provider, src}]`: el cliente manda solo los enlaces y el servidor (`server/embeds`) acepta YouTube,
Vimeo, Instagram, TikTok, Facebook, Spotify, SoundCloud y X, y construye `src` (el URL del iframe) sin llamadas externas.

### `media`
Cada foto, audio, video o PDF de una nota es un registro: `note`, `file` (hasta 200 MB), `title`, `description`, `tags`
y `sort`. Ser registro le da su propio id para corazones y vistas. Se borra con su nota.

### `stats`, `stats_daily`, `likes` (internas) y tabla `stats_seen`
Impresiones, vistas y corazones por `target`: `recipes/<id>`, `recipes/<id>/<archivo de la galería>`, `notes/<id>` o
`media/<id>`. `stats` guarda los totales, `stats_daily` un renglón por target y día (hora de Monterrey) y `likes` quién
dio corazón (`u:<id de usuario>` o `v:<sha256 del id anónimo del navegador>`). `stats_seen` evita contar dos veces a la
misma persona el mismo día y se limpia a diario. Sin API rules: solo las escribe y lee `server/stats.go`.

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
