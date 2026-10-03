# ADR-0003 — Búsqueda híbrida sin servicio vectorial externo

- Estado: aceptada · 2026-10
- Contexto: se quiere búsqueda semántica como en Linkeer (pgvector + full-text + RRF), pero sin Postgres y sin pagar por consulta.
- Decisión: FTS5 (sin acentos) en SQLite + embeddings locales `paraphrase-multilingual-MiniLM-L12-v2` (384d)
  calculados por el worker + similitud coseno en memoria en Go + RRF (k=60).
- Consecuencias:
  - (+) Costo cero por consulta, funciona en una Raspberry Pi y es multilingüe.
  - (+) Si el worker cae, la búsqueda sigue funcionando solo con texto.
  - (−) Memoria ≈ 1.5 KB por receta; el recorrido completo deja de ser trivial cerca de 100 mil recetas → migrar a sqlite-vec.
  - (−) Cambiar de modelo obliga a recalcular todos los vectores (vaciar `recipe_index.vector`).
