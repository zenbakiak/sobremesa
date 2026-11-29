# PRD-16 — Preguntas frecuentes y contacto (`/preguntas-frecuentes`)

- Estado: **terminado 2026-11-28**.
- Reemplaza en PRD-05 las filas `/preguntas-frecuentes` (Markdown en `content/`) y `/contacto` (el formulario
  queda fuera; ver "Fuera de alcance").
- Depende de: PRD-01 (layout), PRD-13 (compresión, si algún día se sube imagen), PRD-14 (patrón de administración).
- Diseño: `docs/diseno/capturas/FAQContact.png`. Assets en `docs/diseno/assets/FAQ/`: `faqmain.jpg` (foto del hero,
  11.4 MB: se optimiza), `Mosaicos.png` (fondo tenue de la página, 2.3 MB: se optimiza), `Vector.png` (mesa en línea).
- Rama: `feature/faq` desde `develop`. Commits sin coautoría de agentes.
- Capas: `server/migrations` + hooks (`ingeniero-api`) → `apps/sobremesa-app` (`ingeniero-app`).

## Decisión: preguntas en la base de datos
Se eligió una colección sobre un archivo `.md` en `content/faq` porque escala mejor: se editan sin commit ni
despliegue, se ordenan y apagan una por una, se agrupan por categoría, la página se actualiza en tiempo real y sigue
el mismo patrón que los slides de la portada (PRD-14). La respuesta sigue siendo Markdown, así que el contenido se
escribe igual que en la propuesta de archivo (`### pregunta` → aquí, pregunta en su campo y respuesta en markdown).

## Esquema (migración nueva)

### `faq_categories`
| Campo | Tipo | Notas |
|---|---|---|
| `name` | text, requerido, ≤ 80 | "Sobre el proyecto y el archivo" |
| `nav_label` | text, ≤ 40 | etiqueta corta del menú lateral ("Sobre el proyecto"); si está vacío, se usa `name` |
| `slug` | text, único, requerido | ancla `#<slug>`; el servidor lo genera de `name` si llega vacío |
| `order` | number entero | default 0 |
| `author` | relation → `users` | lo fija el servidor al crear |

### `faqs`
| Campo | Tipo | Notas |
|---|---|---|
| `question` | text, requerido, ≤ 200 | título del acordeón |
| `answer` | text (markdown), requerido, ≤ 5000 | |
| `category` | relation → `faq_categories`, requerido, 1 | borrar una categoría con preguntas se rechaza |
| `order` | number entero | orden dentro de la categoría, default 0 |
| `active` | bool | default true (hook, como en `hero_slides`) |
| `author` | relation → `users` | lo fija el servidor al crear y no cambia |

### Reglas
- `faqs`: list/view `active = true || @request.auth.role = "admin"`; create/update/delete `@request.auth.role = "admin"`.
- `faq_categories`: list/view públicos; create/update/delete solo admin.
- La migración de esquema no siembra nada. Una **migración de datos** aparte siembra, para que la página no nazca vacía:
  - las categorías de la captura: "Sobre el proyecto y el archivo" (`nav_label` "Sobre el proyecto"),
    "Recetas y memorias" y "Privacidad en la mesa";
  - dos preguntas en "Sobre el proyecto y el archivo", con respuesta **placeholder** (lorem ipsum) hasta tener los
    textos reales: "¿Qué es exactamente Sobremesa?" y "¿Tiene algún costo utilizar la plataforma?".
  Las respuestas reales las escribe un admin desde `/plataforma/preguntas`; la migración no se vuelve a editar.

## Página `/preguntas-frecuentes` (componente de servidor, `serverPb()`, `<LiveRefresh>` sobre `faqs` y `faq_categories`)
1. **Hero**: tarjeta azul claro a la izquierda ("¿Cómo Podemos / Ayudarte?" en serif, el segundo renglón alineado a
   la derecha, y el texto "Todo lo que necesitas saber para empezar a guardar, compartir y explorar las historias
   culinarias de tu familia.") que se superpone a la foto `faqmain.jpg` (esquinas redondeadas, `object-cover`,
   `next/image` con `preload`). En móvil, tarjeta arriba y foto abajo.
2. **Menú lateral "Ir a la sección"** (sticky en escritorio, oculto o en fila desplazable en móvil): un enlace por
   categoría con preguntas activas (`#<slug>`) y al final "Contacto" (`#contacto`).
3. **"Preguntas Frecuentes"** + subtítulo "Las dudas más frecuentes antes de sentarte a la mesa."; por categoría,
   su `name` como encabezado y sus preguntas como **acordeón** (shadcn `Accordion`, varios abiertos a la vez):
   botón azul claro con borde, pregunta a la izquierda y `+` a la derecha (`−` abierto); la respuesta se muestra con
   `components/Markdown.tsx` (mismas defensas: sin HTML crudo). Operable con teclado, `aria-expanded`.
4. **Contacto** (`id="contacto"`): ilustración `Vector.png` a la izquierda; "Hablemos alrededor de la mesa", texto
   "¿Tienes alguna duda, quieres colaborar con el archivo o compartir una historia familiar? Escríbenos.", y dos
   filas con ícono: Correo `hola@sobremesa.mx` (`mailto:`) e Instagram `@sobremesa.recetario` (enlace externo,
   `rel="noopener"`). Correo e Instagram en `messages/es.json` (textos de la interfaz).
5. Fondo de la página con `Mosaicos.png` tenue.
- Sin preguntas activas: estado vacío con texto de `es.json`; el hero y el contacto se muestran igual.
- `generateMetadata` extendiendo `siteOpenGraph`/`siteTwitter`; además JSON-LD `FAQPage` con las preguntas activas.

## `/contacto`
Redirige (308) a `/preguntas-frecuentes#contacto`. Los enlaces del pie ("Preguntas frecuentes" → `/preguntas-frecuentes`,
"Contactamos" → `/contacto`) y del menú ya apuntan ahí; se verifica que sigan funcionando.

## Administración `/plataforma/preguntas` (solo `role = admin`, como `/plataforma/portada`)
- Lista agrupada por categoría con orden, pregunta, activo; editar, borrar (con confirmación) y crear.
- Formulario de pregunta: categoría (select), pregunta, respuesta con `MarkdownField` (botón "Título" y vista previa),
  orden, activo. Nunca envía `author`.
- Gestión de categorías en la misma pantalla: crear, renombrar, `nav_label`, orden, borrar (si no tiene preguntas).
- Entrada "Preguntas frecuentes" en el menú de cuenta solo para admins (`canAdmin`); `useLive()` sin sobrescribir el formulario.

## Fuera de alcance
- Formulario de contacto y colección `contact_messages` de PRD-05 (queda para otro PRD).
- Búsqueda dentro de las preguntas.
- Inglés: `question`/`answer` en español; la traducción `{es, en}` se agrega cuando exista la versión en inglés.

## Criterios de aceptación
- Go (`server/faqs_test.go`, `newEnv(t)`): reader/author/editor no crean/editan/borran preguntas ni categorías;
  admin sí; anónimo no ve preguntas inactivas; `author` lo fija el servidor y no cambia; `active` default true;
  `slug` se genera y es único; borrar una categoría con preguntas se rechaza.
- Vitest: el acordeón abre/cierra y renderiza markdown sin HTML crudo; el agrupado por categoría respeta `order`
  y omite categorías sin preguntas activas; el menú lateral lista categorías + "Contacto"; roles del menú de cuenta.
- e2e: la página muestra una pregunta sembrada y al hacer clic se abre su respuesta; `/contacto` termina en
  `/preguntas-frecuentes#contacto`; un no-admin no ve "Preguntas frecuentes" en el menú de cuenta y
  `/plataforma/preguntas` lo rechaza; un admin crea una pregunta y aparece en la página.
- Paridad visual con `FAQContact.png` a 1440 y 402 px. `make check` en verde.

## Preguntas abiertas
- Ninguna. Las respuestas reales de las preguntas sembradas llegarán después y se editan desde la administración.

## Notas de cierre (2026-11-28)
- Los enlaces internos a contacto van directo a `/preguntas-frecuentes#contacto` (`CONTACT_HREF`): la navegación del
  cliente a través del redirect de `/contacto` perdía el ancla. El 308 se mantiene para URLs escritas o compartidas.
- El menú del sitio, al cerrarse tras un enlace con ancla, enfoca la sección destino en vez de devolver el foco al
  botón (si no, el navegador volvía arriba). Los demás enlaces y Escape devuelven el foco al botón como antes.
- La página usa `siteImage` como `og:image`/`twitter:image`.
- El enlace del menú y del pie conserva la etiqueta "Contáctanos"/"Contactamos" y lleva al ancla.
