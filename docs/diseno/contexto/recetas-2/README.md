# Nuestras recetas 2 y Resultados de búsqueda 2

Fuente: artefacto de diseño (canvas), journeys «Encontrar recetas» y «Buscar». No viene de Figma: no cuenta en el presupuesto.

| Tablero | Archivo | Ruta |
|---|---|---|
| Nuestras recetas 2 | `Recetas2.dc.html` | `/recetas` |
| Resultados de búsqueda 2 · con resultados | `Buscar2.dc.html` | `/buscar?q=…` |
| Resultados de búsqueda 2 · sin resultados | `Buscar2Vacio.dc.html` | `/buscar?q=…` sin resultados |

Los `.dc.html` son la fuente: estilos en línea exactos y la lógica de interacción en `renderVals()`.
Los datos (`VISIBLES`, `TAXONOMIAS`, `RECETAS`) son de ejemplo; en la app salen de PocketBase.
`/_blob/<id>` son imágenes del artefacto; `11fb9c6fc419c271046b75fe29958c1d` es el ornamento bajo el título.

## Comportamiento acordado (2026-12-05)
- La página de búsqueda es la misma que `/recetas`: misma cabecera, píldoras y tarjetas. Con `q` agrega la línea
  «Mostrando resultados relacionados con: “q”»; sin resultados muestra el estado de `Buscar2Vacio`.
- Desaparece la columna izquierda de filtros (incluye ingredientes y dificultad).
- Píldoras: «Todas» + los N términos con más recetas publicadas (de taxonomías visibles, términos activos).
  Un solo término a la vez.
- «Otros»: abre un panel con cada taxonomía visible y sus términos activos. Si el término elegido no está en la fila,
  el botón dice «Otros: <término>» y queda marcado.
- Las píldoras de cada tarjeta (sus 2 primeros términos visibles) también filtran por ese término.
- Filtro sin resultados: «Todavía no hay recetas con esta etiqueta» + «Ver todas».
