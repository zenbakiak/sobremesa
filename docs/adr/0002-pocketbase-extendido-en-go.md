# ADR-0002 — Extender PocketBase en Go (no con hooks JS)

- Estado: aceptada · 2026-10
- Contexto: hay reglas de negocio (flujo editorial, slug, ingredientes derivados) y una búsqueda vectorial que
  recorre todos los vectores por consulta. PocketBase admite hooks JS (goja) sobre el binario oficial o usarse
  como librería de Go.
- Decisión: binario propio `sobremesa` en Go (`server/`). TypeScript queda para la web, el worker, el paquete shared y el móvil.
- Consecuencias:
  - (+) El cálculo vectorial es nativo (milisegundos), la lógica está tipada y se prueba con `go test`.
  - (+) Para quien lo autohospeda sigue siendo un binario.
  - (−) Dos lenguajes en el repo. Se mitiga con una superficie de Go pequeña y las reglas en `CLAUDE.md`.
