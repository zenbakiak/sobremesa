# PRD-07 — Plataforma del autor: mis recetas, mis memorias y moderación

- Depende de: PRD-03 (detalle de receta), PRD-04 (memorias, para la vista pública), PRD-06 (sesión y menú de cuenta)
- Fuente: `Flujo de creación de recetas en sobremesa.md` (producto, 2026-11) y decisiones del 2026-11-07 (abajo)
- Diseño: menú con sesión `docs/diseno/capturas/HamburgerMenuSesión.png` (hoja lateral);
  stepper `docs/diseno/capturas/shadcn-studio-steper-12.png` (shadcn/studio "Stepper 12", vertical), con los tokens de la app
- Cambia PRD-00 ("Fuera de alcance"): el editor de recetas y la revisión editorial pasan a `sobremesa-app`.
  Pide un ADR que lo registre (complementa ADR-0008: `apps/web` sigue congelada, sin borrar sus pantallas).

## Objetivo
Que una persona con sesión escriba, guarde y mande a revisión sus recetas y memorias con una guía de calidad, y que
editores y admins moderen todo lo pendiente desde un solo lugar.

## Decisiones (2026-11-07)
1. Lo de "quién compartió la receta", su historia, la memoria y las dos fotos opcionales son **campos nuevos de `recipes`**.
2. Ingredientes y pasos se escriben en un `textarea` con títulos `####` (sin editor WYSIWYG). Los ingredientes se
   convierten a `ingredient_lines` con el **parser determinista** existente (nada de LLM).
3. La taxonomía `region` queda con los **32 estados**; se limpian los términos que no son estados. Municipios: después,
   como términos hijos (`parent`) de su estado.
4. Resumen, tiempos y tipo de platillo: opcionales, ocultos en un desplegable "Más opciones…".
5. Editar una receta publicada = **despublicarla** (vuelve a borrador y sale del sitio hasta que se apruebe otra vez).
6. Pantalla de **moderación** para editores y admins: recetas y memorias en revisión.
7. El slug se asigna una vez y **queda fijo** aunque cambien título o región.
8. Mis recetas: filtro por estado; los borradores se pueden **archivar** (no borrar).
9. Recomendaciones: **aviso fijo** (`Alert`) arriba del stepper, no un diálogo modal.
10. Guardado automático: la receta se crea al escribir el título; cada cambio se guarda tras ~1 s sin escribir y se
    confirma con un toast. Fotos comprimidas en el navegador. Paso actual en `wizard_step`. Escribe quien tenga rol
    `author` o superior.

## Rutas
| Ruta | Quién | Qué |
|---|---|---|
| `/plataforma/recetas` | autor+ | Mis recetas: listado, búsqueda, filtro por estado, botón "Agregar receta" |
| `/plataforma/recetas/new` | autor+ | Stepper vacío (no crea registro hasta que hay título) |
| `/plataforma/recetas/[id]/editar` | autor de la receta | Mismo stepper, prellenado desde el servidor |
| `/plataforma/memorias` | autor+ | Mis memorias: listado, búsqueda, filtro por estado, "Agregar memoria" |
| `/plataforma/memorias/new`, `/plataforma/memorias/[id]/editar` | autor+ / autor de la memoria | Formulario de memoria |
| `/plataforma/moderacion` | editor, admin | Cola de recetas y memorias `in_review` |
| `/plataforma/moderacion/recetas/[id]`, `/plataforma/moderacion/memorias/[id]` | editor, admin | Vista previa + aprobar / devolver con nota |

`/cuenta/perfil` y `/cuenta/configuracion` se quedan donde están (PRD-06).

## Requisitos

### 1. Namespace `/plataforma` y navegación
- Grupo de rutas `/plataforma/**` con layout cliente que, sin sesión, redirige a `/entrar?next=<ruta>` y después de
  entrar regresa a `next`. `robots: { index: false }`. Un `reader` ve un aviso de que no puede publicar (sin formularios).
  Las rutas de moderación muestran "No autorizado" a quien no sea editor o admin (el servidor ya niega los datos).
- Menú de cuenta (hoja lateral, igual que hoy): "¡Bienvenido de vuelta!", nombre, **Mis Recetas**, **Mis Memorias**,
  Mi Perfil, Configuración, Cerrar Sesión. Editores y admins ven además **Moderación**. Enlaces en `lib/site-config.ts`.
- El ícono de libro de la cabecera (`aria-label="Escribir receta"`, `nav.write`) lleva a `/plataforma/recetas`
  (sin sesión, el layout manda a entrar).
- `/cuenta/perfil`: se quitan las secciones "Mis recetas publicadas" y "Mis memorias publicadas".

### 2. Mis recetas (`/plataforma/recetas`)
- Recetas con `author = <yo>`, 25 por página (`Pagination`), orden `-updated`.
- Buscador por título (filtro `title ~ q`, con debounce) y filtro por estado: Todas, Borrador, En revisión, Publicada,
  Archivada. Búsqueda, estado y página viven en la URL (`?q=&estado=&pagina=`).
- Cada fila: portada miniatura, título, estado (`Badge`), fecha de actualización y acciones:
  - Borrador: Editar, Archivar.
  - En revisión: Ver, Retirar de revisión (→ borrador).
  - Publicada: Ver en el sitio, Despublicar para editar (→ borrador, con confirmación que avisa que sale del sitio).
  - Archivada: Restaurar (→ borrador).
- Si el editor devolvió la receta, la fila muestra su `review_note` ("Observaciones del editor").
- Vacío: mensaje y botón "Agregar receta". Tiempo real con `useLive()` sobre `recipes`.

### 3. Formulario de receta (stepper)
- **Aviso fijo** (`Alert`) arriba del stepper con el texto de "Para crear una receta exitosa te recomendamos…" de la
  fuente (ortografía, estado y municipio, memoria, quién la transmitió sin datos personales, cantidades y unidades;
  "1 gramo de sal (o al gusto)"). Textos en `messages/es.json`.
- **Stepper** vertical estilo shadcn/studio Stepper 12: número en cuadro redondeado, título y descripción por paso,
  contenido del paso activo debajo, botones "Anterior" / "Siguiente" y, en el último, "Enviar a revisión".
  Colores y tipografía de los tokens de `globals.css`, no los grises de la referencia. Se puede volver a un paso
  anterior; avanzar exige que el paso actual sea válido.
- Validación con `react-hook-form` + `zod` por paso; errores bajo cada campo; los mismos límites que el servidor.

**Paso 1 — "Comencemos con información sobre tu platillo"**
Descripción: "Seleccionar la región y el municipio nos ayuda a tener un acervo más detallado sobre el origen de nuestras tradiciones culinarias."

| Campo | Tipo | Regla | Guarda en |
|---|---|---|---|
| ¿Cuál es el nombre de la receta? | texto | obligatorio, ≤ 140 | `title` |
| ¿Cuántas porciones se pueden servir? | entero con botones − / + | obligatorio, ≥ 1, default 1 | `servings` |
| ¿De qué región proviene? | select de términos de `region` (estados) | obligatorio | `terms` |
| ¿Pertenece a algún municipio? | select de términos hijos del estado elegido | opcional; deshabilitado si el estado no tiene hijos | `terms` |
| ¿Su preparación se realiza en alguna fecha u ocasión especial? | multiselect de `occasion` | opcional | `terms` |
| **Más opciones…** (desplegable cerrado por default) | resumen (≤ 600), tiempo de preparación y de cocción (min), tipo de platillo (`dish_type`, multiselect) | opcionales | `summary`, `prep_minutes`, `cook_minutes`, `terms` |

**Paso 2 — "Cómo preparar tu platillo"**
Descripción: "Sé lo más detallado posible en los pasos e ingredientes, no olvides las cantidades y unidades."

| Campo | Tipo | Regla | Guarda en |
|---|---|---|---|
| ¿Cuáles son sus ingredientes? | `textarea` con botón "Título" (`####`) y vista previa | obligatorio; ayuda: "Un ingrediente por línea, primero cantidad y unidad: 2 cucharadas de azúcar. Usa títulos para separar grupos: Marinado, Salsa." | `ingredients_text` + `ingredient_lines` (la web las genera con el parser; grupos = títulos) |
| ¿Cuáles son los pasos de preparación? | `textarea` con botón "Título" y vista previa | obligatorio; ayuda: "Escribe los pasos en párrafos; usa títulos para separarlos: Paso 1: Marinar la carne." | `instructions` (Markdown) |
| Sube una foto del platillo terminado | zona para soltar archivo | obligatorio; jpg/png/webp; ≤ 2 MB el original | `cover` |

**Paso 3 — "¡Muestra tus dotes artísticos!"**
Descripción: "Cuéntanos qué te evoca, ¿qué o quién te inspira a compartir tu receta?"

| Campo | Tipo | Regla | Guarda en |
|---|---|---|---|
| ¿Qué ser querido te compartió esta receta? | texto | ≤ 80; obligatorio salvo que "Es de mi autoría" esté marcado | `shared_by` |
| Es de mi autoría | casilla al lado | marcada: deshabilita y vacía el campo anterior | `own_recipe` |
| Platícanos algo sobre quien te comparte la receta | textarea | obligatorio, 100–1000 | `sharer_story` |
| ¿Qué memorias te evoca esta receta? | textarea | obligatorio, 100–1000 | `memory` |
| ¿Tienes alguna foto del manuscrito original, libreta o recorte? | zona para soltar archivo | opcional, ≤ 2 MB | `manuscript_photo` |
| Sube una foto de la persona o familia que te compartió esta receta | zona para soltar archivo | opcional, ≤ 2 MB | `family_photo` |

Los textareas con mínimo/máximo muestran un contador de caracteres.

**Guardado y estado**
- La receta no existe hasta que hay un título válido; entonces se crea como `draft` con `author = <yo>` y la URL pasa a
  `/plataforma/recetas/[id]/editar` (`router.replace`, sin recargar).
- Cada cambio válido de un campo se guarda tras ~1 s sin escribir (un `update` con solo los campos cambiados) y muestra
  un toast "Cambios guardados" (shadcn `sonner`, uno a la vez). Si falla, toast de error con el mensaje del servidor
  y el campo queda marcado sin guardar; no se pierde lo escrito.
- `wizard_step` (1–3) se guarda al cambiar de paso; al abrir `/editar` se continúa en ese paso.
- Las imágenes se comprimen en el navegador antes de subirlas (lado mayor ≤ 2000 px, webp o jpeg ~0.8). El límite de
  2 MB aplica al archivo que elige la persona; el servidor también limita el tamaño del campo.
- "Enviar a revisión" en el paso 3: valida los tres pasos (si falta algo, salta al primer paso con error) y cambia el
  estado a `in_review`. Tras enviarla, el formulario queda en solo lectura con un aviso "En revisión".
- Solo los borradores se editan. Abrir `/editar` de una receta publicada o en revisión la muestra en solo lectura con
  la acción correspondiente (Despublicar para editar / Retirar de revisión).
- Tiempo real: si la receta cambia en el servidor por otra persona (p. ej. un editor), se avisa y se ofrece recargar;
  nunca se sobrescribe lo que la persona está escribiendo.

### 4. Servidor (recetas)
- Migración nueva en `recipes`: `ingredients_text` (text, ≤ 20000), `shared_by` (text, ≤ 80), `own_recipe` (bool),
  `sharer_story` (text, ≤ 1000), `memory` (text, ≤ 1000), `manuscript_photo` y `family_photo` (file, 1, imagen,
  ≤ 2 MB, con thumbs), `wizard_step` (number, entero 0–3). `cover`: tope de 2 MB para lo que suba la plataforma
  (o validación en el hook si se conserva 10 MB para el importador).
- Ingredientes: el parser determinista vive solo en TS (`packages/shared/src/parse.ts`, `parseIngredientLine`). La web
  lo usa al guardar: manda `ingredients_text` y las `ingredient_lines` que salen de él (`#### Título` = grupo); el hook
  existente del servidor enlaza ingredientes y calcula nutrición como hoy. No se porta el parser a Go.
- **Slug**: se asigna una sola vez, al enviar a revisión por primera vez (o al publicar si llega por otra vía):
  `slugify(título + estado + municipio)` + sufijo aleatorio si ya existe. Después **no cambia** aunque cambien título o
  región. Los borradores de la plataforma no reciben slug antes (el comportamiento actual del importador no cambia).
- **Transiciones del autor** (`authorTransitions` en `server/recipes.go`): se agregan `draft → archived` y
  `published → draft`; se conservan `draft → in_review`, `in_review → draft`, `archived → draft`.
- **Solo borradores se editan**: un autor (no editor/admin) que mande cambios de contenido a una receta que no está en
  `draft` recibe 403; solo puede cambiar el estado por las transiciones permitidas.
- **Envío a revisión**: `draft → in_review` exige en el servidor: título, porciones ≥ 1, un término de `region`,
  `ingredients_text` e `instructions` no vacíos, `cover`, `shared_by` u `own_recipe`, `sharer_story` y `memory` de
  100–1000. Si falta algo → 400 con los campos faltantes.
- `review_note` lo escribe solo editor/admin; se borra al publicar.

### 5. Taxonomía `region`
- Migración de datos: los 32 estados de México como términos de `region` (clave en snake_case como el resto de la taxonomía, p. ej. `nuevo_leon`; nombre `{es, en}`).
- Limpieza: las recetas y memorias con un término de región que no es estado se reasignan a su estado (las
  subregiones de Nuevo León → Nuevo León) o pierden el término si no hay estado (Toscana); después se borran esos
  términos. La migración reporta cuántos registros tocó y es idempotente.
- Los municipios se cargarán después como términos hijos del estado; el formulario ya los soporta.

### 6. Mis memorias (`/plataforma/memorias`)
Mismo patrón que Mis recetas, sobre `notes` (+ `media`), que ya tienen flujo `draft/in_review/published/archived`:
- Listado propio paginado (25), búsqueda por título, filtro por estado, mismas acciones por estado, `review_note` visible.
- Formulario (una sola página, con el mismo guardado automático y toasts): título (obligatorio, ≤ 200), tipo
  (`story`/`poem`/`memory`), receta relacionada (opcional: cualquier receta publicada o una propia, buscador), resumen
  (≤ 600), cuerpo Markdown en `textarea` con vista previa, portada (≤ 2 MB, comprimida), archivos de `media`
  (foto/audio/video, con título y orden), video externo (`embeds`, validado por el servidor como hoy) y términos.
- "Enviar a revisión" exige título, tipo y cuerpo; mismas reglas de solo-borrador-se-edita y de transiciones que las
  recetas (aplicar en `server/notes.go`). Slug: igual que hoy (desde el título), fijo una vez asignado.

### 7. Moderación (`/plataforma/moderacion`)
- Solo editor y admin. Pestañas: **Recetas** y **Memorias**, cada una con lo que está `in_review`, del más antiguo al
  más nuevo, paginado (25), con autor, fecha de envío y búsqueda por título. Contador en cada pestaña.
- Detalle: vista previa con el mismo aspecto que la página pública (receta v2 / memoria), más los campos que el
  público no ve (manuscrito, foto de la familia, `sharer_story`; `memory` es pública desde PRD-10, en la postal, y `shared_by`
  desde 2026-12, como «de la cocina de: …» junto al autor).
- Acciones: **Aprobar** (→ `published`, fija `published_at` y slug) y **Devolver** (→ `draft`, nota obligatoria en
  `review_note`, ≤ 2000). Ambas con confirmación y toast; luego regresa a la cola.
- Tiempo real: la cola se actualiza sola cuando alguien envía o modera.

## Fuera de alcance
- Catálogo de municipios (solo la estructura), editor WYSIWYG, versiones/copias de una receta publicada, borrar recetas,
  notificaciones por correo al autor, importar documentos desde la plataforma (sigue en `apps/web`).

## Criterios de aceptación
**Servidor** (`server/*_test.go` con `newEnv(t)`):
- Un autor crea un borrador mínimo (solo título) y lo actualiza campo por campo; otro autor recibe 404 al leerlo y al editarlo.
- `draft → in_review` incompleto → 400 que nombra los campos faltantes; completo → 200.
- El autor no puede editar contenido en `in_review` ni `published` (403); sí puede `published → draft`, `draft → archived`, `archived → draft`.
- El autor no puede pasar su receta a `published` ni escribir `review_note` (403); un editor sí aprueba y devuelve.
- El slug se asigna al enviar a revisión, sigue el formato título-estado[-municipio] con sufijo si choca, y no cambia al editar título o región después.
- (Vitest) convertir `ingredients_text` con `#### Salsa` y "2 cucharadas de azúcar" da `ingredient_lines` con grupo, cantidad y unidad; (Go) guardar esas líneas enlaza los ingredientes.
- Migración de regiones: quedan exactamente 32 términos de estado; una receta de "Región Citrícola" queda en Nuevo León; correrla dos veces no cambia nada.
- Las mismas reglas de estado y edición para `notes`.

**Web** (Vitest + Testing Library):
- Esquemas `zod` de cada paso (límites, `own_recipe` vs `shared_by`, 100–1000 en los textareas).
- Stepper: no avanza con errores; "Enviar a revisión" salta al primer paso con error.
- Guardado automático: un cambio produce un solo `update` tras el retraso y un toast; un error muestra toast y conserva el valor.
- Compresión de imagen: un archivo > 2 MB se rechaza; uno válido se reduce antes de subirse.
- Menú de cuenta: autor ve Mis Recetas y Mis Memorias; editor ve además Moderación.
- Listado: estado y búsqueda en la URL; acciones correctas por estado.

**e2e** (Playwright, con `make dev-server`):
- Sin sesión, `/plataforma/recetas` y el ícono "Escribir receta" llevan a `/entrar` y, al entrar, de vuelta.
- Un autor crea una receta de principio a fin (con foto), recarga a mitad y continúa en el mismo paso, la envía a revisión; aparece "En revisión" en Mis recetas.
- Un editor la devuelve con nota; el autor ve la nota, corrige, reenvía; el editor la aprueba y se ve en `/recetas/[slug]`.
- El autor despublica la receta: deja de verse en `/recetas/[slug]` (404) y vuelve a ser editable.
- `/cuenta/perfil` ya no muestra recetas ni memorias publicadas.

**QA**: con `curl` y el token de otro autor, nada de lo anterior se puede leer ni modificar; un `reader` no puede crear recetas; la cola de moderación devuelve 403/404 a un autor.

## Orden sugerido de tareas
1. ingeniero-api: migración de campos + reglas de estado y edición + slug (recetas y notas), con pruebas.
2. ingeniero-api: migración de los 32 estados y limpieza de regiones.
3. ingeniero-app: `/plataforma` (layout, menú, ícono de libro, perfil sin secciones) y Mis recetas.
4. ingeniero-app: stepper de receta con guardado automático, compresión y toasts.
5. ingeniero-app: Mis memorias.
6. ingeniero-app: Moderación.
