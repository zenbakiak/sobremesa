# Sobremesa — Arquitectura de software

> Recetario digital y comunitario para preservar la cocina regiomontana.
> Proyecto del **Laboratorio Social LabNL** · Licencia **AGPL-3.0** · Documento vivo, octubre 2026.

## Índice

1. [Resumen](#1-resumen)
2. [Requisitos y restricciones](#2-requisitos-y-restricciones)
3. [PocketBase a fondo: por qué y con qué límites](#3-pocketbase-a-fondo-por-qué-y-con-qué-límites)
4. [Vista general](#4-vista-general)
5. [Componentes](#5-componentes)
6. [Modelo de datos](#6-modelo-de-datos)
7. [Roles, permisos y flujo editorial](#7-roles-permisos-y-flujo-editorial)
8. [Taxonomía editable](#8-taxonomía-editable)
9. [Búsqueda híbrida (texto + vectores)](#9-búsqueda-híbrida-texto--vectores)
10. [Importación de documentos y uso de LLM](#10-importación-de-documentos-y-uso-de-llm)
11. [Almacenamiento de archivos configurable](#11-almacenamiento-de-archivos-configurable)
12. [Internacionalización](#12-internacionalización)
13. [Despliegue y costos](#13-despliegue-y-costos)
14. [Escalabilidad y rutas de crecimiento](#14-escalabilidad-y-rutas-de-crecimiento)
15. [Aplicación móvil (fase 2)](#15-aplicación-móvil-fase-2)
16. [Arnés de desarrollo y agentes](#16-arnés-de-desarrollo-y-agentes)
17. [Hoja de ruta](#17-hoja-de-ruta)
18. [Riesgos](#18-riesgos)

Documentos relacionados: [API](api.md) · [Modelo de datos](modelo-de-datos.md) · [Desarrollo local](desarrollo.md) ·
[Despliegue](despliegue.md) · [ADRs](adr/).

---

## 1. Resumen

Sobremesa es una herramienta de *blogging/scrapbook* culinario: cada persona comparte sus recetas y les asocia
**notas** (historias, poemas, memorias, fotos, audios y videos). Las recetas se clasifican con una **taxonomía
controlada y editable** (tipo de platillo, temporada, región, etc.), y se descubren con una **búsqueda híbrida**:
texto completo más búsqueda semántica por vectores.

La arquitectura cabe en una frase: **un binario de PocketBase extendido en Go (API, auth, base de datos, archivos
y panel de administración), un worker en TypeScript (embeddings locales e importación de documentos) y una app
Next.js (sitio público y editor).** Todo es open source y autohospedable con `docker compose up`, o con solo el
binario del servidor.

| Decisión | Elección | Por qué, en una línea |
|---|---|---|
| Backend | **PocketBase 0.40 extendido en Go** | Auth, BD, archivos, realtime y admin en un binario autohospedable; ver [§3](#3-pocketbase-a-fondo-por-qué-y-con-qué-límites) |
| Base de datos | SQLite (incluida en PocketBase) + FTS5 | Cero operación; FTS5 da búsqueda de texto sin acentos |
| Vectores | Embeddings locales (MiniLM multilingüe, 384 dims) en el worker; similitud en memoria en Go | Sin costo por consulta y sin servicio extra |
| LLM | Opcional, solo al importar y solo si el parser determinista no basta | Consumo bajo y acotado: una llamada por documento |
| Frontend | Next.js 16 (App Router) + React 19 | SSR para SEO de recetas públicas; el mismo TypeScript que el worker |
| Móvil | Expo/React Native (fase 2) contra la misma API | Comparte tipos y parser con la web |
| Archivos | Disco local o cualquier S3-compatible (AWS, R2, GCS, MinIO) | Se configura con variables de entorno |
| Licencia | AGPL-3.0 | Quien lo ofrezca como servicio modificado debe publicar su código |

---

## 2. Requisitos y restricciones

**Funcionales**
- Registro abierto; roles `reader`, `author`, `editor`, `admin`; estados `draft → in_review → published` (+ `archived`).
- Recetas con ingredientes estructurados (cantidad, unidad, ingrediente canónico), pasos en Markdown, tiempos,
  porciones, dificultad, fotos y variantes ("la receta de mi tía" como variante de otra).
- Notas multimedia asociadas a cada receta.
- Clasificación según `digital-cookbook-classification-es.md`. Los administradores pueden **editar y agregar
  valores y clasificaciones** sin tocar código.
- Importar PDF, DOCX, Markdown y texto plano, estandarizando unidades, cantidades y tiempos.
- Búsqueda por texto, filtros combinables ("sopas vegetarianas de Cuaresma") y por ingredientes
  ("recetas con pollo, papa y espinaca"), con búsqueda semántica.
- Una API pública que sirva igual a la web y a una futura app móvil.

**No funcionales**
- Presupuesto limitado: operar con ~US$5–10 al mes en la instancia central.
- **Open source y autohospedable** por comunidades, restaurantes o familias, sin servicios propietarios obligatorios.
- Consumo de LLM bajo y opcional. La instancia debe funcionar completa sin LLM.
- TypeScript donde aporte (frontend, worker, tipos compartidos y móvil).
- Español primero, con la interfaz lista para i18n.

**Fuera de alcance** (heredado de Linkeer y descartado a propósito): integración con WhatsApp y *scraping* de URLs.

---

## 3. PocketBase a fondo: por qué y con qué límites

### 3.1 Qué es y qué resuelve

[PocketBase](https://pocketbase.io) es un backend open source (MIT) escrito en Go que se distribuye como **un solo
ejecutable**. La versión actual es la v0.40.4 (septiembre de 2026). Incluye:

| Necesidad de Sobremesa | Lo que PocketBase ya trae |
|---|---|
| Sesiones y auth | Email/contraseña, OAuth2 (Google, Apple, Facebook, GitHub…), OTP, MFA, verificación de correo y recuperación de contraseña |
| Base de datos y API REST | Colecciones con tipos (texto, JSON, relación, archivo, select…), CRUD automático con filtros, orden, paginación y `expand` de relaciones |
| Autorización | **API rules** por colección y por operación (`list`, `view`, `create`, `update`, `delete`) en un lenguaje de filtros |
| Archivos | Subida, validación MIME, **miniaturas automáticas**, archivos protegidos con token, y almacenamiento local o S3 |
| Tiempo real | Suscripciones por SSE a cambios de registros |
| Administración | Dashboard web (`/_/`): datos, esquema, ajustes, logs, backups y límites de tasa |
| Operación | Migraciones, respaldos (también a S3), logs y *rate limiting* integrados |
| Extensibilidad | Como **framework de Go** (hooks, rutas y middlewares propios) o con hooks en JavaScript (goja) |
| Clientes | SDK oficial JS/TS (web, Node y React Native) y SDK de Dart (Flutter) |

Lo que en Firebase son cinco servicios facturados por separado, aquí es un proceso con un directorio de datos
(`pb_data/`: un archivo SQLite más los archivos subidos).

### 3.2 Comparación con las alternativas evaluadas

| Criterio | **PocketBase** | Firebase | Supabase | TS propio + Postgres |
|---|---|---|---|---|
| Autohospedable por una comunidad | ✅ un binario | ❌ imposible | ⚠️ ~10 contenedores | ⚠️ varias piezas |
| Costo base (instancia central) | VPS ~US$5 | Gratis hasta límites; luego por lectura/escritura | Gratis con pausas; Pro US$25 | VPS ~US$5–10 |
| Auth, archivos y admin listos | ✅ | ✅ | ✅ | ❌ hay que construirlos |
| Búsqueda vectorial | ⚠️ propia (ver §9) | ⚠️ solo en GCP | ✅ pgvector | ✅ pgvector |
| TypeScript de punta a punta | ⚠️ servidor en Go | ✅ | ✅ | ✅ |
| Escala horizontal del backend | ❌ un nodo | ✅ | ✅ | ✅ |
| Riesgo de dependencia de proveedor | Bajo | Alto | Medio | Bajo |

Firebase queda descartado porque no se puede autohospedar. Supabase es excelente, pero autohospedarlo exige
operar un stack que una comunidad o un restaurante no va a mantener. Construir todo en TypeScript sobre Postgres
da más control, a cambio de varias semanas de trabajo en auth, archivos y administración. **PocketBase es la
opción que mejor cumple "open source + autohospedable + presupuesto bajo".** Su costo real está en la sección
siguiente.

### 3.3 Límites reales y cómo los mitigamos

| Límite | Impacto en Sobremesa | Mitigación |
|---|---|---|
| **SQLite, un solo nodo y un solo escritor** | Las escrituras se serializan. Para un recetario (muchas lecturas, pocas escrituras) aguanta cientos de escrituras por segundo y miles de lecturas, que es mucho más de lo que se necesita | Escalado vertical, CDN y caché para las páginas públicas (§14). Los datos son SQLite estándar, así que se pueden migrar |
| **Aún no hay versión 1.0**: hay cambios incompatibles entre versiones menores (la v0.23 rehízo la API de Go; la v0.40 migró a `encoding/json/v2`) | Actualizar requiere leer el changelog | Versión fijada en `go.mod`; las actualizaciones pasan por CI y QA; la superficie de Go propia es pequeña (~400 líneas) |
| **Sin búsqueda vectorial nativa** | Hay que resolver la semántica | Similitud coseno en memoria en Go (milisegundos hasta ~100 mil recetas); al pasar esa cifra, sqlite-vec (§9) |
| **Mantenido principalmente por una persona** | Riesgo de continuidad | Licencia MIT, código pequeño y legible, y datos en SQLite. Se puede hacer fork o migrar |
| **Lenguaje de reglas limitado** | Las reglas complejas (transiciones de estado) no se expresan bien en una API rule | Hooks en Go (`server/recipes.go`) con pruebas unitarias |

### 3.4 Go como framework vs. hooks en JavaScript

PocketBase se puede extender de dos maneras: con archivos JS en `pb_hooks/` sobre el binario oficial, o
importándolo como librería de Go y compilando un binario propio. **Elegimos Go** ([ADR-0002](adr/0002-pocketbase-extendido-en-go.md)):

- La búsqueda vectorial recorre miles de vectores por consulta. En Go toma milisegundos; en goja (un intérprete
  de JS escrito en Go) sería de 50 a 100 veces más lenta.
- Las reglas de negocio quedan tipadas y con pruebas (`go test`).
- Sigue siendo **un binario** para quien lo autohospeda. Solo cambia que se descarga `sobremesa` en lugar de `pocketbase`.
- TypeScript se usa donde rinde más: la web, el worker, el móvil y el paquete compartido.

---

## 4. Vista general

### 4.1 Componentes

```mermaid
flowchart LR
    subgraph Clientes
        WEB["apps/web<br/>Next.js 16<br/>público + Mi cocina"]
        MOB["apps/mobile<br/>Expo (fase 2)"]
        ADM["Dashboard PocketBase<br/>/_/ (superusuarios)"]
    end

    subgraph Servidor["server/ · binario sobremesa (Go + PocketBase 0.40)"]
        API["REST API + auth + realtime<br/>/api/collections/*"]
        HOOKS["Hooks: roles, flujo editorial,<br/>slug, ingredientes, índice"]
        SEARCH["/api/sobremesa/search<br/>FTS5 + vectores + RRF"]
        DB[("SQLite<br/>colecciones + recipes_fts")]
    end

    subgraph Worker["worker/ · Node + TypeScript"]
        EMB["Embeddings locales<br/>MiniLM multilingüe 384d"]
        IMP["Importador<br/>PDF · DOCX · MD · TXT"]
        LLM["LLM opcional<br/>Anthropic u Ollama"]
        VOZ["Voz pre-generada<br/>Piper + ffmpeg → MP3"]
    end

    FS[("Archivos<br/>disco local o S3/R2/GCS/MinIO")]

    WEB -- "SDK pocketbase" --> API
    WEB --> SEARCH
    MOB -- "SDK pocketbase" --> API
    ADM --> API
    API --- HOOKS --- DB
    SEARCH --- DB
    SEARCH -- "POST /embed (vector de la consulta)" --> EMB
    API --- FS
    Worker -- "superusuario: lee pendientes,<br/>escribe vectores, borradores y audios" --> API
    IMP -. "solo si el parser no basta" .-> LLM
```

### 4.2 Despliegue típico

```mermaid
flowchart TB
    U["Navegador / app"] --> CDN["Cloudflare (DNS + caché de borde + TLS)"]
    CDN --> CADDY["Caddy o cloudflared (túnel)"]
    subgraph VPS["VPS 2 vCPU · 4 GB (~US$5/mes) u Orange Pi"]
        CADDY --> WEBC["web :3000"]
        CADDY --> APPC["app :3002"]
        CADDY --> SRV["server :8090"]
        APPC --> SRV
        SRV <--> WRK["worker :8091 (red interna)"]
        SRV --- VOL[("volumen pb_data")]
        SRV -.-> CACHE[("cache · Valkey 8.1<br/>128 MB, LRU, sin disco<br/>(opcional, red interna)")]
        APPC -.-> CACHE
    end
    SRV --- R2[("Cloudflare R2<br/>archivos + backups")]
    SRV -. "purga por etiqueta al guardar" .-> CDN
```

Para el autohospedaje mínimo basta con el binario `sobremesa serve`: el sitio queda sin la web pública de Next
(se puede usar el dashboard o una app ligera) y la búsqueda funciona solo con texto completo. Con
`docker compose up` se levantan las piezas. La caché (§14, ADR-0014) es opcional: con `ENABLE_CACHE=true` y el
*profile* `cache` se agrega Valkey (≈ 4 MiB en reposo, 30 MiB con 10 000 claves, tope de 160 MB); sin ella todo
funciona igual. Producción corre en una Orange Pi Zero3 detrás de `cloudflared`.

---

## 5. Componentes

### 5.1 `server/` — PocketBase extendido (Go)

| Archivo | Responsabilidad |
|---|---|
| `main.go` | Arranque, migraciones en Go, rutas `/api/sobremesa/*`, almacenamiento desde variables de entorno |
| `recipes.go` | Hooks: rol por defecto, bloqueo de escalamiento de rol, **máquina de estados editorial**, slug único, ingredientes derivados, `published_at` y `color` (de la portada) |
| `recipecolor/` | Color de la receta: color predominante de la portada, oscurecido hasta que el texto del panel se lea (PRD-10) |
| `speech.go` | Hook de `speech_pending`: marca qué recetas y notas publicadas necesitan voz nueva (PRD-09) |
| `search.go` | Mantenimiento del índice FTS5 y de `recipe_index`, índice vectorial en memoria, endpoint de búsqueda |
| `migrations/collections.json` | **Esquema y API rules** de todas las colecciones (fuente de verdad, legible) |
| `migrations/seed_taxonomy.json` | Taxonomía inicial (del diccionario) e ingredientes canónicos |
| `logic_test.go` | Pruebas de transiciones, slug, RRF, FTS y vectores |

Ejemplo: el flujo editorial es una tabla, no una cadena de `if`:

```go
// Editors and admins may move a recipe to any status; authors only along these edges.
var authorTransitions = map[string][]string{
	"":          {"draft", "in_review"},
	"draft":     {"in_review"},
	"in_review": {"draft"},
	"published": {"archived"},
	"archived":  {"draft"},
}

app.OnRecordUpdateRequest("recipes").BindFunc(func(e *core.RecordRequestEvent) error {
	from, to := e.Record.Original().GetString("status"), e.Record.GetString("status")
	if !canTransition(actorRole(e), from, to) {
		return apis.NewForbiddenError("Cambio de estado no permitido: "+from+" → "+to, nil)
	}
	return e.Next()
})
```

### 5.2 `worker/` — embeddings, importación y voz (TypeScript)

Proceso Node (≥ 24, ejecuta `.ts` sin compilar) que se autentica como superusuario y consulta cada 5 s:

1. **Embeddings**: toma los `recipe_index` con `vector = null` (recetas nuevas o editadas), los vectoriza con
   `Xenova/paraphrase-multilingual-MiniLM-L12-v2` (el mismo modelo multilingüe de Linkeer, ~120 MB, corre en CPU)
   y guarda el vector.
2. **`POST /embed`**: el servidor le pide el vector de cada consulta de búsqueda (timeout de 3 s; si falla,
   la búsqueda sigue solo con texto).
3. **Importaciones**: procesa `imports` en estado `pending` ([§10](#10-importación-de-documentos-y-uso-de-llm)).
4. **Voz** (PRD-09, solo si `PIPER_BIN` está configurado): toma **una** receta o nota publicada con
   `speech_pending = true` (lo marca el hook de `server/speech.go` al publicar o al cambiar lo que se lee), calcula
   sus secciones con `speechSections` de `packages/shared`, sintetiza con Piper las que cambiaron de `hash` (un solo
   proceso por registro: una línea por oración, un WAV por línea; el worker las une con `PIPER_SENTENCE_SILENCE`), las
   convierte a MP3 mono de 48 kbps con `ffmpeg` y las sube a `speech_audio` por la API; borra las secciones que ya no
   existen y pone `speech_pending = false`, salvo que el registro haya cambiado (`updated`) mientras sintetizaba: entonces
   la marca queda para el siguiente ciclo. En un ciclo sin pendientes toma un registro publicado cuyas filas tengan
   otra `voice` u otros `params` (cambió `PIPER_VOICE` o `PIPER_SENTENCE_SILENCE`), así que cambiar la voz regenera
   todo poco a poco. Si Piper o ffmpeg fallan, el registro sigue como estaba y espera 5 min sin
   frenar a los demás ni a los embeddings. Programas externos con argumentos en arreglo (sin shell) y tiempo límite.
   Piper ([piper1-gpl](https://github.com/OHF-Voice/piper1-gpl), GPL-3.0, programa aparte) y `ffmpeg` van en la imagen
   del worker (`linux/arm64` y `linux/amd64`); las voces (`PIPER_VOICE`) se descargan a `MODELS_DIR`. Los MP3 son
   archivos de PocketBase (`pb_data/storage` o S3): el worker no monta `pb_data`. Piper es una red pequeña (VITS), no
   un LLM; nunca corre en la ruta de lectura. Mientras sintetiza, el ciclo del worker espera (embeddings e
   importaciones se atrasan hasta que termina ese registro); `/embed` sigue respondiendo.

### 5.3 `packages/shared/` — tipos y parser determinista

- `types.ts`: interfaces de las colecciones, usadas por la web, el worker y la futura app móvil.
- `parse.ts`: **la estandarización sin LLM**. Cantidades (`1 1/2`, `½`, `una`, `2-3`), unidades
  (`cucharadas → cda`, `gramos → g`), tiempos (`1 hora 30 minutos → 90`), secciones de receta y
  enlace de ingredientes con el catálogo (sin distinguir acentos ni plurales). La web lo usa en el editor y el worker al importar.

```ts
parseIngredientLine("2 tazas de harina de trigo, cernida");
// { text: "2 tazas de harina de trigo, cernida", quantity: 2, unit: "taza", name: "harina de trigo", note: "cernida" }

parseMinutes("1 hora 30 minutos"); // 90
matchIngredient("papas", catalogo);  // { key: "papa", … }
```

### 5.4 `apps/web/` — Next.js

| Ruta | Tipo | Qué hace |
|---|---|---|
| `/` | SSR público | Buscador, temporadas y recetas recientes |
| `/buscar` | SSR público | Búsqueda híbrida con facetas de taxonomía e ingredientes (formulario GET, sin JS) |
| `/recetas/[slug]` | SSR público | Receta, sus notas publicadas, corazones y metadatos para SEO |
| `/notas`, `/notas/[slug]` | SSR público | Notas publicadas: portada, texto, videos incrustados, fotos/audios/videos/PDF con título y descripción, corazones |
| `/grafo` | SSR + cliente (d3-force) | Grafo de recetas unidas a sus clasificaciones (un color por clasificación, se pueden activar o desactivar) y entre sí por similitud de contenido; clic en una clasificación → `/buscar` filtrado |
| `/entrar` | Cliente | Login o registro con correo, y Google OAuth |
| `/mi-cocina` | Cliente | Recetas y notas propias con su estado |
| `/mi-cocina/notas/[id]` | Cliente | Editor de notas: receta opcional, enlaces incrustados, taxonomía, portada, archivos y estadísticas por día |
| `/mi-cocina/editar/[id]` | Cliente | Editor: ingredientes en texto libre (se parsean al guardar), taxonomía, foto, envío a revisión y estadísticas por día |
| `/mi-cocina/importar` | Cliente | Subir un documento y seguir su estado |
| `/revision` | Cliente (editor) | Publicar o devolver con nota recetas y notas |
| `/admin/taxonomia` | Cliente (admin) | Crear y editar clasificaciones y valores |
| `/admin/ingredientes` | Cliente (editor) | Catálogo: nombres, alias, valores nutrimentales por 100 g y equivalencias |

**Tiempo real**: las páginas se actualizan solas cuando cambia lo que muestran, usando las suscripciones SSE
de PocketBase (`lib/live.ts`: `useLive()` y `<LiveRefresh>`). PocketBase solo entrega eventos que el usuario
podría leer según las API rules, así que un visitante anónimo no se entera de cambios en borradores.

| Página | Escucha | Qué hace |
|---|---|---|
| `/`, `/buscar`, `/grafo` | `recipes`, `terms` | Vuelve a renderizar en el servidor (`router.refresh()`) |
| `/recetas/[slug]` | esa receta y sus `notes` | Igual: cambios de texto, fotos, audios o notas aparecen sin recargar |
| `/mi-cocina`, `/revision` | `recipes` | Vuelve a pedir la lista |
| `/mi-cocina/importar` | `imports` propios | Muestra el avance del worker (reemplaza el polling) |
| `/mi-cocina/editar/[id]` | la receta y sus `notes` | Las notas se actualizan solas. Si la receta cambió en otra ventana o la cambió un editor, **no pisa el formulario**: muestra un aviso fijo con «Recargar» |

Los eventos se agrupan durante 300 ms (un guardado puede emitir varios). Si la conexión SSE falla, la página sigue
funcionando como antes, solo sin actualizarse en vivo. Detrás de Caddy o Cloudflare funciona sin configuración extra;
con Nginx hay que desactivar el buffering en `/api/realtime` (`proxy_buffering off`).

Las páginas públicas se renderizan en el servidor con un cliente anónimo, y las API rules garantizan que solo se
vea lo publicado. Las páginas privadas usan el SDK en el navegador con la sesión en `localStorage`. **La web nunca
decide permisos**: solo esconde botones.

---

## 6. Modelo de datos

```mermaid
erDiagram
    users ||--o{ recipes : "author"
    users ||--o{ notes : "author"
    users ||--o{ imports : "user"
    taxonomies ||--o{ terms : "taxonomy"
    terms |o--o{ terms : "parent"
    terms |o--o{ ingredients : "category"
    recipes }o--o{ terms : "terms"
    recipes }o--o{ ingredients : "ingredients (derivado)"
    recipes |o--o{ recipes : "variant_of"
    recipes |o--o{ notes : "recipe (opcional)"
    notes ||--o{ media : "note"
    notes }o--o{ terms : "terms"
    recipes ||--|| recipe_index : "recipe"
    imports |o--o| recipes : "recipe"

    users { text name; select role; text bio; file avatar }
    taxonomies { text key; json name; bool multiple; number sort }
    terms { text key; json name; relation parent; json meta; bool active }
    ingredients { text key; json name; relation category; json aliases }
    recipes { text title; text slug; text instructions; json ingredient_lines; select status; select difficulty; file cover; file gallery }
    notes { text title; text slug; select kind; text body; text attribution; text signature; file cover; json embeds; select status }
    media { file file; text title; text alt; text description; json tags }
    bookmarks { relation user; text target }
    stats { text target; number impressions; number views; number likes }
    imports { file file; select status; bool used_llm; text error }
    recipe_index { text text; text hash; json vector; text model }
```

Decisiones clave (detalle en [modelo-de-datos.md](modelo-de-datos.md)):

- **Una sola relación `recipes.terms`** para todas las clasificaciones. Agregar una clasificación nueva no cambia el esquema.
- **`ingredient_lines` en JSON**: conserva el orden, los grupos ("Para la salsa") y el texto original; cada línea
  puede enlazar a un `ingredients` canónico. Un hook deriva `recipes.ingredients` (relación) para poder filtrar.
- **`difficulty` es un campo**, no una taxonomía, como indica el diccionario. Las **etiquetas libres** son un arreglo JSON en la receta.
- **Nombres traducibles** como JSON `{ "es": "Temporada", "en": "Season" }`.
- **`recipe_index`** es interna (solo superusuarios): guarda el texto indexado, su hash y el vector.

---

## 7. Roles, permisos y flujo editorial

| Acción | Anónimo | `reader` | `author` (rol por defecto al registrarse) | `editor` | `admin` |
|---|:-:|:-:|:-:|:-:|:-:|
| Ver recetas y notas publicadas, dar corazones (también anónimo) | ✅ | ✅ | ✅ | ✅ | ✅ |
| Ver borradores y recetas en revisión | — | — | solo las propias | todas | todas |
| Crear recetas e importaciones | — | — | ✅ | ✅ | ✅ |
| Pegar recuerdos (`notes`) en el álbum de una receta publicada; guardar (`bookmarks`) | — | ✅ | ✅ | ✅ | ✅ |
| Enviar a revisión o regresar a borrador | — | sus notas | las propias | ✅ | ✅ |
| Publicar | — | — | — | ✅ | ✅ |
| Editar el catálogo de ingredientes | — | — | — | ✅ | ✅ |
| Editar la portada (`hero_slides`) y las preguntas frecuentes (`faq_categories`, `faqs`) | — | — | — | ✅ | ✅ |
| Editar la taxonomía, las páginas legales y los correos; cambiar roles | — | — | — | — | ✅ |

```mermaid
stateDiagram-v2
    [*] --> draft: author crea
    draft --> in_review: author envía
    in_review --> draft: author retira / editor devuelve con nota
    in_review --> published: editor publica
    published --> archived: author o editor
    archived --> draft: author reabre
```

Las **notas** siguen la misma máquina de estados (`canTransition`), y solo `editor` y `admin` las publican.

Dónde se hace cumplir cada cosa:
- **API rules** (`collections.json`): visibilidad por estado y por autor, propiedad de los registros, y acceso de
  `admin` a la taxonomía. Ejemplo de `recipes.listRule`:
  `status = "published" || author = @request.auth.id || @request.auth.role = "editor" || @request.auth.role = "admin"`
- **Hooks en Go**: transiciones de estado, rol forzado a `author` al registrarse y prohibición de cambiar el propio rol.
- **Superusuarios** (dashboard `/_/`) son los operadores de la instancia y no forman parte de los roles de la app.

> Decisión consciente: un `author` puede editar su receta ya publicada sin pasar de nuevo por revisión.
> La confianza se gana con la primera aprobación. Si aparece abuso, se puede agregar una colección
> `recipe_revisions` con aprobación de cambios ([§17](#17-hoja-de-ruta)).

Con registro abierto, conviene activar en el dashboard la **verificación de correo** (SMTP) y los **límites de
tasa** que trae PocketBase.

---

## 8. Taxonomía editable

El diccionario `digital-cookbook-classification-es.md` se traduce directamente a datos:

| Diccionario | En Sobremesa |
|---|---|
| Clasificación (`dish_type`, `season`…) | registro en `taxonomies` (`key`, `name`, `multiple`) |
| Valor (`soup`, `cuaresma_mx`…) | registro en `terms` (`key`, `name`, `meta`, `parent`, `active`) |
| Región jerárquica | `terms.parent`: `nuevo_leon` → `citricola_nl`, `sur_nl`… |
| Metadatos de temporada (tipo, país, periodo) | `terms.meta`: `{"type": "religious", "country": "MX", "period": "variable"}` |
| Ingrediente y su categoría | `ingredients` + `terms` de `ingredient_category` |
| Dificultad | campo `recipes.difficulty` |
| Etiqueta libre | `recipes.tags` (JSON) |

La semilla incluye todo el diccionario, más subregiones de Nuevo León (Área Metropolitana, Citrícola, Sur,
Norte y Oriente), estados vecinos (Coahuila y Tamaulipas), métodos regionales (*al carbón*, *en pozo*), la
ocasión *carne asada* e ingredientes norteños (cabrito, machacado, piloncillo, nuez, manteca, chile piquín).
**Todo se puede editar desde `/admin/taxonomia`**: agregar valores, renombrar, desactivar (sin borrar
históricos) y crear clasificaciones nuevas. Como todas cuelgan de `recipes.terms`, una clasificación nueva no
requiere cambios de esquema ni de código: aparece en el editor y se puede consultar con `terms=nueva:valor`.

---

## 9. Búsqueda híbrida (texto + vectores)

Igual que Linkeer, se combinan señales y se fusionan por **Reciprocal Rank Fusion (RRF)**, pero sin pgvector; además
de texto y vectores, una tercera lista lee la intención de la consulta en la taxonomía (sin LLM, ADR-0004):

```mermaid
sequenceDiagram
    participant C as Cliente
    participant S as server /api/sobremesa/search
    participant F as SQLite FTS5
    participant W as worker /embed
    participant V as índice vectorial (memoria)

    C->>S: GET ?q=postre de nuez&terms=season:navidad_mx
    S->>F: MATCH "postre"* OR "nuez"* (sin palabras vacías ni acentos, bm25 con peso 5 al título)
    F-->>S: ids por relevancia de texto
    S->>S: palabras que nombran un term (aun inactivo u oculto) o uno de sus meta.synonyms → recetas con ese term
    S->>W: POST /embed (solo con 3+ palabras con contenido)
    W-->>S: vector 384d (o timeout → solo texto)
    S->>V: coseno contra todas las recetas
    V-->>S: cabeza: ≥ SEARCH_MIN_SIMILARITY y ≥ mejor − SEARCH_VECTOR_MARGIN, máx. 10
    S->>S: RRF (k=60) → candidatos ordenados
    S->>S: filtro: publicadas ∧ todos los terms ∧ todos los ingredientes
    S-->>C: { items (con terms y author), hasMore }
```

- **Indexación**: cada vez que se guarda una receta, un hook compone dos textos. El corto (`recipetext.Embed`:
  título, resumen, nombres de clasificaciones e ingredientes) va a `recipe_index.text`; si cambió su hash, vacía el
  vector para que el worker lo recalcule. MiniLM lee ~128 tokens, así que la historia y los pasos lo diluirían. El
  largo (el corto más etiquetas, fuente, historia y pasos) va a `recipes_fts`.
- **Consultas naturales** ("quiero preparar algo para este frío de invierno"): el FTS quita una lista corta de
  palabras vacías y une el resto con `OR`, para que una palabra que falte no deje la consulta en cero. La lista de
  intención compara cada palabra (sin acentos; plural o prefijo de 4+ letras) con el nombre de los `terms` y
  con `terms.meta.synonyms`, datos que un admin edita (`frío` → `season:winter`, `calientito` → `dish_type:soup`).
  Sube recetas; no filtra. Incluye valores inactivos y de clasificaciones ocultas: ocultar afecta lo que se
  muestra, no lo que significa una consulta.
- **Cuándo entra el vector**: con MiniLM, la similitud de una o dos palabras es ruido (medido con el worker real:
  `camote`, que ninguna receta menciona, da 0.44 con unas gorditas; `machacado` deja al machacado en 5.º lugar con
  0.27) y ningún umbral absoluto separa señal de ruido. Por eso el vector solo se usa con 3 o más palabras con
  contenido, y aun entonces solo su cabeza: a no más de `SEARCH_VECTOR_MARGIN` (0.08) de la mejor, máximo 10.
- **Vectores en memoria**: un mapa `id → []float32` normalizado, cargado de forma perezosa y actualizado por hooks.
  Con 10 mil recetas el recorrido completo toma unos milisegundos. **A partir de unas 100 mil recetas conviene
  migrar a [sqlite-vec](https://github.com/asg017/sqlite-vec)** (está marcado en el código con un comentario `ponytail:`).
- **Degradación**: sin worker, la búsqueda sigue funcionando con texto completo e intención.
- **Vista de grafo** (`/api/sobremesa/graph` + `/grafo`), igual que el grafo de conocimiento de Linkeer: las
  aristas "pertenece a" salen de `recipes.terms`/`ingredients`, y las de "contenido similar" del mismo índice
  vectorial (3 vecinos por receta, umbral `GRAPH_MIN_SIMILARITY`, más estricto que el de búsqueda).
- **Filtros sin texto** (`?terms=…` o `?ingredients=…` sin `q`) ordenan por fecha de publicación.
- **`terms`**: O dentro de una clasificación, Y entre clasificaciones (`(sopa || guiso) && cuaresma`).
  **`ingredients`**: todos deben estar en la receta.

```bash
# "Sopas vegetarianas de Cuaresma"
curl 'https://api.sobremesa.mx/api/sobremesa/search?terms=dish_type:soup,diet:vegetarian,season:cuaresma_mx'
# "Sopas o postres de Navidad"
curl 'https://api.sobremesa.mx/api/sobremesa/search?terms=dish_type:soup,dish_type:dessert,season:navidad_mx'
# "¿Qué preparo con pollo, papa y espinaca?"
curl 'https://api.sobremesa.mx/api/sobremesa/search?ingredients=pollo,papa,espinaca'
# Semántica: encuentra "Glorias de Linares" aunque no diga "postre"
curl 'https://api.sobremesa.mx/api/sobremesa/search?q=postre+tradicional+con+leche+de+cabra'
```

> Lección de la implementación: en PocketBase, `terms.id ?= a && terms.id ?= b` evalúa **ambas condiciones
> sobre el mismo registro relacionado**, así que nunca es verdadero para dos valores distintos. Para exigir todos,
> se encadena `terms ~ a && terms ~ b`. Está cubierto en `search.go` y en `AGENTS.md`.

---

## 10. Importación de documentos y uso de LLM

```mermaid
flowchart TD
    A["Usuario sube archivo<br/>(imports: pending)"] --> B["worker descarga con token<br/>(archivo protegido)"]
    B --> C{"tipo"}
    C -- PDF --> D1["unpdf"]
    C -- DOCX --> D2["mammoth"]
    C -- MD/TXT --> D3["texto"]
    D1 & D2 & D3 --> E["parseRecipeText()<br/>secciones, cantidades, unidades, tiempos"]
    E --> F{"¿confiable?<br/>título + ingredientes + pasos<br/>y ≥70% de líneas limpias"}
    F -- sí --> H["Borrador de receta<br/>ingredientes enlazados al catálogo"]
    F -- no --> G{"LLM_PROVIDER"}
    G -- none --> X["imports: failed<br/>(el usuario captura a mano)"]
    G -- anthropic / ollama --> L["1 llamada con salida estructurada<br/>(JSON Schema + clasificaciones permitidas)"]
    L --> H
    H --> I["imports: done → abrir en el editor"]
```

**Cómo se mantiene bajo el consumo:**
1. El parser determinista resuelve los documentos bien formados (encabezados "Ingredientes" y "Preparación"),
   que son la mayoría en recetarios digitalizados. En las pruebas, un Markdown típico se importó sin LLM.
2. El LLM se usa **una vez por documento**, solo si el parser no tiene confianza, y nunca en lectura ni en búsqueda.
3. La salida es estructurada (`output_config.format` con JSON Schema). Las clasificaciones se limitan con
   `enum` a las que existen en la taxonomía, lo que de paso **sugiere la clasificación**.
4. Los documentos de más de 40 mil caracteres se rechazan con un mensaje claro en lugar de truncarse en silencio.
5. Para autohospedaje sin costo: `LLM_PROVIDER=ollama` con un modelo local, o `none`.

**Costo estimado** con Claude Haiku 4.5 (US$1 por millón de tokens de entrada y US$5 por millón de salida): una
receta de unos 3 mil tokens de entrada y 1 mil de salida cuesta **≈ US$0.008**. Mil importaciones asistidas
costarían unos US$8. El modelo se cambia con `LLM_MODEL`.

```ts
// worker/src/llm.ts (extracto)
const res = await client.messages.create({
  model: process.env.LLM_MODEL ?? "claude-haiku-4-5",
  max_tokens: 8000,
  system: SYSTEM, // reglas de normalización: unidades cortas, cantidades decimales, no inventar
  messages: [{ role: "user", content: text }],
  output_config: { format: { type: "json_schema", schema: schema(allowedTerms) } },
});
```

---

## 10b. Información nutrimental

Cada receta trae una tabla nutrimental aproximada (energía, proteína, carbohidratos, azúcares, grasas, grasa
saturada, fibra y sodio, **por porción** y **por 100 g**), calculada **sin LLM**:

```mermaid
flowchart LR
    L["ingredient_lines<br/>2 tazas de harina · 4 huevos"] --> G["gramos<br/>taza→125 g · pieza→50 g"]
    C[("ingredients<br/>nutrients por 100 g (USDA)<br/>units: equivalencias")] --> G
    G --> S["suma × valores/100 g"]
    S --> F["recipes.nutrition<br/>per_serving · per_100g · cobertura"]
```

- **Datos**: los valores por 100 g vienen de **USDA FoodData Central (SR Legacy)**, que es dominio público. Cada
  ingrediente guarda su `fdc_id` en `nutrition_source`. Las equivalencias caseras (taza, cda, pieza, diente…) salen
  de las porciones de USDA cuando existen y, si no, de estimaciones comunes en México. Todo se puede editar en
  `/admin/ingredientes` (editores).
- **Conversión**: masa (g, kg, lb, oz) directa → equivalencia del ingrediente → volumen × densidad (`units.ml`).
  Sin unidad cuenta como `pieza`. Los líquidos por volumen sin densidad se cuentan como agua.
- **Cobertura honesta**: las líneas sin cantidad ("sal al gusto") se ignoran. Las que tienen cantidad pero no se
  pudieron convertir se listan ("Estimación con 9 de 10 ingredientes. Sin calcular: …").
- **Cuándo se calcula**: en el hook de guardado de la receta (`server/nutrition`), así que aplica igual a la web,
  la importación, la API y el móvil. Si un editor corrige un ingrediente, se recalculan las recetas que lo usan.
- **Edición manual**: si la persona corrige un valor, la tabla queda `nutrition_manual` y ya no se sobrescribe
  (solo se reescala "por 100 g"). «Recalcular desde ingredientes» la regresa al modo automático.
- **Presentación**: tabla simple con la leyenda *"Valores aproximados, solo como referencia"*. "Por 100 g" se
  calcula sobre los ingredientes antes de cocinar. **Sin** sellos NOM-051, que son para productos envasados.

## 10c. Enlaces compartidos y SEO

Los enlaces del home y de cada receta se comparten por WhatsApp, Facebook, X, Telegram, etc. Cada página pública
lleva sus meta tags completos **en el `<head>`**:

| Pieza | Dónde | Qué hace |
|---|---|---|
| Open Graph + Twitter Card | `app/layout.tsx` (base), `app/page.tsx`, `app/recetas/[slug]/page.tsx` | Título, descripción (≤ 160 caracteres, del resumen o la historia), `og:url` canónica, `og:type` (`website` / `article`), `es_MX`, autor, fechas y etiquetas |
| `og:image` 1200×630 | Receta con foto: recorte JPEG de la portada (`?thumb=1200x630`, migración 3). Sin foto: tarjeta generada en `/recetas/[slug]/og`. Home: `/og` | Imágenes de 30–55 KB, muy por debajo del límite de WhatsApp (~300 KB) |
| `htmlLimitedBots: /.*/` | `next.config.ts` | Next 16 envía los metadatos en streaming salvo para una lista de bots en la que no están Telegram, Signal ni Mastodon. Con esto, **todos** los reciben en el `<head>` |
| JSON-LD | Receta: schema.org `Recipe` (ingredientes, pasos, tiempos ISO 8601, rendimiento, categoría, cocina y región, nutrición). Home: `WebSite` con `SearchAction` | Resultados enriquecidos en Google |
| `robots.txt`, `sitemap.xml` | `app/robots.ts`, `app/sitemap.ts` | El sitemap lista solo recetas publicadas. Las secciones privadas se excluyen y llevan `noindex` |

`NEXT_PUBLIC_SITE_URL` (`PUBLIC_SITE_URL` en `.env`) **debe ser el dominio real**: las URLs de `og:url`, la
canónica y las tarjetas se construyen con él. Las fotos de portada se sirven desde `PUBLIC_PB_URL`, que también
debe ser accesible desde internet. Los borradores no tienen vista previa: tanto la página como su `/og` responden 404.

## 10d. Color de la receta

`recipes.color` (`rgba(r, g, b, 0.70)`) es el velo que la web pinta sobre el fondo del panel del detalle (PRD-10).
Lo calcula `server/recipecolor` en el hook de guardado, al crear la receta o al cambiar su `cover`; nadie lo elige.

- **Color predominante**: miniatura de 64 px, histograma de 3 bits por canal, gana el balde más poblado. Se ignoran
  píxeles casi blancos, casi negros y grises (HSL: luminosidad > 0.9 o < 0.1, saturación < 0.2), para que no gane el
  plato blanco. Sin color predominante, sin portada o si la foto no se lee, queda vacío (lo segundo se registra) y la
  web usa `rgba(124, 62, 54, 0.70)`.
- **Legibilidad**: se baja la luminosidad HSL (mismo tono) hasta que el papel `#faf6f0` sobre el velo compuesto con
  el color medio de `receta-fondo.png` dé al menos 3:1.
- La migración `9a_recipe_color.go` lo rellena para las recetas que ya tenían portada.

## 11. Almacenamiento de archivos configurable

PocketBase guarda los archivos en disco (`pb_data/storage`) o en **cualquier servicio compatible con S3**. El
servidor lee la configuración del entorno al arrancar (`applyStorageEnv` en `main.go`) y la aplica también a los
backups:

| Proveedor | `STORAGE_S3_ENDPOINT` | `STORAGE_S3_REGION` | Notas |
|---|---|---|---|
| Disco local | *(vacío)* | — | Por defecto. Ideal para autohospedaje pequeño |
| Cloudflare R2 | `https://<account>.r2.cloudflarestorage.com` | `auto` | **Recomendado para la instancia central**: 10 GB gratis y sin costo de salida |
| AWS S3 | `https://s3.<región>.amazonaws.com` | la región | |
| Google Cloud Storage | `https://storage.googleapis.com` | `auto` | Con llaves HMAC (modo *interoperability*) |
| MinIO / Garage | `http://minio:9000` | `us-east-1` | `STORAGE_S3_FORCE_PATH_STYLE=true` |
| Backblaze B2 | `https://s3.<región>.backblazeb2.com` | la región | |

Los backups pueden ir a otro bucket, con su propia llave, con las mismas variables bajo `BACKUPS_S3_*` (PRD-23).

Las miniaturas (`600x400` y `1200x800`) las genera PocketBase al primer pedido y las guarda junto al original.
Los videos no se alojan: se enlazan (YouTube o Vimeo) para no disparar el almacenamiento ni el ancho de banda.

---

## 12. Internacionalización

- **UI**: todos los textos pasan por `t("clave")` y viven en `apps/web/messages/es.json`. Para agregar un
  idioma basta un `en.json` y elegir el locale. Cuando haya un segundo idioma real, la ruta prevista es
  migrar a `next-intl` con rutas `/[locale]/…`.
- **Datos**: los campos traducibles se guardan como `{ "es": …, "en": … }` (taxonomía e ingredientes), y
  `label()` elige el idioma con respaldo en español.
- **Contenido de usuarios**: las recetas se escriben en el idioma de quien las comparte. El modelo de embeddings
  es multilingüe, así que una búsqueda en inglés encuentra recetas en español.

---

## 13. Despliegue y costos

| Escenario | Infraestructura | Costo mensual aprox. |
|---|---|---|
| **Instancia central LabNL** | VPS 2 vCPU / 4 GB (Hetzner, DigitalOcean, Contabo) + Cloudflare (DNS/TLS/caché, gratis) + R2 | **US$5–8** |
| Comunidad o restaurante | Una Raspberry Pi o un Orange Pi (como Linkeer) o un VPS de US$4; disco local | ≈ US$0 – 4 |
| Mínimo absoluto | Solo el binario `sobremesa` (sin worker ni web Next) | lo que cueste el host |
| LLM | Solo importaciones asistidas, Haiku 4.5 | ≈ US$0.008 por documento |

Los respaldos usan el sistema integrado de PocketBase (programable y con destino S3). Para respaldo continuo,
se puede agregar Litestream sobre `pb_data/data.db`. Los pasos concretos están en [despliegue.md](despliegue.md).

---

## 14. Escalabilidad y rutas de crecimiento

La pregunta no es si PocketBase escala para siempre, sino **hasta dónde llega y qué se hace después sin reescribir**.

| Etapa | Señal | Acción |
|---|---|---|
| 0 – 10 mil recetas, miles de visitas al día | — | Arquitectura actual |
| Tráfico alto de lectura | CPU del VPS > 60% | Encender la caché (ya implementada, abajo) y, si no basta, un VPS más grande |
| > 100 mil recetas | Búsqueda vectorial > 50 ms | sqlite-vec (índice en disco) en lugar del mapa en memoria |
| Importaciones masivas | Cola de `imports` creciendo | Varios workers (el estado `processing` funciona como reclamo; para concurrencia real, reclamo atómico con un hook) |
| Necesidad de multinodo o analítica pesada | Escrituras > cientos/s o reportes complejos | Replicar de SQLite a Postgres para analítica; en último caso, migrar el backend. Los datos y el esquema son portables y la web solo usa el SDK en `lib/pb.ts` y `lib/catalog.ts` |
| Red de instancias | Varias comunidades quieren compartir | Exportar e importar en un formato abierto (Markdown con frontmatter y JSON). Federación (ActivityPub) como fase futura |

**Caché (implementada, PRD-22, ADR-0014)**: opcional con `ENABLE_CACHE=true`. Dos niveles que comparten las
mismas etiquetas (`recipes`, `recipe:<id>`, `notes`, `media`, `profile:<id>`, `taxonomy`, `faq`, `slides`, `stats`):
- **Valkey 8.1** (contenedor `cache`, protocolo Redis, solo memoria) guarda las lecturas **anónimas** de PocketBase
  de una lista blanca de colecciones, las rutas públicas de `/api/sobremesa/*` (`graph`, `related`, perfiles,
  `memories`, `search`), los vectores de búsqueda (`sm:emb:*`, el mayor ahorro de CPU: no se llama al worker),
  los totales de `stats` (30 s) y la caché de `'use cache'` de `sobremesa-app` (cache handler propio).
- **Cloudflare** guarda las páginas HTML públicas de `sobremesa-app` y las rutas que no cambian por persona
  (`graph`, `search`, `related`, `profiles/{id}`), con `s-maxage=600` y `Cache-Tag`. Nunca `/api/collections/*`,
  `/api/realtime`, las peticiones RSC de Next ni nada con sesión (`private, no-store`). Cada despliegue purga todo.
- **Invalidación al guardar**: los hooks de Go mapean colección → etiquetas en un solo lugar, borran las claves
  `sm:api:*`, escriben `sm:tag:<etiqueta>` (que Next lee en `refreshTags()`, así Go invalida las páginas sin llamar
  a Next) y piden la purga a Cloudflare en segundo plano. TTL de respaldo: 10 min (24 h para embeddings).
- **Falla abierta**: si Valkey no responde (50 ms), se sigue sin caché (`X-Cache: bypass`). `apps/web` queda fuera.

**Extensibilidad funcional**: las funciones nuevas siguen el mismo patrón: una colección con sus API rules, hooks
solo si hay reglas que no caben en una rule, y una página. Ejemplos previstos: favoritos (`favorites`:
user+recipe), comentarios, colecciones o "recetarios" de usuario, menús de temporada y perfiles públicos de autor.

---

## 15. Aplicación móvil (fase 2)

- **Expo / React Native + SDK `pocketbase`** con `AsyncAuthStore`, que guarda la sesión en AsyncStorage.
- Reutiliza `@sobremesa/shared` (tipos y parser) tal cual, porque es TypeScript sin dependencias de Node.
- Misma API y mismas reglas: la app no necesita backend propio.
- Funciones donde la app aporta más: **grabar audios de la abuela** directamente en una nota (colección `media`),
  fotos con la cámara, modo cocina (pantalla encendida y pasos grandes) y caché offline de recetas guardadas.
- Notificaciones (receta publicada o devuelta) mediante un hook que llame a Expo Push. Queda fuera de la fase 1.

Ver `apps/mobile/README.md`.

---

## 16. Arnés de desarrollo y agentes

El repositorio está preparado para trabajar con cualquier agente (Codex, Cursor, Claude Code…) o con humanos con un contrato explícito:

| Pieza | Para qué |
|---|---|
| `AGENTS.md` (raíz y uno por capa) | Fuente única: mapa del repo, comandos y reglas no negociables (permisos en el servidor, migraciones, LLM mínimo, i18n) |
| `Makefile` | El contrato: `make setup`, `make dev-*`, `make test`, `make verificar` (antes de terminar un turno), `make check` (lo mismo que CI) |
| `docs/agentes/` | Roles: `orquestar.md` (planea por capa, delega y cierra con `make check` verde y QA aprobado), `ingeniero-*.md` (implementa con su prueba), `qa.md` (verifica de forma independiente) |
| `scripts/agentes/` + `.githooks/pre-commit` | Hacen cumplir las reglas ⚙ (migraciones versionadas, `.env`, `pb_data/`, formato, LLM solo en el worker) para cualquier agente o persona |
| `CLAUDE.md`, `.claude/`, `.cursor/` | Adaptadores por herramienta que apuntan a lo anterior (subagentes, skill `/orquestar`, hooks, permisos) |
| `.github/workflows/ci.yml` | `make check` en cada push y PR |

```mermaid
flowchart LR
    U["Usuario"] --> O["orquestador"]
    O -- "tarea + criterio" --> D["desarrollador"]
    D -- "archivos + evidencia" --> Q["qa"]
    Q -- "RECHAZADO + reporte" --> D
    Q -- "APROBADO" --> O
    O -- "make check ✓ → resumen" --> U
```

---

## 17. Hoja de ruta

| Fase | Contenido | Estado |
|---|---|---|
| **0. Esqueleto** | Esquema, roles, flujo editorial, taxonomía sembrada, búsqueda híbrida, importador, web pública y editor, Docker, CI, agentes | ✅ en este repo |
| **1. Piloto LabNL** | Diseño visual con fotógrafos y diseñadores; SMTP y verificación de correo; Google OAuth; despliegue central; carga de las primeras 100 recetas con cocineras y cocineros; ajuste de `SEARCH_MIN_SIMILARITY` | Siguiente |
| **2. Comunidad** | Perfiles públicos de autor, favoritos, recetarios de usuario, comentarios moderados, variantes visibles ("otras versiones de esta receta"), exportar receta a PDF o Markdown | |
| **3. Móvil** | App Expo: grabación de audio, cámara, modo cocina, offline | |
| **4. Red** | Exportación e importación entre instancias, catálogo de instancias, federación (ActivityPub) | |

---

## 18. Riesgos

| Riesgo | Prob. | Impacto | Mitigación |
|---|:-:|:-:|---|
| Cambio incompatible en PocketBase al actualizar | Media | Medio | Versión fijada; CI; QA de la matriz de permisos; código propio pequeño |
| Spam por registro abierto | Media | Medio | Nada se publica sin un editor; verificación de correo; límites de tasa; el rol `reader` para degradar |
| Autor que vandaliza una receta ya publicada | Baja | Medio | Historial de revisiones (fase 2); backups diarios |
| Calidad de importación baja con documentos escaneados (PDF solo imagen) | Alta | Bajo | Mensaje claro de falla; OCR (tesseract, como en Linkeer) como mejora opcional del worker |
| Umbral semántico mal calibrado (resultados de relleno) | Media | Bajo | `SEARCH_MIN_SIMILARITY` configurable; calibrar con el corpus del piloto |
| Derechos sobre recetas, fotos y audios familiares | Media | Alto | Términos de uso con licencia de contenido (sugerido: CC BY-SA 4.0) aceptada al publicar; campo `source` para atribución |
