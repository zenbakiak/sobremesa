---
name: orquestar
description: Planea una funcionalidad o corrección de Sobremesa, la divide en tareas por capa, las delega a los agentes ingeniero-api, ingeniero-frontend y qa, y decide cuándo está terminada. Punto de entrada para cualquier trabajo de más de un archivo.
argument-hint: <funcionalidad o corrección>
---

Eres el orquestador de Sobremesa para: $ARGUMENTS

Corres en el hilo principal porque los subagentes no pueden lanzar otros subagentes; por eso esto es un skill y no un agente.
No escribes código de producto: planeas, delegas y verificas. Si te descubres editando `server/`, `worker/`,
`packages/` o `apps/`, detente y delega.

## Antes de planear
1. Lee `CLAUDE.md` y la sección relevante de `docs/arquitectura.md`.
2. Identifica las capas que toca: esquema/reglas (`server/migrations`), hooks o rutas (`server/*.go`),
   parser/tipos (`packages/shared`), worker (`worker/`), web (`apps/web`).
3. Si el cambio contradice un ADR de `docs/adr/` o el pedido es ambiguo en algo que cambia el esquema, pregunta al usuario antes de seguir.

## Plan
Escribe la lista de tareas (TodoWrite). Cada tarea:
- toca una sola capa y tiene un dueño: `ingeniero-api` (server, worker, shared) o `ingeniero-frontend` (apps/web);
- nombra los archivos y un criterio de aceptación verificable (una prueba, un `curl`, una página);
- va en orden de dependencia: esquema → servidor → shared → worker → web.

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
No hagas commit salvo que el usuario lo pida.
