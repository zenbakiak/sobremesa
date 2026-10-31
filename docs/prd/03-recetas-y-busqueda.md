# PRD-03 — Recetas y búsqueda

- Depende de: PRD-01 · Diseño: Search `346:3792` (leer y guardar en `docs/diseno/contexto/` al iniciar)

## Objetivo
Encontrar una receta por texto, ingredientes o clasificación, y leerla cómodamente en la cocina.

## Rutas
- `/buscar?q=&terms=&ingredients=`: usa `GET /api/sobremesa/search` (búsqueda híbrida, ADR-0003). Los filtros
  de taxonomía se cargan de `taxonomies`/`terms` (nunca hardcodeados) y se combinan con AND.
- `/recetas`: listado paginado de recetas `published` con filtros de taxonomía.
- `/recetas/[slug]`: título, foto, historia (Markdown), ingredientes, preparación, tiempos, porciones,
  `NutritionTable`, memorias relacionadas (`notes.recipe`), variantes (`variant_of`) y corazón (`/api/sobremesa/like`).

## Requisitos
- Buscador en la cabecera (`Command`/`Input` de shadcn) que navega a `/buscar`. Estado en la URL (compartible).
- Resultados en el cliente con TanStack Query (`keepPreviousData` al paginar). Sin worker, la búsqueda sigue funcionando (solo texto).
- Detalle como componente de servidor con `generateMetadata` (JSON-LD `Recipe`, como `apps/web/lib/seo.ts`).
- Impresiones y vistas con `/api/sobremesa/track`.

## Criterios de aceptación
- Pruebas de `buildSearchParams` (URL ↔ filtros) y del mapeo de la respuesta de búsqueda.
- e2e: buscar "machacado" lleva a resultados; abrir uno muestra ingredientes y preparación.
- Una receta `draft` no aparece en búsqueda ni en `/recetas` siendo anónimo (verificado por QA con `curl` y en la UI).
