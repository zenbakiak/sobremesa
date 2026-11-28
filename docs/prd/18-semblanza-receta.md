# PRD-18 — Semblanza y "Agregar recuerdo" en el detalle de receta

- Estado: **terminado 2026-11-28**.
- Depende de: PRD-07 (campos `sharer_story`, `family_photo`, `manuscript_photo`), PRD-10 (detalle v3),
  PRD-11 (pegar un recuerdo, álbum, `media`), PRD-13 (compresión), PRD-15 (formulario v2).
- Diseño: `docs/diseno/capturas/RecipeDetailV4.png`. Assets: `docs/diseno/assets/recipe-show/mosaico-semblanza.png`
  (fondo de la semblanza, opacidad 10 %) y `docs/diseno/assets/recipe-show/mosaicos-recuerdo.png` (fondo de
  "Agregar recuerdo", opacidad 5 %).
- Rama: `feature/semblanza-receta` desde `develop`. Commits sin coautoría de agentes.
- Capas: servidor (`ingeniero-api`: migración, reglas, hooks) → `apps/sobremesa-app` (`ingeniero-app`).

## Objetivo
Contar, junto a la receta, la historia de quien la compartió (texto y fotos) y separar la invitación a dejar un
recuerdo en su propia sección.

## Orden de la página (de arriba a abajo, según la captura)
1. Cabecera de la receta (sin cambios).
2. **Semblanza** (nueva).
3. Ingredientes y preparación (sin cambios).
4. Galería del platillo (`gallery`, sin cambios).
5. **"¿Esta receta te evocó algún recuerdo?"** (nueva) — reemplaza a la lista de recuerdos.
6. Variantes y recetas relacionadas (sin cambios).

## Semblanza
- Fondo `mosaico-semblanza.png` optimizado a webp para `public/`, repetido, a **10 %** de opacidad sobre el fondo
  de la página, a todo lo ancho.
- **Texto**: `recipes.sharer_story` en texto plano (saltos de línea respetados), centrado en una columna de lectura,
  con **capitular** en la primera letra (como la "C" de la captura).
- **Fotos** (máximo **3 visibles**), en este orden: `family_photo`, `manuscript_photo` y la primera foto adicional
  (`media` de la receta por `sort`). Fila como la captura: tamaños y alturas alternados, sin recortar el sentido de la
  foto (`object-cover` dentro de marcos de proporciones distintas); en móvil, fila desplazable.
- **Visor**: clic o tap en una foto abre un modal (shadcn `Dialog`) con la foto grande, su texto alternativo y
  flechas anterior/siguiente que recorren **todas** las fotos de la semblanza (hasta 5: las 3 visibles y las
  adicionales restantes). Cierra con Escape, botón y clic fuera; teclado ←/→; foco atrapado y devuelto a la miniatura.
- `alt`: "Foto de la familia que compartió <receta>", "Manuscrito original de <receta>", y para adicionales su
  `description` o, si falta, "Foto <n> de la historia de <receta>" (textos en `es.json`).
- Sin `sharer_story` y sin fotos → la sección no se muestra. Solo fotos o solo texto → se muestra lo que haya.

## "¿Esta receta te evocó algún recuerdo?"
- Sección a todo lo ancho con fondo `mosaicos-recuerdo.png` a **5 %**, pregunta en serif centrada y botón pill
  **"Agregar recuerdo +"** que lleva al flujo actual de pegar un recuerdo
  (`/plataforma/recetas/[id]/memorias/new`; sin sesión, a `/entrar` con regreso).
- El botón "Pegar un recuerdo" sale de donde está hoy (cabecera del álbum en la página de la receta).
- **La lista de recuerdos (`RecipeMemories`) deja de mostrarse en la receta.** Los recuerdos se siguen viendo en el
  álbum de la receta (`/recetas/[slug]/memorias`) y en `/memorias`. La sección incluye además el enlace
  **"Ver los recuerdos de esta receta"**, que abre el álbum de recuerdos de esa receta (`/recetas/[slug]/memorias`);
  solo aparece cuando la receta tiene al menos un recuerdo publicado.

## Servidor: fotos adicionales en `media`
Migración nueva:
- `media.recipe`: relation → `recipes`, opcional, maxSelect 1, cascadeDelete.
- `media.note` pasa a **opcional**. Hook: cada registro pertenece a **un recuerdo o a una receta, nunca a ambos ni a
  ninguno** (400 si no).
- Para `recipe`: solo imágenes (jpg/png/webp), ≤ 2 MB (como `recipes.cover`); **máximo 3** por receta (400 al cuarto).
- Reglas (manteniendo las actuales para `note`):
  - list/view: si es de receta, visible cuando `recipe.status = "published"` o para su autor, editores y admins.
  - create: autor de la receta (`@request.body.recipe.author = @request.auth.id`), solo si la receta es `draft`
    (igual que el resto de la edición de recetas: solo borradores se editan).
  - update/delete: autor de la receta (mientras sea borrador), editores y admins.
  - `recipe` no se puede cambiar en update.
- Corazones y vistas: el `target` `media/<id>` ya existe; las fotos de semblanza cuentan como contenido de la receta.
- `docs/api.md` y el tipo `Media` de `packages/shared` se actualizan.

## Formulario de receta (Paso 3, "¡Muestra tus dotes artísticos!")
- Debajo de "foto de la persona o familia" se agrega **"Más fotos de la historia (hasta 3)"**: zona para soltar o
  elegir archivos, miniaturas con quitar y reordenar, y un campo opcional de descripción por foto (será su `alt`).
- Cada imagen pasa por `prepareImage`/`imageProblem` de `lib/images.ts` (PRD-13) antes de subirse.
- Se guardan como registros `media` con `recipe = <id>` al autoguardar; solo en borradores (como el resto del formulario).
- Lo que ya hay en el formulario no cambia.

## Fuera de alcance
- Comentarios o corazones visibles en el visor de la semblanza (se agrega después si se pide).
- Cambiar la galería del platillo.
- Video o audio en la semblanza (solo imágenes).

## Criterios de aceptación
- Go: `media` de receta: solo el autor de una receta en borrador crea (máx. 3, 4.º → 400); no se crea con `note` y
  `recipe` a la vez ni sin ninguno; solo imágenes ≤ 2 MB; anónimo ve las de recetas publicadas y no las de borradores;
  editor/admin editan y borran; `recipe` no cambia en update; las reglas de `media` de recuerdos siguen igual
  (pruebas existentes en verde).
- Vitest: la semblanza muestra texto con capitular y hasta 3 fotos en el orden familia → manuscrito → adicional; se
  oculta sin datos; el visor abre en la foto pulsada, recorre todas con flechas y teclado, y cierra con Escape devolviendo
  el foco; la sección de recuerdo enlaza al flujo de pegar (o a entrar sin sesión) y ya no aparece la lista de recuerdos;
  el formulario sube las fotos adicionales comprimidas con `prepareImage` y limita a 3; el enlace al álbum aparece solo
  con recuerdos publicados y apunta a `/recetas/[slug]/memorias`.
- e2e: una receta sembrada con historia y 5 fotos muestra 3 y el visor recorre 5; "Agregar recuerdo" lleva al flujo de
  pegar; en el formulario, agregar 3 fotos adicionales a un borrador las muestra después en la receta publicada.
- Paridad visual con `RecipeDetailV4.png` a 1440 y 402 px. `make check` en verde.

## Decisiones tomadas con la persona
- Fotos adicionales en `media` con relación opcional a receta (`note` opcional; uno u otro).
- La galería del platillo se queda como está.
- Se ven máximo 3 fotos (familia, manuscrito, primera adicional); el visor recorre todas.
- La lista de recuerdos deja de mostrarse en la receta; queda la sección "Agregar recuerdo".

- "Ver los recuerdos de esta receta" abre el álbum de la receta; visible solo si hay recuerdos publicados.

## Preguntas abiertas
- Ninguna.

## Notas de cierre (2026-11-28)
Diferencias aceptadas en la revisión de qa:
- Si falta la foto de familia (o el manuscrito), el hueco lo ocupa la siguiente foto en orden; siguen siendo máximo 3 visibles.
- "Agregar recuerdo" con texto oscuro sobre el ocre, por contraste.
- Los mosaicos se mezclan de antemano al 10 % y 5 % (`scripts/semblanza.ts`); el tono queda un poco más amarillo que la captura.
- La carga de "Más fotos de la historia" reutiliza el `DropZone` de pegar un recuerdo.
- Se quitó el botón provisional "Pegar un recuerdo" del final de la preparación (PRD-11); el del álbum sigue.
