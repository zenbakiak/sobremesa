# ADR-0007 — Tabla nutrimental determinista con datos de USDA

- Estado: aceptada · 2026-10
- Contexto: al crear o importar una receta se quiere una tabla nutrimental aproximada, editable a mano, con
  consumo de LLM bajo. Las tablas mexicanas (SMAE, INCMNSZ) tienen derechos de autor y no se pueden redistribuir con AGPL.
- Decisión: valores por 100 g de USDA FoodData Central (SR Legacy, dominio público) en el catálogo de ingredientes,
  más equivalencias caseras en gramos por ingrediente. El servidor suma las líneas al guardar (`server/nutrition`).
  Las líneas que no se pueden convertir se reportan, no se adivinan. Sin LLM.
- Consecuencias:
  - (+) Gratis, instantáneo, reproducible y auditable (cada ingrediente cita su `fdc_id`).
  - (+) Mejora a medida que los editores completan el catálogo; los cambios se propagan a las recetas.
  - (−) USDA no tiene algunos ingredientes mexicanos (chile poblano → pimiento verde; piloncillo → azúcar morena).
    Son aproximaciones documentadas en `nutrition_source`.
  - (−) "Por 100 g" es sobre ingredientes crudos; no modela la pérdida de agua al cocinar.
