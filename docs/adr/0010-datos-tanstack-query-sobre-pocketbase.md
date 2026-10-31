# ADR-0010 — Datos con el SDK de PocketBase y TanStack Query

- Estado: aceptada · 2026-10
- Contexto: la web necesita caché, estados de carga/error y revalidación en el cliente (cuenta, búsqueda, memorias),
  y tiempo real (CLAUDE.md). La API es PocketBase (ADR-0001); no habrá otro backend ni BFF.
- Decisión:
  - Páginas públicas: componentes de servidor que leen con el SDK (`serverPb()`), con `generateMetadata`.
  - Cliente: TanStack Query cuyas `queryFn` llaman **solo** al SDK de PocketBase (`pb().collection(...)`)
    o a rutas `/api/sobremesa/*`. Cada dominio expone sus opciones de consulta en `features/<dominio>/queries.ts`
    con llaves estables (`['recipes', 'list', filtros]`).
  - Tiempo real: `useLive()` (portado de `apps/web/lib/live.ts`) invalida las llaves afectadas con
    `queryClient.invalidateQueries`; nunca escribe sobre un formulario con datos sin guardar.
  - Mutaciones con `useMutation`; los permisos los decide el servidor y el error se muestra tal como llega.
- Consecuencias:
  - (+) Un solo origen de datos; caché y reintentos sin código propio.
  - (+) Las consultas son funciones puras y se prueban con un PocketBase falso o MSW.
  - (−) Una dependencia más; prohibido usarla para estado que no viene del servidor (eso es `useState`).
