# PRD-05 — Páginas institucionales

- Depende de: PRD-01 · Bloqueado por: preguntas abiertas 1–4 de PRD-00 (el orquestador las pregunta antes de empezar)

## Rutas
| Ruta | Contenido | Fuente propuesta |
|---|---|---|
| `/nuestra-historia` | Origen del proyecto, LabNL, créditos | Markdown en `content/nuestra-historia.md` |
| `/nuestras-recetas` | Recetas del proyecto/LabNL | `recipes` filtradas por un término de taxonomía (dato, no código) |
| `/blog`, `/blog/[slug]` | Noticias y artículos | `notes` con `kind = "post"` (requiere migración, `ingeniero-api`) |
| `/preguntas-frecuentes` | Preguntas y respuestas | Markdown en `content/preguntas-frecuentes.md`, `Accordion` de shadcn |
| `/contacto` | Formulario: nombre, correo, mensaje | Colección `contact_messages` (`create` anónimo, sin `list/view`) + límite de tasa |

## Requisitos
- Cada página con `generateMetadata`. Los textos de interfaz en `es.json`; el contenido largo en Markdown o en la BD.
- Contacto: validación en cliente (`react-hook-form` + `zod`) **y** en el servidor (reglas de la colección);
  mensaje de éxito/error; protección anti-spam simple (campo trampa) documentada.
- Cambios de esquema: los hace `ingeniero-api` con migración nueva y su caso en `permissions_test.go`.

## Criterios de aceptación
- Anónimo puede crear un `contact_messages` y no puede listarlos (prueba de API).
- Prueba del esquema `zod` del formulario (casos válidos e inválidos).
- e2e: enviar el formulario de contacto muestra confirmación.
