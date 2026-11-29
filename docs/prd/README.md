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
| [09](09-voz-piper.md) | Voz pre-generada con Piper en el servidor | terminado 2026-11-13 (falta probar Piper real en la Orange Pi) |
| [10](10-detalle-receta-v3.md) | Detalle de receta v3: fuentes, color por receta, relacionadas y postal | terminado 2026-11-13 |
| [11](11-pegar-un-recuerdo.md) | Álbum de la receta, todos los álbumes, pegar un recuerdo, guardados y corazones | terminado 2026-11-14 (issue #21 pendiente) |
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
| [22](22-cache.md) | Capa de caché (KiviDB + borde de Cloudflare) para páginas y endpoints, invalidada al guardar | aprobado 2026-11-29 |

## Pendientes (actualizado 2026-11-29)

- PR #30 `develop` → `main` sigue abierto (trae PRD-14 a PRD-20).
- PRD-05: historia, nuestras recetas y blog siguen bloqueados por las preguntas de PRD-00. Diseño de "Nuestras
  recetas" ya exportado en `docs/diseno/capturas/NuestrasRecetas.png` y `docs/diseno/assets/OurRecipes/`.
- PRD-09: probar Piper real en la Orange Pi.
- PRD-11: issue #21 (la grabadora pierde el foco del teclado al detenerse sola).
- PRD-20: correr `e2e/correos.spec.ts`, enviar un correo real por SMTP (Resend) en staging y verificar el dominio
  remitente. Fuera de alcance para después: correos de moderación (receta aprobada/devuelta) y de recuerdos.
- PRD-17: URL de perfil con nombre de usuario (slug) y título propio en "perfil no encontrado".
- e2e: carrera conocida entre `inicio.spec.ts` y `moderacion.spec.ts`.

Formato: objetivo, rutas, requisitos y **criterios de aceptación verificables** (son los que recibe `qa`).
Al cerrar un PRD, el orquestador cambia su estado aquí.
