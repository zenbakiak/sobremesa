# PRD-12 — Grafo de recetas y álbumes

- Estado: terminado 2026-11-14
- Depende de: PRD-03 (recetas), PRD-11 (álbum de la receta)
- Diseño: no hay pantalla. Es una visualización con d3 que usa el sistema de diseño del sitio (tokens de
  `app/globals.css`, cabecera y pie del sitio). Referencia de comportamiento: `apps/web/app/grafo/Graph.tsx`.

## Objetivo
Llevar el grafo de la web anterior (`apps/web`, `/grafo`) a la nueva. Las recetas se relacionan con sus
clasificaciones e ingredientes, entre sí por parecido de contenido, y ahora también con su álbum de memorias.

## Decisiones (usuario, 2026-11-14)
1. Ruta pública **`/grafo`**. Por ahora no va en el menú de la cabecera.
2. Las memorias solo se relacionan con **su receta** (no llevan clasificaciones; sin cambio de esquema).
3. **Un nodo por álbum**, no uno por memoria: solo para las recetas con al menos una memoria publicada, unido a su
   receta, con el número de memorias. Abre `/recetas/<slug>/memorias`.
4. Visualización con **d3** (force) y los colores, fuentes y formas de Sobremesa.
5. PRD-00 dejaba el grafo fuera del alcance; este PRD lo agrega.

## Alcance
- `server/graph.go`: cada receta de `GET /api/sobremesa/graph` trae `memories` (número de notas publicadas).
- `apps/sobremesa-app`: página `/grafo`, la dependencia `d3`, `sitemap.ts`, textos en `messages/es.json`.
- Fuera del alcance: `apps/web` (sigue igual), la cabecera del sitio, filtros por tipo de memoria.

## Requisitos

### 1. Servidor
- `GET /api/sobremesa/graph` agrega a cada receta `"memories": <n>`, el número de notas con `status = "published"`
  de esa receta (0 si no tiene). Una sola consulta agrupada, no una por receta.
- Lo demás de la respuesta no cambia (la web anterior la sigue usando).
- Se documenta en `docs/api.md`.

### 2. Página `/grafo`
- Server component: pide el grafo con `serverPb()`, `generateMetadata`/`metadata` que extiende
  `siteOpenGraph`/`siteTwitter`, y `<LiveRefresh>` sobre `recipes`, `terms` y `notes`.
- Encabezado como el de las páginas de memorias: h1 Playfair itálica café ("El grafo de las recetas"), una intro corta y
  un resumen ("N recetas · N clasificaciones · N álbumes").
- **Nodos**:
  - receta: círculo cobalto; título visible si caben (≤ 15 recetas), si no al pasar o enfocar.
  - clasificación: círculo de un color de la paleta del sitio por taxonomía (cielo, vino, café, `receta-acento`, …;
    cobalto y caléndula quedan para recetas y álbumes). La API no manda el `color` del término y hoy ningún término
    lo tiene. Los términos con padre son más chicos.
  - álbum: forma distinta (cuadro con esquinas redondeadas, como una tarjeta pegada) en caléndula, con el número de
    memorias; su tamaño crece con el número, con tope.
- **Aristas**: receta–término y término padre–hijo (sólidas, café tenue); receta–receta por parecido (punteadas, cielo);
  receta–álbum (sólida, caléndula tenue).
- **Leyenda/filtros** (pastillas como `KindFilters`, `aria-pressed`): una por taxonomía (Ingredientes apagada al
  inicio), "Parecidas" y "Álbumes". Apagar una quita sus nodos y aristas.
- **Interacción**: zoom y arrastre del lienzo (también táctil), arrastrar nodos, al pasar o enfocar un nodo se resaltan
  sus vecinos y aparece un globo con su nombre y tipo. Clic o Enter abre: receta → `/recetas/<slug>`, álbum →
  `/recetas/<slug>/memorias`, término → `/buscar` con ese filtro (el mismo formato de enlace que usa `/buscar` hoy).
- El grafo se acomoda antes de mostrarse (sin temblor al abrir) y se ajusta al ancho de la pantalla.
- **Accesibilidad**: cada nodo es enfocable con Tab (`role="link"`, `aria-label` con nombre y tipo); el foco es visible.
  Debajo del lienzo, una lista de las recetas con enlace (y su álbum si tiene) para quien no usa el grafo.
- Sin datos (0 recetas publicadas): un mensaje en vez del lienzo.
- Errores de PocketBase: la página muestra un aviso, no se cae. Excepción (PRD-22, 2026-11-29): con el borde de
  Cloudflare encendido (`ENABLE_CACHE=true` y `CLOUDFLARE_ZONE_ID`), la página responde 500 sin caché para que el
  borde no guarde la versión con el aviso.

### 3. Otros
- `/grafo` en `sitemap.ts`.
- La lógica pura (armar nodos y aristas a partir de la respuesta y los filtros, el enlace de cada nodo, el tamaño del
  álbum) vive en un `.ts` con su prueba de Vitest; el componente solo dibuja.

## Criterios de aceptación
1. `go test ./...` pasa con una prueba nueva: una receta con 2 memorias publicadas y 1 en borrador responde
   `memories: 2`; una receta sin memorias responde `memories: 0`; las recetas no publicadas siguen fuera.
2. `curl :8090/api/sobremesa/graph` trae `memories` en cada receta y las mismas llaves de antes.
3. `/grafo` responde 200, tiene `<title>` y `og:image` del sitio, y aparece en `/sitemap.xml`.
4. Pruebas de Vitest de la lógica pura: un álbum por receta con memorias (ninguno con 0), su arista a la receta,
   el apagado de cada filtro quita sus nodos y aristas, Ingredientes apagado al inicio y los enlaces de cada tipo.
5. Playwright: el grafo se dibuja con nodos de receta y de álbum; apagar "Álbumes" los quita; Enter sobre un álbum
   abre `/recetas/<slug>/memorias`; la lista alternativa tiene un enlace por receta.
6. `make check` pasa.
