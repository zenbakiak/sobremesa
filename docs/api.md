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
| `q` | `algo para este frío de invierno` | Texto libre: FTS5 sin acentos + similitud semántica + intención por clasificación, fusionados con RRF (abajo) |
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
    "expand": { "terms": [{ "key": "dessert", "name": { "es": "Postre", "en": "Dessert" },
                          "expand": { "taxonomy": { "key": "dish_type", "hidden": false } } }], "author": { "name": "Ana" } }
  }]
}
```

Sin `q`, ordena por `published_at` descendente. Si el worker no responde, la búsqueda usa solo texto completo.
Cada término trae `expand.taxonomy` (con `hidden`) para que la web omita los valores de clasificaciones ocultas.

Con `q`, tres listas se fusionan con RRF (k = 60); ninguna filtra, solo ordena:

- **Texto completo** (FTS5, bm25): se quitan palabras vacías en español (`quiero`, `preparar`, `algo`, `para`, `este`,
  `de`…; si solo hay palabras vacías se usan todas) y cada palabra restante entra como prefijo unido con `OR`
  (`"frío"* OR "invierno"*`); las recetas con más palabras suben por bm25. Una sola palabra se busca igual que antes.
  Indexa título, resumen, ingredientes, nombres de clasificaciones, etiquetas, fuente, historia y pasos.
- **Vector** (worker `/embed`): solo si `q` tiene **3 o más palabras con contenido** (sin contar las vacías); con una
  o dos, la similitud de MiniLM es ruido (`camote` quedaría cerca de cualquier receta) y la búsqueda usa solo texto
  completo e intención, así que una palabra que ninguna receta menciona da `items: []`. Se compara contra
  `recipe_index.text`, un texto corto (título, resumen, nombres de clasificaciones y líneas de ingredientes; sin
  historia ni pasos), y se queda solo la cabeza: similitud ≥ `SEARCH_MIN_SIMILARITY` (0.25) **y** a no más de
  `SEARCH_VECTOR_MARGIN` (0.08) de la mejor, máximo 10.
- **Intención por clasificación**: una palabra de `q` que coincide (sin acentos ni mayúsculas; plural, o prefijo de 4+
  letras) con el nombre en español de un `term` o con uno de sus `meta.synonyms` trae las recetas publicadas con ese
  valor, primero las que tienen más valores coincidentes. Un nombre o sinónimo de varias palabras necesita todas.
  Cuentan también los valores inactivos (`terms.active = false`) y los de clasificaciones ocultas
  (`taxonomies.hidden`): ocultar quita el valor de la vista, no de la búsqueda.

### `GET /api/sobremesa/graph`

Datos para la vista de grafo (`/grafo`): recetas **publicadas** (máx. `limit`, 300 por defecto y 600 como tope),
las clasificaciones e ingredientes que usan (más los padres en jerarquías, como las regiones) y las relaciones
receta ↔ receta por similitud de contenido (las 3 más cercanas con similitud ≥ `GRAPH_MIN_SIMILARITY`). No requiere sesión.

```json
{
  "taxonomies": [{ "key": "season", "name": { "es": "Temporada" } }, …, { "key": "ingredient", "name": { "es": "Ingredientes" } }],
  "terms":   [{ "id": "…", "key": "dia_de_muertos_mx", "name": { "es": "Día de Muertos" }, "taxonomy": "season" },
              { "id": "ing:…", "key": "huevo", "name": { "es": "Huevo" }, "taxonomy": "ingredient" }],
  "recipes": [{ "id": "…", "title": "Pan de Muerto", "slug": "pan-de-muerto", "terms": ["…", "ing:…"], "memories": 2 }],
  "links":   [{ "source": "…", "target": "…", "s": 0.82 }]
}
```

Los ingredientes llevan el prefijo `ing:` en su id para no chocar con los de `terms`.
`memories` es el número de notas publicadas (memorias) de la receta; `0` si no tiene.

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
`label` es el primer término `dish_type` **activo** de la receta con su `color` (`""` si no tiene), o `null` si no tiene ninguno o si la clasificación `dish_type` está oculta (`taxonomies.hidden`).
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

### `GET /api/sobremesa/likes/mine`

Los corazones de quien tiene sesión (los anónimos no se listan), para `/plataforma/guardados`. Sin sesión, `401`.

| Parámetro | Ejemplo | Significado |
|---|---|---|
| `type` | `recipes` | `recipes` o `notes` (obligatorio; otro valor → `400`) |
| `page` | `2` | Página, 25 por página (1 por defecto) |

```json
{ "items": [{ "target": "recipes/vgon56mptva8rza", "id": "vgon56mptva8rza", "day": "2026-11-14" }],
  "page": 1, "totalPages": 1 }
```

Más recientes primero: `likes` no guarda hora, así que el orden es por `day` (día en Monterrey) descendente y, dentro
del mismo día, el último corazón dado primero. Solo corazones a la receta o nota misma (no a fotos de galería ni a
`media`). Se omite lo que ya no existe o no está publicado (en notas, también si su receta dejó de estarlo, como en
`/memories`). La web carga los registros por `id` con el SDK.

### `GET /api/sobremesa/memories`

Los recuerdos (`notes`) **publicados** de recetas **publicadas**, para los álbumes (`/recetas/[slug]/memorias`,
`/memorias`, `/memorias/[slug]`) y los perfiles (`/perfil/[id]/memorias`). No requiere sesión. Las notas viejas sin
receta no aparecen.

| Parámetro | Ejemplo | Significado |
|---|---|---|
| `recipe` | `cabrito-al-pastor` | Slug de la receta; solo sus recuerdos y agrega `summary`. Si no existe o no está publicada, `404` |
| `kind` | `poem` | `memory` · `poem` · `quote` · `photo_set` · `illustration_set` · `video` · `audio` · `story`; otro → `400` |
| `slug` | `la-tia-chela` | Slug de la nota: devuelve solo esa (en `items`); `404` si no existe o no está publicada |
| `author` | `p8k2m4n6q1w3e5r` | Id de `users`: solo sus recuerdos (id desconocido → `items` vacío) |
| `before` | `MjAyNi0x…` | El `next` de la página anterior; cursor inválido → `400` |
| `page` | `2` | Paginación por número (1 por defecto), `limit` por página; agrega `page`, `totalPages` y `totalItems`. Con `before` a la vez → `400`. Fuera de rango → `items` vacío |
| `limit` | `20` | De 1 a 50, 20 por defecto |

Orden `published_at` descendente y, en empate, `id` descendente; el cursor codifica ambos, así las páginas no repiten ni
saltan recuerdos. `next` es `null` en la última página (también viene con `page`).

Con `page` (p. ej. `?author=p8k2m4n6q1w3e5r&page=2&limit=20`) la respuesta agrega
`"page": 2, "totalPages": 3, "totalItems": 47`; `totalItems` cuenta con los mismos filtros.

```json
{
  "items": [{
    "id": "k3m9xq2v7t1pzab", "slug": "la-tia-chela", "kind": "photo_set", "title": "La tía Chela",
    "body": "Cada Navidad…", "attribution": "", "signature": "Ana", "author": "p8k2m4n6q1w3e5r",
    "published_at": "2026-11-14 18:03:12.511Z",
    "embeds": [],
    "recipe": { "id": "vgon56mptva8rza", "slug": "cabrito-al-pastor", "title": "Cabrito al pastor" },
    "media": [{ "id": "p0q8w7e6r5t4y3u", "file": "mesa_a1b2c3d4e5.jpg",
                "url": "/api/files/sm_media/p0q8w7e6r5t4y3u/mesa_a1b2c3d4e5.jpg",
                "title": "La mesa en 1998", "alt": "Tamales en una mesa de madera", "description": "", "sort": 0 }],
    "stats": { "likes": 3, "views": 41 },
    "liked": true,
    "saved": false
  }],
  "next": "MjAyNi0xMS0xNCAxODowMzoxMi41MTFafGszbTl4cTJ2N3QxcHphYg",
  "summary": { "memories": 12, "people": 7 }
}
```

- `signature`: la firma de la nota o, si está vacía, el `name` público del autor.
- `author`: el id (`users`) de quien subió el recuerdo, para enlazar a su perfil aunque la firma diga otro nombre.
  `""` si la persona canceló su cuenta (PRD-20): no hay perfil que enlazar y la firma ya dice "Invitadx".
  Nunca su registro ni su correo.
- `embeds`: como en `notes.embeds` (`[{url, provider, src}]`), `[]` si no hay.
- `media`: ordenada por `sort`; `url` es relativa a la base del servidor (agrega miniatura con `?thumb=600x400`).
- `stats`: totales de `notes/<id>` (ver arriba). `liked` solo viene con sesión o `X-Visitor`; `saved` (en
  `bookmarks`) solo con sesión.
- `summary` (solo con `recipe`): `memories` = recuerdos publicados de la receta, `people` = autores distintos. No
  depende de `kind` ni de la página.

### `GET /api/sobremesa/profiles/{id}`

Perfil público de una persona (`/perfil/[id]`, PRD-17). No requiere sesión. `404` si el id no existe en `users` o si
la cuenta se canceló (`deleted = true`, PRD-20).

```json
{ "id": "p8k2m4n6q1w3e5r", "name": "Mariana Ortega", "avatar": "foto_a1b2c3d4e5.jpg", "bio": "Cocinera de Linares…",
  "recipes": 4, "likes": 31, "show_favorites": true }
```

- `avatar`: nombre del archivo en `users` (`""` sin foto); URL `/api/files/_pb_users_auth_/<id>/<avatar>`.
- `recipes`: recetas `published` de la persona.
- `likes`: suma de `stats.likes` de lo suyo que está publicado: sus recetas publicadas (`recipes/<id>`) y las fotos que
  siguen en su galería (`recipes/<id>/<archivo>`), los `media` de esas recetas, sus recuerdos publicados de receta
  publicada (`notes/<id>`) y los `media` de esos recuerdos. Lo despublicado deja de sumar (y vuelve si se republica).
- Nunca devuelve correo, `role` ni `locale`.

### `GET /api/sobremesa/profiles/{id}/favorites`

Recetas **publicadas** a las que la persona dio corazón (`likes` con `liker = "u:<id>"` y `target = "recipes/<id>"`;
no cuentan los corazones a fotos de galería), para `/perfil/[id]/favoritos`. `404` si el usuario no existe o canceló
su cuenta.

| Parámetro | Ejemplo | Significado |
|---|---|---|
| `page` | `2` | Página, 24 por página (1 por defecto); fuera de rango → `items` vacío |

```json
{ "items": [{ "id": "vgon56mptva8rza", "title": "Cabrito al pastor", "…": "…",
              "expand": { "author": { "id": "…", "name": "Ana", "avatar": "", "bio": "" }, "terms": [{ "…": "…", "expand": { "taxonomy": { "…": "…" } } }] } }],
  "page": 1, "totalPages": 2, "totalItems": 30 }
```

- `items`: registros de `recipes` como los da la API de colecciones, con `expand` de `author` y `terms.taxonomy` (como
  `/api/sobremesa/search`); `?expand=` agrega más.
- Orden: del corazón más reciente al más antiguo. `likes` no guarda hora: por `day` (día en Monterrey) descendente y,
  dentro del mismo día, el último corazón dado primero (orden de inserción), como `/likes/mine`.
- Si la persona apagó `show_favorites` y quien pide no es ella (anónimo, otra persona o admin):
  `{ "private": true, "items": [], "page": 1, "totalPages": 0, "totalItems": 0 }`. La propia persona los sigue viendo.

### Correos (PRD-20)

Todos los correos salen con la plantilla activa (`mail_settings.template`: `cenefa`, `mosaico` o `carta`), incluidos
los de PocketBase (verificación y restablecer contraseña), cuyos enlaces apuntan a la web:
`PUBLIC_APP_URL/verificar?token=…` (→ `POST /api/collections/users/confirm-verification {token}`) y
`PUBLIC_APP_URL/restablecer?token=…` (→ `POST /api/collections/users/confirm-password-reset {token, password,
passwordConfirm}`). Correos (`{mail}`): `verify`, `welcome`, `likes`, `follow_up`, `reset_password`, `delete_account`,
`auth_alert`.

- **Inicio de sesión desde un dispositivo nuevo** (`auth_alert`, alerta de PocketBase): sale en español con la
  plantilla activa, con la fecha, IP y navegador, y el botón "Cambiar mi contraseña" → `PUBLIC_APP_URL/recuperar`.
- Los demás correos de PocketBase no salen: OTP y MFA están apagados en `users`, y
  `POST /api/collections/users/request-email-change` responde `403` (la web no ofrece cambiar el correo).
- Las fotos del seguimiento son la miniatura `600x400` de la portada: PocketBase la genera en JPEG (portada JPEG) o
  PNG (cualquier otra, WebP incluida) y la sirve como `image/png`/`image/jpeg` aunque la URL conserve `.webp`.

- **Registro con correo y contraseña** (`POST /api/collections/users/records`): el servidor envía la verificación;
  la web no necesita pedirla. Sin verificar se entra y se navega, pero crear `recipes` o `notes` da `400` (regla
  `@request.auth.verified = true`) y no llegan notificaciones.
- **Reenviar la verificación**: `POST /api/collections/users/request-verification {email}` → siempre `204` (no revela
  si el correo existe); envía como máximo **1 correo por minuto** por cuenta (los demás se ignoran en silencio).
- **Bienvenida**: una sola vez, al confirmar la verificación; con OAuth, al crear la cuenta.
- **Corazones** (cron diario 9:00 Monterrey) y **seguimiento** (lunes 10:00): solo a cuentas con
  `email_notifications = true`, correo verificado y sin cancelar. Llevan el enlace de baja y las cabeceras
  `List-Unsubscribe` / `List-Unsubscribe-Post: List-Unsubscribe=One-Click`.
- Bienvenida, contraseña y baja de cuenta son transaccionales: se envían siempre.
- Sin SMTP configurado (`SMTP_HOST` vacío), los correos se registran en el log del servidor en vez de enviarse.

#### `GET /api/sobremesa/mail/preview/{template}/{mail}`

Solo `admin` (o superusuario): `401` sin sesión, `403` sin rol, `404` si la plantilla o el correo no existen.
Devuelve el HTML del correo con datos de ejemplo (`text/html`, para el `srcdoc` de un iframe: un iframe con `src` no
manda el token). Con `?format=json` → `{ "subject": "…", "html": "…", "text": "…" }`.

#### `POST /api/sobremesa/mail/test`

Solo `admin`. Body `{ "template"?: "carta", "mail"?: "likes" }` (por defecto la plantilla activa y `welcome`) →
`200 { "sent_to": "admin@…" }`: envía el correo con datos de ejemplo al correo de quien llama. `400` si la plantilla o
el correo no existen; `500` si el envío falla.

#### `GET|POST /api/sobremesa/mail/unsubscribe?token=…`

Sin sesión. Apaga `email_notifications` de la persona del token (firmado; caduca en 90 días; deja de servir en cuanto
las notificaciones están apagadas o cambia la contraseña).
- `GET` (el enlace del correo) → `303` a `PUBLIC_APP_URL/correos/baja?estado=ok` o `?estado=invalido`.
- `POST` (one-click de `List-Unsubscribe-Post`, o la web; el token en la query o en el body `{token}`) → `204`, o
  `400` si el token está alterado, caducado o ya se usó.

#### `POST /api/sobremesa/account/delete-request`

Con sesión de `users` (`401` sin ella). Envía "¿Te vas?" con el enlace `PUBLIC_APP_URL/cuenta/baja?token=…`
(caduca en 24 h, un solo uso) → `204`. `429` si se pide otra vez antes de un minuto.

#### `POST /api/sobremesa/account/delete`

Sin sesión. Body `{ "token": "…" }` → `204`; `400` si el token está alterado, caducado o ya se usó. La cuenta se
**anonimiza** (el registro de `users` se queda porque `recipes.author` y `notes.author` lo exigen):
- se quedan sus recetas y recuerdos **publicados**, firmados "Invitadx" (`signature` de sus notas queda vacía);
- se borran sus recetas y notas no publicadas (borrador, en revisión, archivadas), guardados, importaciones,
  corazones dados (y se descuentan de `stats`), vínculos OAuth, MFA/OTP;
- `users`: `name = "Invitadx"`, correo imposible (`<id>@cuenta-borrada.invalid`), sin foto ni biografía, `role =
  reader`, sin verificar, notificaciones y favoritos apagados, contraseña aleatoria (todas las sesiones caducan) y
  `deleted = true`: la `authRule` (`deleted = false`) rechaza cualquier inicio de sesión (`400` con contraseña, `403`
  al refrescar) y las rutas de perfil dan `404`. La web debe borrar su sesión y no enlazar a `/perfil/<id>` cuando
  `author.deleted` es `true` (en `/search`, `/profiles/{id}/favorites` y la API de colecciones el registro sigue
  trayendo el id de `author`, con `expand.author` = `{name: "Invitadx", deleted: true, …}`, sin datos personales); en
  `/memories`, `author` llega vacío.

### Taxonomía (issue #152)

Solo `admin` (o superusuario); a cualquier otra persona, con sesión o sin ella, `403`. Nunca se guardan en caché.
Crear y editar taxonomías y términos es la API de colecciones (ver `taxonomies`, `terms` en
[Colecciones](#colecciones-api-genérica)); estas rutas dan lo que la colección no puede.

#### `GET /api/sobremesa/terms/usage`

Cuánto usa cada término, para todos los términos (los que no se usan llegan con ceros), contando registros en
**cualquier estado** (borradores, revisión, publicados, archivados):

```json
{
  "<termId>": { "recipes": 3, "notes": 1, "ingredients": 0, "children": 2 },
  "<termId>": { "recipes": 0, "notes": 0, "ingredients": 0, "children": 0 }
}
```

- `recipes`: recetas con el término en `terms`; `notes`: memorias (notas) con el término en `terms`;
  `ingredients`: ingredientes con `category` = el término; `children`: términos con `parent` = el término.
- Un término se puede borrar solo si los cuatro son `0`.

#### `POST /api/sobremesa/terms/{id}/move`

Body `{ "to": "<termId>" }` → `200`:

```json
{ "recipes": 2, "notes": 1, "ingredients": 1, "children": 1 }
```

Pasa **todo** lo asociado a `{id}` al término `to`, en una transacción, y responde cuántos registros cambió de cada
tipo: en `recipes.terms` y `notes.terms` cambia `{id}` por `to` (si el registro ya tenía `to`, solo se quita `{id}`;
no hay duplicados ni cambia el orden de los demás), en `ingredients.category` y en `terms.parent` de sus hijos
directos. Escribe las relaciones sin pasar por los guardados: no cambian `status`, `published_at`, `author`, `slug`,
nutrición ni `updated`, y no corre el flujo editorial; por eso **no emite eventos de tiempo real** de esos registros
(la pantalla de taxonomía recarga lo que necesite tras la respuesta). Después reindexa las recetas movidas (búsqueda
de texto y `recipe_index`: el texto del vector nombra los términos, así que su vector se vacía y el worker lo
recalcula) e invalida la caché y purga el borde como si se hubieran guardado todos esos registros. `{id}` no se borra:
queda sin uso y el admin lo borra con `DELETE /api/collections/terms/records/{id}`.

| Caso | Respuesta |
|---|---|
| sin sesión o sin rol `admin` | `403` "Solo un admin mueve términos." |
| `{id}` no existe | `404` "No existe ese término." |
| `to` vacío o igual a `{id}` | `400` "Elige otro término como destino." |
| `to` no existe | `400` "El término destino no existe." |
| `to` es de otra taxonomía | `400` "El destino debe ser de la misma taxonomía." |
| `to` es hijo o descendiente de `{id}` (sus hijos pasarían a ser de su propio descendiente) | `400` "El destino no puede estar dentro del término que mueves." |

#### `POST /api/sobremesa/terms/{id}/clear` (issue #154)

Sin body (o `{}`) → `200`:

```json
{ "recipes": 2, "notes": 1 }
```

Quita `{id}` de `recipes.terms` y `notes.terms` de **todos** los registros, en cualquier estado, en una transacción,
y responde cuántas recetas y memorias cambiaron (las que no lo tenían no cuentan; repetirlo da ceros). Los demás
términos de cada registro quedan en su orden. No toca `ingredients.category` ni los términos hijos (`terms.parent`):
siguen apuntando a `{id}`, y para borrarlo hay que moverlos antes (`terms/{id}/move`). Igual que `move`, escribe sin
pasar por los guardados (no cambian `status`, `published_at`, `author`, `slug`, nutrición ni `updated`; no corre el
flujo editorial ni emite eventos de tiempo real), reindexa las recetas que cambiaron (su vector se vacía y el worker
lo recalcula) e invalida la caché y purga el borde de esos registros y del término.

| Caso | Respuesta |
|---|---|
| sin sesión o sin rol `admin` | `403` "Solo un admin quita términos." |
| `{id}` no existe | `404` "No existe ese término." |

### Administración de recetas y personas (PRD-25, issue #155)

Solo `admin` (o superusuario); a cualquier otra persona, con sesión o sin ella, `403`. Nunca se guardan en caché.
Las listas dan lo que la API de colecciones no puede (estadísticas, conteos y orden por ellos); cambiar el rol o
suspender a **una** persona también se hace con la API de colecciones (ver `users` en
[Colecciones](#colecciones-api-genérica)): `PATCH /api/collections/users/records/{id}` con `{ "role": "editor" }` o
`{ "suspended": true }`. No existe borrar recetas ni personas: archivar es la única baja de una receta.

Las listas responden como PocketBase: `{ "items": […], "page": 1, "perPage": 25, "totalItems": 41, "totalPages": 2 }`
(`page` ≥ 1; `perPage` de 1 a 100, `25` por omisión; valores no numéricos usan el de omisión). `sort` es una clave, con
`-` delante para descendente; empates por `id`. Un `sort` desconocido da `400`.

#### `GET /api/sobremesa/admin/recipes`

Las recetas de cualquier persona, **salvo los borradores** (PRD-25, "Privacidad": son trabajo en curso de su autor).
Nunca aparecen, tampoco al filtrar por `q`, `author` o `terms`, ni cuentan en `totalItems`. Las archivadas solo con
`status=archived`.

| Parámetro | Ejemplo | Qué hace |
|---|---|---|
| `q` | `cabrito` | Contiene el texto (sin distinguir mayúsculas en ASCII; `%` y `_` cuentan como texto) en el título **o** en el nombre del autor |
| `status` | `archived` | `in_review`, `published` o `archived`. Sin él: `in_review` y `published`. `draft` u otro valor → `400` "Estado no válido." |
| `author` | `p8k2m4n6q1w3e5r` | Id de `users` |
| `terms` | `id1,id2` | Ids de `terms` separados por coma: la receta debe tener **todos** |
| `sort` | `-views` | `title`, `updated`, `views` o `likes`; por omisión `-updated` |

```json
{
  "items": [{
    "id": "…", "slug": "cabrito-nuevo-leon", "title": "Cabrito", "cover": "cabrito_x1.jpg", "status": "published",
    "author": { "id": "…", "name": "Ana", "avatar": "ana.jpg" },
    "terms": [{ "id": "…", "name": { "es": "Nuevo León", "en": "Nuevo León" }, "taxonomy": "<taxonomyId>" }],
    "updated": "2026-12-06 18:00:00.000Z",
    "impressions": 10, "views": 7, "likes": 3, "saves": 2, "memories": 2
  }],
  "page": 1, "perPage": 25, "totalItems": 1, "totalPages": 1
}
```

- `cover`: nombre del archivo (`""` sin foto); URL `/api/files/recipes/<id>/<cover>`. `author.avatar`: URL
  `/api/files/_pb_users_auth_/<author.id>/<avatar>`. `author` es `null` si la persona ya no existe. `slug` puede ser `""`
  (una receta que nunca se envió a revisión, p. ej. archivada desde borrador).
- `terms`: en el orden de la receta; `taxonomy` es el id (los nombres de taxonomía salen de la colección `taxonomies`).
- Estadísticas (totales, de siempre): `impressions`, `views` y `likes` de `stats` con `target = "recipes/<id>"` (no
  incluyen las fotos de la galería); `saves` = registros de `bookmarks` con ese `target`; `memories` = notas (`notes`)
  con `recipe` = la receta, en cualquier estado. `0` si no hay.

#### `POST /api/sobremesa/admin/recipes/batch`

Body `{ "ids": ["…"], "action": "status" | "add_term" | "remove_term" | "author", "value": "…" }` → `200`:

```json
{ "ok": ["id1", "id2"], "failed": [{ "id": "id3", "error": "Faltan datos: cover, terms." }] }
```

| `action` | `value` | Qué hace |
|---|---|---|
| `status` | `draft`, `in_review`, `published` o `archived` | Cambia el estado. Al pasar a `in_review` o `published` (desde otro estado) exige lo mismo que enviar a revisión (PRD-07); si falta algo, falla con `Faltan datos: <campos>.` (campos en orden alfabético: `cover`, `ingredients_text`, `instructions`, `memory`, `servings`, `shared_by`, `sharer_story`, `terms` = región, `title`) |
| `add_term` | id de `terms` | Agrega el término (si ya lo tiene, no se duplica) |
| `remove_term` | id de `terms` | Quita el término |
| `author` | id de `users` | Cambia el autor (la API de colecciones no deja cambiarlo) |

- Cada receta se guarda con el guardado normal del servidor (sin las reglas de API ni el flujo de autores): se calculan
  `slug`, `published_at`, nutrición y color, se reindexa la búsqueda, se invalida la caché y se emite el evento de
  tiempo real, como al guardar desde el editor. Una receta que ya quedaba igual no se guarda (no cambia `updated`)
  y cuenta en `ok`.
- `ids` sin repetir (los repetidos cuentan una vez); una receta que no existe **o que es borrador** va a `failed` con
  `No existe.` (no se revela que el borrador existe ni se toca); `status` con `value: "draft"` sí se permite: la receta
  pasa a borrador y deja de verse en la lista y en los lotes. Un error
  al guardar (validación de un campo) va a `failed` con su mensaje.

| Caso | Respuesta |
|---|---|
| sin sesión o sin rol `admin` | `403` "Solo un admin administra las recetas." |
| `ids` vacío, con `""` o con más de 100 | `400` "Se esperan de 1 a 100 ids." |
| `action` desconocida (no hay `delete`) | `400` "action debe ser status, add_term, remove_term o author." |
| `status` con otro valor | `400` "El estado debe ser draft, in_review, published o archived." |
| `add_term`/`remove_term` con un término que no existe | `400` "No existe ese término." |
| `author` inexistente, suspendida o cancelada | `400` "La autora o el autor debe ser una cuenta activa." |

#### `GET /api/sobremesa/admin/users`

Todas las personas usuarias (incluidas suspendidas y canceladas).

| Parámetro | Ejemplo | Qué hace |
|---|---|---|
| `q` | `ana` | Contiene el texto en el nombre **o** en el correo (`%` y `_` cuentan como texto) |
| `role` | `editor` | `reader`, `author`, `editor` o `admin` |
| `status` | `suspended` | `active` (ni suspendida ni cancelada), `suspended` (suspendida y no cancelada) o `deleted` (cancelada); otro valor → `400` "status debe ser active, suspended o deleted." |
| `sort` | `name` | `name`, `email` o `created`; por omisión `-created` |

```json
{
  "items": [{
    "id": "…", "name": "Ana", "email": "ana@correo.mx", "avatar": "ana.jpg", "role": "author",
    "suspended": false, "deleted": false, "verified": true, "created": "2026-11-02 15:04:05.000Z",
    "recipes": 2, "memories": 1
  }],
  "page": 1, "perPage": 25, "totalItems": 1, "totalPages": 1
}
```

`recipes` y `memories`: recetas y notas de las que es autora, en cualquier estado.

#### `POST /api/sobremesa/admin/users/batch`

Body `{ "ids": ["…"], "action": "role" | "suspend" | "unsuspend", "value": "<rol>" }` (`value` solo con `role`:
`reader`, `author`, `editor` o `admin`) → `200` con la misma forma `{ ok, failed }`. Se guarda igual que un `PATCH`
del admin (mismos hooks del modelo). Errores: `403` "Solo un admin administra las cuentas.", `400` por `ids` (como
arriba), `400` "action debe ser role, suspend o unsuspend.", `400` "El rol debe ser reader, author, editor o admin.".
En `failed`: `No existe.`, y para la propia cuenta del admin `No puedes suspender tu propia cuenta.` o `No puedes
quitarte el rol de admin.`

#### Suspender

`users.suspended` (bool, `false` por omisión; migración `9p_user_suspended`). Con `true`:

- La `authRule` de `users` es `deleted = false && suspended = false`, así que no puede iniciar sesión. Con credenciales
  válidas, `auth-with-password` (identidad y contraseña correctas) y `auth-with-oauth2` (cuando resuelve a una cuenta
  que ya existe) responden `403` con un código propio para que la web muestre el aviso con el correo de contacto:
  `{"status":403,"message":"Tu cuenta está suspendida.","data":{"account":{"code":"account_suspended","message":"Tu cuenta está suspendida."}}}`
  (hooks en `server/admin.go`). Con contraseña incorrecta o identidad inexistente la respuesta es la genérica de
  siempre (`400` "Failed to authenticate."): no se revela si la cuenta existe ni si está suspendida. Una cuenta
  cancelada (`deleted = true`) recibe la respuesta de PocketBase de siempre aunque también esté suspendida. OTP y MFA
  están deshabilitados en `users`; si se habilitan, necesitan el mismo trato.
- Al suspender, el servidor cambia su `tokenKey`: todos sus tokens dejan de valer de inmediato. Con un token viejo,
  cualquier request se trata como anónimo y `auth-refresh` da `401`, así que la web cierra la sesión (#139). Una
  conexión de tiempo real ya abierta pierde la sesión en ese momento (PocketBase la quita al cambiar el `tokenKey`) y
  sigue solo con lo que ve un anónimo.
- Su contenido publicado y su perfil siguen visibles.
- Al reactivar (`false`) vuelve a iniciar sesión; los tokens anteriores siguen sin valer.

### `GET /api/sobremesa/health`

`{"status":"ok"}`, para monitoreo.

## Caché (PRD-22)

Opcional y apagada por omisión (`server/caching.go`, `server/cache/`). Con `ENABLE_CACHE=true` y `CACHE_URL`
(`redis://:<contraseña>@cache:6379`) el servidor guarda en Valkey las lecturas públicas y las borra al guardar.
Con `ENABLE_CACHE=false` (aunque haya `CACHE_URL`) no abre ninguna conexión ni cambia ningún encabezado. Si Valkey
no responde (50 ms por paso), cada petición sigue sin caché (`X-Cache: bypass`) y el servidor lo registra como mucho
una vez por minuto.

**Qué se guarda.** Solo peticiones anónimas: sin `Authorization`, sin cookie `pb_auth` y sin `X-Visitor`. Con
cualquiera de ellas la respuesta es `X-Cache: bypass` y nunca se lee ni se escribe en la caché. Solo se guardan
respuestas `200`; la primera lectura pasa por las API rules normales.

| Qué | Clave | TTL de respaldo |
|---|---|---|
| `GET /api/collections/{c}/records[/{id}]` de `recipes`, `notes`, `media`, `taxonomies`, `terms`, `ingredients`, `faqs`, `faq_categories`, `hero_slides`, `legal_pages` | `sm:api:<colección>:<sha256 de la URL con query>` | 10 min |
| `graph`, `recipes/{id}/related`, `memories`, `search` | `sm:rt:<graph\|related\|memories\|search>:<sha256>` | 10 min |
| `profiles/{id}`, `profiles/{id}/favorites` | `sm:rt:profiles:<id>:<sha256>` | 10 min |
| Vector de la consulta de `search` (no se le vuelve a pedir al worker) | `sm:emb:<EMBED_MODEL>:<sha256 del texto en minúsculas y con espacios simples>` | 24 h |
| Totales de `stats` por target (`liked` siempre en vivo) | `sm:stats:<target>` | 30 s, sin invalidar |
| Última invalidación de una etiqueta, en ms epoch (la lee el cache handler de `sobremesa-app`) | `sm:tag:<etiqueta>` | — |

**Encabezados** (solo con la caché encendida):

- `X-Cache: hit | miss | bypass` en las respuestas que pueden salir de la caché (las de la tabla y `stats`).
- `graph`, `search`, `recipes/{id}/related` y `profiles/{id}` (no dependen de quién pregunta), anónimas y con
  `CLOUDFLARE_ZONE_ID` + `CLOUDFLARE_API_TOKEN`:
  `Cache-Control: public, max-age=0, s-maxage=600, stale-while-revalidate=60` y `Cache-Tag` (abajo). Sin las
  variables de Cloudflare no se manda `s-maxage` (nadie purgaría el borde). Un error o un `404` nunca lo llevan.
- `memories` (lleva `liked` y `saved` de quien pregunta) y `profiles/{id}/favorites` (la dueña ve su lista aunque
  `show_favorites` esté apagado) se guardan en Valkey para anónimos pero **nunca en el borde**: Cloudflare usa la URL
  como clave y le daría la copia anónima a quien tiene sesión. No llevan `Cache-Control` ni `Cache-Tag`.
- `Cache-Control: private, no-store`: todo `/api/collections/*` (Cloudflare no distingue sesiones), `stats`,
  `stats/daily`, `track`, `like`, `likes/mine`, `account/*`, `mail/*`, `terms/*` y cualquier petición con sesión o `X-Visitor`.

| Ruta | `Cache-Tag` |
|---|---|
| `graph` | `recipes,notes,taxonomy` |
| `search` | `recipes,taxonomy` |
| `recipes/{id}/related` | `recipes,recipe:<id>,taxonomy` |
| `profiles/{id}` | `profile:<id>,recipes,notes` |

**Invalidación al guardar.** Crear, editar o borrar un registro borra (`SCAN` + `UNLINK`) las claves afectadas,
escribe `sm:tag:<etiqueta>` y, con Cloudflare, purga en segundo plano (`POST /zones/{zona}/purge_cache` con
`{"tags": […]}`, o con `CLOUDFLARE_PURGE=urls` `{"files": […]}` con las páginas de `PUBLIC_APP_URL` y las rutas de
`PUBLIC_PB_URL` de cada etiqueta). Los guardados de 2 s se juntan en una llamada; un fallo se reintenta y luego
solo se registra. El mapa vive en `cacheMap` (`server/caching.go`):

| Colección guardada | Borra `sm:api:` de | Borra `sm:rt:` de | Etiquetas |
|---|---|---|---|
| `recipes` | `recipes`, `notes`, `media` | todas | `recipes`, `recipe:<id>`, `profile:<autor>` (con `CLOUDFLARE_PURGE=urls`: `/recetas/<slug>`, y el slug anterior si cambió) |
| `recipe_index` (vector del worker) | — | `graph`, `related`, `search` | `recipes`, `recipe:<receta>` |
| `notes` | `notes`, `media`, `recipes` | `graph`, `memories`, `profiles` | `notes`, `recipe:<receta>`, `profile:<autor>` |
| `media` | `media`, `notes`, `recipes` | `memories`, `profiles` | `media`, `recipe:<receta de la nota o propia>` |
| `taxonomies`, `terms` | esas dos, `ingredients`, `recipes`, `notes` | `graph`, `related`, `search`, `profiles` (los favoritos expanden `terms.taxonomy`) | `taxonomy` |
| `ingredients` | `ingredients`, `recipes` | `graph`, `search` | `taxonomy` |
| `faqs`, `faq_categories` | esas dos | — | `faq` |
| `hero_slides` | `hero_slides` | — | `slides` |
| `legal_pages` | `legal_pages` | — | `legal` (con `CLOUDFLARE_PURGE=urls`: `/<slug>`, y el slug anterior si cambió) |
| `users` (no se guarda en caché; su nombre va en `expand=author`) | `recipes`, `notes`, `media` | `profiles`, `memories`, `search` | `profile:<id>` |

`POST /api/sobremesa/terms/{id}/move` y `…/clear` reescriben sin guardar, así que invalidan a mano, en una pasada, lo
de todos los registros reescritos más los términos (`invalidateRecords`).

`stats` no tiene invalidación: `track` no borra nada y los totales viven 30 s (`liked` es en vivo). Un `like` que
cambia algo (dar o quitar) borra en Valkey `sm:rt:memories:*` y, con sesión, `sm:rt:profiles:<quien da el corazón>:*`
(sus favoritos) y escribe `sm:tag:profile:<quien da el corazón>` para la página de favoritos de `sobremesa-app`. No
purga Cloudflare: `memories` y `favorites` no están en el borde y una purga por corazón rebasaría el límite de la API;
las páginas `/perfil/<id>` del borde esperan su `s-maxage` (10 min).

**Orden frente al tiempo real.** La invalidación (claves y `sm:tag:*`) ocurre antes de que PocketBase emita el evento
realtime del registro, así `<LiveRefresh>` ya encuentra la etiqueta nueva al recargar. Solo corre si el guardado se
confirmó (`OnRecordAfter*Success`).

| Variable | Valor |
|---|---|
| `ENABLE_CACHE` | `true` \| `false` (por omisión). `false` gana siempre |
| `CACHE_URL` | `redis://:<contraseña>@host:6379` |
| `CLOUDFLARE_ZONE_ID`, `CLOUDFLARE_API_TOKEN` | zona y token con permiso solo de *Cache Purge*; sin ellos no hay `s-maxage` ni purga |
| `CLOUDFLARE_PURGE` | `tags` (por omisión) \| `urls` |
| `EMBED_MODEL` | el mismo modelo del worker; forma parte de la clave `sm:emb:` |

## Colecciones (API genérica)

| Colección | Lectura pública | Escritura | Notas |
|---|---|---|---|
| `users` | perfil: `name`, `avatar`, `bio`, `show_favorites`, `deleted` (sin email; `role`, `locale`, `email_notifications` y `suspended` son campos ocultos: solo los ven la propia persona y `admin`, también en `expand`; filtrar u ordenar por ellos, incluso vía `author.role`, da `400` salvo a superusuarios; `likes_notified_at` solo lo ven superusuarios) | el propio usuario; `admin` | `role` y `suspended` (migración `9p_user_suspended`, ver [Suspender](#suspender)) solo los cambia un admin (`403` a cualquier otra persona, incluida la propia), y un admin no puede suspenderse ni quitarse el rol de admin (`400`); `show_favorites` (bool, `true` por defecto; migración `9i_profile_favorites`) y `email_notifications` (bool, `true` por defecto, también en cuentas existentes; migración `9j_mail`) solo la propia persona (`403` a un admin); `deleted` (cuenta cancelada, ver `/account/delete`) no se cambia por la API (`403`). Crear recetas y notas exige `verified` |
| `mail_settings` | ❌ (solo `admin`) | `admin` edita; nadie crea ni borra (`403`) | Un solo registro: `template` (`cenefa` \| `mosaico` \| `carta`, `cenefa` por defecto). Pídelo con `GET /api/collections/mail_settings/records` (un anónimo o no-admin recibe `items: []`) y cámbialo con `PATCH …/records/<id>` |
| `taxonomies`, `terms` | ✅ | `admin` | La taxonomía editable. `taxonomies.hidden` (bool, `false` = visible; migración `9l_taxonomy_hidden`): la web pública no la muestra (filtros, tarjetas), pero sigue clasificando y alimentando la búsqueda. `terms.active` es la visibilidad de cada valor (uno inactivo no se muestra, pero su nombre y sinónimos siguen contando para la intención de búsqueda). `terms.meta.synonyms` (arreglo de strings, opcional, dentro del JSON libre `meta`): palabras extra con que la búsqueda reconoce el valor (`season:winter` → `frío`, `invernal`…); la migración `9m_term_synonyms` siembra algunas sin tocar el resto de `meta`. **Crear** (issue #152): `taxonomies` lleva `name` (`{"es": …}`), `description`, `multiple`, `sort`; `terms` lleva `taxonomy`, `name`, `meta.synonyms`, `sort` (y opcionales `parent`, `active`). Sin `key`, el servidor la genera del `name.es`: minúsculas `a-z0-9_`, sin acentos, otros signos → `_` ("Técnica de cocción" → `tecnica_de_coccion`), y `_2`, `_3`… si ya existe (en términos, dentro de su taxonomía); una `key` enviada se respeta. Sin `sort`, va al final (el mayor `sort` de las taxonomías, o de los términos de esa taxonomía, + 1). **Editar**: cambiar `key` (ambas) o `taxonomy` (términos) → `400` con `data.key` / `data.taxonomy`. **Borrar**: un término usado por alguna receta, memoria o ingrediente, o con términos hijos → `400` "El término está en uso (N recetas, N memorias, N ingredientes, N términos hijos); mueve lo asociado…" (ver `terms/{id}/move` y `terms/usage`); una taxonomía con términos → `400` "La taxonomía tiene términos; bórralos antes de borrarla." |
| `ingredients` | ✅ | `editor`, `admin` | Catálogo canónico con `aliases` |
| `recipes` | solo `published` | autor (solo en `draft`); `editor`/`admin` | Flujo editorial abajo |
| `notes` | solo `published` | cualquiera con sesión, `reader` incluido (solo en `draft`); `editor`/`admin` | Un recuerdo del álbum de una receta (PRD-11): al crear, `recipe` es obligatoria y publicada (o propia); las notas viejas sin receta siguen válidas. `kind`, `attribution` (≤ 200), `signature` (≤ 120), `embeds`, mismo flujo editorial que las recetas |
| `media` | si la nota (o la receta) está publicada; las de una receta en borrador o revisión, también su autor y `editor`/`admin` | nota: autor de la nota (solo con la nota en `draft`); `editor`/`admin` editan, `admin` borra. Receta: su autor crea, edita y borra mientras la receta está en `draft`; `editor`/`admin` editan y borran | Un archivo con `title` (pie), `alt` (≤ 300), `description`, `tags`, `sort`. Pertenece a una nota (`note`) **o** a una receta (`recipe`, fotos de la semblanza, PRD-18), nunca a ambas ni a ninguna; ninguna de las dos cambia al editar. Límites según el `kind` de la nota o de receta (abajo) |
| `bookmarks` | solo los propios | crear y borrar los propios (`user` = quien llama); no se editan | Guardados: `target` como en `stats`; debe existir y estar publicado o ser propio (`400` si no); el mismo `target` dos veces → `400` |
| `hero_slides` | solo `active = true` (`editor`/`admin` ven todos) | `editor`, `admin` (PRD-24, migración `9o_staff_home_faqs`) | Portada (PRD-14): `background_image` (1 imagen JPG/PNG/WebP ≤ 2 MB, requerida, thumb `400x0`), `content` (markdown ≤ 5000), `preset` (`fade`, `slide-left`, `slide-right`, `slide-up`, `slide-down`, `zoom`, `zoom-out`, `ken-burns`, `blur`, `wipe`, `circle`, `flip`, `rise`; vacío → `fade`; ampliado en quickfix, migración `9h_hero_presets`), `duration` (ms, entero ≥ 1000; vacío o 0 → `5000`), `order` (entero, ascendente), `active` (si no se manda al crear → `true`). `author` lo fija el servidor con quien crea e ignora lo enviado; no cambia al editar. Pídelos con `?sort=order`; con sesión de `editor` o `admin` llegan también los inactivos (agrega `filter=active=true`) |
| `faq_categories` | ✅ | `editor`, `admin` | Secciones de `/preguntas-frecuentes` (PRD-16): `name` (≤ 80, requerido), `nav_label` (≤ 40; vacío → usar `name`), `slug` (único; si llega vacío, al crear o editar, el servidor lo genera de `name`: minúsculas, sin acentos, guiones, y `-2`, `-3`… si ya existe; uno enviado se respeta y uno repetido → `400`), `order` (entero). `author` lo fija el servidor como en `hero_slides`. Borrar una categoría que tiene preguntas → `400` ("La categoría tiene preguntas…") |
| `faqs` | solo `active = true` (`editor`/`admin` ven todas) | `editor`, `admin` | Preguntas (PRD-16): `question` (≤ 200, requerida), `answer` (markdown ≤ 5000, requerida), `category` (→ `faq_categories`, requerida, una), `order` (entero, dentro de la categoría), `active` (si no se manda al crear → `true`). `author` como en `hero_slides`. Pídelas con `?sort=order&expand=category`; con sesión de `editor` o `admin` llegan también las inactivas. La migración `9f_seed_faqs` siembra tres categorías y dos preguntas de ejemplo |
| `legal_pages` | ✅ | `admin` | Páginas legales (issue #91), cada una en `/<slug>` de la web: `slug` (requerido, único, solo `a-z`, `0-9` y `-`, ≤ 100; uno repetido → `400`), `title` (≤ 120, requerido), `body` (markdown ≤ 100000). `author` como en `hero_slides`. Pídela con `?filter=(slug="aviso-de-privacidad")` (o `getFirstListItem` del SDK). La migración `9k_legal_pages` siembra `aviso-de-privacidad` y `terminos-y-condiciones` con un texto de marcador |
| `stats`, `stats_daily`, `likes` | ❌ | ❌ | Internas; se leen con `/api/sobremesa/stats` |
| `imports` | solo el dueño | crear (dueño) | El archivo es **protegido** (se descarga con token) |
| `recipe_index` | ❌ | ❌ (solo superusuario o worker) | Interno: texto corto que se embebe (título, resumen, clasificaciones, ingredientes), su `hash` y el vector. La migración `9n_reembed_short_text` los recalculó y vació los vectores para que el worker los rehaga |
| `speech_audio` | si la receta o la nota está publicada | ❌ (solo superusuario o worker) | Voz pre-generada (MP3) por sección; ver abajo |

### Flujo editorial (`recipes` y `notes`)

Estados: `draft` → `in_review` → `published`, más `archived`. Lo revisan los hooks de `server/recipes.go` y `server/notes.go`.

| Quién | Transiciones permitidas | Contenido |
|---|---|---|
| autor (`author`; también `reader` con sus notas) | crear en `draft` o `in_review`; `draft → in_review`, `draft → archived`, `in_review → draft`, `published → draft` (despublicar), `published → archived`, `archived → draft` | Solo edita en `draft`. En otro estado, cualquier cambio que no sea `status` → `403` |
| `editor`, `admin` (y superusuarios) | cualquiera | Siempre |

- `media` de una nota es contenido de la nota: el autor solo crea, edita o borra sus archivos mientras la nota está en
  `draft`; si no, `403` con `"Solo los borradores se editan; regrésalo a borrador primero."` (hook en `server/notes.go`).
- Límites de las notas (PRD-11; `400` con el campo en `data`, hooks en `server/notes.go`):
  - `body` ≤ 10 000 caracteres, solo cuando cambia (una nota vieja más larga se edita sin tocarlo).
  - `media` por `kind` (tipo por contenido, no por nombre; 1 MB = 2²⁰ bytes): `photo_set`/`illustration_set`: JPG, PNG o
    WebP ≤ 2 MB, hasta 5; `video`: un MP4 ≤ 30 MB y sin enlace; `audio`: uno, MP3, WAV, WebM, OGG o M4A/MP4 ≤ 10 MB;
    `memory`, `poem`, `quote`: ningún archivo. `story` conserva los límites del campo. En cualquier `kind`, una
    imagen (`image/*`) de más de 2 MB responde `400` (PRD-13); video, audio y PDF conservan los 200 MB del campo.
  - `embeds` de un `video`: un solo enlace, de YouTube o Vimeo, y sin archivo.
- `media` de una receta (PRD-18; migración `9g_media_recipe.go`, hooks en `server/notes.go`): fotos adicionales de la
  semblanza, con `recipe = <id>` y `note = ""`. Solo JPG, PNG o WebP (por contenido) de hasta 2 MB y **máximo 3** por
  receta (`400` en `data.file`, también al moverla a otra receta desde el dashboard). `note` y `recipe` a la vez, o
  ninguno, → `400` en `data.note` y `data.recipe`. Crear exige que `recipe` sea un borrador propio (si no, `400`, como
  toda regla de creación); editar o borrar fuera de `draft` → `404` para el autor. Se borran con la receta. Cuentan
  como contenido de la receta en `stats`/`like` (`media/<id>`: solo si la receta está publicada). Pídelas con
  `?filter=recipe='<id>'&sort=sort`:

  ```json
  { "id": "k2j4h6g8f0d1s3a", "collectionId": "sm_media", "collectionName": "media",
    "note": "", "recipe": "r1e2c3i4p5e6i7d", "file": "familia_a1b2c3d4e5.jpg",
    "title": "", "alt": "", "description": "Mi abuela Chela en Linares", "tags": null, "sort": 0,
    "created": "2026-11-28 18:00:00.000Z", "updated": "2026-11-28 18:00:00.000Z" }
  ```
- `review_note` (observaciones al devolver) solo la escriben editor y admin (`403` para el autor); se vacía al publicar.
- `slug` lo asigna el servidor: si el autor lo manda (al crear o al editar) con un valor distinto del actual, `403`.
  En recetas, solo `admin` (o un superusuario) lo cambia, desde el drawer de `/plataforma/administracion/recetas`;
  `editor`, autor y lector reciben `403` ("El slug lo asigna el servidor."). Mandar el mismo slug no es cambio. El
  nuevo debe venir ya normalizado (como lo deja el servidor: minúsculas sin acentos, números y guiones sueltos entre
  palabras, sin guion al inicio ni al final, ≤ 220) y libre entre las recetas; si no, `400` en `data.slug`:
  `invalid_slug` ("Usa solo minúsculas, números y guiones.") o `slug_taken` ("Ese slug ya lo usa otra receta.").
  No cambia `status`, `published_at` ni nada más. **No hay redirecciones**: la URL vieja deja de existir (404); la
  caché la purga como en cualquier guardado (con `CLOUDFLARE_PURGE=urls`, también `/recetas/<slug anterior>`).
- Mandar un campo JSON igual a como se leyó (p. ej. `nutrition`) no cuenta como cambio de contenido.
- Imágenes (PRD-13; migración `9c_image_limits.go`, también para superusuarios): `cover` de recetas ≤ 2 MB (`400` con
  `data.cover.code = "validation_file_size_limit"`); `avatar` de `users` ≤ 2 MB y solo JPG, PNG o WebP (`400` en
  `data.avatar`). Los archivos ya guardados no se tocan.
- **Enviar a revisión** (entrar a `in_review`, lo haga quien lo haga) exige:
  - recetas: `title`, `servings ≥ 1`, un término de la taxonomía `region` en `terms`, `ingredients_text` e
    `instructions` no vacíos, `cover`, `shared_by` no vacío o `own_recipe = true`, `sharer_story` y `memory` de
    100 a 1000 caracteres;
  - notas, según `kind`: `story`, `memory`, `poem`: `title`, `kind` y `body`; `quote`: `body`; `photo_set` e
    `illustration_set`: de 1 a 5 imágenes, cada una con `alt`; `video`: un MP4 o un enlace (`data.media`); `audio`: un audio.

  Si falta algo, `400` con un error por campo (mismo formato que la validación de PocketBase):

  ```json
  { "status": 400, "message": "Faltan datos para enviar a revisión.",
    "data": { "cover": { "code": "validation_required", "message": "Este dato es obligatorio para enviar a revisión." },
              "terms": { "code": "validation_missing_region", "message": "Elige la región de la receta." },
              "memory": { "code": "validation_length_out_of_range", "message": "Debe tener entre 100 y 1000 caracteres." } } }
  ```
- **Slug de recetas**: fijo una vez asignado (salvo que un admin lo cambie, ver arriba). Las que crea una persona por la API no tienen slug mientras son borrador;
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

// Un recuerdo en el álbum de una receta publicada: un audio de la abuela (en borrador, luego el archivo)
const n = await pb.collection("notes").create({
  recipe: r.id, author: userId, kind: "audio", title: "Así lo hacía mi abuela", body: "Primero se lava el cabrito…",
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
