# ADR-0011 — Figma como fuente del diseño, con copia local en `docs/diseno/`

- Estado: aceptada · 2026-10
- Contexto: el diseño vive en Figma (`CA2dcYBkrDW7WEd1mvuwbQ`) y se lee con el conector MCP de Figma. La cuenta es
  plan Starter: ~20 lecturas del MCP **por mes** y sin Code Connect (requiere plan Organization/Enterprise).
- Decisión:
  - Cada pantalla se lee **una vez** con `get_design_context` y se guarda en `docs/diseno/` (código de referencia,
    notas y captura). Ingenieros y QA trabajan contra esa copia; no llaman a Figma.
  - Solo el orquestador llama al MCP, y lleva la cuenta en `docs/diseno/README.md`.
  - El código de referencia de Figma es una guía, no código final: se traduce a tokens y componentes de shadcn.
  - El mapeo componente de Figma ↔ componente de código se documenta en una tabla del README en lugar de Code Connect.
- Consecuencias:
  - (+) El trabajo no se detiene cuando se acaba el cupo del mes; las revisiones son reproducibles.
  - (−) La copia puede quedar desfasada: si el diseño cambia, alguien debe pedir releer esa pantalla.
  - (−) Con un plan Professional (200 lecturas/día) se podría leer en cada tarea; revisar este ADR si cambia el plan.
