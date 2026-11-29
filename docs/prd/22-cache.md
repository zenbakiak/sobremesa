# PRD-22 — Capa de caché (KiviDB) para páginas y endpoints

- Estado: borrador 2026-11-29 (esperando aprobación; preguntas abiertas al final)
- Tipo: requerimiento técnico, sin pantalla nueva
- Depende de: — · Requiere: ADR-0014 (caché) y una excepción a ADR-0008 para `apps/web`

## Objetivo
Producción corre en una sola Orange Pi (`ssh toronja`). El costo manda: no se paga más hardware. Cada visita a
una página pública hoy consulta PocketBase (SQLite) y, en la búsqueda, le pide al worker un embedding, lo que es
caro en CPU. La meta es una caché compartida, ligera y compatible con el protocolo de Redis (RESP), que:
1. sirva las páginas públicas y las lecturas públicas de la API sin tocar SQLite ni el worker cuando nada cambió;
2. se invalide **al guardar** (los cambios se ven al momento y el tiempo real sigue funcionando);
3. sea **opcional**: sin `CACHE_URL` todo funciona como hoy (el autohospedaje mínimo sigue siendo un binario).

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
| Imagen ARM64 | sí, `kividb/kividb:1.2.2` multi-arch, ≈ 12 MB, *distroless* | binarios arm64; la imagen solo en tags `v*` | sí |
| `maxmemory` + `allkeys-lru` | sí | sí (LRU por omisión) | sí |
| Hilos | `--threads N` (auto = mitad de las CPU, mínimo 2) | uno por núcleo (`shards`) | uno (+ I/O) |
| Memoria por clave | 274 B RSS en su prueba de sorted sets (Redis 186 B) | ≈ 162 B/clave (128 B de valor) | referencia |
| Memoria en reposo | **sin dato publicado: se mide en toronja** | sin dato | ≈ 8–10 MB |
| Red al arrancar | hace un `GET` a GitHub para avisar de versiones (se apaga con `--update-check no`) | — | — |

**Decisión (usuario, 2026-11-29): KiviDB**, si pasa la medición del criterio 1. Si no la pasa, Valkey queda como
plan B sin tocar código. KiviDB es muy nuevo (seis semanas): se fija la versión exacta (`1.2.2`, nunca `latest`) y,
como es solo caché sin persistencia, perder sus datos no pierde nada.

Configuración en toronja:
`--maxmemory 128mb --maxmemory-policy allkeys-lru --threads 1 --save "" --appendonly no --update-check no`,
sin puerto publicado (solo la red de Docker) y con `--requirepass` desde `.env`. `--threads 1` deja tres núcleos
para el worker y Next; se mide contra `--threads 2` (criterio 1).

## Decisiones (usuario, 2026-11-29)
1. **Motor con protocolo Redis**, de preferencia KiviDB, en un contenedor junto a `server`, `worker` y `app`.
2. **Se invalida al guardar**: los hooks de Go borran o marcan como viejas las claves afectadas. Un TTL de respaldo
   cubre lo que se escape.
3. **Alcance**: páginas públicas de `sobremesa-app` y de `apps/web`, rutas `/api/sobremesa/*` y lecturas públicas
   de PocketBase.
4. Esta vuelta entrega solo el PRD; se implementa cuando esté aprobado.

## Diseño

```
navegador → Cloudflare → cloudflared → app (Next) ──┐
                                      server (Go) ──┼──► KiviDB (128 MB, LRU, sin disco)
                                      worker ───────┘ (solo lee: no lo necesita)
```

Un solo esquema de claves, con prefijo para poder borrar por familia:

| Clave | Qué guarda | Quién escribe | Quién invalida |
|---|---|---|---|
| `sm:api:<colección>:<hash de la URL>` | respuesta JSON de un `GET` anónimo de PocketBase | middleware Go | hook de la colección (y de las relacionadas) |
| `sm:rt:<ruta>:<hash>` | respuesta de una ruta pública `/api/sobremesa/*` | la ruta | hooks que la afectan |
| `sm:emb:<hash del texto normalizado>` | vector de la búsqueda | `embedQuery` | nunca (cambia solo si cambia el modelo: el nombre del modelo va en la clave) |
| `sm:next:<…>` | entradas de `'use cache'` de cada web | cache handler de Next | etiquetas (abajo) |
| `sm:tag:<etiqueta>` | último momento en que se invalidó la etiqueta (ms) | hooks Go y `revalidateTag()` | — |

Las etiquetas son las mismas en Go y en Next: `recipes`, `recipe:<id>`, `notes`, `media`, `profile:<id>`,
`taxonomy`, `faq`, `slides`, `stats`. Así **Go invalida las páginas de Next sin llamar a Next**: escribe
`sm:tag:recipe:<id>` y el `refreshTags()` del cache handler lo lee antes de la siguiente petición.

## Requisitos

### 1. Infraestructura
- Servicio `cache` en `docker-compose.yml`: `kividb/kividb:1.2.2`, sin `ports`, con un límite de memoria de Docker
  (`mem_limit: 160m`, un poco más que `maxmemory`) y `restart: unless-stopped`. `server`, `app` y `web` reciben
  `CACHE_URL=redis://:<pass>@cache:6380`.
- `.env.example`: `CACHE_URL` y `CACHE_PASSWORD`, documentados; vacío = sin caché.
- Desarrollo: `make dev` levanta KiviDB si hay Docker; si no, sigue sin caché (decisión abierta 3).
- `docs/despliegue.md` y `docs/arquitectura.md` §4.2 y §14: el servicio nuevo y su presupuesto de memoria.

### 2. Servidor (Go, `server/cache/`)
- Cliente `go-redis` con *timeouts* cortos (50 ms) y **falla abierta**: si KiviDB no responde, se sigue sin caché y
  se registra una vez por minuto, nunca un error para quien visita.
- **Lecturas públicas de PocketBase**: middleware en `GET /api/collections/{c}/records[/{id}]` solo si la petición
  es **anónima** (sin `Authorization` ni cookie de sesión) y la colección está en una lista blanca (recetas
  publicadas, taxonomía, notas públicas, media pública, FAQ, slides). La clave incluye la URL completa con su
  *query*. Así nunca se mezcla lo que ve una persona con sesión, y las API rules se siguen aplicando en la primera
  lectura.
- **Rutas propias**: se cachean `graph`, `recipes/{id}/related`, `profiles/{id}`, `profiles/{id}/favorites`,
  `memories` y `search` (anónimas). No se cachean `like`, `likes/mine`, `track`, `account/*`, `mail/*` ni `health`.
  `stats` y `stats/daily` quedan fuera (cambian con cada visita; ver pregunta abierta 4).
- **Embeddings de búsqueda**: `embedQuery` consulta `sm:emb:` antes de llamar al worker. Es el mayor ahorro de
  CPU en la Pi.
- **Invalidación**: `OnRecordAfterCreateSuccess` / `UpdateSuccess` / `DeleteSuccess` de cada colección de la lista
  blanca borra sus claves `sm:api:<colección>:*` (con `SCAN` + `UNLINK`, nunca `KEYS`) y escribe sus etiquetas.
  Una receta toca además `graph`, `related` y el perfil de quien la escribió. El mapa colección → etiquetas vive
  en un solo lugar en Go, con su prueba.
- TTL de respaldo: 10 min en API y rutas, 24 h en embeddings.
- Encabezado `X-Cache: hit|miss|bypass` en las respuestas cacheables (sirve para depurar y para qa).

### 3. Páginas (`sobremesa-app`, y `apps/web` según la pregunta abierta 1)
- `cacheComponents` / `'use cache'` en las lecturas de datos de las páginas públicas, con `cacheTag()` de las
  etiquetas de arriba y `cacheLife` con 10 min de respaldo.
- Cache handler propio (`lib/cache-handler.ts`, uno por web) que guarda en KiviDB (`cacheHandlers`) e implementa
  `get`, `set`, `refreshTags`, `getExpiration` y `updateTags` sobre las claves `sm:tag:*`. Si KiviDB no está, usa
  la caché en memoria por omisión de Next. Los errores en `refreshTags()` se atrapan, como pide la guía de Next.
- Nunca se cachea: cuenta, plataforma, moderación, pegar, ni nada bajo el layout con `robots: { index: false }`.
- **Tiempo real**: `useLive()` / `<LiveRefresh>` no cambian. Cuando avisan, la página recarga y ya encuentra la
  etiqueta invalidada por el hook de Go.

### 4. Cloudflare
Fuera del alcance de esta vuelta. Las respuestas no cambian su `Cache-Control`, así que el borde no guarda nada
nuevo y no hay que purgar en Cloudflare (pregunta abierta 2).

## Fuera del alcance
- Archivos (`/api/files/*`): ya los sirve PocketBase desde disco y Cloudflare los cachea.
- El realtime de PocketBase (`/api/realtime`).
- Persistencia, réplicas o clúster de KiviDB.
- Su búsqueda vectorial (`FT.*`): la búsqueda híbrida sigue en Go (ADR-0003).

## Criterios de aceptación
1. **Presupuesto en toronja**: con KiviDB corriendo (`--threads 1` y `--threads 2`), su RSS en reposo y con
   10 000 claves está **por debajo de 160 MB**, y la RAM disponible de la Pi no baja de 1.8 GB. Se anotan los números
   en este PRD; si falla, se cambia a Valkey y se mide igual.
2. **Falla abierta**: con el contenedor `cache` detenido, `make check` pasa y las páginas y rutas responden igual
   (`X-Cache: bypass`). Hay prueba en `server/*_test.go` con un KiviDB caído.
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
   en KiviDB (prueba con `SCAN sm:*` antes y después).
8. **Medición**: en toronja, p50 de `/recetas/<slug>` y de `/api/sobremesa/search?q=…` antes y después
   (`hey` o `oha`, 200 peticiones). Se anota en el PRD. Se espera que baje, pero no es criterio de rechazo.
9. `make check` en verde; ADR-0014 escrito; `docs/api.md` documenta `X-Cache`.

## Preguntas abiertas
1. **`apps/web`**: está congelada (ADR-0008, solo correcciones) y **no está desplegada en toronja**. Cachearla
   contradice el ADR y no ahorra nada en producción. ¿Se queda fuera (recomendado) o se hace la excepción?
2. **Cloudflare**: ¿se agrega después `Cache-Control: s-maxage` en las páginas públicas para que el borde también
   guarde, con purga por API de Cloudflare al guardar? Ahorraría más CPU que KiviDB, pero exige un token de
   Cloudflare en el servidor.
3. **Desarrollo**: ¿`make dev` levanta KiviDB con Docker (más fiel a producción), o en desarrollo va sin caché por
   omisión y se prueba con `make dev-cache`?
4. **Stats y corazones**: ¿los totales públicos (`stats`) se cachean 30–60 s aunque se vean un poco atrasados, o
   siempre en vivo como hoy?
