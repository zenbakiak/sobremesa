# ADR-0006 — Almacenamiento local o S3-compatible por variables de entorno

- Estado: aceptada · 2026-10
- Contexto: el almacenamiento debe poder configurarse para S3, Cloudflare R2 o Google Cloud Storage.
- Decisión: usar el soporte S3 de PocketBase y configurarlo desde `STORAGE_S3_*` al arrancar (archivos y backups).
  GCS entra por su API compatible con S3 (llaves HMAC). Sin variables se usa el disco local.
- Consecuencias:
  - (+) Un solo mecanismo cubre AWS, R2, GCS, MinIO y B2, sin código por proveedor.
  - (−) Funciones exclusivas de cada proveedor (URLs firmadas nativas de GCS, por ejemplo) no se usan.
  - Si las variables están definidas, sobrescriben lo configurado en el dashboard en cada arranque.
  - Los backups pueden ir a un bucket distinto con `BACKUPS_S3_*` (PRD-23), para que una llave filtrada de archivos
    no alcance los respaldos; sin `BACKUPS_S3_BUCKET` siguen a `STORAGE_S3_*`.
