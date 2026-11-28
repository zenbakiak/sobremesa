# PRD-17 — Perfil público de usuario (`/perfil/[id]`)

- Estado: **terminado 2026-11-28**.
- Depende de: PRD-06 (cuenta: nombre, foto, biografía), PRD-11 (corazones, guardados y formatos de recuerdos),
  PRD-03 (tarjetas y paginación de recetas).
- Diseño: `docs/diseno/capturas/Profile-misRecetas.png`, `Profile-favoritos.png`, `Profile-memorias.png`.
  Asset: `docs/diseno/assets/Profile/header.png` (banda de cabecera).
- Rama: `feature/perfil-publico` desde `develop`. Commits sin coautoría de agentes.
- Capas: servidor (`ingeniero-api`: rutas, migración, hooks) → `apps/sobremesa-app` (`ingeniero-app`).

## Objetivo
Cada persona tiene una página pública con su foto, nombre, biografía y contadores, y tres secciones paginadas: sus
recetas publicadas, sus recuerdos publicados y sus favoritos. Todo nombre de autor en la web enlaza a ese perfil.

## Rutas
| Ruta | Contenido |
|---|---|
| `/perfil/[id]` | Cabecera del perfil + sección **Mis recetas** (es la sección por defecto) |
| `/perfil/[id]/mis-recetas` | Igual que la anterior; `canonical` a `/perfil/[id]` |
| `/perfil/[id]/memorias` | Cabecera + recuerdos publicados |
| `/perfil/[id]/favoritos` | Cabecera + recetas a las que la persona dio corazón |

- `[id]` es el id del registro de `users`. Un id inexistente → 404.
- Paginación con `?page=N` (página 1 sin parámetro), como `/recetas` (`features/recetas/filters.ts`):
  recetas y favoritos 24 por página; recuerdos 20 por página. Página fuera de rango → la última válida o vacío con aviso.
- Las pestañas son enlaces (`<Link>`), no estado del cliente: cada sección tiene su URL y se puede compartir.
- Perfil visible aunque la persona no tenga nada publicado (pestañas vacías con su mensaje).
- Todas las rutas son públicas: `generateMetadata` (nombre, biografía recortada, foto como imagen OG) extendiendo
  `siteOpenGraph`/`siteTwitter`; las páginas 2+ con `canonical` a la página 1 de su sección.

## Cabecera (las tres capturas)
- Banda superior con `header.png` (mosaico tenue sobre azul grisáceo), a todo lo ancho bajo la cenefa.
- Foto circular que se superpone a la banda: `users.avatar`; sin foto → **placeholder con las iniciales** (hasta dos
  letras del nombre; sin nombre, la primera letra del correo nunca: se usa un ícono genérico). Reutiliza
  `components/ui/avatar.tsx` (`AvatarFallback`), como `AvatarField`.
- Nombre (`users.name`) en serif; contadores **"N recetas"** (recetas publicadas) y **"N likes"** (corazones recibidos,
  ver Servidor); biografía (`users.bio`) en texto plano con saltos de línea respetados.
- Si quien mira es la misma persona: enlace **"Editar perfil"** a `/cuenta/perfil`. **Nunca** "Agregar receta".

## Secciones
### Mis recetas
- Solo recetas `status = "published"` con `author = [id]`, de la más reciente a la más antigua (`published_at`).
- **Sin** buscador interno y **sin** filtros Todas/Borrador/En revisión/Publicada/Archivada (los de la captura se omiten).
- Rejilla de 4 columnas en escritorio con `RecipeCard` (foto, título, resumen, términos), como en la captura.

### Memorias
- Recuerdos (`notes`) publicados de la persona, de receta publicada, todos los `kind`.
- Se muestran con los **formatos ya establecidos** del álbum (`components/memory/MemoryEntry.tsx` y `EntryContent`:
  recuerdo, poema, frase, fotos, ilustraciones, video, audio, historia), **no** como las tarjetas de receta de la
  captura. Al abrir uno, el visor (`MemoryViewer`) como en `/memorias`.

### Favoritos
- Recetas publicadas a las que la persona dio corazón (`likes` con `liker = "u:<id>"` y `target = "recipes/<id>"`),
  del corazón más reciente al más antiguo; rejilla de `RecipeCard`.
- Si la persona desactivó "Mostrar mis favoritos en mi perfil", la pestaña sigue visible pero muestra
  "Los favoritos de <nombre> son privados." (para el dueño: aviso con enlace a `/cuenta/configuracion`).

## Servidor
- **Migración** en `users`: campo `show_favorites` (bool). Default **true** para cuentas nuevas (hook) y para las
  existentes (la migración lo pone en true). Editable solo por la propia persona (regla de update ya existente).
- **`GET /api/sobremesa/profiles/{id}`**: `{ id, name, avatar, bio, recipes, likes, show_favorites }`.
  - `recipes`: número de recetas publicadas del usuario.
  - `likes`: suma de `stats.likes` de sus contenidos publicados: sus recetas (incluidas las fotos de su galería) y sus
    recuerdos (incluidos sus archivos `media`).
  - Nunca devuelve correo, rol ni `locale`. 404 si no existe.
- **`GET /api/sobremesa/profiles/{id}/favorites?page=N`**: recetas publicadas con corazón del usuario, 24 por página,
  con `expand` de `author,terms` para `RecipeCard`; `{ items, page, totalPages, totalItems }`. Si `show_favorites` es
  false y quien pide no es el dueño → `{ private: true }` sin elementos.
- **Recuerdos por autor**: `GET /api/sobremesa/memories` acepta `author={id}` y paginación por número de página
  (`page`, `limit`) además del cursor actual, para `?page=N`; mismos filtros de publicación que hoy.
- Recetas del perfil: SDK de PocketBase (`recipes` con `author = {:id} && status = "published"`), sin ruta nueva.
- **Ocultar el rol** (y `locale`) en lecturas públicas de `users`: un hook `OnRecordEnrich` quita `role` y `locale`
  de la respuesta salvo para la propia persona o un admin (la regla `list/view = ""` sigue pública para nombre,
  foto y biografía). Revisar que la web no dependa del rol de *otra* persona (moderación usa sesión de editor/admin).
- Las rutas nuevas se documentan en `docs/api.md`.

## Enlaces al perfil (en toda la web)
Todo lugar que muestra el nombre del autor enlaza a `/perfil/<authorId>`:
- `RecipeCard` / `PhotoCard` (autor de la tarjeta), `RecipeHeader` del detalle ("por <nombre>"), `MemoryCard`.
- Recuerdos del álbum, visor y página del recuerdo (`EntryFooter`): **la firma siempre enlaza** al perfil de quien lo
  subió, aunque la firma muestre otro nombre. Para esto `/api/sobremesa/memories` agrega `author` (id) a cada item.
- Guardados y moderación (páginas privadas) también enlazan.
- El enlace no anida dentro de otro enlace (las tarjetas ya son enlaces): se usa el patrón de tarjeta con enlace
  principal + enlace secundario accesible, sin `<a>` dentro de `<a>`.

## Configuración (`/cuenta/configuracion`)
Interruptor **"Mostrar mis favoritos en mi perfil"** (activado por default) que guarda `show_favorites`.

## Fuera de alcance
- Seguir a personas, mensajes, estadísticas privadas.
- URL con nombre de usuario (`/perfil/mariana-ortega`); se puede agregar después con un slug.
- Buscador dentro del perfil.

## Criterios de aceptación
- Go: `profiles/{id}` no expone correo/rol/locale, cuenta solo recetas publicadas y suma los corazones de recetas,
  galería, recuerdos y media publicados; `favorites` lista solo recetas publicadas con corazón del usuario, pagina, y
  respeta `show_favorites` (privado para otros, visible para el dueño); `memories?author=` filtra y pagina por número;
  `show_favorites` default true y solo el dueño lo cambia; `memories` incluye `author`; anónimo y otra persona no
  reciben `role` ni `locale` al leer o listar `users` (la propia persona y el admin sí).
- Vitest: placeholder de iniciales (nombre de una palabra, dos palabras, vacío); pestañas con la activa marcada
  (`aria-current="page"`); "Editar perfil" solo para el dueño y nunca "Agregar receta"; favoritos privados; parseo de
  `?page=`; los enlaces de autor apuntan a `/perfil/<id>` en tarjeta, detalle y firma de recuerdo.
- e2e: abrir un perfil sembrado muestra nombre, contadores y sus recetas publicadas (no sus borradores); la pestaña
  Memorias muestra un recuerdo en su formato de álbum; Favoritos muestra una receta con corazón y desaparece al apagar
  el interruptor (para otra persona); el nombre del autor en una tarjeta lleva al perfil; `?page=2` funciona.
- Paridad visual con las tres capturas a 1440 y 402 px, salvo lo que este PRD omite (filtros, buscador, "Agregar receta",
  tarjetas de recuerdo). `make check` en verde.

## Decisiones tomadas con la persona
- Favoritos públicos con opción a ocultarlos (default visible).
- "Likes" = corazones recibidos en recetas + recuerdos, incluidas fotos de galería y archivos.
- La firma de un recuerdo siempre enlaza al perfil de quien lo subió.
- Perfil visible aunque no haya nada publicado; "Editar perfil" en el propio.
- El rol de cada persona no se expone públicamente (tampoco en la API de `users`).

## Notas de cierre
- Las tarjetas de Mis recetas y Favoritos usan `components/RecipeLightCard.tsx` (clara, como las capturas); la
  tarjeta oscura sigue igual en el resto del sitio. Desviación aceptada: la tarjeta muestra el nombre del autor
  (enlace al perfil) bajo el título.
- `role` y `locale` de `users` son campos ocultos (`9i_profile_favorites`); solo la propia persona y el admin los reciben.
- Pendientes fuera de alcance: la página "perfil no encontrado" usa el título por defecto; la carrera conocida
  `inicio.spec.ts` ↔ `moderacion.spec.ts` (previa a este PRD) sigue abierta.
