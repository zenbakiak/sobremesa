# ADR-0008 — Nueva web `apps/sobremesa-app` que convive con `apps/web`

- Estado: aceptada · 2026-10
- Contexto: `apps/web` funciona, pero crece por páginas con lógica y estilos mezclados (un `globals.css` de ~10 KB,
  sin componentes reutilizables ni pruebas de UI). El sitio público tiene un diseño nuevo en Figma (`docs/diseno/`)
  y nuevas secciones (memorias, historia, blog, FAQ, contacto, cuenta). Reescribir dentro de `apps/web` rompería
  lo que ya está en uso.
- Decisión: una app Next.js nueva en `apps/sobremesa-app` (paquete `@sobremesa/app`, puerto 3001) contra el mismo
  PocketBase. `apps/web` queda congelada: solo correcciones. Cuando la nueva cubra lo que se usa de la anterior,
  un ADR nuevo retira `apps/web`.
- Estructura (obligatoria):
  - `app/` solo rutas: `page.tsx`, `layout.tsx`, `loading.tsx`, `error.tsx`. Grupos `(publico)` y `(cuenta)`.
    Una página compone componentes; no tiene lógica ni estilos propios largos.
  - `components/ui/` primitivas de shadcn (generadas, se editan solo para tokens).
  - `components/layout/` cabecera, pie, cenefa, menú de cuenta.
  - `features/<dominio>/` (`recetas`, `memorias`, `busqueda`, `cuenta`, `contenido`): `components/`, `queries.ts`,
    `*.test.ts(x)`. Un dominio no importa de otro; lo compartido sube a `components/` o `lib/`.
  - `lib/` cliente PocketBase, `t()`, sesión, utilidades puras con sus pruebas.
  - `messages/es.json` textos de UI (mismo esquema `t()` que `apps/web`).
- Consecuencias:
  - (+) Se migra por secciones sin apagar nada; las reglas de API siguen siendo las del servidor.
  - (+) La estructura por dominio limita el tamaño de cada archivo y hace obvias las pruebas.
  - (−) Dos webs que mantener mientras dure la transición; los cambios de API deben probarse en ambas.
  - (−) Lógica duplicada temporalmente (`seo`, `forms`); se mueve a `packages/shared` cuando la necesiten las dos.
