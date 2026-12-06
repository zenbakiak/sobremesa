# Despliegue

## Opción A — Docker Compose (recomendada)

```bash
git clone <repo> sobremesa && cd sobremesa
cp .env.example .env        # PUBLIC_SITE_URL y PUBLIC_PB_URL (dominios reales), almacenamiento, LLM, PB_SUPERUSER_*
docker compose up -d --build
docker compose exec server sobremesa superuser upsert "$PB_SUPERUSER_EMAIL" "$PB_SUPERUSER_PASSWORD" --dir=/pb_data  # worker
docker compose exec server sobremesa superuser upsert tu@correo.mx 'contraseña-larga' --dir=/pb_data                # dashboard
docker compose exec server sobremesa admin upsert tu@correo.mx 'contraseña-larga' --dir=/pb_data                    # web (role admin)
docker compose restart worker
```

- `server` → `:8090` (API y dashboard `/_/`), `app` (nueva web, `apps/sobremesa-app`) → `:3002`.
  El `worker` y `cache` (opcional, ver "Caché") no exponen puertos al host.
  La web anterior (`web`, `apps/web`, `:3000`) está congelada (ADR-0008) y comentada en `docker-compose.yml`, así que
  no se construye; descoméntala para volver a correrla junto a `app`.
  `PUBLIC_APP_URL` es el dominio de la nueva y su enlace "Escribir receta" lleva a `PUBLIC_SITE_URL` (la web anterior).
- Solo la nueva web: `docker compose up -d --build app` (no reconstruye ni reinicia los demás servicios).
- Pon un proxy con TLS al frente. Ejemplo de `Caddyfile`:

```caddyfile
sobremesa.mx {
    reverse_proxy 127.0.0.1:3000
}
api.sobremesa.mx {
    reverse_proxy 127.0.0.1:8090
}
nueva.sobremesa.mx {
    reverse_proxy 127.0.0.1:3002
}
```

- `PUBLIC_PB_URL` se integra en el build de las dos webs (en `app` también define el host permitido de imágenes): si lo cambias,
  reconstruye (`docker compose up -d --build app`, y `web` si la descomentaste).
- `MAIL_CONTACT` (correo de contacto de los correos) también se integra en el build de `app`, que lo muestra en
  `/preguntas-frecuentes#contacto`: si lo cambias, reconstruye `app` además de reiniciar `server`.

## Analítica (opcional: Google Analytics 4 y PostHog)

`GA_MEASUREMENT_ID`, `POSTHOG_KEY` y `POSTHOG_HOST` en `.env` encienden cada herramienta en la nueva web; vacías,
no se carga nada (ADR-0015). Compose las pasa como `NEXT_PUBLIC_*` al build de `app`, así que después de cambiarlas
reconstruye: `docker compose up -d --build app`. Cómo crear la propiedad de GA4 y el proyecto de PostHog, y qué va en
cada entorno: [`docs/analitica.md`](analitica.md).
`POSTHOG_KEY` y `POSTHOG_HOST` también van en el `environment` de `app`: con ellas el servidor de Next manda sus
errores a PostHog, y las lee al arrancar (para eso basta `docker compose up -d app`).
Para leer los errores del navegador con su archivo y línea, el build puede subir los *source maps* a PostHog:
pon `POSTHOG_CLI_TOKEN` y `POSTHOG_CLI_ENV_ID` en `.env` (llegan al build como *build secrets*) y construye con
el commit: `GIT_SHA=$(git rev-parse HEAD) docker compose up -d --build app`. Sin ellas no se sube nada; una subida
fallida solo avisa en el log. Detalles en [`docs/analitica.md`](analitica.md#source-maps).

## Parallax del hero (experimento, opcional)

`HERO_PARALLAX=true` en `.env` da profundidad y parallax a las fotos de los slides del hero de inicio
(`img-auto-parallax`, que estima la profundidad en el navegador con WebGPU). Vacía o con otro valor, el hero queda
igual que siempre. Se integra en el build como `NEXT_PUBLIC_HERO_PARALLAX` (compose, CI y `make dev-app`): después de
cambiarla, reconstruye `app`. Aun encendida, solo corre con https (o `localhost`), una GPU con WebGPU y `shader-f16`
(no la de respaldo por CPU) y sin movimiento reducido; si falta algo, la foto queda normal y no se descarga nada más.
Apagada, el build deja fuera el paquete, el modelo y el wasm (la imagen no crece); encendida, la imagen crece ~53 MB. Cuando corre, cada visitante descarga una vez el
modelo (~19 MB) y el wasm de ONNX Runtime (~29 MB), servidos por la propia `app` desde `/_next/static/media/`.
El paquete es MIT; el modelo que sirve (Depth Anything V2 Small, `node_modules/img-auto-parallax/models/NOTICE.md`)
es Apache-2.0.

## Caché (opcional: Valkey + borde de Cloudflare)

PRD-22 y ADR-0014. Con `ENABLE_CACHE=false` (por omisión) no hay caché: nadie se conecta a Valkey, no sale
`s-maxage` y no se purga Cloudflare, aunque `CACHE_URL` esté puesto. Si Valkey se cae con la caché encendida, todo
sigue funcionando sin ella (falla abierta, `X-Cache: bypass`).

**El servicio `cache`** (`valkey/valkey:8.1-alpine`) es solo memoria (`--save "" --appendonly no`): perderlo no
pierde datos. No publica puertos; `server` y `app` lo alcanzan en la red de Docker con
`CACHE_URL=redis://:${CACHE_PASSWORD}@cache:6379` (el compose lo fija; `web` no usa caché). Va en el *profile*
`cache`, así que `docker compose up` sin él no lo levanta y el autohospedaje mínimo no cambia.

**Presupuesto de memoria** (medido en la Orange Pi Zero3 de producción, 2026-11-29, valores de 2 KB):

| Estado | RAM del contenedor | `used_memory` / RSS |
|---|---|---|
| En reposo | 4.3 MiB | — |
| 10 000 claves | 30.0 MiB | 26.2 MB / 34.2 MB |
| Tope | `maxmemory 128mb` con `allkeys-lru` (desaloja lo menos usado); `mem_limit: 160m` en Docker | |

Con Valkey la Pi conservó 2.1 GB disponibles (junto a `app` ≈ 545 MiB, `worker` ≈ 740 MiB, `server` ≈ 190 MiB).
Se usa `--io-threads 1`: con 2 no mejora y le quita un núcleo al worker y a Next.

**Activarlo** en `.env`:

```bash
ENABLE_CACHE=true
CACHE_PASSWORD=$(openssl rand -hex 24)   # pega el valor; solo letras, dígitos y -, porque va dentro de la URL
COMPOSE_PROFILES=cache
CLOUDFLARE_ZONE_ID=…                     # dashboard de Cloudflare → la zona → Overview → API → Zone ID
CLOUDFLARE_API_TOKEN=…                   # ver abajo
CLOUDFLARE_PURGE=tags                    # o urls
```

Luego `docker compose up -d` (levanta `cache` y reinicia `server` y `app` con las variables nuevas). Para apagarla:
`ENABLE_CACHE=false` y `docker compose up -d`; el contenedor `cache` puede seguir corriendo (≈ 4 MiB) o detenerse
con `docker compose stop cache`. Sin `CACHE_PASSWORD` el contenedor no arranca (se niega a correr sin contraseña).

**Token de Cloudflare**: *My Profile → API Tokens → Create Token → Custom token*, con un solo permiso,
**Zone → Cache Purge → Purge**, y en *Zone Resources* solo la zona de Sobremesa. Nada más: el servidor solo llama a
`POST /zones/{zone}/purge_cache`. Sin `CLOUDFLARE_ZONE_ID` o sin token no se purga ni se manda `s-maxage`.
`CLOUDFLARE_PURGE=tags` purga por `Cache-Tag`, que el plan Free admite (límite de la cuenta: 5 purgas por minuto,
ráfaga de 25, hasta 100 etiquetas por petición); `urls` purga por URL.

**Cache Rules (obligatorias para el borde)**: Cloudflare por omisión **no guarda HTML ni JSON**, solo estáticos por
extensión; sin una regla, `s-maxage` no tiene efecto y `cf-cache-status` sale `DYNAMIC`. En *Caching → Cache Rules*
crea estas tres **en este orden**. Las reglas se acumulan y, si chocan (guardar contra saltar), **gana la última que
coincide**, así que el *Bypass* va al final. En los ejemplos, `nueva.sobremesa.mx` es el host de `PUBLIC_APP_URL` y
`api.sobremesa.mx` el de `PUBLIC_PB_URL`. El plan Free no tiene el operador `matches` (regex), por eso las rutas
usan `starts_with` / `ends_with`.

1. **App: páginas públicas.** Expresión `(http.host eq "nueva.sobremesa.mx")` → **Eligible for cache**:
   - *Edge TTL*: *Use cache-control header if present, bypass cache if not*. Las páginas privadas y de cuenta
     responden `private, no-store`, así que el borde no las guarda.
   - *Status Code TTL*: *Range* `300`–`303` → *No store* y *Greater than or equal* `305` → *No store*. No pongas TTL
     para `200` ni para `304`: un TTL por código ignora el `Cache-Control` del origen (así el `200` sigue usando su
     `s-maxage`), y un `304` con TTL distinto al del `200` haría que, tras revalidar un objeto vencido, cada petición
     vuelva al origen. Sin esto, la redirección `307` que Next devuelve con un `_rsc` inválido o una página de error
     podrían quedar guardadas.
   - *Browser TTL*: *Respect origin*.
2. **Servidor: solo las rutas que no dependen de quién pregunta.** Expresión:
   ```
   (http.host eq "api.sobremesa.mx" and (
     http.request.uri.path eq "/api/sobremesa/graph"
     or http.request.uri.path eq "/api/sobremesa/search"
     or (starts_with(http.request.uri.path, "/api/sobremesa/recipes/") and ends_with(http.request.uri.path, "/related"))
     or (starts_with(http.request.uri.path, "/api/sobremesa/profiles/") and not ends_with(http.request.uri.path, "/favorites"))
   ))
   ```
   → **Eligible for cache**, con la misma configuración que la regla 1. Queda fuera todo lo demás:
   `/api/collections/*` y `/api/realtime` (Cloudflare no separa por sesión), `memories` y `profiles/{id}/favorites`
   (cambian por persona), `stats`, `like`, `track`, `account/*` y `mail/*`.
3. **Bypass (al final).** Expresión:
   ```
   (http.host eq "nueva.sobremesa.mx" and (
     any(lower(http.request.headers.names[*])[*] == "rsc")
     or any(lower(http.request.headers.names[*])[*] == "next-router-prefetch")
     or http.request.uri.query contains "_rsc"
   ))
   or (http.host eq "api.sobremesa.mx" and (
     any(lower(http.request.headers.names[*])[*] == "authorization")
     or any(lower(http.request.headers.names[*])[*] == "x-visitor")
   ))
   or http.request.headers.truncated
   ```
   → **Bypass cache**. Va con `lower()` porque `http.request.headers.names` conserva las mayúsculas con las que
   llegó el encabezado (en HTTP/1.1 puede venir `RSC: 1`). `http.request.headers.truncated` cierra el hueco de una
   petición con cientos de encabezados de relleno y `rsc: 1` al final: Cloudflare deja de listar los nombres que no
   caben (y marca `truncated`), así que sin esa condición la regla no vería el `rsc`.
   - **Por qué (envenenamiento por RSC)**: la navegación de Next pide la misma URL con el encabezado `rsc: 1` (o
     `next-router-prefetch`) y recibe la carga RSC en lugar del HTML, distinguida solo por `Vary: rsc`. Por
     omisión Cloudflare **no toma en cuenta `Vary`** para la llave de caché, así que sin esta regla una sola
     petición `curl -H 'rsc: 1' https://nueva.sobremesa.mx/recetas/x` dejaría guardada la carga RSC como el HTML de
     `/recetas/x` para todos. (El ajuste *Vary* de las Cache Rules no lo resuelve: Next manda `Vary: rsc` también en
     el HTML, y su acción `bypass` dejaría sin caché todas las páginas.)
   - En el servidor, `Authorization` o `X-Visitor` indican una respuesta por persona: es una defensa extra por si
     una ruta de la lista llegara a responder distinto con sesión.

**Después de cada despliegue de la app: purgar todo.** El HTML guardado en el borde apunta a los archivos
`/_next/static/…` del build anterior, que ya no existen en el nuevo; sin purgar, las páginas guardadas cargan sin
estilos ni JavaScript hasta que venza su `s-maxage`. Corre esto justo después de `docker compose up -d --build`
(ver "Actualizar"), cuando `app` ya responde:

```bash
set -a; . ./.env; set +a
curl -fsS -X POST "https://api.cloudflare.com/client/v4/zones/$CLOUDFLARE_ZONE_ID/purge_cache" \
  -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" -H "Content-Type: application/json" \
  --data '{"purge_everything":true}'     # responde {"success":true,…}
```

El mismo token de *Cache Purge* sirve. Cuenta para el límite de purgas de la cuenta (arriba).

**Verificar** (después de `docker compose up -d`):

```bash
docker compose exec cache sh -c 'valkey-cli -a "$CACHE_PASSWORD" --no-auth-warning PING'   # PONG
curl -so /dev/null -D - "$PUBLIC_PB_URL/api/sobremesa/graph" | grep -i x-cache   # miss y luego hit (Valkey)
curl -so /dev/null -D - https://nueva.sobremesa.mx/recetas/<slug> | grep -iE 'cf-cache-status|cache-control'
# 1.ª visita MISS, 2.ª HIT; después de editar la receta, MISS otra vez (la purga funcionó)
docker compose stats --no-stream cache                                              # memoria del contenedor
```

## Opción B — Solo el binario (autohospedaje mínimo)

```bash
cd server && CGO_ENABLED=0 go build -o sobremesa .     # o descarga el binario de un release
./sobremesa superuser upsert admin@mi-cocina.mx 'una-contraseña-larga'
./sobremesa serve --http=0.0.0.0:8090
```

Tienes la API, el dashboard y la búsqueda de texto completo. Sin el worker no hay búsqueda semántica ni importaciones.

## Verificar las vistas previas al compartir

Con el sitio en su dominio real, pega la URL de una receta en:
- <https://developers.facebook.com/tools/debug/> (Facebook y WhatsApp usan los mismos tags; "Scrape Again" refresca la caché)
- <https://cards-dev.twitter.com/validator> o una publicación de prueba en X
- <https://search.google.com/test/rich-results> para el JSON-LD `Recipe`

WhatsApp guarda la vista previa de cada URL por días. Si cambiaste la foto o el título, pruébalo con otra URL
(por ejemplo, agregando `?v=2`).

## Después de instalar (dashboard → Settings)

1. **Application**: nombre y URL pública.
2. **Mail settings**: SMTP (verificación de correo y recuperación de contraseña). Recomendado con registro abierto.
3. **Auth providers** (colección `users` → Options → OAuth2): Google y Apple si se desean.
4. **Rate limits**: actívalos (por ejemplo, `/api/collections/users/records` y `*:create`).
5. **Backups**: programa un respaldo diario; con `STORAGE_S3_*` se sube al bucket.
6. Recuerda: el superusuario entra al dashboard (`/_/`); para entrar a la web como admin usa la cuenta de `sobremesa admin upsert`.

## Actualizar

```bash
git pull && docker compose up -d --build
```

Con la caché de borde encendida, al terminar purga todo Cloudflare (comando en "Caché": *Después de cada
despliegue de la app*).

Las migraciones corren solas al arrancar. Antes de subir de versión PocketBase en `server/go.mod`, lee su
CHANGELOG (hay cambios incompatibles entre versiones menores) y corre `make check` y el checklist de QA.

## Ramas y entregas agrupadas

`develop` se despliega a staging y `main` a producción (ver "Imágenes desde CI"). Las dos están protegidas en GitHub:
solo cambian por PR, el check `check` de CI tiene que pasar y nadie empuja directo, ni las cuentas admin.

Para no desplegar a staging cada cambio suelto, agrupa varios PR en una rama de entrega:

1. Crea la rama desde `develop`: `git switch -c release/<nombre> origin/develop && git push -u origin release/<nombre>`.
2. Cada PR sale de `release/<nombre>` y apunta a ella. La CI corre `check` en cualquier PR, sin importar su base.
3. Con el conjunto listo, mezcla `develop` en la rama de entrega y resuelve ahí los conflictos.
4. Abre un solo PR de `release/<nombre>` a `develop`. Mézclalo con *merge commit*, no con *squash*, para conservar
   qué PR trajo cada cambio. Eso hace un solo build y un solo despliegue a staging.
5. Después de probar en staging, promueve `develop` a `main` como siempre.

Las ramas de entrega viven poco: una por conjunto, y se borran al mezclarse. Si un conjunto se descarta, cierra su
PR y `develop` no se toca. Una rama `release/*` no se despliega a staging; pruébala en local antes del PR a `develop`.

## Imágenes desde CI (staging y producción)

Las Orange Pi de staging y producción no compilan: el job `images` de `.github/workflows/ci.yml` construye en
GitHub Actions (runner `ubuntu-24.04-arm`, `linux/arm64`) y sube a GHCR después de que pasa `check`, en cada push a
`develop` (entorno `staging`) o `main` (entorno `production`; la aprobación es el merge de `develop` a `main`), o a mano con *Run workflow* sobre una de esas ramas. Los PR no construyen imágenes.

| Imagen | Tags |
|---|---|
| `ghcr.io/<owner>/sobremesa-server` | `:<sha>` (SHA completo del commit) y `:staging` o `:production` |
| `ghcr.io/<owner>/sobremesa-worker` | igual |
| `ghcr.io/<owner>/sobremesa-app` | igual; además lleva integradas las URLs del entorno |

- `images` sube `:<sha>`, y ninguna corrida cancela a otra: cada commit tiene sus tres imágenes.
- Solo se reconstruye lo que cambió. Cada imagen lleva también `:src-<huella>`, la huella de sus entradas (lo que copia
  su Dockerfile y, en `app`, los `NEXT_PUBLIC_*`). Si ya existe una imagen con esa huella, `images` solo le pone el
  `:<sha>` del commit, en segundos. Así un release a `main` reutiliza el `server` y el `worker` probados en staging.
  La imagen base (`FROM`) no entra en la huella: se actualiza la próxima vez que cambie el servicio.
- En un push a `main`, el job `verified` busca entre los últimos 50 commits de `develop` uno con el mismo árbol y
  `check` en verde; si lo hay, `check` no se repite. Si no lo encuentra o falla, `check` corre normal.
- Después, `promote` mueve `:staging` o `:production` al `:<sha>` de los tres servicios, sin reconstruir, solo si
  los tres se construyeron o reutilizaron y el commit sigue siendo la cabeza de la rama; si ya hay uno más nuevo, sale en verde con
  un aviso y no mueve nada. Así `:<entorno>` siempre apunta a un commit con los tres servicios construidos y que fue
  cabeza de su rama, nunca a uno anterior, aunque las corridas terminen en otro orden o se repita una vieja.
- `server` y `worker` no dependen del entorno, pero llevan los mismos tags para que cada Pi pida el mismo `:<sha>`
  de los tres. Para fijar una versión usa `IMAGE_TAG=<sha>`, no el tag del entorno.
- Los paquetes son públicos (heredan la visibilidad del repo). Solo llevan código del repo y los `NEXT_PUBLIC_*` de
  `app`; nada del `.env` de las Pis, que se lee al arrancar. `server/.dockerignore` y `.dockerignore` dejan fuera
  `pb_data` y los `.env`.

**Environments de GitHub** (*Settings → Environments*: `staging` y `production`, sin revisores: solo la rama
`main` en *Deployment branches* de `production` y solo `develop` en la de `staging`). En cada uno:

| Tipo | Nombre | Va al build de `app` como |
|---|---|---|
| Variable (obligatoria) | `PUBLIC_PB_URL` | `NEXT_PUBLIC_PB_URL` |
| Variable (obligatoria) | `PUBLIC_APP_URL` | `NEXT_PUBLIC_SITE_URL` |
| Variable | `MAIL_CONTACT` | `NEXT_PUBLIC_CONTACT_EMAIL` |
| Variable | `GA_MEASUREMENT_ID`, `POSTHOG_KEY`, `POSTHOG_HOST` | `NEXT_PUBLIC_*` del mismo nombre |
| Variable | `HERO_PARALLAX` (`true` = parallax en el hero) | `NEXT_PUBLIC_HERO_PARALLAX` |
| Secreto | `POSTHOG_CLI_TOKEN`, `POSTHOG_CLI_ENV_ID` | *build secrets* de los source maps (vacíos = no se suben) |

Sin `PUBLIC_PB_URL` o `PUBLIC_APP_URL` el job de `app` falla en vez de construir una imagen que apunte a
`localhost`. `GIT_SHA` lo pone CI (el commit). Cambiar una variable exige volver a correr el workflow.

**En cada Pi**, una vez: `docker login ghcr.io -u <usuario>` con un *personal access token (classic)* que solo
tenga `read:packages` como contraseña. En su `.env` (`IMAGE_TAG`: `staging`, `production` o el SHA de un commit
para fijar una versión):

```bash
IMAGE_PREFIX=ghcr.io/<owner>/sobremesa
IMAGE_TAG=staging
```

**Desplegar** es automático (ver abajo). A mano, sin compilar en la Pi (`--no-build` evita que compose construya
si falta una imagen):

```bash
deploy/deploy.sh <sha completo>   # o: git pull && docker compose pull && docker compose up -d --no-build
```

Con la caché de borde encendida, purga Cloudflare después (ver "Caché").

**Regresar a una versión anterior**: `deploy/deploy.sh <sha anterior>` (los SHA están en el historial de la rama o
en *Packages*). No regreses a un commit anterior a `deploy/deploy.sh`: el checkout borraría el script
y la llave de CI no podría desplegar hasta que la Pi vuelva a un commit que lo tenga. Las migraciones ya aplicadas
no se revierten solas: si el commit nuevo agregó una, revisa que la versión anterior funcione con ese esquema.

### Despliegue automático

Después de `promote`, el job `deploy` despliega el mismo commit en la Pi de su entorno (`develop` → staging,
`main` → producción):

1. Entra a la tailnet como `tag:ci`, que en la política de Tailscale solo puede abrir el puerto 22 de las Pis.
2. Se conecta por SSH con la llave de deploy. En `~/.ssh/authorized_keys` de la Pi esa llave solo puede correr
   `deploy/deploy.sh` (`restrict,command="…/deploy/deploy.sh"`), y lo único que manda es el SHA del commit.
3. `deploy/deploy.sh` hace `git checkout` de ese commit (solo para `docker-compose.yml` y el propio script),
   `docker compose pull` y `up -d --no-build` con `IMAGE_TAG=<sha>`, y espera hasta 3 minutos a que respondan
   `server` (`/api/health`), `app` (`/`) y `worker` (`/health`).
4. Si responden, guarda el SHA en `deploy/.last-good` y borra imágenes sin uso de más de una semana. Si no, vuelve
   al último SHA bueno y el job falla en rojo. No imprime logs de los contenedores: la salida de CI de un repo
   público es pública.

Si mientras esperaba ya se promovió un commit más nuevo, `deploy` sale en verde sin hacer nada.

**Secretos y variables de GitHub:**

| Dónde | Nombre | Qué es |
|---|---|---|
| Repo | `TS_OAUTH_CLIENT_ID`, `TS_OAUTH_SECRET` | cliente OAuth de Tailscale con permiso de crear nodos `tag:ci` |
| Environment | `SSH_HOST` | IP de Tailscale de la Pi |
| Environment | `SSH_USER` | usuario de la Pi |
| Environment | `SSH_KEY` | llave privada de deploy |
| Environment | `SSH_KNOWN_HOSTS` | salida de `ssh-keyscan <SSH_HOST>` |

**En cada Pi, una vez**:

- `IMAGE_PREFIX` en `.env`. Sin él, el script no despliega.
- El repo clonado en `~/sobremesa`: el script deja la copia en el commit desplegado (detached).
- `docker login ghcr.io` (opcional mientras los paquetes sean públicos; si se vuelven privados, ya funciona).
- La llave de deploy en `authorized_keys` con el `command=` de arriba.

El primer despliegue no tiene a dónde volver si falla: el rollback empieza a funcionar desde el segundo.

Las migraciones no se revierten en un rollback. Si el commit nuevo agregó una, revisa que la versión anterior
funcione con ese esquema.

Quien se autohospeda no necesita nada de esto: sin `IMAGE_PREFIX` ni `IMAGE_TAG`, `docker compose up -d --build`
construye local como siempre (`sobremesa-server:latest`, etc.).
