# PRD 25: Administración de recetas y de usuarios

6 dic 2026

## Objetivo

El admin necesita ver y gestionar **todas** las recetas y **todas** las personas usuarias desde un punto de vista
administrativo. Hoy solo ve sus propias recetas (`/plataforma/recetas`) y lo que espera revisión (`/plataforma/moderacion`).
Se agregan dos pantallas con tabla, buscador, filtros, selección por lotes y un panel lateral (drawer) para ver y editar.

No es objetivo: borrar recetas o personas físicamente, crear personas desde aquí, cambiar el flujo editorial de
autores y moderadores, ni estadísticas por rango de fechas (se muestran los totales).

## Rutas y permisos

| Ruta | Qué | Quién |
| --- | --- | --- |
| `/plataforma/administracion/recetas` | Tabla de recetas | Solo admin |
| `/plataforma/administracion/usuarios` | Tabla de personas usuarias | Solo admin |

Ambas se enlazan como tarjetas en `/plataforma/configuracion` (PRD 24), visibles solo para admin. Moderadores, autores y
lectores ven el aviso de no autorizado y el servidor niega los datos (`RequireRole allow="admin"` + reglas o rutas propias).

## Recetas

**Tabla** (shadcn Table), paginada en el servidor, ordenable por título, fecha de actualización, vistas y corazones.
Columnas: casilla de selección, título (con foto pequeña), autor, estado, valores de taxonomía (chips, recortados),
vistas, corazones, guardados, memorias, impresiones, última actualización.

**Privacidad**: los borradores no se muestran nunca (son trabajo en curso de su autor): el servidor no los lista ni
deja aplicarles acciones por lotes. Las archivadas no se muestran por omisión; se ven eligiendo "archivada" en el filtro.
Por omisión la tabla muestra en revisión y publicadas.

**Buscador**: por título y autor. **Filtros**: estado (en revisión, publicada, archivada), autor, taxonomía y
uno o varios de sus valores. Los filtros y la página viven en la URL.

**Estadísticas**: impresiones, vistas y corazones salen de `stats`; guardados es el conteo de `bookmarks` con
`target = "recipes/<id>"`; memorias, el conteo de `notes` de la receta. Son totales; se cuentan en el servidor.

**Drawer** (shadcn Drawer, desde la derecha): edición completa de la receta con los campos del editor
(`features/plataforma/editor`) en una sola columna, sin pasos, más el slug (solo admin; cambiarlo rompe los enlaces viejos), más un encabezado con su estado, sus estadísticas y enlaces a la página pública y al
editor. Guardar como admin no la saca de su estado (el admin ya puede editar cualquier receta).

**Acciones por lotes** sobre las seleccionadas (barra que aparece con la selección, con confirmación y resumen):
- Cambiar estado: borrador, en revisión, publicada o **archivada**. (Mandar a borrador la saca de esta tabla.) No hay borrado físico: archivar es la única baja.
- Agregar un valor de taxonomía o quitarlo.
- Cambiar autor (a otra persona usuaria existente y no suspendida).

Las acciones por lotes las hace el servidor en una sola llamada y responden cuántas cambiaron y cuáles fallaron y por qué.
Cambiar estado respeta lo que exige publicar (campos obligatorios): las que no cumplan se reportan como fallidas.

## Personas usuarias

**Tabla**: casilla, nombre (con avatar), correo, rol, estado (activa, suspendida, cancelada), verificada, fecha de alta,
número de recetas y de memorias. **Buscador** por nombre y correo; **filtros** por rol y estado.

**Drawer**: datos de la persona (sin editar su perfil público), sus conteos y enlaces a su perfil y a sus recetas en la
tabla de recetas; cambiar rol; suspender o reactivar.

**Acciones por lotes**: cambiar rol; suspender; reactivar.

**Suspender**: la persona no puede iniciar sesión ni usar la API con su sesión (su sesión abierta deja de valer y la web
la cierra, como en #139); su contenido publicado sigue visible. Se puede reactivar. Si intenta entrar (correo y
contraseña correctos, o Google/OAuth) ve "Tu cuenta está suspendida. Para más información escribe a <correo de
contacto>." con el correo de contacto del sitio (`NEXT_PUBLIC_CONTACT_EMAIL`), en vez del error genérico. Con una
contraseña incorrecta ve el error de siempre: no se revela si una cuenta existe o está suspendida. Un admin no se puede suspender ni
quitar el rol de admin a sí mismo.

## Criterios de aceptación

1. Solo admin entra a las dos pantallas y a sus rutas de servidor; moderador, autor, lector y anónimo reciben 403 o el aviso.
2. La tabla de recetas lista recetas de todas las personas en revisión y publicadas (archivadas solo con el filtro; borradores nunca), con buscador, filtros (estado, autor,
   taxonomía y valores) y orden; la URL conserva filtros y página; las estadísticas coinciden con `stats`, `bookmarks` y `notes`.
3. El drawer de una receta permite editarla completa y guardar; un cambio remoto no sobrescribe lo escrito (aviso de recargar).
4. Lotes de recetas: cambiar estado (incluido archivar), agregar/quitar valor y cambiar autor funcionan sobre varias a la
   vez, con resumen de las que fallaron; no existe borrar.
5. La tabla de personas lista a todas con buscador y filtros; el drawer cambia rol y suspende/reactiva; los lotes también.
6. Una persona suspendida no puede iniciar sesión (con sus credenciales correctas ve el aviso de cuenta suspendida
   con el correo de contacto), su token deja de servir y la web cierra su sesión; su contenido
   publicado sigue visible; al reactivarla vuelve a entrar.
7. Un admin no puede suspenderse ni quitarse el rol de admin.
8. Ambas pantallas se ven bien a 1440 y 402 px (en celular la tabla se desplaza horizontalmente), son accesibles
   (casillas con etiqueta, foco en el drawer) y los textos están en `messages/es.json`.
9. Pruebas de API para cada ruta y regla nueva; Vitest y un e2e por pantalla; `make check` en verde.
