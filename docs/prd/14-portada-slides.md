# PRD-14 — Portada v2: hero con slides animados (`/`) y su administración

- Depende de: PRD-02 · Diseño: `docs/diseno/capturas/HomeV2.png`, `HomeSlide0.png`, `HomeSlide1.png`, `HomeSlide2.png`;
  assets en `docs/diseno/assets/Home/` (`mosaicos.png`, `Vector.png`, `Slide0.jpg`, `Slide1.png`, `Slide2.jpg`)

## Objetivo
El hero de la portada pasa a ser un carrusel de slides configurables por administradores, animado con anime.js,
y la portada suma la sección de la cita con la ilustración de la mesa.

## Colección `hero_slides`
| Campo | Tipo | Notas |
|---|---|---|
| `background_image` | file (1, imagen) | requerido; se pinta `object-cover` a todo el contenedor |
| `content` | text (markdown) | ver "Formatos" |
| `preset` | select: `fade`, `slide-left`, `slide-right`, `slide-up`, `slide-down`, `zoom`, `zoom-out`, `ken-burns`, `blur`, `wipe`, `circle`, `flip`, `rise` | default `fade`; ampliado en quickfix (`9h_hero_presets`, antes: `fade`, `slide-left`, `slide-up`, `zoom`, `blur`) |
| `duration` | number entero | ms en pantalla antes de transicionar; default 5000, mín. 1000 |
| `order` | number entero | secuencia ascendente |
| `active` | bool | default true; el público solo ve los activos |
| `author` | relation → `users` | lo fija el servidor al crear (no se puede falsear) |

Reglas: list/view públicos solo con `active = true` (admin ve todos); create/update/delete solo `role = "admin"`.

## Formatos del markdown (`content`)
- `###` o `######` → antetítulo en versalitas espaciadas ("BIENVENIDO A").
- `# Texto` → título en la fuente del logo (script), tamaño `logo-hero`.
- `![alt](url)` → imagen centrada (p. ej. un logo).
- `> cita` → cita grande con letras espaciadas (HomeSlide1/2).
- Párrafo que empieza con `—` o `-` tras una cita → firma centrada con líneas a los lados.
- Sin HTML crudo (mismas defensas que `components/Markdown.tsx`).

## Portada (HomeV2)
1. **Hero**: slides de `hero_slides` activos por `order`; cada uno muestra su fondo cover, un velo oscuro y su
   contenido; cambia tras `duration` ms con la transición `preset` (anime.js). Pausa con `prefers-reduced-motion`
   (sin animación, cambia por corte). Sin slides activos → el hero estático actual.
2. **Cita + mesa**: "Aprendemos a cocinar con la cocina de otros…" — Jean-François Trap, la ilustración `Vector.png`
   y el enlace "Empieza a escribir tu historia en la mesa →" a `/plataforma/recetas/new`; fondo con `mosaicos.png` tenue.
3. "Sabores que cuentan historias" y "El origen del sazón" como hoy.

## Administración
`/plataforma/portada`: lista (orden, miniatura, preset, duración, activo) y formulario crear/editar/borrar.
En el menú de cuenta solo para `role = admin`; el servidor niega a los demás.
`background_image` se comprime en el navegador con el mismo mecanismo de PRD-13 (≤ 2 MB) que recetas, recuerdos y perfil.

## Criterios de aceptación
- Go: reader/author/editor no pueden crear/editar/borrar; admin sí; `author` = quien crea aunque mande otro;
  anónimo no lista slides inactivos; `preset` inválido se rechaza; `duration` default 5000.
- Vitest: el render de `content` produce antetítulo, título script, imagen, cita y firma; la lógica de presets
  (preset desconocido → `fade`) y el avance del carrusel con `duration`.
- e2e: la portada muestra un slide sembrado; un no-admin no ve "Portada" en el menú y `/plataforma/portada` lo rechaza.
- Paridad visual con las capturas a 1440 y 402 px.
