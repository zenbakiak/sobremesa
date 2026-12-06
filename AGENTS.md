# Sobremesa

Recetario digital y open source (AGPL-3.0) del Laboratorio Social LabNL para preservar la cocina de Nuevo León.
Arquitectura completa en `docs/arquitectura.md`; decisiones en `docs/adr/`; producto de la nueva web en `docs/prd/`.

Este archivo es la fuente única de instrucciones para cualquier agente (Codex, Cursor, Copilot, Claude Code, Gemini…).
Cada capa tiene su propio `AGENTS.md` con reglas extra; léelo antes de tocar archivos de esa carpeta.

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

- `make setup` crea `.env`, instala dependencias, activa el hook de git (`.githooks/`) y las cuentas locales: superusuario (dashboard `/_/`) y admin de la web, ambos `admin@sobremesa.local` / `sobremesa123`, más el superusuario del worker. Superusuarios ≠ usuarios de la app (`users`).
- `make dev-server` / `make dev-worker` / `make dev-web` / `make dev-app` levantan cada pieza (:8090, :8091, :3000, :3001).
- `make test` corre todas las pruebas unitarias (Go + node:test + Vitest).
- `make verificar` revisa los archivos que cambiaste (reglas de abajo marcadas con ⚙, formato, lint) y corre `make test` + `pnpm typecheck`. **Córrelo antes de dar por terminado un turno en que cambiaste código.**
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
- Commits pequeños, en inglés, en imperativo, y solo cuando la persona lo pida. Sin secretos en el repo (`.env` está en `.gitignore`).
- PRs: la rama sale de `develop` y el PR apunta a `develop`, salvo que la persona nombre una rama de entrega
  (`release/<nombre>`): entonces la rama sale de ella y el PR apunta a ella (`docs/despliegue.md`, "Ramas y entregas agrupadas").

## Calidad de código (todas las capas)

Lo marcado con ⚙ lo revisan los scripts de `scripts/agentes/` (vía `make verificar`, el hook de git `pre-commit` y,
en Claude Code, sus hooks); lo demás lo revisa el rol `qa`.

- ⚙ No se termina un turno con `make test` o `pnpm typecheck` en rojo.
- ⚙ Migraciones versionadas, `collections.json` y `seed_*.json` no se editan; se agrega una migración nueva.
- ⚙ `.env` y `server/pb_data/` no se editan a mano (los secretos los edita una persona; documenta la variable en `.env.example`).
- ⚙ Go se formatea con `gofmt`; JSON inválido se rechaza; en `sobremesa-app`, Prettier + ESLint.
- ⚙ Llamadas a proveedores de LLM solo en `worker/src/llm.ts`.
- Diff mínimo: nada de abstracciones para un solo uso, configuración para valores que no cambian ni código "para después".
- Imita el archivo que editas: nombres, idioma de comentarios, densidad de comentarios.
- Errores: no se tragan. En Go se devuelven o se registran con contexto; en TS se lanzan con mensaje útil.
  Datos que llegan de fuera (requests, archivos importados, respuestas del LLM) se validan en la frontera.
- Toda lógica con ramas lleva una prueba que falla si la lógica se rompe. Pruebas que no pueden fallar no cuentan.
- Sin código muerto, sin `console.log`/`fmt.Println` de depuración, sin `TODO` sin explicación.
- Sin secretos ni URLs de producción en el código; van en `.env` (con su entrada en `.env.example`).

## Trabajo con agentes

Roles en `docs/agentes/`: `orquestar.md` (planea, delega, cierra), `ingeniero-api.md` (server, worker, shared),
`ingeniero-frontend.md` (apps/web), `ingeniero-app.md` (apps/sobremesa-app) y `qa.md` (verifica, no edita).
Para un pedido de más de un archivo, sigue `docs/agentes/orquestar.md`.
Flujo por tarea: ingeniero → qa → (si RECHAZADO) ingeniero → qa, máximo 3 vueltas. El orquestador cierra con `make check`.

- Si tu herramienta tiene subagentes, lanza uno por rol y dale como instrucción el archivo del rol más la tarea.
- Si no, haz cada rol en secuencia: lee el archivo del rol y cúmplelo. Para `qa`, usa una sesión o contexto nuevo
  cuando puedas; si no, reproduce todo desde cero sin confiar en tu propio reporte.

Adaptadores por herramienta (todos apuntan aquí; no copies reglas en ellos):
Claude Code → `CLAUDE.md` y `.claude/` (subagentes, skill `/orquestar`, hooks); Cursor → `.cursor/commands/orquestar.md`.
