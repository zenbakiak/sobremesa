---
paths:
  - "apps/sobremesa-app/**"
---

# apps/sobremesa-app/ (Next.js + Tailwind + shadcn)

- Lee `apps/sobremesa-app/AGENTS.md`: esta versión de Next.js tiene cambios incompatibles; consulta sus docs locales.
- Estructura (ADR-0008): `app/` solo rutas; lógica en `features/<dominio>/` o `lib/`; un dominio no importa de otro.
- Componentes de servidor por defecto; `"use client"` solo donde hay estado o eventos.
- Estilos solo con tokens de `app/globals.css` (ADR-0009); variantes con `cva`, clases con `cn()`.
- Datos: SDK de PocketBase, en cliente vía TanStack Query (ADR-0010). Sin `fetch` a otros orígenes.
- Diseño desde `docs/diseno/`, no desde el MCP de Figma (ADR-0011).
- Textos visibles vía `t()` desde `messages/es.json`; nada de cadenas literales en JSX (salvo puntuación).
- Accesibilidad: `label` en cada input, `alt` en imágenes, foco visible, sin `div` con `onClick` (lo revisa `jsx-a11y`).
- Pruebas con Vitest junto al archivo; e2e en `e2e/` (ADR-0012). Sin `any`; tipos de colecciones de `@sobremesa/shared`.
