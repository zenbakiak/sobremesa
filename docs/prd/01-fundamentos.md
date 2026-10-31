# PRD-01 — Fundamentos de `sobremesa-app`

- Depende de: nada · Habilita: todos los demás PRD
- Diseño: `docs/diseno/` (HomeLarge `247:92272` para cabecera/pie/cenefa, Tipografías `346:3267`)

## Objetivo
Dejar una app vacía pero completa en proceso: estructura de ADR-0008, tokens del diseño, layout público y
toda la cadena de calidad (lint, formato, pruebas, e2e) integrada en `make check`.

## Historias
- Como persona del equipo, corro `make dev-app` y veo la app en http://127.0.0.1:3001 con cabecera, cenefa y pie del diseño.
- Como agente, `make check` me dice si rompí lint, tipos, pruebas o build de la app.

## Requisitos
1. Paquete `@sobremesa/app` en `apps/sobremesa-app` (Next.js de la versión de `apps/web`, React 19, TypeScript),
   con `AGENTS.md` de Next y scripts de ADR-0012.
2. Tailwind v4 + shadcn inicializado (`components.json`, `lib/utils.ts`). Tokens de Figma en `app/globals.css`:
   paleta (`docs/diseno/README.md`), tipografías (`next/font`), radios. Leer `346:3267` y `247:92272` con
   `get_design_context` **una vez** y guardarlos en `docs/diseno/contexto/`.
3. `lib/pb.ts` (`serverPb`, `pb`, `fileUrl`), `lib/i18n.ts` (`t`, `label`), `lib/live.ts` portados de `apps/web`,
   y `QueryClientProvider` en `app/providers.tsx`.
4. Layout público `(publico)/layout.tsx`: `SiteHeader` (logo, Memorias, Nosotros, buscador, menú), `Cenefa`
   (patrón talavera como imagen/SVG), `SiteFooter` (enlaces de PRD-00). Menú móvil con `Sheet` de shadcn.
5. `siteOpenGraph`/`siteTwitter` en `lib/site-meta.ts`; `robots.ts` y `sitemap.ts` vacíos pero válidos.
6. Vitest + Testing Library + MSW; Playwright con un e2e "la portada carga y tiene título".
7. ESLint + Prettier configurados; `pnpm --filter @sobremesa/app lint` limpio.

## Criterios de aceptación
- `make check` verde incluyendo `lint`, `format:check`, `test` y `build` de la app.
- `SiteHeader` y `SiteFooter` tienen prueba de componente (enlaces y textos vía `t()`).
- Captura de la cabecera/pie a 1440 y 402 px comparada con `capturas/247-92272-home-large.png` en el reporte de QA.
- Ningún color o fuente fuera de los tokens (`grep -E '#[0-9a-fA-F]{3,6}' components features` vacío).
