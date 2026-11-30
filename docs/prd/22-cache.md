# PRD-22 — Capa de caché (Valkey) para páginas y endpoints

- Estado: implementado 2026-11-29 (PR a `develop`). Falta en toronja: el criterio 8 (latencias antes y después) y
  la parte en vivo del 9 (`cf-cache-status`), que requieren desplegar y configurar las Cache Rules
- Tipo: requerimiento técnico, sin pantalla nueva
- Depende de: — · Requiere: ADR-0014 (caché)

## Objetivo
Producción corre en una sola Orange Pi (`ssh toronja`). El costo manda: no se paga más hardware. Cada visita a
una página pública hoy consulta PocketBase (SQLite) y, en la búsqueda, le pide al worker un embedding, lo que es
caro en CPU. La meta es una caché compartida, ligera y compatible con el protocolo de Redis (RESP), que:
1. sirva las páginas públicas y las lecturas públicas de la API sin tocar SQLite ni el worker cuando nada cambió;
2. se invalide **al guardar** (los cambios se ven al momento y el tiempo real sigue funcionando);
3. sea **opcional**: con `ENABLE_CACHE=false` (o sin `CACHE_URL`) todo funciona como hoy (el autohospedaje mínimo
   sigue siendo un binario);
4. deje que el borde de Cloudflare también guarde las páginas públicas y las purgue al guardar.

## Estado actual (medido 2026-11-29)

**Toronja**: Orange Pi Zero3, aarch64, 4 núcleos, 3.9 GB de RAM (≈ 2.2 GB disponibles), 1.9 GB de swap, 148 GB
libres en la microSD. Carga ≈ 1.1. Sale a internet por `cloudflared` (túnel de Cloudflare), sin Caddy ni Nginx.
Tailscale para acceso interno.

| Contenedor | RAM | Notas |
|---|---|---|
| `sobremesa-app` (Next, :3002) | 545 MiB | nueva web |
| `sobremesa-worker` | 740 MiB | modelo de embeddings cargado |
| `sobremesa-server` (PocketBase, :8090) | 190 MiB | |
| `apps/web` | — | **no está desplegada en toronja** |

**Código**: no hay caché en ningún lado. Ni `revalidate`, ni `'use cache'`, ni `Cache-Control` en
`sobremesa-app` ni en `server/`. Las dos webs usan Next 16.3.8.

## Motor: comparación

Todos hablan RESP, así que el código usa clientes estándar (`go-redis`, `ioredis`/`redis`). Cambiar de motor
después solo cambia la imagen en `docker-compose.yml`.

| | **KiviDB** 1.2.2 | IronCache | Valkey 8 (referencia, en C) |
|---|---|---|---|
| Lenguaje | Rust | Rust | C |
| Licencia | AGPL-3.0 (igual que Sobremesa) + comercial | MIT/Apache-2.0 | BSD-3 |
| Madurez | repo creado **2026-10-16**; 1.6k ⭐, 30 contribuidores, 3 versiones en noviembre | 0 ⭐, sin adopción | fork de Redis, estable |
| Imagen ARM64 | sí, `kividb/kividb:v1.2.2` multi-arch, ≈ 12 MB, *distroless*, pero exige ARMv8.1 (LSE) | binarios arm64; la imagen solo en tags `v*` | sí |
| `maxmemory` + `allkeys-lru` | sí | sí (LRU por omisión) | sí |
| Hilos | `--threads N` (auto = mitad de las CPU, mínimo 2) | uno por núcleo (`shards`) | uno (+ I/O) |
| Memoria por clave | 274 B RSS en su prueba de sorted sets (Redis 186 B) | ≈ 162 B/clave (128 B de valor) | referencia |
| Memoria en reposo | **sin dato publicado: se mide en toronja** | sin dato | ≈ 8–10 MB |
| Red al arrancar | hace un `GET` a GitHub para avisar de versiones (se apaga con `--update-check no`) | — | — |

**Medición en toronja (2026-11-29) y decisión: Valkey.**
- **KiviDB no corre en la Orange Pi.** Sus imágenes arm64 se compilan con `-C target-feature=+lse` (atómicas de
  ARMv8.1; su `Dockerfile` avisa que una Raspberry Pi 4 no las tiene). El Cortex-A53 de la Zero3 es ARMv8.0
  (`Features: fp asimd evtstrm aes pmull sha1 sha2 crc32 cpuid`). Las cuatro variantes de `v1.2.2` (base, `full`,
  `lua` y `tls`) terminan con `SIGILL` (código 132) aun con `--version`.
- **Valkey 8.1** (`valkey/valkey:8.1-alpine`, arm64, 42 MB), con los flags de abajo y valores de 2 KB:

  | `--io-threads` | Reposo | 10 000 claves | `used_memory` / RSS |
  |---|---|---|---|
  | 1 | 4.3 MiB | 30.0 MiB | 26.2 MB / 34.2 MB |
  | 2 | 3.5 MiB | 29.2 MiB | 26.3 MB / 34.2 MB |

  La RAM disponible de la Pi quedó en 2.1 GB. Se usa `--io-threads 1`: con 2 no mejora y deja los núcleos para el
  worker y Next.
- **Decisión (usuario, 2026-11-29): Valkey 8.1**, el plan B. Es C y no Rust, pero es estable, BSD-3, y habla el mismo
  RESP. Si un día KiviDB publica una imagen para ARMv8.0, cambiar es solo la imagen del compose. Como es solo
  caché sin persistencia, perder sus datos no pierde nada. Se fija la versión menor (`8.1-alpine`).

Configuración en toronja:
`valkey-server --maxmemory 128mb --maxmemory-policy allkeys-lru --io-threads 1 --save "" --appendonly no`,
sin puerto publicado (solo la red de Docker) y con `--requirepass` desde `.env`.

## Decisiones (usuario, 2026-11-29)
1. **Motor con protocolo Redis**, de preferencia KiviDB; por la medición, **Valkey 8.1**, en un contenedor junto a `server`, `worker` y `app`.
2. **Se invalida al guardar**: los hooks de Go borran o marcan como viejas las claves afectadas. Un TTL de respaldo
   cubre lo que se escape.
3. **Alcance**: páginas públicas de `sobremesa-app`, rutas `/api/sobremesa/*` y lecturas públicas de PocketBase.
4. **`apps/web` se queda congelada** (ADR-0008) y fuera del alcance: no está desplegada en toronja.
5. **Cloudflare también guarda** las páginas públicas, con purga por API al guardar (requisito 4).
6. **`ENABLE_CACHE=true|false`** enciende o apaga toda la caché (Valkey y Cloudflare) en cada entorno. `make dev`
   levanta Valkey con Docker solo si vale `true`.
7. **Totales públicos de `stats`**: 30 s de caché, sin invalidar al guardar.

## Diseño

```
navegador → Cloudflare → cloudflared → app (Next) ──┐
                                      server (Go) ──┼──► Valkey (128 MB, LRU, sin disco)
                                      worker ───────┘ (solo lee: no lo necesita)
```

Un solo esquema de claves, con prefijo para poder borrar por familia:

| Clave | Qué guarda | Quién escribe | Quién invalida |
|---|---|---|---|
| `sm:api:<colección>:<hash de la URL>` | respuesta JSON de un `GET` anónimo de PocketBase | middleware Go | hook de la colección (y de las relacionadas) |
| `sm:rt:<ruta>:<hash>` | respuesta de una ruta pública `/api/sobremesa/*` | la ruta | hooks que la afectan |
| `sm:emb:<hash del texto normalizado>` | vector de la búsqueda | `embedQuery` | nunca (cambia solo si cambia el modelo: el nombre del modelo va en la clave) |
| `sm:next:<…>` | entradas de `'use cache'` de `sobremesa-app` | cache handler de Next | etiquetas (abajo) |
| `sm:stats:<target>` | totales públicos (`impressions`, `views`, `likes`) | ruta `stats` | nadie: TTL de 30 s |
| `sm:tag:<etiqueta>` | último momento en que se invalidó la etiqueta (ms) | hooks Go y `revalidateTag()` | — |

Las etiquetas son las mismas en Go y en Next: `recipes`, `recipe:<id>`, `notes`, `media`, `profile:<id>`,
`taxonomy`, `faq`, `slides`, `stats`. Así **Go invalida las páginas de Next sin llamar a Next**: escribe
`sm:tag:recipe:<id>` y el `refreshTags()` del cache handler lo lee antes de la siguiente petición.

## Requisitos

### 1. Infraestructura
- Servicio `cache` en `docker-compose.yml`: `valkey/valkey:8.1-alpine`, sin `ports`, con un límite de memoria de Docker
  (`mem_limit: 160m`, un poco más que `maxmemory`) y `restart: unless-stopped`. `server` y `app` reciben
  `CACHE_URL=redis://:<pass>@cache:6379`.
- `.env.example`: `ENABLE_CACHE` (`false` por omisión), `CACHE_URL` y `CACHE_PASSWORD`, documentados.
  `ENABLE_CACHE=false` gana aunque haya `CACHE_URL`: nadie abre conexión ni manda encabezados de caché.
- Desarrollo: `make dev` levanta Valkey en Docker (`docker run --rm`, mismos flags que producción, puerto 6379
  solo en `127.0.0.1`) cuando `ENABLE_CACHE=true`, con prefijo `[cache]` en sus logs, y lo detiene con Ctrl-C.
  Con `false`, `make dev` sigue como hoy. `make dev-cache` lo levanta solo.
- `docs/despliegue.md` y `docs/arquitectura.md` §4.2 y §14: el servicio nuevo y su presupuesto de memoria.

### 2. Servidor (Go, `server/cache/`)
- Cliente `go-redis` con *timeouts* cortos (50 ms) y **falla abierta**: si Valkey no responde, se sigue sin caché y
  se registra una vez por minuto, nunca un error para quien visita.
- **Lecturas públicas de PocketBase**: middleware en `GET /api/collections/{c}/records[/{id}]` solo si la petición
  es **anónima** (sin `Authorization` ni cookie de sesión) y la colección está en una lista blanca (recetas
  publicadas, taxonomía, notas públicas, media pública, FAQ, slides). La clave incluye la URL completa con su
  *query*. Así nunca se mezcla lo que ve una persona con sesión, y las API rules se siguen aplicando en la primera
  lectura.
- **Rutas propias**: se cachean `graph`, `recipes/{id}/related`, `profiles/{id}`, `profiles/{id}/favorites`,
  `memories` y `search` (anónimas). No se cachean `like`, `likes/mine`, `track`, `account/*`, `mail/*` ni `health`.
  `stats/daily` queda fuera (es privada).
- **`stats`**: los totales de cada target se guardan 30 s en `sm:stats:<target>` (un `MGET` para la petición y solo
  los que falten van a SQLite). `liked` es de cada persona: se sigue consultando en vivo y nunca entra en caché.
  `track` y `like` no invalidan; el corazón propio se ve al momento porque `liked` y la respuesta de `like` son en
  vivo.
- **Embeddings de búsqueda**: `embedQuery` consulta `sm:emb:` antes de llamar al worker. Es el mayor ahorro de
  CPU en la Pi.
- **Invalidación**: `OnRecordAfterCreateSuccess` / `UpdateSuccess` / `DeleteSuccess` de cada colección de la lista
  blanca borra sus claves `sm:api:<colección>:*` (con `SCAN` + `UNLINK`, nunca `KEYS`) y escribe sus etiquetas.
  Una receta toca además `graph`, `related` y el perfil de quien la escribió. El mapa colección → etiquetas vive
  en un solo lugar en Go, con su prueba.
- TTL de respaldo: 10 min en API y rutas, 24 h en embeddings.
- Encabezado `X-Cache: hit|miss|bypass` en las respuestas cacheables (sirve para depurar y para qa).

### 3. Páginas (`sobremesa-app`)
- **Errores de PocketBase** (decisión del usuario, 2026-11-29): con el borde apagado, cada página degrada como antes
  (avisos y partes que faltan). Con el borde encendido, cualquier error que no sea un 404 real responde 500
  `private, no-store`, para que Cloudflare nunca guarde una página incompleta. En ningún modo un error entra en
  Valkey. Toda respuesta pública que no sea 200, 304 o un 404 real, y toda respuesta RSC (`text/x-component`), sale
  `private, no-store` (`instrumentation.ts`).
- `cacheComponents` / `'use cache'` en las lecturas de datos de las páginas públicas, con `cacheTag()` de las
  etiquetas de arriba y `cacheLife` con 10 min de respaldo.
- Cache handler propio (`lib/cache-handler.ts`) que guarda en Valkey (`cacheHandlers`) e implementa
  `get`, `set`, `refreshTags`, `getExpiration` y `updateTags` sobre las claves `sm:tag:*`. Si Valkey no está, usa
  la caché en memoria por omisión de Next. Los errores en `refreshTags()` se atrapan, como pide la guía de Next.
- Nunca se cachea: cuenta, plataforma, moderación, pegar, ni nada bajo el layout con `robots: { index: false }`.
- **Tiempo real**: `useLive()` / `<LiveRefresh>` no cambian. Cuando avisan, la página recarga y ya encuentra la
  etiqueta invalidada por el hook de Go.

### 4. Cloudflare (borde)
- Solo **páginas HTML públicas** de `sobremesa-app` y rutas `/api/sobremesa/*` cuya respuesta no depende de quién
  pregunta (`graph`, `recipes/{id}/related`, `profiles/{id}`, `search`). `memories` (trae `liked` y `saved` de cada
  persona) y `profiles/{id}/favorites` (la dueña ve sus favoritos aunque estén ocultos) se quedan solo en Valkey para
  anónimos: Cloudflare no separa por sesión ni por `X-Visitor` (qa, 2026-11-29). Un corazón (`like`) borra en Valkey
  las memorias y los favoritos de quien lo da:
  `Cache-Control: public, s-maxage=600, stale-while-revalidate=60` y `Cache-Tag` con las mismas etiquetas.
  El navegador no guarda (`max-age=0`), así que una purga se ve en la siguiente carga.
- **Nunca en el borde**: `/api/collections/*` (Cloudflare no separa por sesión: una autora con sesión recibiría la
  versión anónima, sin sus borradores), `/api/realtime`, `stats`, `like`, `track`, `account/*`, `mail/*`, ni las
  páginas privadas. Esas responden `Cache-Control: private, no-store`.
- **Purga**: el mismo mapa colección → etiquetas de Go llama a la API de Cloudflare (`POST
  /zones/{zone}/purge_cache` con `tags`; si el plan no admite purga por etiqueta, por URL) en segundo plano, con
  reintento y sin frenar el guardado. Un fallo se registra; el TTL de 10 min es el respaldo.
- `.env.example`: `CLOUDFLARE_ZONE_ID` y `CLOUDFLARE_API_TOKEN` (permiso **solo** de *Cache Purge* de la zona).
  Sin ellos, o con `ENABLE_CACHE=false`, no se manda `s-maxage` y no se purga.
- Se verifica que el plan de la zona deja purgar por etiqueta antes de implementar; si no, la purga es por URL y el
  mapa de Go también da las URL de cada etiqueta.

## Fuera del alcance
- `apps/web` (congelada, ADR-0008; no está desplegada).
- Archivos (`/api/files/*`): ya los sirve PocketBase desde disco y Cloudflare los cachea.
- El realtime de PocketBase (`/api/realtime`).
- Persistencia, réplicas o clúster de Valkey.
- Su búsqueda vectorial (`FT.*`): la búsqueda híbrida sigue en Go (ADR-0003).

## Criterios de aceptación
1. ✅ **Presupuesto en toronja** (2026-11-29): KiviDB no arranca (ARMv8.1); Valkey 8.1 ocupa 4 MiB en reposo y
   30 MiB con 10 000 claves (tope 160 MB) y la Pi conserva 2.1 GB disponibles. Ver "Medición" arriba.
2. **Falla abierta**: con el contenedor `cache` detenido, `make check` pasa y las páginas y rutas responden igual
   (`X-Cache: bypass`). Hay prueba en `server/*_test.go` con un Valkey caído.
   **Apagado**: con `ENABLE_CACHE=false` y `CACHE_URL` puesto, no se abre ninguna conexión a Valkey, no sale
   `s-maxage` en ninguna respuesta y no se llama a Cloudflare (prueba).
3. **Acierto**: dos `GET` anónimos iguales a `/api/collections/recipes/records?filter=…` dan `X-Cache: miss` y luego
   `hit`. El mismo `GET` con sesión da `bypass`. Hay prueba de API con `newEnv(t)`.
4. **Invalidación**: editar una receta publicada hace que el siguiente `GET` anónimo de la colección, de
   `/api/sobremesa/graph` y de `/recetas/<slug>` traiga el cambio (`miss`), sin esperar el TTL. Va como prueba de API
   y como e2e en `sobremesa-app`.
5. **Permisos**: una receta en borrador o una nota privada nunca aparece en una respuesta cacheada para un
   anónimo, aunque la haya pedido antes su autora con sesión. Hay prueba.
6. **Búsqueda**: la segunda búsqueda del mismo texto no llama al worker (prueba con un `/embed` falso que cuenta
   llamadas).
7. **Privado sin caché**: ninguna página de cuenta o plataforma ni ninguna ruta de la lista negra escribe claves
   en Valkey (prueba con `SCAN sm:*` antes y después).
8. **Stats**: dos `GET /api/sobremesa/stats` del mismo target dentro de 30 s leen SQLite una sola vez para los
   totales; `liked` cambia al momento después de `like` (prueba).
9. **Borde**: las páginas públicas y las rutas de la lista traen `s-maxage` y `Cache-Tag`. `/api/collections/*`,
   las privadas y `stats` traen `private, no-store`. Editar una receta llama a la purga de Cloudflare con
   `recipe:<id>` (prueba con un servidor falso de Cloudflare). En toronja, `cf-cache-status: HIT` en la segunda
   visita a `/recetas/<slug>` y `MISS` después de editarla.
10. **Medición**: en toronja, p50 de `/recetas/<slug>` y de `/api/sobremesa/search?q=…` antes y después
   (`hey` o `oha`, 200 peticiones). Se anota en el PRD. Se espera que baje, pero no es criterio de rechazo.
11. `make check` en verde; ADR-0014 escrito; `docs/api.md` documenta `X-Cache` y los encabezados de caché.

## Preguntas resueltas (usuario, 2026-11-29)
1. `apps/web`: congelada, fuera del alcance.
2. Cloudflare: sí, en el borde con purga al guardar (requisito 4).
3. Desarrollo: `make dev` levanta Valkey, siempre que `ENABLE_CACHE=true`.
4. Stats: 30 s.
