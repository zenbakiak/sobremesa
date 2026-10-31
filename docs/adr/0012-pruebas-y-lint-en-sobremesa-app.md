# ADR-0012 — Pruebas y lint en `sobremesa-app`

- Estado: aceptada · 2026-10
- Contexto: `apps/web` solo prueba lógica pura con `node:test`; los componentes se verifican a mano (`docs/desarrollo.md`).
  La nueva app quiere pruebas de componentes y de flujos completos, y estilo uniforme sin discutirlo en revisión.
- Decisión:
  - **Vitest + Testing Library** (jsdom) para lógica y componentes: `*.test.ts(x)` junto al archivo.
    Las consultas se prueban con un PocketBase falso (MSW); nada pega a red real.
  - **Playwright** para flujos e2e en `e2e/` (inicio, búsqueda, receta, login → perfil → cerrar sesión) contra
    `make dev-server` + la app; corre con `pnpm --filter @sobremesa/app e2e`, fuera de `make check` hasta tener CI con servidor.
  - **ESLint** (config de Next + `typescript-eslint` + `jsx-a11y`) y **Prettier** (con `prettier-plugin-tailwindcss`
    para ordenar clases). `lint` y `format:check` corren en `make check`.
  - Scripts del paquete: `dev`, `build`, `typecheck`, `lint`, `format`, `format:check`, `test`, `e2e`.
- Consecuencias:
  - (+) Cada componente con lógica tiene una prueba que falla si se rompe; QA tiene flujos reproducibles.
  - (−) Dos runners de pruebas unitarias en el repo (`node:test` y Vitest); se acepta porque la app usa JSX y DOM.
