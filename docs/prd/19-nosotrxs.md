# PRD-19 — Página Nosotrxs (`/nosotrxs`)

- Estado: **terminado 2026-11-28**.
- Reemplaza en PRD-05 la fila `/nuestra-historia` (Markdown en `content/`).
- Depende de: PRD-01 (layout). Comparte el patrón de visor de fotos con PRD-18 (semblanza).
- Diseño: `docs/diseno/capturas/AboutUs.png`. Assets en `docs/diseno/assets/Nosotros/`: `main.jpg` (11.2 MB),
  `Mosaicos.png` (fondo, opacidad 5 %), `caropusel1.jpg` (12 MB) y `carousel2.jpg` (9 MB). Todos se optimizan a webp en
  `public/` con un script sharp como los de `apps/sobremesa-app/scripts/`. (`Nosotros-html.zip` no se usa.)
- Rama: `feature/nosotrxs` desde `develop`. Commits sin coautoría de agentes.
- Capa: solo `apps/sobremesa-app` (`ingeniero-app`). Sin cambios de servidor ni esquema.

## Objetivo
Contar quiénes somos y por qué existe Sobremesa, con lenguaje incluyente: "Nosotros" pasa a **"Nosotrxs"** en todo el sitio.

## Ruta
- `/nosotrxs`: la página nueva (componente de servidor, sin datos de la API).
- `/nuestra-historia` → redirect **308** a `/nosotrxs` (`next.config.ts`); los enlaces internos apuntan directo a `/nosotrxs`.
- `generateMetadata` extendiendo `siteOpenGraph`/`siteTwitter`, con `main` como `og:image`; en `sitemap.ts` la ruta
  nueva en lugar de la vieja.

## Contenido (fijo: textos en `messages/es.json`, fotos en `public/`)
De arriba a abajo, según la captura:
1. Fondo de toda la página con `Mosaicos.png` a **5 %** de opacidad.
2. Encabezado centrado: "Sobremesa" (serif, pequeño) y **"Nosotrxs"** (serif itálica grande; único `h1`).
3. Párrafo de entrada con **capitular**: "Somos un proyecto que busca explorar nuevas formas de compartir las recetas
   e historias familiares a partir de herramientas digitales desde una mirada creativa."
4. Foto principal `main` (esquinas redondeadas, ancho de la columna de lectura), ampliable.
5. Segundo párrafo: "Tenemos la convicción de que las prácticas como cocinar y compartir la mesa también transmiten
   saberes y afectos, y compartimos la urgencia de resguardar este conocimiento para evitar que se olvide con el paso
   del tiempo, como una manera de cuidar las memorias familiares, antes de que las perdamos."
6. **Carrusel horizontal** de fotos: la primera completa y la siguiente **cortada** en el borde para indicar que hay
   más. Desplazamiento horizontal con scroll-snap (táctil, rueda y teclado); en escritorio, botones anterior/siguiente
   si hay más de las que caben.
   - Por ahora 2 fotos (`caropusel1`, `carousel2`). Las fotos salen de **una lista en un solo archivo**
     (`features/nosotrxs/photos.ts`: imagen + clave de `alt` en `es.json`), así que agregar una más es sumar el archivo
     y una línea, sin tocar componentes.
- Los textos usan lenguaje incluyente donde aplique.

## Visor de fotos
Clic o tap en la foto principal o en una del carrusel abre un modal (shadcn `Dialog`) con la foto grande y su `alt`;
flechas anterior/siguiente y ←/→ recorren **todas** las fotos de la página (principal + carrusel); Escape, botón y clic
fuera cierran; foco atrapado y devuelto a la foto. Si PRD-18 ya dejó un visor reutilizable, se usa ese en lugar de
crear otro.

## "Nosotros" → "Nosotrxs" en el sitio
- Barra de escritorio: el enlace "Nosotros" → **"Nosotrxs"** a `/nosotrxs`.
- Menú hamburguesa: "Nuestra historia" se reemplaza por **"Nosotrxs"** a `/nosotrxs` (una sola entrada).
- Pie: la columna "Sobre nosotros" → **"Sobre nosotrxs"**, y su enlace "Nosotros"/"Nuestra historia" → **"Nosotrxs"** a `/nosotrxs`.
- Claves de `es.json` afectadas (`nav.about`, `nav.ourStory`, `footer.aboutUs`, `comingSoon.ourStory`): se renombran o
  eliminan las que queden sin uso.

## Fuera de alcance
- Administrar textos o fotos desde `/plataforma` (contenido fijo por decisión).
- Créditos, equipo o línea de tiempo del proyecto (se agregan cuando exista el contenido).

## Criterios de aceptación
- Vitest: la página muestra el título "Nosotrxs" (un `h1`), los dos párrafos y todas las fotos de la lista con su
  `alt`; agregar una entrada a la lista la muestra en el carrusel; el visor abre en la foto pulsada, recorre todas con
  flechas/teclado y cierra con Escape devolviendo el foco; barra, menú y pie dicen "Nosotrxs" y apuntan a `/nosotrxs`,
  y ya no hay "Nuestra historia" en el menú.
- e2e: `/nosotrxs` carga a 1440 y 402 px sin desborde horizontal de la página (el carrusel sí se desplaza dentro de
  su contenedor); `/nuestra-historia` termina en `/nosotrxs`; el enlace de la barra (escritorio) y del menú (móvil)
  llevan a la página; una foto del carrusel abre el visor.
- Paridad visual con `AboutUs.png` a 1440 y 402 px. `make check` en verde.

## Decisiones tomadas con la persona
- Ruta `/nosotrxs` con redirect desde `/nuestra-historia`; una sola entrada en el menú.
- Contenido fijo en el código (`es.json` + `public/`).
- Carrusel con 2 fotos por ahora, preparado para sumar más desde una lista.
- "Nosotrxs" en barra, menú, pie (incluida la columna "Sobre nosotrxs") y página.

## Preguntas abiertas
- Ninguna.

## Notas de cierre (2026-11-28)
Diferencias aceptadas en la revisión de qa:
- El carrusel tiene botones anterior/siguiente en escritorio (no están en la captura; el PRD los pide).
- La segunda foto se corta recto en el borde de la columna (`object-cover` centrado), no como tarjeta angosta.
- "Nosotrxs" algo más grande y los mosaicos un poco más visibles que en la captura; el diseño móvil es propio.
- El visor es `components/PhotoViewer.tsx`, con la misma API que `StoryViewer` de PRD-18: se pueden unificar.
- Se corrigió `e2e/stepper.spec.ts`, que seguía esperando `/plataforma/recetas` tras el icono de escribir (cambio del quickfix #31).
