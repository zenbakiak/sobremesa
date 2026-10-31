# Sobremesa

Recetario digital y open source (AGPL-3.0) del Laboratorio Social LabNL para preservar la cocina de Nuevo León.
Arquitectura completa en `docs/arquitectura.md`; decisiones en `docs/adr/`; producto de la nueva web en `docs/prd/`.

## Mapa

| Ruta | Qué es | Lenguaje |
|---|---|---|
| `server/` | PocketBase extendido (un binario): esquema, reglas de acceso, flujo editorial, búsqueda híbrida | Go |
| `server/migrations/` | `collections.json` (esquema + reglas), `seed_taxonomy.json`, migraciones numeradas | JSON + Go |
| `worker/` | Embeddings locales, `/embed`, importación de PDF/DOCX/MD/TXT, LLM opcional | TypeScript (Node ≥ 24, sin build) |
| `packages/shared/` | Tipos de las colecciones y parser determinista (unidades, cantidades, tiempos) | TypeScript |
| `apps/web/` | Next.js: sitio público + "Mi cocina" (editor, importar, revisión, taxonomía). Congelada: solo correcciones (ADR-0008) | TypeScript/React |
| `apps/sobremesa-app/` | Nueva web pública + cuenta (Next.js, Tailwind, shadcn, TanStack Query). PRD en `docs/prd/`, diseño en `docs/diseno/` | TypeScript/React |
| `apps/mobile/` | Fase 2 (Expo). Solo README por ahora | — |

## Comandos (el contrato del arnés)

- `make setup` crea `.env`, instala dependencias y las cuentas locales: superusuario (dashboard `/_/`) y admin de la web, ambos `admin@sobremesa.local` / `sobremesa123`, más el superusuario del worker. Superusuarios ≠ usuarios de la app (`users`).
- `make dev-server` / `make dev-worker` / `make dev-web` / `make dev-app` levantan cada pieza (:8090, :8091, :3000, :3001).
- `make test` corre todas las pruebas unitarias (Go + node:test).
- `make check` es lo que corre CI: pruebas, typecheck, lint de `sobremesa-app` y build de las dos webs. **Nada se da por terminado si `make check` falla.**

## Reglas del proyecto

- **La API es PocketBase.** Antes de crear un endpoint propio, verifica si basta con una colección y sus API rules.
  Las rutas propias van bajo `/api/sobremesa/*` en `server/` y se documentan en `docs/api.md`.
- **Los permisos viven en las API rules** (`collections.json`) y en los hooks de `server/recipes.go`, nunca solo en la web.
  La web oculta botones; el servidor es quien niega.
- **Cambios de esquema = nueva migración** (`server/migrations/N_descripcion.go`). Nunca edites una migración ya aplicada.
  En desarrollo, los cambios hechos en el dashboard (`/_/`) generan la migración solos (automigrate).
- **Taxonomía = datos, no código.** Valores nuevos (regiones, temporadas…) se agregan desde `/admin/taxonomia` o con una migración de datos; nunca hardcodeados en la web.
- **LLM solo como último recurso**: el parser determinista va primero; una llamada por documento; nada de LLM en la ruta de lectura.
- **Español primero.** Textos de UI en `messages/es.json` de cada web (vía `t()`); campos traducibles en la BD como `{ "es": …, "en": … }`.
- **TypeScript sin build** en `worker/` y `packages/shared/`: solo sintaxis borrable (sin `enum`, sin `namespace`), imports con extensión `.ts`.
- **Tiempo real**: toda página que muestre recetas, notas o imports se suscribe con `useLive()` (cliente) o `<LiveRefresh>` (páginas de servidor) de `lib/live.ts` de cada web. Nunca sobrescribas un formulario con datos remotos; avisa y deja que la persona recargue.
- **Pruebas obligatorias**: todo cambio de reglas, hooks o rutas lleva su prueba de API en `server/*_test.go` usando `newEnv(t)` (`harness_test.go`). La lógica pura de TypeScript se prueba con `node:test` junto al archivo; si una página tiene lógica, muévela a `apps/web/lib/` y pruébala ahí. En `sobremesa-app`: Vitest + Testing Library junto al archivo y Playwright en `e2e/` (ADR-0012).
- **Enlaces compartidos**: toda página pública nueva define `metadata`/`generateMetadata`. Si define `openGraph` o `twitter`, debe extender `siteOpenGraph`/`siteTwitter` (`lib/site-meta.ts`), porque Next reemplaza el objeto del layout en vez de combinarlo y se perdería la imagen. Las páginas privadas van bajo un layout con `robots: { index: false }`.
- **Nutrición**: se calcula en Go (`server/nutrition`) en el hook de guardado de recetas, nunca en el cliente ni con LLM. Datos nuevos de ingredientes = valores de USDA FoodData Central con su `fdc_id`. Las reglas de enlace texto→ingrediente existen en Go (`nutrition.Matcher`) y TS (`matchIngredient`); si cambias una, cambia la otra.
- Filtros de PocketBase sobre relaciones múltiples: para exigir *todos* los valores usa `rel ~ id` encadenado con `&&`; `rel.id ?= a && rel.id ?= b` evalúa ambas condiciones sobre el mismo registro relacionado.
- **Figma** (`sobremesa-app`): el diseño se lee de `docs/diseno/`, no del MCP. Solo el orquestador llama a Figma (cupo ~20 lecturas/mes, ADR-0011) y guarda lo leído ahí.
- Commits pequeños, en inglés, en imperativo. Sin secretos en el repo (`.env` está en `.gitignore`).

## Agentes

Punto de entrada: `/orquestar <pedido>` (`.claude/skills/orquestar`). Corre en el hilo principal porque los subagentes no pueden lanzar subagentes.
Subagentes (`.claude/agents/`): `ingeniero-api` (server, worker, shared), `ingeniero-frontend` (apps/web), `ingeniero-app` (apps/sobremesa-app), `qa` (verifica, no edita).
Nueva web: `/orquestar PRD-NN` (guía en `docs/guia-sobremesa-app.md`).
Flujo por tarea: ingeniero → qa → (si RECHAZADO) ingeniero → qa, máximo 3 vueltas. El orquestador cierra con `make check`.

Calidad: `.claude/rules/` (se cargan por capa) y hooks en `.claude/hooks/`, registrados en `.claude/settings.json`:
- `guard.sh` (antes de editar): niega migraciones versionadas, `collections.json`/`seed_*.json`, `.env*` y `pb_data/`.
- `lint.sh` (después de editar): `gofmt`, JSON válido, sintaxis borrable e imports `.ts` en worker/shared, Prettier + ESLint en sobremesa-app, LLM solo en `worker/src/llm.ts`.
- `gate.sh` (al terminar un turno o un ingeniero): si hay cambios de código, `make test` + `pnpm typecheck` deben pasar.
