# ADR-0001 — PocketBase como backend

- Estado: aceptada · 2026-10
- Contexto: presupuesto bajo, proyecto open source que comunidades y restaurantes deben poder autohospedar,
  necesidad de auth, base de datos, archivos y administración sin construirlos. Se evaluaron Firebase,
  Supabase, TypeScript propio + Postgres y PocketBase (comparación en `arquitectura.md` §3.2).
- Decisión: PocketBase 0.40, fijado en `server/go.mod`.
- Consecuencias:
  - (+) Un binario y un directorio de datos; auth, OAuth2, archivos con miniaturas, S3, realtime, backups, límites de tasa y dashboard incluidos.
  - (+) Costo de la instancia central ≈ un VPS de US$5.
  - (−) Un solo nodo y SQLite con un escritor. Suficiente para un recetario; rutas de salida en `arquitectura.md` §14.
  - (−) Aún no llega a 1.0: hay que leer el changelog en cada actualización.
  - (−) Sin vectores nativos (ver ADR-0003).
