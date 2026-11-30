# PRD-23 — Archivos y respaldos en Cloudflare R2, y archivos en el borde

- Estado: borrador 2026-11-29
- Tipo: requerimiento técnico (operación), sin pantalla nueva
- Depende de: — · Relacionado: PRD-22 (caché), ADR-0006 (almacenamiento S3-compatible)

## Objetivo
Producción corre en una sola Orange Pi (`ssh toronja`) con los archivos en la microSD (`pb_data/storage`). La meta:
1. sacar los archivos y los respaldos de la Pi, para que una tarjeta muerta no los pierda;
2. reducir las escrituras en la microSD y dejar espacio para crecer (R2 gratis: 10 GB, sin costo de salida);
3. que Cloudflare sirva cada imagen desde el borde, para que la Pi la entregue una sola vez.

El código ya lo permite: `applyStorageEnv` (`server/main.go`) apunta archivos **y** respaldos al bucket cuando hay
`STORAGE_S3_BUCKET` (ADR-0006). Este PRD es sobre todo la migración, su verificación y la regla del borde.

## Qué gana y qué no
- PocketBase **no redirige** al bucket: cada `/api/files/...` sigue pasando por la Pi, que lo pide a R2 y lo
  reenvía. Las miniaturas también se generan en la Pi.
- **Gana**: muchas menos escrituras en la microSD; archivos y respaldos fuera de la Pi; espacio para crecer.
- **No gana**: menos tráfico ni CPU en la Pi. Un fallo de caché es un poco **más lento** (suma la ida Pi → R2).
- El ahorro real de ancho de banda es la regla del borde (requisito 3), que sirve con o sin R2.

Nota: PRD-22 deja `/api/files/*` fuera de su alcance porque "Cloudflare los cachea". Por omisión Cloudflare solo
cachea por extensión y sin regla explícita no hay garantía (p. ej. las URL con `?thumb=`). Este PRD lo hace explícito.

## Requisitos

### 1. Bucket y llave (Cloudflare, lo hace una persona)
- Bucket `sobremesa-files`, ubicación *Automatic*, **sin acceso público** (PocketBase lee con llaves).
- Token de R2 con permiso *Object Read & Write* **solo** sobre ese bucket. Se guardan Access Key ID, Secret Access
  Key y el endpoint `https://<account_id>.r2.cloudflarestorage.com` (el secreto se muestra una sola vez).

### 2. Migración en toronja (lo hace una persona; `.env` tiene secretos y no lo edita un agente)
1. Copiar lo existente con `rclone` (PocketBase no migra solo). La raíz del bucket replica `pb_data/storage`
   (`<collectionId>/<recordId>/<archivo>`); las carpetas `thumbs_*` pueden omitirse, PocketBase las regenera.
   ```bash
   rclone config create r2 s3 provider=Cloudflare \
     access_key_id=<KEY> secret_access_key=<SECRET> \
     endpoint=https://<account_id>.r2.cloudflarestorage.com acl=private
   rclone copy ~/sobremesa/server/pb_data/storage r2:sobremesa-files --progress
   rclone check ~/sobremesa/server/pb_data/storage r2:sobremesa-files --one-way
   ```
2. Respaldo nuevo desde `/_/` → Backups, y luego en `.env`:
   ```env
   STORAGE_S3_BUCKET=sobremesa-files
   STORAGE_S3_ENDPOINT=https://<account_id>.r2.cloudflarestorage.com
   STORAGE_S3_REGION=auto
   STORAGE_S3_ACCESS_KEY=<KEY>
   STORAGE_S3_SECRET=<SECRET>
   STORAGE_S3_FORCE_PATH_STYLE=false
   ```
3. Reiniciar solo el servidor y repetir la copia para lo subido entre tanto (`rclone copy` solo agrega; correrlo
   dos veces es seguro):
   ```bash
   docker compose up -d server
   rclone copy ~/sobremesa/server/pb_data/storage r2:sobremesa-files
   ```
   Las variables sobrescriben lo del dashboard en cada arranque (ADR-0006): `.env` es el único lugar para cambiarlas.
4. **Limpieza**: tras una semana sin problemas, guardar un respaldo de `pb_data/storage` fuera de la Pi y borrar la
   copia local.

**Reversa**: copiar de vuelta lo subido mientras R2 estuvo activo
(`rclone copy r2:sobremesa-files ~/sobremesa/server/pb_data/storage`), vaciar `STORAGE_S3_BUCKET` y reiniciar
`server`.

### 3. Archivos en el borde (Cloudflare)
- Cache Rule en la zona de la API: ruta que empieza con `/api/files/` → *Eligible for cache*, *Edge TTL* largo
  (30 días, igual al `max-age=2592000` que ya manda PocketBase). Es seguro porque PocketBase da un nombre nuevo
  (con sufijo aleatorio) a cada archivo subido: reemplazar una foto cambia su URL.
- **Excluir** las peticiones cuya *query* contiene `token=`: son archivos protegidos ligados a una sesión, y
  PocketBase les manda el mismo `Cache-Control` público que a los demás.
- Va junto a las Cache Rules de PRD-22 en `docs/despliegue.md`.

### 4. Documentación
- `docs/despliegue.md`: sección "Archivos en R2" con los pasos 1–2, la verificación, la reversa y la Cache Rule.
- `docs/arquitectura.md` §11: qué gana y qué no (arriba), y que la instancia central usa R2.

## Fuera del alcance
- Servir los archivos directo desde R2 (bucket público o URL firmadas): PocketBase no lo hace sin código propio y
  rompería las API rules de archivos protegidos.
- Un bucket aparte para respaldos: hoy comparten bucket (`applyStorageEnv` usa la misma config). Separarlos es un
  cambio pequeño en Go (variables `BACKUPS_S3_*`); ver pregunta 1.
- `apps/web` (congelada, ADR-0008).

## Criterios de aceptación
1. Antes de cambiar `.env`: `rclone check ... --one-way` sin diferencias (sin contar `thumbs_*` si se omitieron).
2. Las fotos de recetas, recuerdos y perfiles **anteriores** a la migración cargan (portada, miniatura `600x400` y
   `1200x800`), y un archivo protegido abre con su `?token=`.
3. Una foto **nueva** aparece en el bucket desde el dashboard de R2, y
   `docker exec sobremesa-server-1 du -sh /pb_data/storage` no crece al subirla.
4. Un respaldo lanzado desde `/_/` → Backups aparece en el bucket.
5. Borde: la segunda petición a una imagen pública (con y sin `?thumb=`) trae `cf-cache-status: HIT`; una con
   `?token=` trae `BYPASS` o `DYNAMIC`, nunca `HIT`.
6. La reversa se ensaya en local con MinIO o un bucket de prueba (`make dev-server` con `STORAGE_S3_*`): subir con
   S3, copiar de vuelta, vaciar `STORAGE_S3_BUCKET`, y los archivos siguen cargando.
7. `docs/despliegue.md` y `docs/arquitectura.md` actualizados; `make check` en verde.

## Preguntas abiertas
1. ¿Bucket aparte para respaldos (p. ej. `sobremesa-backups` con su propio token)? Así una llave filtrada de
   archivos no borra los respaldos. Recomendado; agrega una tarea de Go con su prueba.
2. **Baja de cuenta y borrado de fotos** (PRD-20): una foto borrada sigue en el borde hasta 30 días. ¿Basta, o se
   purga su URL en Cloudflare al borrar el registro (usaría el purgador de PRD-22)?
