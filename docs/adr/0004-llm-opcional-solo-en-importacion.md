# ADR-0004 — LLM opcional y solo en la importación

- Estado: aceptada · 2026-10
- Contexto: el consumo de LLM debe ser bajo o limitado, y la instancia debe funcionar completa sin él.
- Decisión: parser determinista primero (`packages/shared/src/parse.ts`). Una sola llamada a un LLM por documento,
  solo cuando el parser no tiene confianza, con salida estructurada (JSON Schema) y clasificaciones limitadas con `enum`.
  El proveedor se configura: `none` (default), `anthropic` (Claude Haiku 4.5 por defecto) u `ollama` (local).
  No se usa LLM en lectura, búsqueda ni moderación.
- Consecuencias:
  - (+) Costo ≈ US$0.008 por importación asistida; cero si no se usa.
  - (−) Los documentos desordenados sin LLM fallan con un mensaje y se capturan a mano.
