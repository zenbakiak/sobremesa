# Despliegue

## Opción A — Docker Compose (recomendada)

```bash
git clone <repo> sobremesa && cd sobremesa
cp .env.example .env        # PUBLIC_SITE_URL y PUBLIC_PB_URL (dominios reales), almacenamiento, LLM, PB_SUPERUSER_*
docker compose up -d --build
docker compose exec server sobremesa superuser upsert "$PB_SUPERUSER_EMAIL" "$PB_SUPERUSER_PASSWORD" --dir=/pb_data  # worker
docker compose exec server sobremesa superuser upsert tu@correo.mx 'contraseña-larga' --dir=/pb_data                # dashboard
docker compose exec server sobremesa admin upsert tu@correo.mx 'contraseña-larga' --dir=/pb_data                    # web (role admin)
docker compose restart worker
```

- `server` → `:8090` (API y dashboard `/_/`), `web` → `:3000`, `app` (nueva web, `apps/sobremesa-app`) → `:3002`.
  El `worker` no expone puertos al host. `web` y `app` corren en paralelo contra la misma API para compararlas (ADR-0008);
  `PUBLIC_APP_URL` es el dominio de la nueva y su enlace "Escribir receta" lleva a `PUBLIC_SITE_URL` (la web anterior).
- Solo la nueva web: `docker compose up -d --build app` (no reconstruye ni reinicia los demás servicios).
- Pon un proxy con TLS al frente. Ejemplo de `Caddyfile`:

```caddyfile
sobremesa.mx {
    reverse_proxy 127.0.0.1:3000
}
api.sobremesa.mx {
    reverse_proxy 127.0.0.1:8090
}
nueva.sobremesa.mx {
    reverse_proxy 127.0.0.1:3002
}
```

- `PUBLIC_PB_URL` se integra en el build de las dos webs (en `app` también define el host permitido de imágenes): si lo cambias,
  reconstruye (`docker compose up -d --build web app`).

## Opción B — Solo el binario (autohospedaje mínimo)

```bash
cd server && CGO_ENABLED=0 go build -o sobremesa .     # o descarga el binario de un release
./sobremesa superuser upsert admin@mi-cocina.mx 'una-contraseña-larga'
./sobremesa serve --http=0.0.0.0:8090
```

Tienes la API, el dashboard y la búsqueda de texto completo. Sin el worker no hay búsqueda semántica ni importaciones.

## Verificar las vistas previas al compartir

Con el sitio en su dominio real, pega la URL de una receta en:
- <https://developers.facebook.com/tools/debug/> (Facebook y WhatsApp usan los mismos tags; "Scrape Again" refresca la caché)
- <https://cards-dev.twitter.com/validator> o una publicación de prueba en X
- <https://search.google.com/test/rich-results> para el JSON-LD `Recipe`

WhatsApp guarda la vista previa de cada URL por días. Si cambiaste la foto o el título, pruébalo con otra URL
(por ejemplo, agregando `?v=2`).

## Después de instalar (dashboard → Settings)

1. **Application**: nombre y URL pública.
2. **Mail settings**: SMTP (verificación de correo y recuperación de contraseña). Recomendado con registro abierto.
3. **Auth providers** (colección `users` → Options → OAuth2): Google y Apple si se desean.
4. **Rate limits**: actívalos (por ejemplo, `/api/collections/users/records` y `*:create`).
5. **Backups**: programa un respaldo diario; con `STORAGE_S3_*` se sube al bucket.
6. Recuerda: el superusuario entra al dashboard (`/_/`); para entrar a la web como admin usa la cuenta de `sobremesa admin upsert`.

## Actualizar

```bash
git pull && docker compose up -d --build
```

Las migraciones corren solas al arrancar. Antes de subir de versión PocketBase en `server/go.mod`, lee su
CHANGELOG (hay cambios incompatibles entre versiones menores) y corre `make check` y el checklist de QA.
