# Diseño de `sobremesa-app` (copia local de Figma)

Fuente: [Sobremesa-Prototipo-JC](https://www.figma.com/design/CA2dcYBkrDW7WEd1mvuwbQ/Sobremesa-Prototipo-JC)
· `fileKey = CA2dcYBkrDW7WEd1mvuwbQ`

**Por qué existe esta carpeta:** el plan Starter de Figma permite ~20 lecturas del MCP **al mes** (ADR-0011).
Cada lectura se guarda aquí una sola vez y los agentes trabajan contra esta copia, no contra Figma.
Solo el orquestador llama a Figma, y solo para una pantalla que todavía no esté aquí o que cambió.

## Presupuesto de lecturas

Lleva la cuenta. Cuentan `get_design_context`, `get_screenshot`, `get_metadata`, `get_variable_defs`, `search_design_system`, …
No cuentan `whoami`, `create_new_file` ni `add_code_connect_map`.

| Mes | Lecturas usadas | Qué se leyó |
|---|---|---|
| 2026-10 | 17 | `get_metadata` ×4, 3 capturas; PRD-01: contexto de Tipografías, HomeLarge (disperso), NavBar (disperso), cabecera, cenefa, pie; PRD-02: hero, carrusel de recetas, origen del sazón; PRD-03: búsqueda (falló, nodo borrado) |
| 2026-11 | 3 | PRD-06: menú de cuenta, login escritorio y login móvil (los dos de login, vacíos) |

## Páginas del archivo

| Página | id | Contenido |
|---|---|---|
| Ideas | `0:1` | Exploración, no se implementa |
| Diseño | `222:82897` | Pantallas de referencia (tabla siguiente) |
| Wirermes | `306:23666` | Wireframes de login (escritorio `306:23671`, móvil `306:23673`) y notas de alcance |
| Palette | `218:2` | Moodboard y paleta |

## Pantallas (página Diseño)

| Pantalla | Nodo | Captura | Contexto (`get_design_context`) |
|---|---|---|---|
| Home (vigente) | `247:92272` HomeLarge | `capturas/247-92272-home-large.png` | demasiado grande: leer por secciones (Carrousel `247:99755`, CardRecipe `247:115816`, CarouselHistory `247:115827`) |
| Hero de inicio | `247:99755` | `capturas/247-99755-hero.png` | `contexto/247-99755-hero.md` |
| Carrusel de recetas | `247:115816` | `capturas/247-115816-carrusel-recetas.png` | `contexto/247-115816-carrusel-recetas.md` |
| El origen del sazón | `247:115827` | `capturas/247-115827-origen-del-sazon.png` | `contexto/247-115827-origen-del-sazon.md` |
| Cabecera | `247:92274` | `capturas/247-92274-header.png` | `contexto/247-92274-header.md` |
| Cenefa | `247:92284` | `capturas/247-92284-cenefa.png` | `contexto/247-92284-cenefa.md` |
| Pie | `337:5843` | `capturas/337-5843-footer.png` | `contexto/337-5843-footer.md` |
| Home (cabecera) | `372:7` | — | pendiente |
| Menú de cuenta | `357:3947` | `capturas/357-3947-menu-cuenta.png` | `contexto/357-3947-menu-cuenta.md` |
| Login | `306:23671`, `306:23673` | — | frames vacíos en Figma (2026-11-07); ver nota en `contexto/357-3947-menu-cuenta.md` |
| Búsqueda | `346:3792` (ya no existe en Figma) | `capturas/346-3792-busqueda.png` (exportada a mano) | `contexto/346-3792-busqueda.md` (solo estructura, del metadata guardado) |
| Detalle de receta (v1, reemplazado) | sin nodo (PDF `Recipe Show.pdf` exportado por diseño) | `capturas/recipe-show.png` | `contexto/recipe-show.md` (leído de la imagen; sin costo de lecturas) |
| Detalle de receta v2 (reemplazado por v3) | sin nodo (PNG exportado por diseño) | `capturas/RecipeShowV2.png` | `contexto/recipe-show-v2.md` (leído de la imagen; sin costo de lecturas) |
| Detalle de receta v3 | sin nodo (PNG exportado por diseño) | `capturas/RecipeDetail-v3.png` | `contexto/recipe-show-v3.md` (leído de la imagen; sin costo de lecturas) |
| Pegar un recuerdo | sin nodo (PNG + HTML de Claude Design) | `capturas/Pegar un recuerdo@1x.png` | `contexto/pegar-un-recuerdo.md` (sin costo de lecturas) |
| Álbum, todos los álbumes, tarjeta y visor | sin nodo (PNG + HTML de Claude Design) | `capturas/Álbum de la receta@1x.png` y 5 más | `contexto/album-y-recuerdos.md` (sin costo de lecturas) |
| Menú de cuenta con sesión | sin nodo (PNG exportado por diseño) | `capturas/HamburgerMenuSesión.png` | igual a `357:3947`: `contexto/357-3947-menu-cuenta.md` |
| Tipografías | `346:3267` | `capturas/346-3267-tipografias.png` | `contexto/346-3267-tipografias.md` |
| Home v2–v5 | `222:82898`, `245:45012`, `245:68639`, `245:29412` | — | versiones anteriores; no leer |

Enlace a un nodo: `https://www.figma.com/design/CA2dcYBkrDW7WEd1mvuwbQ/Sobremesa-Prototipo-JC?node-id=247-92272`.

## Lo que ya se sabe (sin gastar lecturas)

- **Paleta** (nota en Palette, `218:92`): naranja caléndula `#E6511B`, azul cobalto `#1E4282`, azul cielo `#6392D4`,
  blanco hueso `#EDE8E2`. El fondo de las pantallas es crema claro (verificar el valor exacto al leer HomeLarge).
- **Colores medidos**: fondo crema `#fcf9e9`, texto de cabecera `#2c2a29`, texto del pie café `#5f4e3a`,
  fondo de cabecera `rgba(253,251,247,0.47)`.
- **Tipografía**: logotipo **Reenie Beanie**; navegación y pie **Playfair Display**; hero, títulos de sección y tarjetas **Playfair** (variable, opsz 12); menú de cuenta **Poppins** (confirmado en `357:3947`).
- **Home**: cabecera (logo, Memorias, Nosotros, buscar, recetario, menú), cenefa de talavera, hero con foto
  ("Las recetas no se escriben, se heredan."), carrusel "Sabores que cuentan historias", fila "El origen del sazón",
  pie con "Sobre nosotros" (Nuestra historia, Nuestras recetas, Blog) y "Dudas y soporte" (Preguntas frecuentes, Contáctanos).
- **Menú de cuenta**: "¡Bienvenido de vuelta!" + nombre, Mi perfil, Configuración, Cerrar sesión
  (Mis eventos y Calendario aparecen en el diseño pero están fuera de alcance, ver `docs/prd/00-sobremesa-app.md`).

## Pendientes de diseño

- Pie: el asset `footer/instagram.svg` es en realidad el logo de LinkedIn. Confirmar redes y URLs reales antes de mostrar íconos sociales.
- No hay diseño móvil de cabecera/pie; la versión de 402 px es interpretación (pie apilado, "Escribir receta" oculto).
- El naranja caléndula (`primary`) da 3.57:1 sobre crema: solo texto grande. Falta un tono oscuro para botones con texto chico.

## Artefactos de Claude (sin costo de lecturas)

Hechos a partir del sitio local. Son privados; para verlos hay que pedir acceso.

- [Sistema de diseño](https://claude.ai/artifact/6ceu8V9s5eNh6hWVVn932N): tokens, tipografía, botones y estados.
- [Pantallas y flujos](https://claude.ai/artifact/6UkKTGUmojCVJobAFd55HA): capturas de 12 flujos, en escritorio y teléfono.
- [Lienzo de componentes y pantallas](https://claude.ai/artifact/JSs63PBs5jrRcthAKQpVWK): la librería de componentes y las
  30 pantallas en escritorio, editables y enlazadas como prototipo. Es el lugar para proponer cambios de diseño con IA
  antes de pasarlos al código. La cabecera y el pie son componentes compartidos; los botones, campos y tarjetas están
  copiados en cada pantalla.

## Assets

`assets/` guarda los archivos descargados de Figma (las URLs del MCP caducan a los 7 días). Son fuente, no se sirven tal cual:
la app copia/optimiza lo que use a `apps/sobremesa-app/public/`.

## Cómo agregar una pantalla

1. `create_session` con el `fileKey`, luego `get_design_context` del nodo (una lectura; incluye captura si se pide).
2. Guarda el resultado en `contexto/<nodo>-<nombre>.md` (el código de referencia tal cual + notas) y la captura en `capturas/`.
3. Actualiza la tabla de pantallas y la del presupuesto.
