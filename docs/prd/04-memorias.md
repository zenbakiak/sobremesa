# PRD-04 — Memorias

- Depende de: PRD-01, PRD-03 (tarjetas y Markdown compartidos) · Diseño: tarjeta postal del Palette (`218:137`)

## Objetivo
Leer las historias, poemas y recuerdos detrás de las recetas.

## Rutas
- `/memorias`: listado de `notes` `published` (todas las `kind` salvo `post`, ver PRD-05), filtro por tipo y término.
- `/memorias/[slug]`: cuerpo Markdown, galería de `media` (foto, audio, video), `embeds` (iframes ya validados por el servidor)
  y enlace a la receta relacionada.

## Requisitos
- Estilo "tarjeta postal" del diseño para la cabecera de la memoria (leer `218:137` y guardarlo en `docs/diseno/contexto/`).
- `generateMetadata` con la portada de la nota; tiempo real sobre `notes` y `media`.
- Audio y video con elementos nativos (`<audio>`, `<video>`) y controles accesibles.

## Criterios de aceptación
- Pruebas de `MemoryCard` y del componente de galería (orden por `sort`, `alt`/`title`).
- e2e: abrir una memoria sembrada muestra su cuerpo y el enlace a su receta.
