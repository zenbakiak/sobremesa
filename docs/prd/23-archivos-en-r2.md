# PRD-23 — Archivos y respaldos en Cloudflare R2, y archivos en el borde

- Estado: en curso. Hecho 2026-11-29: requisitos 1–3 (buckets, `BACKUPS_S3_*` en PR #77, migración de toronja).
  Pendiente: purga del borde al borrar (#78) y Cache Rule de `/api/files/*` con la guía de `docs/despliegue.md` (#79).
- Tipo: requerimiento técnico (operación), sin pantalla nueva
- Depende de: — · Relacionado: PRD-22 (caché), ADR-0006 (almacenamiento S3-compatible)

## Objetivo
Producción corre en una sola Orange Pi (`ssh toronja`) con los archivos en la microSD (`pb_data/storage`). La meta:
1. sacar los archivos y los respaldos de la Pi, para que una tarjeta muerta no los pierda;
2. reducir las escrituras en la microSD y dejar espacio para crecer (R2 gratis: 10 GB, sin costo de salida);
3. que Cloudflare sirva cada imagen desde el borde, para que la Pi la entregue una sola vez.

El código ya casi lo permite: `applyStorageEnv` (`server/main.go`) apunta archivos **y** respaldos al mismo bucket
cuando hay `STORAGE_S3_BUCKET` (ADR-0006). Este PRD es la migración, su verificación y la regla del borde, más dos
cambios pequeños en Go: un bucket aparte para respaldos (requisito 2) y la purga del borde al borrar un archivo
(requisito 4).

## Decisiones (usuario, 2026-11-29)
1. **Bucket aparte para respaldos** (`sobremesa-backups`), con su propio token: una llave filtrada de archivos no
   alcanza los respaldos.
2. **Una foto borrada desaparece al borrar su registro** (o al quitarla o reemplazarla en el registro): se borra
   del bucket y se purga del borde de Cloudflare, sin esperar el TTL.
3. **En la baja de una cuenta el contenido publicado se queda en el bucket.** Al aceptar la licencia de uso
   copyleft, las recetas y recuerdos publicados se conservan aunque la cuenta se dé de baja (como ya hace PRD-20,
   firmados "Invitadx"). Lo que la baja sí borra (foto de perfil, borradores, recetas en revisión o archivadas)
   sigue la decisión 2.

## Qué gana y qué no
- PocketBase **no redirige** al bucket: cada `/api/files/...` sigue pasando por la Pi, que lo pide a R2 y lo
  reenvía. Las miniaturas también se generan en la Pi.
- **Gana**: muchas menos escrituras en la microSD; archivos y respaldos fuera de la Pi; espacio para crecer.
- **No gana**: menos tráfico ni CPU en la Pi. Un fallo de caché es un poco **más lento** (suma la ida Pi → R2).
- El ahorro real de ancho de banda es la regla del borde (requisito 3), que sirve con o sin R2.

Nota: PRD-22 deja `/api/files/*` fuera de su alcance porque "Cloudflare los cachea". Por omisión Cloudflare solo
cachea por extensión y sin regla explícita no hay garantía (p. ej. las URL con `?thumb=`). Este PRD lo hace explícito.

## Requisitos

### 1. Buckets y llaves (Cloudflare, lo hace una persona)
- Buckets `sobremesa-files` y `sobremesa-backups`, ubicación *Automatic*, **sin acceso público** (PocketBase lee
  con llaves).
- Un token de R2 por bucket, con permiso *Object Read & Write* **solo** sobre ese bucket. De cada uno se guardan
  Access Key ID y Secret Access Key (el secreto se muestra una sola vez); el endpoint
  `https://<account_id>.r2.cloudflarestorage.com` es el mismo.

### 2. Bucket de respaldos (Go, `server/main.go`)
- Variables nuevas `BACKUPS_S3_BUCKET`, `BACKUPS_S3_ENDPOINT`, `BACKUPS_S3_REGION`, `BACKUPS_S3_ACCESS_KEY`,
  `BACKUPS_S3_SECRET` y `BACKUPS_S3_FORCE_PATH_STYLE`, documentadas en `.env.example`.
- `applyStorageEnv`: con `BACKUPS_S3_BUCKET`, `settings.Backups.S3` usa esa configuración; sin ella, se queda
  como hoy (los respaldos van al bucket de archivos, o al disco si tampoco hay `STORAGE_S3_BUCKET`). Así una
  instalación que ya usa `STORAGE_S3_*` no cambia.
- Prueba en `server/*_test.go` de las tres combinaciones (sin variables, solo `STORAGE_S3_*`, las dos).
- `docs/arquitectura.md` §11 y ADR-0006 (consecuencia nueva): respaldos y archivos pueden ir a buckets distintos.
- Nota: con archivos en S3, un respaldo de PocketBase ya **no incluye los archivos** (solo comprime `pb_data`).
  Los archivos dependen de la durabilidad de R2; ver "Fuera del alcance".

### 3. Migración en toronja (lo hace una persona; `.env` tiene secretos y no lo edita un agente)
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
   BACKUPS_S3_BUCKET=sobremesa-backups
   BACKUPS_S3_ENDPOINT=https://<account_id>.r2.cloudflarestorage.com
   BACKUPS_S3_REGION=auto
   BACKUPS_S3_ACCESS_KEY=<KEY de respaldos>
   BACKUPS_S3_SECRET=<SECRET de respaldos>
   BACKUPS_S3_FORCE_PATH_STYLE=false
   ```
   Los respaldos locales que se quieran conservar (`pb_data/backups/*.zip`) se suben a `sobremesa-backups` con
   `rclone copy` (otro remote con el token de respaldos).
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

### 4. Archivos en el borde (Cloudflare)
- Cache Rule en la zona de la API: ruta que empieza con `/api/files/` → *Eligible for cache*, *Edge TTL* largo
  (30 días, igual al `max-age=2592000` que ya manda PocketBase). Es seguro porque PocketBase da un nombre nuevo
  (con sufijo aleatorio) a cada archivo subido: reemplazar una foto cambia su URL.
- **Excluir** las peticiones cuya *query* contiene `token=`: son archivos protegidos ligados a una sesión, y
  PocketBase les manda el mismo `Cache-Control` público que a los demás.
- Va junto a las Cache Rules de PRD-22 en `docs/despliegue.md`.
- **Purga al borrar** (decisión 2): PocketBase ya borra del bucket el archivo y sus miniaturas (`thumbs_<archivo>/`)
  cuando se borra el registro o se quita o reemplaza el archivo. Un hook de Go (`OnRecordAfterDeleteSuccess` y
  `OnRecordAfterUpdateSuccess` de las colecciones con campos de archivo) compara los archivos de antes y después y
  purga en Cloudflare la URL de cada archivo que ya no está, con todas sus variantes `?thumb=`: por prefijo
  (`<host>/api/files/<colección>/<registro>/<archivo>`) o, si el plan no lo admite, por URL (original más
  `?thumb=600x400` y `?thumb=1200x800`). Usa el mismo purgador de PRD-22 (en segundo plano, con reintento, sin
  frenar el guardado; un fallo se registra) y sus variables `CLOUDFLARE_ZONE_ID` y `CLOUDFLARE_API_TOKEN`.
  Si PRD-22 aún no está, este PRD crea el purgador mínimo y PRD-22 lo reutiliza.
- La baja de cuenta (decisión 3) no necesita nada propio: lo que borra pasa por los mismos hooks, y lo publicado
  no se toca.

### 5. Documentación
- `docs/despliegue.md`: sección "Archivos en R2" con los pasos 1 y 3, la verificación, la reversa y la Cache Rule.
- `docs/arquitectura.md` §11: qué gana y qué no (arriba), y que la instancia central usa R2.

## Fuera del alcance
- Servir los archivos directo desde R2 (bucket público o URL firmadas): PocketBase no lo hace sin código propio y
  rompería las API rules de archivos protegidos.
- Copia de los archivos fuera de R2: los respaldos de PocketBase no los incluyen y R2 no guarda versiones. Un
  `rclone sync` periódico a otro lugar queda para después, si el contenido crece.
- El texto y la aceptación de la licencia copyleft al publicar: la decisión 3 la supone, pero su pantalla y su
  registro van en un PRD aparte.
- `apps/web` (congelada, ADR-0008).

## Criterios de aceptación
1. Antes de cambiar `.env`: `rclone check ... --one-way` sin diferencias (sin contar `thumbs_*` si se omitieron).
2. Las fotos de recetas, recuerdos y perfiles **anteriores** a la migración cargan (portada, miniatura `600x400` y
   `1200x800`), y un archivo protegido abre con su `?token=`.
3. Una foto **nueva** aparece en el bucket desde el dashboard de R2, y
   `docker exec sobremesa-server-1 du -sh /pb_data/storage` no crece al subirla.
4. Un respaldo lanzado desde `/_/` → Backups aparece en `sobremesa-backups` y no en `sobremesa-files`. La prueba de
   Go cubre las tres combinaciones de variables del requisito 2.
5. Borde: la segunda petición a una imagen pública (con y sin `?thumb=`) trae `cf-cache-status: HIT`; una con
   `?token=` trae `BYPASS` o `DYNAMIC`, nunca `HIT`.
6. La reversa se ensaya en local con MinIO o un bucket de prueba (`make dev-server` con `STORAGE_S3_*`): subir con
   S3, copiar de vuelta, vaciar `STORAGE_S3_BUCKET`, y los archivos siguen cargando.
7. **Purga al borrar**: borrar una receta con foto, quitar o reemplazar la foto, y borrar la foto de perfil en una
   baja de cuenta, cada uno llama al purgador con las URL de ese archivo (prueba con un servidor falso de
   Cloudflare); en toronja, la URL vieja deja de dar `HIT` y responde 404. Guardar un registro sin cambiar sus
   archivos no purga nada.
8. **Baja de cuenta**: tras la baja, las fotos de sus recetas y recuerdos publicados siguen en el bucket y cargan
   (prueba de API junto a la de PRD-20).
9. `docs/despliegue.md`, `docs/arquitectura.md` y ADR-0006 actualizados; `make check` en verde.

## Preguntas resueltas (usuario, 2026-11-29)
1. Bucket aparte para respaldos: sí (`sobremesa-backups`, con su propio token).
2. Borrado de fotos: una foto borrada desaparece al borrar el registro (bucket y borde). En la baja de una cuenta
   el contenido publicado se queda en el bucket, porque se publicó bajo la licencia copyleft.

## Verificación en toronja (2026-11-29)
- Buckets `sobremesa-stg` (archivos) y `sobremesa-stg-bkp` (respaldos), cada uno con su token; los nombres reales
  difieren de los del ejemplo (`sobremesa-files`, `sobremesa-backups`).
- Criterio 2: cada archivo que usa un registro carga por la API, idéntico byte a byte a su copia local (los `.attrs`
  son metadatos del disco local y no se sirven; los PDF de importaciones son privados: 404 anónimo, 200 con token).
- Criterio 3: las subidas nuevas llegan a R2. `pb_data/storage` ya se borró de la tarjeta (paso de limpieza hecho).
- Criterio 4: con PR #77 desplegado, la prueba S3 de PocketBase pasa en los dos buckets y un respaldo desde la API
  (`prd23-check-20261129-2115.zip`) aparece en `sobremesa-stg-bkp`.

## Pendiente
- [#78](https://github.com/zenbakiak/sobremesa/issues/78): purga del borde al borrar un archivo (requisito 4,
  criterios 7 y 8).
- [#79](https://github.com/zenbakiak/sobremesa/issues/79): Cache Rule de `/api/files/*` (requisito 4, criterio 5),
  la guía "Archivos en R2" de `docs/despliegue.md` (requisito 5) y mover a `sobremesa-stg-bkp` los respaldos que
  quedaron en `sobremesa-stg` y en `pb_data/backups/` de la tarjeta.
- Criterio 6 (ensayo de la reversa en local) no se corrió.
