# PRD-00 — Sobremesa App (visión general)

- Estado: aprobado para iniciar · 2026-10
- Responsable de producto: JC Mercado · Diseño: [Figma](https://www.figma.com/design/CA2dcYBkrDW7WEd1mvuwbQ/Sobremesa-Prototipo-JC) (copia en `docs/diseno/`)
- Decisiones técnicas: ADR-0008 a ADR-0012

## Problema

El recetario ya guarda recetas y memorias, pero su web (`apps/web`) no comunica la identidad de Sobremesa ni tiene
las secciones institucionales que el Laboratorio Social LabNL necesita para presentarlo al público. Además, su código
no escala: páginas con lógica y estilos mezclados y sin pruebas de UI.

## Objetivo

Una web pública, cálida y rápida, fiel al diseño de Figma, para **descubrir y leer** recetas y memorias de Nuevo León,
conocer el proyecto y entrar a una cuenta personal. Construida con componentes, pruebas y un proceso que permita a
los agentes (`/orquestar`) avanzar por secciones sin romper nada.

## Personas

- **Visitante**: llega por un enlace compartido o buscador; quiere leer una receta o una historia. Sin cuenta.
- **Persona registrada** (`author`): además gestiona su perfil y su configuración.
- **Equipo LabNL** (`editor`/`admin`): sigue usando `apps/web` para editar, revisar e importar mientras dure la transición.

## Alcance (v1)

| Sección | Ruta | PRD |
|---|---|---|
| Fundamentos: estructura, tokens, cabecera, pie, cenefa, i18n, pruebas | — | PRD-01 |
| Inicio | `/` | PRD-02 |
| Buscador (en cabecera) y resultados | `/buscar` | PRD-03 |
| Recetas: listado y detalle | `/recetas`, `/recetas/[slug]` | PRD-03 |
| Memorias: listado y detalle | `/memorias`, `/memorias/[slug]` | PRD-04 |
| Nuestra historia | `/nuestra-historia` | PRD-05 |
| Nuestras recetas | `/nuestras-recetas` | PRD-05 |
| Blog | `/blog`, `/blog/[slug]` | PRD-05 |
| Preguntas frecuentes | `/preguntas-frecuentes` | PRD-05 |
| Contáctanos | `/contacto` | PRD-05 |
| Entrar / registrarse | `/entrar`, `/registro` | PRD-06 |
| Mi perfil, Configuración, Cerrar sesión | `/cuenta/perfil`, `/cuenta/configuracion` | PRD-06 |

## Fuera de alcance (v1)

- Editor de recetas, importación, revisión editorial, taxonomía e ingredientes: siguen en `apps/web`.
- "Mis eventos" y "Calendario" (aparecen en el menú de Figma): sin modelo de datos; se ocultan.
- Grafo de recetas, idioma inglés en la interfaz, app móvil.

## Requisitos transversales

- **Datos**: todo viene de PocketBase (SDK o `/api/sobremesa/*`); nada hardcodeado que sea taxonomía o contenido editable.
- **Permisos**: la web oculta, el servidor niega. Anónimo solo ve contenido `published`.
- **Tiempo real**: listados y detalles de recetas y memorias se actualizan solos (`useLive`, ADR-0010).
- **SEO y enlaces compartidos**: cada página pública con `generateMetadata` extendiendo `siteOpenGraph`/`siteTwitter`;
  `/cuenta/*` con `robots: { index: false }`.
- **Accesibilidad**: WCAG 2.2 AA (contraste de la paleta verificado, foco visible, navegación con teclado, `alt`).
- **Rendimiento**: LCP < 2.5 s en móvil 4G para `/` y `/recetas/[slug]`; imágenes con `next/image` y miniaturas de PocketBase.
- **Responsivo**: móvil (402 px en Figma) y escritorio (1440 px).
- **Textos**: todo en `messages/es.json` vía `t()`.

## Métricas de éxito

- Paridad visual con Figma aprobada por diseño en cada pantalla (captura lado a lado en el reporte de QA).
- `make check` en verde; cada `features/<dominio>` con pruebas; e2e de los cuatro flujos de ADR-0012 pasando.
- Lighthouse ≥ 90 en Rendimiento, Accesibilidad y SEO en `/` y una receta.

## Preguntas abiertas (se resuelven antes de la tarea que las necesita)

1. **Blog**: ¿`notes` con un nuevo `kind = "post"` (una migración) o una colección `posts` propia? Propuesta: `kind = "post"`.
2. **Nuestras recetas**: ¿recetas del equipo LabNL (filtro por autor o por un término `coleccion:labnl`)? Propuesta: un término de taxonomía.
3. **Nuestra historia y FAQ**: ¿contenido editable desde la BD o Markdown versionado en el repo? Propuesta: Markdown en `apps/sobremesa-app/content/`.
4. **Contacto**: ¿colección `contact_messages` (solo `create` anónimo, con límite de tasa) o un `mailto:`? Propuesta: colección.

## Orden de entrega

PRD-01 → PRD-02 → PRD-03 → PRD-06 → PRD-04 → PRD-05. Cada PRD se ejecuta con `/orquestar` (ver `docs/guia-sobremesa-app.md`).
