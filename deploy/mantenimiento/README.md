# Página de mantenimiento (estática, Cloudflare R2)

`index.html` + 3 imágenes, sin build. Se muestra cuando el sitio está desplegándose o caído.
Usa los mismos tokens que `apps/sobremesa-app/app/globals.css` (si cambia la paleta, cópiala aquí) y las imágenes
de `apps/sobremesa-app/public/` (`faq-mesa.webp`, `sobremesa-logo.png`, `cenefa.webp`). Se recarga sola cada 2 minutos.
Las imágenes se piden bajo `/_mantenimiento/`, que sirve el Worker; abierta como archivo local se ve sin imágenes.

## Cómo funciona

`worker.js` va en la ruta de la web (`<dominio-de-la-web>/*`) y pasa todo al origen. Si una navegación
(`Accept: text/html`) recibe 502/503/504, un 52x de Cloudflare o un error de red, responde con `index.html` del bucket
y código 503 (`Retry-After: 120`). La API, `fetch` del cliente y los recursos reciben la respuesta del origen tal cual.
No va en la zona de la API.

Cada petición a la web pasa por el Worker: el plan Free de Workers cubre 100 000 al día; si la web las rebasa, hace
falta Workers Paid o quitar el Worker fuera de los despliegues.

## Instalarla

1. Bucket: `npx wrangler r2 bucket create sobremesa-mantenimiento` (privado; no necesita dominio público).
2. Archivos, con el remote `r2` de rclone (ver `docs/prd/23-archivos-en-r2.md`; el token necesita escritura en este bucket):

   ```sh
   rclone sync deploy/mantenimiento r2:sobremesa-mantenimiento --include "{index.html,*.webp,*.png}" \
     --header-upload "Cache-Control: no-cache"
   ```

3. Worker: `cd deploy/mantenimiento && npx wrangler deploy`, y en el dashboard agrega la ruta
   `<dominio-de-la-web>/*` (Workers → sobremesa-mantenimiento → Settings → Domains & Routes).

Pruebas: `node --test deploy/mantenimiento/worker.test.js`.

## Verificar

Con el origen detenido (o el contenedor de la web apagado en un despliegue), `curl -sI https://<dominio-de-la-web>/recetas
-H "Accept: text/html"` da `503` con `retry-after: 120`, y la página carga sus tres imágenes. Con el origen arriba, la
respuesta es la de siempre.
