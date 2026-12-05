# ADR-0014 — Caché con Valkey 8.1 y el borde de Cloudflare

- Estado: aceptada · 2026-11
- Contexto: producción corre en una sola Orange Pi Zero3 (aarch64 Cortex-A53, ARMv8.0, 4 núcleos, 3.9 GB de RAM,
  ≈ 2.2 GB libres) detrás de `cloudflared`, y no se paga más hardware. Cada visita a una página pública consulta
  PocketBase (SQLite) y cada búsqueda le pide un embedding al worker, lo más caro en CPU. No había caché en ningún
  lado (PRD-22). El autohospedaje mínimo debe seguir siendo un binario.
- Decisión:
  - **Valkey 8.1** (`valkey/valkey:8.1-alpine`) en el servicio `cache` del compose, junto a `server` y `app`: solo
    memoria (`--save "" --appendonly no`), `--maxmemory 128mb --maxmemory-policy allkeys-lru --io-threads 1`,
    `--requirepass`, sin puertos publicados y con `mem_limit: 160m`. Medido en la Pi: 4 MiB en reposo y 30 MiB con
    10 000 claves de 2 KB; quedan 2.1 GB libres. Se fija la versión menor.
  - Dos niveles: Valkey para las lecturas anónimas de PocketBase de una lista blanca, las rutas públicas de
    `/api/sobremesa/*`, los vectores de búsqueda y la caché de `'use cache'` de `sobremesa-app`; y el **borde de
    Cloudflare** para las páginas HTML públicas y las rutas que no cambian por persona (`graph`, `search`,
    `related`, `profiles/{id}`), con `s-maxage`, `Cache-Tag` y purga por API.
    `/api/collections/*` nunca va al borde: Cloudflare no separa por sesión.
  - **Invalidación al guardar con etiquetas compartidas**: Go y Next usan las mismas etiquetas (`recipe:<id>`,
    `recipes`, `taxonomy`…). Los hooks de Go escriben `sm:tag:<etiqueta>` con el momento de la invalidación y el
    cache handler de Next lo lee en `refreshTags()`: Go invalida las páginas sin llamar a Next. El mismo mapa
    colección → etiquetas pide la purga a Cloudflare. TTL de respaldo de 10 min.
  - **Falla abierta**: timeouts de 50 ms; si Valkey no responde, se sigue sin caché y se registra.
  - **`ENABLE_CACHE`** (`false` por omisión) apaga todo, Valkey y Cloudflare, aunque haya `CACHE_URL`. En compose el
    servicio va en el *profile* `cache`; `make dev` lo levanta en Docker solo con `ENABLE_CACHE=true`.
- Alternativas descartadas:
  - **KiviDB** (Rust, AGPL, la preferida): sus imágenes arm64 se compilan con `+lse` (atómicas de ARMv8.1) y todas
    las variantes de la v1.2.2 terminan con `SIGILL` en el Cortex-A53. Si publica una imagen para ARMv8.0, cambiar
    es solo la imagen del compose (habla RESP).
  - **IronCache** (Rust): sin adopción ni imagen estable; demasiado inmaduro para producción.
  - **Solo caché en proceso** (memoria de Go y de Next): no se comparte entre `server` y `app`, así que Go no podría
    invalidar las páginas de Next, y se pierde en cada reinicio o despliegue.
  - **Solo Cloudflare**: no sirve para las lecturas con sesión ni para los embeddings, y sin Valkey el origen
    recalcula todo cada vez que el borde expira o se purga.
- Consecuencias:
  - (+) Las lecturas repetidas no tocan SQLite ni el worker; la búsqueda repetida no calcula embeddings.
  - (+) Los cambios se ven al guardar y el tiempo real sigue igual; perder Valkey no pierde datos.
  - (+) Opcional: sin `ENABLE_CACHE` el binario y el compose funcionan como antes.
  - (−) Un contenedor más (≈ 30 MiB en uso normal) y una contraseña más en `.env`.
  - (−) El borde exige configurar a mano una *Cache Rule* "Eligible for cache" y un token de *Cache Purge*
    (`docs/despliegue.md`); un error ahí no rompe nada, pero el borde no cachea.
  - (−) Envenenamiento por RSC: Next sirve en la misma URL el HTML y la carga RSC (encabezado `rsc` /
    `next-router-prefetch`, query `_rsc`) y los distingue solo con `Vary`, que Cloudflare no toma en cuenta por
    omisión. Una Cache Rule de *Bypass* (la última, porque gana la última que coincide) para esas peticiones o
    con encabezados truncados (`http.request.headers.truncated`) y *No store* para respuestas 300–303 y ≥ 305 son
    obligatorias; si se borran, una sola petición puede dejar la carga RSC (o una redirección) guardada como la
    página para todos (`docs/despliegue.md`).
  - (−) Cada despliegue de la app exige `purge_everything` de la zona: el HTML guardado apunta a los
    `/_next/static` del build anterior. Es un paso manual (o de script) más del despliegue.
  - (−) Toda colección o ruta pública nueva debe entrar en el mapa colección → etiquetas, o sus cambios esperarán
    el TTL. `apps/web` queda fuera (congelada, ADR-0008).
