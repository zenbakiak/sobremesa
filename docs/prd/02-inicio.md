# PRD-02 — Inicio (`/`)

- Depende de: PRD-01 · Diseño: HomeLarge `247:92272`

## Objetivo
Una portada que transmita "Las recetas no se escriben, se heredan." y lleve a leer recetas y memorias.

## Secciones (de arriba a abajo, según Figma)
1. **Hero**: foto a todo lo ancho, logotipo en script y lema. Imagen optimizada (`next/image`, `priority`).
2. **"Sabores que cuentan historias"**: carrusel de tarjetas de receta con la central destacada (título, autor,
   términos). Datos: recetas `published` más recientes o destacadas (máx. 7). Carrusel de shadcn (`embla`), operable con teclado.
3. **"El origen del sazón"**: fila desplazable de memorias (`notes` `published`, `kind = memory`).
4. **Pie** (de PRD-01).

## Requisitos
- Componente de servidor; datos con `serverPb()`; `<LiveRefresh>` sobre `recipes` y `notes`.
- Sin datos: cada sección muestra un estado vacío con texto de `es.json`, nunca se rompe.
- `generateMetadata` con la portada como imagen OG.

## Criterios de aceptación
- Prueba de componente para `RecipeCard` y `MemoryCard` (título, enlace al slug, imagen con `alt`).
- Prueba de `features/recetas/queries.ts`: el filtro pide solo `status = "published"`.
- e2e: la portada muestra al menos una receta sembrada y su enlace abre el detalle.
- Paridad visual con `247:92272` a 1440 y 402 px.
