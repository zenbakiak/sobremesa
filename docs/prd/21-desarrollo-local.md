# PRD-21 — Desarrollo local: `make dev`, dependencias y acceso por VPN

- Estado: terminado 2026-11-29
- Depende de: —
- Diseño: no hay pantalla nueva.

## Objetivo
Levantar el entorno local con un solo comando y poder abrir la web de desarrollo desde otro equipo (p. ej. por
Tailscale, `http://<host>:3001`) sin que se rompa.

## Problemas (2026-11-29)
1. `make dev-worker` fallaba con `ERR_MODULE_NOT_FOUND: Cannot find package 'pocketbase'` cuando faltaba
   `worker/node_modules` (repo recién clonado o `node_modules` borrado sin `make setup`).
2. Había que abrir tres terminales (`dev-server`, `dev-worker`, `dev-app`) y sus logs no se distinguían.
3. `/recetas/[slug]` lanzaba `TypeError: crypto.randomUUID is not a function` (`lib/stats.ts`, `visitorId`) al abrir la
   web por `http://<host>:3001`. Los navegadores solo exponen `crypto.randomUUID` en contextos seguros (HTTPS o
   `localhost`). Lo mismo pasaba al elegir una foto, un video o un audio en "Pegar un recuerdo" y en `apps/web`.

## Requisitos
1. **`make dev-worker`** depende de `worker/node_modules`: si no existe, corre `pnpm install` antes; si existe, no
   hace nada extra.
2. **`make dev`** levanta servidor (:8090), worker (:8091) y nueva web (:3001) en paralelo en una sola terminal. Cada
   línea de log lleva el prefijo `[server]`, `[worker]` o `[app]`. Ctrl-C detiene los tres y libera los puertos.
   El worker no espera al servidor: reintenta solo cada `POLL_MS`.
3. **`randomId()`** reemplaza a `crypto.randomUUID()`: 32 caracteres hex con `crypto.getRandomValues`, que existe
   también sobre HTTP. Cumple la regex del servidor para `X-Visitor` (`^[\w-]{16,64}$`, `server/stats.go`).
   - `apps/sobremesa-app/lib/random-id.ts`, usado por `lib/stats.ts`, `pegar/components/ImageFields.tsx` y
     `pegar/components/MediaFields.tsx`.
   - `apps/web/lib/stats.ts` (congelada; esto es una corrección, ADR-0008).
4. **`allowedDevOrigins`** de `apps/sobremesa-app/next.config.ts` suma `zen-omarchy` (el equipo de desarrollo visto
   por Tailscale) y `0.0.0.0`; sin eso, Next bloquea sus recursos de desarrollo al abrir la web por esos nombres.

## Criterios de aceptación
1. No queda `crypto.randomUUID` en `apps/web` ni en `apps/sobremesa-app`.
2. `randomId()` devuelve 32 caracteres hex y funciona con un `crypto` sin `randomUUID`; las pruebas
   (`lib/random-id.test.ts`, `apps/web/lib/stats.test.ts`) fallan si se reintroduce `crypto.randomUUID`.
3. `make -n dev-worker` incluye `pnpm install` solo cuando falta `worker/node_modules`.
4. `timeout -s INT 60 make dev` muestra líneas `[server]`, `[worker]` y `[app]` (incluidos "Server started" y
   "worker ready") y al terminar no queda nada escuchando en 8090, 8091 ni 3001.
5. `make check` en verde.
