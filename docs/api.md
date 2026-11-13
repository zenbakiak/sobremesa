# API de Sobremesa

Base: `https://<instancia>/api`. Es la API REST estándar de PocketBase más las rutas propias en `/api/sobremesa/*`.
Referencia completa de la API genérica: <https://pocketbase.io/docs/api-records/>. Clientes: SDK
[`pocketbase`](https://www.npmjs.com/package/pocketbase) (web, Node, React Native) y SDK de Dart (Flutter).

## Autenticación

```ts
import PocketBase from "pocketbase";
const pb = new PocketBase("https://api.sobremesa.mx");

// Registro abierto: el servidor fuerza role = "author" aunque el cliente mande otro.
await pb.collection("users").create({ email, password, passwordConfirm: password, name: "Ana" });
await pb.collection("users").authWithPassword(email, password);
await pb.collection("users").authWithOAuth2({ provider: "google" }); // si está configurado en el dashboard
pb.authStore.token; // JWT, va en el header Authorization en cada petición
```

```bash
curl -X POST $API/collections/users/auth-with-password \
  -H 'content-type: application/json' -d '{"identity":"ana@ejemplo.mx","password":"secreto123"}'
```

## Rutas propias

### `GET /api/sobremesa/search`

Búsqueda híbrida sobre las recetas **publicadas**. No requiere sesión.

| Parámetro | Ejemplo | Significado |
|---|---|---|
| `q` | `cabrito al pastor` | Texto libre: FTS5 sin acentos + similitud semántica, fusionados con RRF |
| `terms` | `dish_type:soup,dish_type:stew,season:cuaresma_mx` | `taxonomía:valor`, separados por coma. Dentro de una misma clasificación basta **uno** (O); entre clasificaciones deben cumplirse **todas** (Y). Los valores que no existen se ignoran; si ninguno de una clasificación existe, no hay resultados |
| `ingredients` | `pollo,papa,espinaca` | Claves de ingredientes canónicos. **Todos** deben estar en la receta |
| `difficulty` | `easy` | `easy` · `intermediate` · `advanced` |
| `page`, `perPage` | `2`, `24` | Paginación (`perPage` ≤ 60) |

Respuesta:

```json
{
  "page": 1, "perPage": 24, "hasMore": false,
  "items": [{
    "id": "vgon56mptva8rza", "title": "Glorias de Linares", "slug": "glorias-de-linares",
    "summary": "Dulce de leche quemada de cabra con nuez…", "status": "published",
    "terms": ["…"], "ingredient_lines": [{ "quantity": 1, "unit": "l", "ingredient": "…", "text": "1 l de leche de cabra" }],
    "expand": { "terms": [{ "key": "dessert", "name": { "es": "Postre", "en": "Dessert" } }], "author": { "name": "Ana" } }
  }]
}
```

Sin `q`, ordena por `published_at` descendente. Si el worker no responde, la búsqueda usa solo texto completo.

### `GET /api/sobremesa/graph`

Datos para la vista de grafo (`/grafo`): recetas **publicadas** (máx. `limit`, 300 por defecto y 600 como tope),
las clasificaciones e ingredientes que usan (más los padres en jerarquías, como las regiones) y las relaciones
receta ↔ receta por similitud de contenido (las 3 más cercanas con similitud ≥ `GRAPH_MIN_SIMILARITY`). No requiere sesión.

```json
{
  "taxonomies": [{ "key": "season", "name": { "es": "Temporada" } }, …, { "key": "ingredient", "name": { "es": "Ingredientes" } }],
  "terms":   [{ "id": "…", "key": "dia_de_muertos_mx", "name": { "es": "Día de Muertos" }, "taxonomy": "season" },
              { "id": "ing:…", "key": "huevo", "name": { "es": "Huevo" }, "taxonomy": "ingredient" }],
  "recipes": [{ "id": "…", "title": "Pan de Muerto", "slug": "pan-de-muerto", "terms": ["…", "ing:…"] }],
  "links":   [{ "source": "…", "target": "…", "s": 0.82 }]
}
```

Los ingredientes llevan el prefijo `ing:` en su id para no chocar con los de `terms`.

### `GET /api/sobremesa/recipes/{id}/related`

Recetas **publicadas** parecidas a `{id}` (la banda "Más recetas" de la receta). `{id}` debe estar publicada; si no
existe o no lo está, 404. `limit` entre 1 y 12, 3 por defecto. No requiere sesión.

Puntaje = similitud coseno de los embeddings (0 si alguna receta no tiene vector) + 0.1 por cada término compartido de
`region` y de `occasion`. Orden descendente; empates (y recetas sin puntaje) por `published_at` más reciente, así la banda
nunca queda vacía mientras haya otras recetas publicadas.

```json
{ "items": [{ "id": "…", "collectionId": "sm_recipes", "title": "Empanadas de calabaza", "slug": "empanadas-de-calabaza",
              "cover": "portada_abc123.jpg",
              "label": { "key": "dessert", "name": { "es": "Postre", "en": "Dessert" }, "color": "#983511" } }] }
```

`cover` es el nombre de archivo de la portada (`""` si no hay; URL: `/api/files/{collectionId}/{id}/{cover}`).
`label` es el primer término `dish_type` de la receta con su `color` (`""` si no tiene), o `null` si no tiene ninguno.
El `color` de los términos (`#rrggbb`, opcional) se edita en el dashboard `/_/`.

### Impresiones, vistas y corazones

Un *target* es `recipes/<id>`, `recipes/<id>/<archivo de la galería>`, `notes/<id>` o `media/<id>`. Solo cuenta el
contenido publicado. Sin sesión, el navegador manda un id aleatorio propio en `X-Visitor` (16–64 caracteres
`[A-Za-z0-9_-]`); el servidor solo guarda su hash. Los bots (por User-Agent) no cuentan.

| Ruta | Quién | Qué hace |
|---|---|---|
| `POST /api/sobremesa/track` `{"event": "impression" \| "view", "targets": [...]}` | cualquiera | Hasta 100 targets. Una vez por persona, evento, target y día. `204` |
| `POST /api/sobremesa/like` `{"target", "liked": true \| false}` | sesión o `X-Visitor` | Pone o quita el corazón (idempotente). `{"likes": 3, "liked": true}` |
| `GET /api/sobremesa/stats?targets=a,b` | cualquiera | Totales públicos: `{"a": {"impressions", "views", "likes", "liked"}}`. `liked` es de quien pregunta |
| `GET /api/sobremesa/stats/daily?targets=a,b&days=30` | autor del contenido, `editor`, `admin` | `{"a": {"total": {…}, "days": [{"day": "2026-10-16", "impressions", "views", "likes"}]}}`. `404` si algún target no es tuyo |

`likes` por día es neto (corazones dados menos retirados ese día).

### `GET /api/sobremesa/health`

`{"status":"ok"}`, para monitoreo.

## Colecciones (API genérica)

| Colección | Lectura pública | Escritura | Notas |
|---|---|---|---|
| `users` | perfil (sin email) | el propio usuario; `admin` | `role` solo lo cambia un admin |
| `taxonomies`, `terms` | ✅ | `admin` | La taxonomía editable |
| `ingredients` | ✅ | `editor`, `admin` | Catálogo canónico con `aliases` |
| `recipes` | solo `published` | autor (solo en `draft`); `editor`/`admin` | Flujo editorial abajo |
| `notes` | solo `published` | autor (solo en `draft`); `editor`/`admin` | Receta opcional (propia o publicada), `embeds`, mismo flujo editorial que las recetas |
| `media` | si la nota está publicada | autor de la nota (solo con la nota en `draft`); `editor`/`admin` editan, `admin` borra | Un archivo (foto, audio, video, PDF; 200 MB) con `title`, `description`, `tags` |
| `stats`, `stats_daily`, `likes` | ❌ | ❌ | Internas; se leen con `/api/sobremesa/stats` |
| `imports` | solo el dueño | crear (dueño) | El archivo es **protegido** (se descarga con token) |
| `recipe_index` | ❌ | ❌ (solo superusuario o worker) | Interno: texto indexado y vector |
| `speech_audio` | si la receta o la nota está publicada | ❌ (solo superusuario o worker) | Voz pre-generada (MP3) por sección; ver abajo |

### Flujo editorial (`recipes` y `notes`)

Estados: `draft` → `in_review` → `published`, más `archived`. Lo revisan los hooks de `server/recipes.go` y `server/notes.go`.

| Quién | Transiciones permitidas | Contenido |
|---|---|---|
| autor (`author`) | crear en `draft` o `in_review`; `draft → in_review`, `draft → archived`, `in_review → draft`, `published → draft` (despublicar), `published → archived`, `archived → draft` | Solo edita en `draft`. En otro estado, cualquier cambio que no sea `status` → `403` |
| `editor`, `admin` (y superusuarios) | cualquiera | Siempre |

- `media` de una nota es contenido de la nota: el autor solo crea, edita o borra sus archivos mientras la nota está en
  `draft`; si no, `403` con `"Solo los borradores se editan; regrésalo a borrador primero."` (hook en `server/notes.go`).
- `review_note` (observaciones al devolver) solo la escriben editor y admin (`403` para el autor); se vacía al publicar.
- `slug` lo asigna el servidor: si el autor lo manda (al crear o al editar) con un valor distinto del actual, `403`.
- Mandar un campo JSON igual a como se leyó (p. ej. `nutrition`) no cuenta como cambio de contenido.
- `cover` de recetas: hasta 2 MB para usuarios (`400` con `data.cover.code = "validation_file_size_limit"`);
  el importador y el dashboard (superusuarios) conservan el tope del campo, 10 MB.
- **Enviar a revisión** (entrar a `in_review`, lo haga quien lo haga) exige:
  - recetas: `title`, `servings ≥ 1`, un término de la taxonomía `region` en `terms`, `ingredients_text` e
    `instructions` no vacíos, `cover`, `shared_by` no vacío o `own_recipe = true`, `sharer_story` y `memory` de
    100 a 1000 caracteres;
  - notas: `title`, `kind` y `body`.

  Si falta algo, `400` con un error por campo (mismo formato que la validación de PocketBase):

  ```json
  { "status": 400, "message": "Faltan datos para enviar a revisión.",
    "data": { "cover": { "code": "validation_required", "message": "Este dato es obligatorio para enviar a revisión." },
              "terms": { "code": "validation_missing_region", "message": "Elige la región de la receta." },
              "memory": { "code": "validation_length_out_of_range", "message": "Debe tener entre 100 y 1000 caracteres." } } }
  ```
- **Slug de recetas**: fijo una vez asignado. Las que crea una persona por la API no tienen slug mientras son borrador;
  al entrar por primera vez a `in_review` (o `published`) reciben `título-estado[-municipio]`
  (p. ej. `cabrito-al-pastor-nuevo-leon-monterrey`; municipio = término de `region` hijo del estado), con `-2`, `-3`…
  si ya existe. Las que crean el importador (worker) o el dashboard reciben el del título al crearse. Notas: slug del
  título al crearse.
- Campos de la plataforma en `recipes`: `ingredients_text` (texto tal como se escribió; la web manda además las
  `ingredient_lines` que salen del parser, con `ingredient` enlazado), `shared_by`, `own_recipe`, `sharer_story`,
  `memory`, `manuscript_photo`, `family_photo` (imagen ≤ 2 MB) y `wizard_step` (0–3).

### Voz pre-generada (`speech_audio`, PRD-09)

El worker convierte en MP3 (Piper + ffmpeg) cada sección que la web lee en voz alta de una receta o nota publicada.
Nunca se sintetiza en la ruta de lectura ni hay endpoint que sintetice texto arbitrario.

- `speech_audio`: `recipe` o `note` (relación opcional; al borrar el padre se borran sus audios), `section`
  (≤ 100; claves de `speechSections` en `packages/shared`: `ingredients`, `step:3`, `notice:3`, `memory`…), `hash`
  (de las oraciones + voz + parámetros, `speechHash`), `voice`, `params` (JSON obligatorio ≤ 2 KB: los parámetros
  exactos que entraron al hash, p. ej. `{"sentence_silence": 0.35}`), `audio` (un archivo `audio/mpeg` ≤ 5 MB) y
  `duration_ms`. Índice único (`recipe`, `note`, `section`): una fila por sección.
- Para saber si un audio sigue vigente, la web calcula `speechHash(oraciones actuales de la sección, fila.voice,
  fila.params)` y lo compara con `fila.hash`; si no coincide, el texto cambió y el ▶ de esa sección no se muestra.
- Reglas: list/view `recipe.status = "published" || note.status = "published"` (un anónimo o `reader` no ve audios de
  borradores); create/update/delete `null` (solo superusuario: el worker). El archivo es público como el resto de los
  archivos de la receta: `/api/files/speech_audio/{id}/{audio}`. Se guarda en el almacenamiento normal de PocketBase
  (`pb_data/storage` o S3 si está configurado); el worker lo sube por la API, no monta `pb_data`.
- `speech_pending` (bool) en `recipes` y `notes` (hook en `server/speech.go`, en todo guardado: API, worker o
  dashboard): pasa a `true` cuando el registro se publica y, estando publicado, cuando cambia lo que se lee: en
  recetas `title`, `instructions`, `ingredients_text`, `ingredient_lines`, `story`, `servings` o `yield`; en notas
  `title` o `body`. Otros campos (`cover`, `summary`, `terms`…) no lo marcan.
- Solo un superusuario (el worker) escribe `speech_pending` por la API; si un usuario lo manda con un valor distinto
  del actual, `403`. El worker lo pone en `false` al terminar (`PATCH {"speech_pending": false}`); el hook no lo
  vuelve a marcar porque ese cambio no toca lo que se lee.
- Flujo: publicar o editar → `speech_pending = true` → el worker toma uno por ciclo, regenera las secciones cuyo
  `hash` cambió, borra las que ya no existen y pone `speech_pending = false` → la web muestra el ▶ de una sección solo
  si su `hash` coincide con el texto actual. Sin pendientes, el worker también toma (uno por ciclo) los registros
  publicados con filas de otra `voice` u otros `params`, así que cambiar la voz o el silencio los regenera poco a poco.

### Ejemplos

```ts
// Crear borrador (author = el usuario en sesión, lo exige la API rule)
const r = await pb.collection("recipes").create({
  title: "Cabrito al pastor",
  author: pb.authStore.record!.id,
  ingredient_lines: [{ quantity: 1, unit: "pieza", text: "1 cabrito de leche", ingredient: cabritoId }],
  instructions: "1. Ensartar el cabrito.\n2. Asar a la leña 3 horas.",
  terms: [mainDishId, nuevoLeonId],
});

// Enviar a revisión (author: draft → in_review; 400 si falta algo, ver Flujo editorial). Publicar solo lo puede hacer un editor.
await pb.collection("recipes").update(r.id, { status: "in_review" });

// Una nota sobre la receta, con un video y un audio de la abuela
const n = await pb.collection("notes").create({
  recipe: r.id, author: userId, kind: "memory", title: "Así lo hacía mi abuela",
  embeds: ["https://www.youtube.com/watch?v=dQw4w9WgXcQ"], // el servidor guarda {url, provider, src}
});
await pb.collection("media").create({ note: n.id, file: audioFile, title: "La abuela Chela", description: "Linares, 1987" });
await pb.collection("notes").update(n.id, { status: "in_review" }); // un editor la publica

// Importar un documento
await pb.collection("imports").create({ user: userId, file: pdfFile }); // el worker lo procesa
pb.collection("imports").subscribe("*", (e) => console.log(e.record.status)); // realtime

// Listar recetas de una temporada con la API genérica (alternativa a /search)
await pb.collection("recipes").getList(1, 20, {
  filter: pb.filter("status = 'published' && terms ~ {:t}", { t: navidadId }),
  expand: "terms,author", sort: "-published_at",
});
```

URL de archivos: `/api/files/{collectionId}/{recordId}/{filename}?thumb=600x400`.

## Nutrición

`recipes.nutrition` siempre viene calculada por el servidor:

```json
{ "per_serving": { "kcal": 637, "protein": 13.9, "carbs": 86.8, "sugars": 38.6, "fat": 26.2, "sat_fat": 14.6, "fiber": 2, "sodium_mg": 102 },
  "per_100g": { "kcal": 326, … }, "total_g": 1562, "servings": 8, "counted": 12, "quantified": 12, "missing": [] }
```

- Para ajustarla a mano: `PATCH recipes/:id` con `{"nutrition": {"per_serving": {…}}, "nutrition_manual": true}`.
- Para volver al cálculo automático: `{"nutrition_manual": false}`.
- Si cambian `nutrients` o `units` de un ingrediente, se recalculan las recetas automáticas que lo usan.

## Color de la receta

`recipes.color` es `"rgba(r, g, b, 0.70)"` o `""`: el color predominante de `cover`, oscurecido para que el texto
claro se lea (detalle en `docs/arquitectura.md`, sección 10d). Lo calcula el servidor al crear la receta o cambiar
su portada; sin portada, o si la foto es toda gris o no se puede leer, queda vacío.
No se escribe por la API: el `color` que mande cualquiera (autor, editor o superusuario) se ignora, y mandarlo no
cuenta como cambio de contenido.

## Errores

Formato estándar de PocketBase: `{"status": 403, "message": "Cambio de estado no permitido: in_review → published", "data": {}}`.
`404` también significa "existe, pero no tienes permiso de verlo" (por ejemplo, un borrador ajeno).
