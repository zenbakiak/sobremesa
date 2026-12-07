# PRD de Sobremesa App

| PRD | Tema | Estado |
|---|---|---|
| [00](00-sobremesa-app.md) | Visión, alcance, preguntas abiertas | aprobado |
| [01](01-fundamentos.md) | Estructura, tokens, layout, calidad | terminado 2026-10-30 |
| [02](02-inicio.md) | Inicio | terminado 2026-10-30 |
| [03](03-recetas-y-busqueda.md) | Recetas y búsqueda | terminado 2026-10-30 |
| [04](04-memorias.md) | Memorias | reemplazado por PRD-11 |
| [05](05-paginas-institucionales.md) | Historia, nuestras recetas, blog, FAQ, contacto | bloqueado (preguntas de PRD-00); FAQ y contacto pasan a PRD-16 |
| [06](06-cuenta.md) | Entrar, perfil, configuración, salir | terminado 2026-11-07 |
| [07](07-plataforma-autor.md) | Plataforma del autor: mis recetas, mis memorias, moderación | terminado 2026-11-08 |
| [08](08-lectura-en-voz-alta.md) | Lectura en voz alta y avisos por paso (voz del navegador) | terminado 2026-11-13 |
| [09](09-voz-piper.md) | Voz pre-generada con Piper en el servidor | terminado 2026-11-13 (probado en la Orange Pi 2026-11-29) |
| [10](10-detalle-receta-v3.md) | Detalle de receta v3: fuentes, color por receta, relacionadas y postal | terminado 2026-11-13 |
| [11](11-pegar-un-recuerdo.md) | Álbum de la receta, todos los álbumes, pegar un recuerdo, guardados y corazones | terminado 2026-11-14 (issue #21 cerrado 2026-11-29) |
| [12](12-grafo.md) | Grafo de recetas, clasificaciones y álbumes (`/grafo`) | terminado 2026-11-14 |
| [13](13-compresion-de-imagenes.md) | Compresión de imágenes en el navegador (≤ 2 MB): recetas, recuerdos y perfil | terminado 2026-11-16 |
| [14](14-portada-slides.md) | Portada v2: hero con slides animados (anime.js) y su administración | terminado 2026-11-28 |
| [15](15-formulario-receta-v2.md) | Formulario de receta v2 (crear y editar) | terminado 2026-11-28 |
| [16](16-preguntas-frecuentes.md) | Preguntas frecuentes y contacto (administrables) | terminado 2026-11-28 |
| [17](17-perfil-publico.md) | Perfil público de usuario (`/perfil/[id]`): recetas, memorias y favoritos | terminado 2026-11-28 |
| [18](18-semblanza-receta.md) | Semblanza y "Agregar recuerdo" en el detalle de receta | terminado 2026-11-28 |
| [19](19-nosotrxs.md) | Página Nosotrxs (`/nosotrxs`) y "Nosotros" → "Nosotrxs" en el sitio | terminado 2026-11-28 |
| [20](20-correos.md) | Correos con el estilo Sobremesa: tres plantillas, bienvenida, corazones, seguimiento, contraseña y baja | terminado 2026-11-28 |
| [21](21-desarrollo-local.md) | Desarrollo local: `make dev`, dependencias del worker y acceso por VPN (`crypto.randomUUID`) | terminado 2026-11-29 |
| [22](22-cache.md) | Capa de caché (Valkey + borde de Cloudflare) para páginas y endpoints, invalidada al guardar | implementado 2026-11-29 (falta medir en toronja) |
| [22](22-cache.md) | Capa de caché (KiviDB + borde de Cloudflare) para páginas y endpoints, invalidada al guardar | aprobado 2026-11-29 |
| [23](23-archivos-en-r2.md) | Archivos y respaldos en Cloudflare R2, y `/api/files/*` en el borde | en curso: R2 en toronja hecho; faltan #78 y #79 |
| [24](24%20-Account%20menu%20and%20admin%20Configuraci%C3%B3n%20area.md) | Menú de cuenta y área de Configuración para el equipo | en revisión: PR #128 (#122–#125) |
| [25](25-administracion-recetas-y-usuarios.md) | Administración de recetas y de usuarios | en curso |


## Seguimiento

Los pendientes, las fechas y las versiones viven en GitHub:
[proyecto Sobremesa](https://github.com/users/zenbakiak/projects/2) (un issue por PRD y por pendiente, con sus fechas
reales en los campos Inicio y Fin) y [milestones](https://github.com/zenbakiak/sobremesa/milestones) (versiones a
`main`, fase de pruebas, pre-release y v1.0). Un PRD nuevo lleva su issue con la etiqueta `prd`.

Formato: objetivo, rutas, requisitos y **criterios de aceptación verificables** (son los que recibe `qa`).
Al cerrar un PRD, el orquestador cambia su estado aquí.
