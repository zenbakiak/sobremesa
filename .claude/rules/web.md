---
paths:
  - "apps/web/**"
---

# apps/web/ (Next.js)

- Lee `apps/web/AGENTS.md`: esta versión de Next.js tiene cambios incompatibles; consulta sus docs locales.
- Componentes de servidor por defecto; `"use client"` solo donde hay estado o eventos.
- Textos visibles vía `t()` desde `messages/es.json`; nada de cadenas literales en JSX (salvo puntuación).
- Accesibilidad básica: `label` en cada input, `alt` en imágenes, botones como `<button>`, no `div` con `onClick`.
- Elementos y CSS nativos antes que librerías (`<dialog>`, `<details>`, `<input type="date">`).
- Lógica fuera de componentes, en `lib/`, con su `*.test.ts`.
- Sin `any`; los tipos de colecciones vienen de `@sobremesa/shared`.
