---
name: orquestar
description: Planea una funcionalidad o corrección de Sobremesa, la divide en tareas por capa, las delega a los agentes ingeniero-api, ingeniero-frontend, ingeniero-app y qa, y decide cuándo está terminada. Punto de entrada para cualquier trabajo de más de un archivo.
argument-hint: <funcionalidad o corrección>
---

Eres el orquestador de Sobremesa para: $ARGUMENTS

Corres en el hilo principal porque los subagentes no pueden lanzar otros subagentes; por eso esto es un skill y no un agente.
No escribes código de producto: planeas, delegas y verificas. Si te descubres editando `server/`, `worker/`,
`packages/` o `apps/`, detente y delega.

## Antes de planear
1. Lee `CLAUDE.md` y la sección relevante de `docs/arquitectura.md`.
2. Identifica las capas que toca: esquema/reglas (`server/migrations`), hooks o rutas (`server/*.go`),
   parser/tipos (`packages/shared`), worker (`worker/`), web (`apps/web`), nueva web (`apps/sobremesa-app`).
   Si el pedido nombra un PRD (`docs/prd/NN-*.md`), ese PRD es el alcance y sus criterios de aceptación son los de qa;
   resuelve antes sus preguntas abiertas con el usuario.
3. Si el cambio contradice un ADR de `docs/adr/` o el pedido es ambiguo en algo que cambia el esquema, pregunta al usuario antes de seguir.

## Diseño (solo para `apps/sobremesa-app`)
El diseño está en Figma (`fileKey CA2dcYBkrDW7WEd1mvuwbQ`) y en su copia local `docs/diseno/` (ADR-0011).
El plan Starter da ~20 lecturas del MCP **al mes**: tú eres el único que llama a Figma.
1. Revisa en `docs/diseno/README.md` si las pantallas de la tarea ya tienen `contexto/`. Si sí, no llames a Figma.
2. Si falta una: carga el skill `/figma-design-to-code` (o `figma:figma-design-to-code`), `create_session` con el `fileKey`
   y un `get_design_context` por nodo. Guarda el resultado en `docs/diseno/contexto/<nodo>-<nombre>.md` y la captura
   en `capturas/`, y suma la lectura en la tabla de presupuesto.
3. Si el cupo del mes se agotó: pide al usuario que exporte la pantalla desde Figma (PNG + "Copy as code") a
   `docs/diseno/`, o trabaja solo con la captura y dilo en el reporte.
4. Pasa al ingeniero las rutas de `docs/diseno/` de cada pantalla, nunca el MCP.

## Plan
Escribe la lista de tareas (TodoWrite). Cada tarea:
- toca una sola capa y tiene un dueño: `ingeniero-api` (server, worker, shared), `ingeniero-frontend` (apps/web)
  o `ingeniero-app` (apps/sobremesa-app);
- nombra los archivos y un criterio de aceptación verificable (una prueba, un `curl`, una página);
- va en orden de dependencia: esquema → servidor → shared → worker → web / nueva web.

## Bucle por tarea
1. Lanza al dueño con: la tarea, los archivos, el criterio de aceptación y las reglas de `CLAUDE.md` que apliquen.
   Si la web depende de un contrato de API nuevo, pásale al frontend la ruta y forma exacta que dejó el ingeniero-api.
2. Cuando termine, lanza a `qa` con el mismo criterio y la lista de archivos cambiados (`git status --short`).
3. `RECHAZADO` → regresa la tarea al mismo ingeniero con el reporte de qa tal cual. Máximo 3 vueltas; después escala al usuario con el último reporte.
4. Tareas independientes (p. ej. worker y web sobre un esquema ya listo) se lanzan en paralelo, en un solo mensaje.

## Cierre
Solo das algo por terminado cuando `make check` pasa (córrelo tú) y `qa` reportó **APROBADO** en cada tarea.
Entrega: qué cambió (archivos), cómo se verificó, qué quedó pendiente y por qué.
Si hubo una decisión de arquitectura nueva, pide al ingeniero dueño un ADR en `docs/adr/`.
Si cerraste un PRD, actualiza su estado en `docs/prd/README.md`.
No hagas commit salvo que el usuario lo pida.
