# PRD-13 — Compresión de imágenes en el navegador

- Estado: terminado 2026-11-16
- Depende de: PRD-06 (perfil), PRD-07 (formulario de recetas), PRD-11 (pegar un recuerdo)
- Diseño: no hay pantalla nueva. Se reutilizan las zonas de carga, mensajes y estados de "Preparando la foto…" que ya existen.

## Objetivo
El servidor (Orange Pi en toronja) tiene pocos recursos: ninguna imagen que se guarde debe pesar más de **2 MB**.
En vez de rechazar las fotos grandes (las de un teléfono pesan 3–8 MB), el navegador las achica con
[`browser-image-compression`](https://www.npmjs.com/package/browser-image-compression) (MIT) antes de subirlas, y solo
rechaza la que siga pesando más de 2 MB después de comprimirla.

## Estado actual (2026-11-16)

| Dónde | Componente | Comprime hoy | Límite en el navegador | Límite en el servidor |
|---|---|---|---|---|
| Receta: foto del platillo (`cover`) | `features/plataforma/editor/components/PhotoField.tsx` | sí, códec propio en `editor/compress.ts` | rechaza **antes** de comprimir si pasa de 2 MB | `recipes.cover` **10 MB** (`collections.json`) |
| Receta: manuscrito y familia (`manuscript_photo`, `family_photo`) | mismo `PhotoField` | sí | igual, 2 MB antes de comprimir | 2 MB (`6_recipe_platform.go`) |
| Recuerdos: juego de fotos o ilustraciones | `features/plataforma/pegar/components/ImageFields.tsx` | sí, el mismo `compressPhoto` | 3 MB **después** de comprimir | `media.file` **200 MB** (compartido con video, audio y PDF) |
| Foto de perfil (`avatar`) | `features/cuenta/components/AvatarField.tsx` + `features/cuenta/schemas.ts` | **no** | 5 MB, `image/*` (incluye GIF) | `users.avatar` 5 MB (default de PocketBase) |

Problemas: una foto de 4 MB del teléfono no entra en la receta aunque quedaría en 600 KB comprimida; el avatar sube
el original; el servidor acepta imágenes de 10 y 200 MB por la API aunque la web las limite.

## Decisiones (usuario, 2026-11-16)
1. **Un solo módulo** `apps/sobremesa-app/lib/images.ts` (los tres dominios lo usan; ADR-0008 no deja que `cuenta`
   importe de `plataforma`). Reemplaza a `features/plataforma/editor/compress.ts`, que se borra junto con su códec propio.
2. **Primero se comprime, después se mide.** Se rechaza solo si el resultado sigue pasando de 2 MB.
3. **Formatos**: JPG, PNG o WebP en los tres lugares. El avatar deja de aceptar GIF (la compresión le quita la animación).
4. **El servidor también limita a 2 MB** (la web oculta, el servidor niega): migración nueva y un hook para `media`.

## Alcance
- `apps/sobremesa-app`: `lib/images.ts`, `PhotoField`, `ImageFields`, `AvatarField`/`ProfileForm`, `cuenta/schemas.ts`,
  `pegar/schema.ts`, textos de `messages/es.json`, la dependencia `browser-image-compression`.
- `server/`: migración `10_image_limits.go` y hook en `media` con su prueba.
- Fuera del alcance: `apps/web` (congelada), video, audio y PDF, imágenes ya guardadas (no se recomprimen),
  importación de recetas desde PDF/DOCX del worker.

## Requisitos

### 1. `lib/images.ts`
- `prepareImage(file, options?) → Promise<File>`: comprime con `browser-image-compression`:
  - lado más largo hasta **2000 px** (`maxWidthOrHeight`), objetivo **1.8 MB** (`maxSizeMB`, margen bajo el límite),
    WebP a calidad inicial 0.8 (`fileType`, `initialQuality`); si el navegador no escribe WebP, JPEG.
  - respeta la orientación EXIF y **quita los metadatos** (incluida la ubicación GPS de la foto).
  - siempre se recodifica: ninguna imagen sube con sus metadatos.
  - el avatar pide 800 px de lado (se muestra a 80 px; nunca necesita 2000).
- `imageProblem(file)` antes de comprimir: tipo no admitido, o un original de más de **25 MB** (evita que un teléfono
  se quede sin memoria al decodificarlo).
- `IMAGE_MAX_BYTES = 2 * 1024 * 1024` es la única constante del límite; `PHOTO_MAX_BYTES`, `IMAGE_MAX_BYTES` de
  `pegar/schema.ts` y `AVATAR_MAX_BYTES` la importan o desaparecen.
- La biblioteca se carga con `import()` dinámico al elegir la primera foto: no pesa en las páginas que no suben nada.
- **Web worker sin CDN**: por defecto la biblioteca baja su worker de `cdn.jsdelivr.net`, lo que rompe la regla de
  "sin `fetch` a otros orígenes". Se sirve una copia propia (`libURL` a `/vendor/browser-image-compression.js`, copiada
  de `node_modules` en el build) (decisión 7).
- Errores al leer la imagen se lanzan con mensaje útil; el componente muestra "No pudimos leer esa imagen" (como hoy).

### 2. Formulario de recetas (`PhotoField`)
- Deja de rechazar el original de más de 2 MB: comprime, y si el resultado pasa de 2 MB muestra
  `recipeForm.photoTooBig` ("La foto sigue pesando más de 2 MB aun reducida. Prueba con otra.").
- Mientras comprime: el estado "Preparando la foto…" que ya existe, la zona deshabilitada y `aria-busy`.
- Textos de ayuda: "JPG, PNG o WebP. Las fotos grandes se reducen solas a 2 MB o menos."

### 3. Pegar un recuerdo (`ImageFields`)
- El límite pasa de 3 MB a 2 MB después de comprimir. Lo demás (hasta 5 fotos, una por una, avisos por archivo) no cambia.
- `pegarRecuerdo.help.photo_set` / `illustration_set` dicen el nuevo límite.

### 4. Foto de perfil (`AvatarField`)
- `accept` de JPG, PNG y WebP; al elegir, se comprime (800 px) antes de ponerla en el formulario, con un estado de
  "Preparando la foto…" y el campo deshabilitado mientras tanto.
- `profileSchema`: tipo JPG/PNG/WebP y tamaño ≤ 2 MB (sobre el archivo ya comprimido).
- `profile.avatarHint`: "JPG, PNG o WebP. Las fotos grandes se reducen solas."

### 5. Servidor
- Migración nueva `server/migrations/10_image_limits.go` (no se edita ninguna aplicada):
  `recipes.cover` y `users.avatar` a `MaxSize: 2 << 20`; `users.avatar` con `MimeTypes` JPG/PNG/WebP.
  Los archivos ya guardados no se tocan (PocketBase solo valida al subir).
- Hook en `server/` (create y update de `media`): un archivo `image/*` de más de 2 MB responde 400 con un error en el
  campo `file`. Video, audio y PDF siguen con su límite actual.
- Prueba de API en `server/*_test.go` con `newEnv(t)`.

5. `apps/web` fue la prueba de concepto y ya no se usará: el límite de 2 MB en el servidor no la tiene en cuenta.
6. El avatar deja de aceptar GIF y se reduce a 2 MB o menos, como las demás fotos.
7. El worker de la biblioteca se sirve desde `public/vendor/` (copia de `node_modules`), nunca desde un CDN.
8. HEIC: el mensaje de tipo no admitido basta por ahora.
9. Siempre se quitan los metadatos (EXIF, incluida la ubicación GPS): `prepareImage` devuelve siempre el archivo
   recodificado, nunca el original, aunque el resultado pese más que un original chico.

## Criterios de aceptación
1. Vitest de `lib/images.ts` (con la biblioteca simulada): un archivo que no es JPG/PNG/WebP o un original de más de
   25 MB tiene problema; uno de 6 MB no; la llamada pide 2000 px, 1.8 MB y WebP (800 px para el avatar); un original
   chico también vuelve recodificado, sin metadatos; el nombre termina en `.webp` o `.jpg` según el tipo.
2. Vitest de `PhotoField`, `ImageFields` y el formulario de perfil: una foto de 5 MB que comprime a 900 KB entra al
   formulario; una que sigue en 2.5 MB muestra el aviso y no entra; mientras comprime, el campo está deshabilitado.
3. `profileSchema` rechaza un GIF y un archivo de 2 MB + 1 byte; acepta un WebP de 2 MB.
4. `go test ./...`: subir por la API un `cover`, un `avatar` o un `media` de imagen de 2 MB + 1 byte responde 400; uno de
   2 MB entra; un video de 20 MB en `media` sigue entrando.
5. Playwright: en el formulario de recetas, el perfil y pegar un recuerdo, elegir un JPEG de prueba de más de 2 MB
   (`e2e/fixtures/`) termina con una vista previa, y la petición de subida lleva un archivo de ≤ 2 MB.
6. Ninguna petición a `cdn.jsdelivr.net` ni a otro origen al comprimir (revisado en Playwright con `page.on("request")`).
7. `editor/compress.ts` y su prueba ya no existen; `grep -r "3 MB\|5 MB" messages/es.json` no trae textos de imágenes.
8. `make check` pasa.
