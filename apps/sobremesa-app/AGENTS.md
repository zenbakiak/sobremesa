<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# apps/sobremesa-app/

Además de `AGENTS.md` de la raíz y del bloque de Next.js de arriba:

- Estructura (ADR-0008): `app/` solo rutas; lógica en `features/<dominio>/` o `lib/`; un dominio no importa de otro.
- Componentes de servidor por defecto; `"use client"` solo donde hay estado o eventos.
- Estilos solo con tokens de `app/globals.css` (ADR-0009); variantes con `cva`, clases con `cn()`.
- Datos: SDK de PocketBase, en cliente vía TanStack Query (ADR-0010). Sin `fetch` a otros orígenes.
- Diseño desde `docs/diseno/`, no desde el MCP de Figma (ADR-0011).
- Textos visibles vía `t()` desde `messages/es.json`; nada de cadenas literales en JSX (salvo puntuación).
- Accesibilidad: `label` en cada input, `alt` en imágenes, foco visible, sin `div` con `onClick` (lo revisa `jsx-a11y`).
- Pruebas con Vitest junto al archivo; e2e en `e2e/` (ADR-0012). Sin `any`; tipos de colecciones de `@sobremesa/shared`.
