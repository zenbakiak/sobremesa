# PRD-15 — Formulario de receta v2 (crear y editar)

- Estado: **terminado 2026-11-28**.
- Depende de: PRD-07 (comportamiento del formulario), PRD-13 (compresión de imágenes).
- Diseño: `docs/diseno/capturas/CrearReceta.png` (y `CrearReceta.pdf`). Assets: `docs/diseno/assets/RecipeForm/mosaicos.png`
  (fondo de la cabecera) y `docs/diseno/assets/RecipeForm/Vector.png` (ilustración de utensilios).
- Rama: `feature/recipe-form-redesign` desde `develop`. Commits sin coautoría de agentes.
- Capa: solo `apps/sobremesa-app` (`ingeniero-app`). Sin cambios de esquema, reglas ni hooks.

## Objetivo
Llevar el formulario de crear/editar receta al nuevo diseño, mejor organizado y más legible, **sin cambiar su
comportamiento**: todo lo que PRD-07 §3 define (validación, autoguardado, estados, tiempo real) sigue igual.

## Rutas
| Ruta | Cambio |
|---|---|
| `/plataforma/recetas/new` | Cabecera ilustrada "Nueva Receta" + formulario v2 |
| `/plataforma/recetas/[id]/editar` | Misma cabecera con "Editar Receta" (el título de la receta debajo, si existe) + formulario v2 |

## Diseño

### Cabecera (a todo lo ancho, bajo la cenefa)
- Fondo `mosaicos.png` de RecipeForm (crema, tenue), optimizado a webp para `public/` (el original pesa 3.3 MB).
- Título centrado en `font-titulo`, color café claro, con capitulares grandes ("**N**ueva **R**eceta" / "**E**ditar **R**eceta").
- Ilustración `Vector.png` (utensilios en línea) apoyada en el borde inferior, centrada; decorativa (`alt=""`).
- Reemplaza el `h1` de `AccountPage` en estas dos rutas (sigue habiendo un único `h1`, el del título).

### Recomendaciones
- Tarjeta salmón (token existente más cercano), esquinas redondeadas, ícono de gorro de chef junto al título
  "Para crear una receta exitosa te recomendamos:" y viñetas con ícono de cuchara. Mismos textos que hoy
  (`RecipeTips`, `messages/es.json`).

### Pasos (acordeón vertical)
- Los tres pasos se listan siempre: número en cuadro pequeño azul (token `secondary` o el más cercano), título serif
  grande y descripción. Solo el paso activo muestra sus campos; los demás muestran solo encabezado.
- Sin tarjeta/borde alrededor de los campos (hoy `rounded-xl border bg-card`): los campos van sobre el fondo de la página.
- Botones "Anterior ←" y "Siguiente →" en pill, alineados a la derecha al final del paso; "Anterior" en tono claro,
  "Siguiente" en tono salmón/ocre. En el paso 3, "Enviar a revisión" ocupa el lugar de "Siguiente".
- Las reglas de navegación no cambian: volver a un paso anterior siempre; avanzar exige que el actual sea válido.

### Estilo de campo (todos los pasos)
- Etiqueta como **pregunta en serif** (`font-titulo`, ~24 px, café).
- Cajas de texto amplias, borde fino redondeado, placeholder "Ingresa texto aquí".
- Ayuda / error / contador en texto pequeño debajo ("Este campo es obligatorio.", "0 de 600 caracteres",
  "Elige el estado de donde proviene la receta.", "Todavía no hay municipios para este estado.").
- Selects en pill con chevron ("Elige un estado", "Sin municipio").
- Porciones: botones cuadrados − / + con el número en medio.

### Paso 1 — "Comencemos con información sobre tu platillo" (todos los campos a la vista)
En este orden, sin el desplegable "Más opciones":
1. ¿Cuál es el nombre de la receta? (`title`)
2. ¿Cuántas porciones se pueden servir? (`servings`)
3. ¿De qué región proviene? (estado, `terms`)
4. ¿Pertenece a algún municipio? (`terms`)
5. Resumen (`summary`, contador "N de 600 caracteres")
6. ¿Su preparación se realiza en alguna fecha u ocasión especial? (`occasion`)
7. Tiempo de preparación y de cocción (min) (`prep_minutes`, `cook_minutes`)
8. Tipo de platillo (`dish_type`)

Los campos 6–8 no aparecen en la captura; usan el mismo estilo de pregunta.

### Pasos 2 y 3
La captura no los muestra abiertos: se aplica el mismo lenguaje visual a sus campos actuales (PRD-07 §3).
Si después se exportan esas pantallas, se ajusta la paridad en un PRD/issue aparte.

## Comportamiento que se conserva (no negociable)
- **Markdown con vista previa**: `ingredients_text` e `instructions` siguen con botón "Título" (`####`) y el
  conmutador "Vista previa", que oculta (no desmonta) el textarea; el render es el de `components/Markdown.tsx`.
  `ingredients_text` sigue generando `ingredient_lines` con el parser.
- **Carga de imágenes** (`cover`, `manuscript_photo`, `family_photo`): zona para soltar o elegir archivo,
  vista previa, reemplazar/quitar, jpg/png/webp.
- **Compresión** de PRD-13: `prepareImage` / `imageProblem` de `lib/images.ts` antes de subir (lado mayor ≤ 2000 px,
  ≤ 2 MB; originales de hasta 25 MB). Ningún archivo sube sin pasar por ahí.
- Validación por paso (`react-hook-form` + `zod`, mismos límites que el servidor), revalidación al escribir un campo con error.
- Autoguardado (~1 s, toast "Cambios guardados"), creación del borrador con el primer título válido y `router.replace` a `/editar`.
- `wizard_step` se guarda y se reanuda; "Enviar a revisión" valida todo y salta al primer paso con error.
- Solo borradores se editan; avisos de estado (`StatusNotice`) y de cambios remotos (`StaleNotice`) sin sobrescribir lo escrito.
- Accesibilidad: un `h1`, `fieldset`/`legend`, foco al primer error, controles operables con teclado, `aria-current="step"`.

## Fuera de alcance
- Cambios de esquema, reglas o hooks del servidor.
- El formulario de memorias y el de la portada (PRD-14), aunque compartan `MarkdownField`/`PhotoField`:
  los cambios de estilo de esos componentes no deben romperlos (sus pruebas siguen en verde).

## Criterios de aceptación
- Las pruebas existentes del editor (`RecipeForm.test.tsx`, `MarkdownField.test.tsx`, `PhotoField.test.tsx`,
  `useAutosave.test.tsx`, `schemas/values/ingredients.test.ts`) siguen en verde sin relajar aserciones.
- Vitest: el Paso 1 muestra los 8 campos sin "Más opciones" y en ese orden; la cabecera dice "Nueva Receta" sin
  receta y "Editar Receta" con receta.
- Vitest: al elegir una foto se llama a `prepareImage` (compresión) antes de guardar, en los tres campos de imagen.
- e2e: crear una receta completa (pasos 1→3, con foto) y enviarla a revisión; editar un borrador reanuda en su
  `wizard_step`; la vista previa de ingredientes muestra los títulos `####`.
- Paridad visual con `CrearReceta.png` a 1440 y 402 px (cabecera, recomendaciones y Paso 1).
- `make check` en verde.

## Preguntas abiertas
- Ninguna. Decisiones tomadas con la persona: campos extra del Paso 1 a la vista; Pasos 2–3 con el mismo lenguaje
  visual; cabecera también al editar ("Editar Receta"); rama nueva después de terminar PRD-14.

## Notas de cierre (2026-11-28)
Diferencias con la captura aceptadas en la revisión de qa:
- Títulos con `font-serif` (Playfair Display, el de la captura) en vez de `font-titulo`.
- Color del título de la cabecera y texto de "Siguiente" oscurecidos para cumplir contraste (≥ 3:1 y ≥ 4.5:1).
- Fondo de la página con el crema del sitio, no el #f5f0e9 de la captura.
- El nombre de la receta es un input de una línea (Enter avanza de paso), no una caja alta.
- Las ayudas bajo los campos se ven como errores tras "Siguiente".
- El número de paso (crema sobre azul, 2.46:1) queda como en la captura; es `aria-hidden` y el orden lo da el `ol`.
