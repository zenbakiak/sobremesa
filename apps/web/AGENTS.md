<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# apps/web/

Además de `AGENTS.md` de la raíz y del bloque de Next.js de arriba:

- Componentes de servidor por defecto; `"use client"` solo donde hay estado o eventos.
- Textos visibles vía `t()` desde `messages/es.json`; nada de cadenas literales en JSX (salvo puntuación).
- Accesibilidad básica: `label` en cada input, `alt` en imágenes, botones como `<button>`, no `div` con `onClick`.
- Elementos y CSS nativos antes que librerías (`<dialog>`, `<details>`, `<input type="date">`).
- Lógica fuera de componentes, en `lib/`, con su `*.test.ts`.
- Sin `any`; los tipos de colecciones vienen de `@sobremesa/shared`.
