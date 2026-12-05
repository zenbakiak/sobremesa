# ADR-0015 — Analítica con Google Analytics 4 y PostHog

- Estado: aceptada · 2026-12
- Contexto: la nueva web (`apps/sobremesa-app`) no medía nada; el laboratorio necesita saber cuántas personas la
  visitan, qué recetas leen y dónde se atoran (issues #89 y #90). Agregar analítica es mandar datos de visitantes a
  terceros, así que debe poder apagarse por completo y quedar apagada en local, en las pruebas y en cualquier
  autohospedaje que no la pida.
- Decisión:
  - **Dos herramientas, cada una para lo suyo.** **GA4** para el tráfico (cuántas visitas, de dónde llegan,
    enlace con Search Console): es el estándar que conoce quien lee los informes.
    **PostHog** para el producto: embudos, grabaciones de sesión y uso por persona con sesión, que GA4 no da.
  - **Activación por variable de build**: `NEXT_PUBLIC_GA_MEASUREMENT_ID`, `NEXT_PUBLIC_POSTHOG_KEY` y
    `NEXT_PUBLIC_POSTHOG_HOST` (`GA_MEASUREMENT_ID`, `POSTHOG_KEY`, `POSTHOG_HOST` en `.env`). Sin valor no se
    renderiza ningún `<script>` ni se hace ninguna petición; la lógica vive en `features/analitica/config.ts`, con
    prueba. Un valor mal formado hace fallar el build (`next.config.ts`), no cada página.
  - **GA4 con `next/script` y `gtag.js`**, sin dependencia. Las vistas de página de las navegaciones del cliente
    las cuenta la medición mejorada de GA4 (cambios de historial); la web no manda `page_view` para no duplicarlas.
  - **PostHog con `posthog-js`**, cargado con `import()` dinámico solo si hay clave, con `capture_pageview:
    'history_change'`, `capture_pageleave`, autocaptura, grabación de sesión con `maskAllInputs` y
    `person_profiles: 'identified_only'`.
  - **Proxy `/ingest`**: el navegador manda a PostHog por el mismo dominio y Next lo reenvía con `rewrites`
    (`/ingest/static/*` al host de archivos de la región, el resto a `POSTHOG_HOST`), con
    `skipTrailingSlashRedirect` porque las rutas de PostHog terminan en `/`. Los bloqueadores no lo cortan y no hace
    falta otro servicio. Los rewrites solo existen con clave; `proxy.ts` excluye `/ingest`, así que la caché de
    PRD-22 no le pone cabeceras.
  - **Identificación solo por id**: con sesión, `posthog.identify(<id de PocketBase>)`, sin correo ni nombre ni otras
    propiedades; al cerrar sesión, `posthog.reset()`. Se engancha al estado de sesión existente (`useSession`).
    GA4 no recibe identificación.
- Alternativas descartadas:
  - **Solo GA4**: sin grabaciones ni análisis por persona, y la gente con bloqueador no cuenta.
  - **Solo PostHog**: cubre casi todo, pero no se enlaza con Search Console y sus informes de tráfico son menos
    conocidos fuera del equipo.
  - **Plausible / Umami autohospedados**: más privados, pero otro servicio que operar en la Orange Pi (ADR-0014) y
    sin grabaciones ni embudos.
  - **`@next/third-parties`** para GA4: una dependencia para lo que `next/script` hace en diez líneas.
  - **Proxy propio en `server/`** (Go): duplica lo que el `rewrites` de Next hace sin código.
- Consecuencias:
  - (+) Apagada por omisión: local, pruebas, CI y autohospedajes no mandan nada a nadie.
  - (+) PostHog pasa los bloqueadores y no necesita CORS ni otro dominio.
  - (−) Dos terceros reciben datos de visitantes: el aviso de privacidad debe decirlo (`docs/analitica.md`).
  - (−) Las variables se integran en el build: cambiar una exige reconstruir la imagen (y purgar el borde).
  - (−) `posthog-js` es grande; solo se descarga con PostHog encendido, pero entonces pesa en cada visita.
  - (−) El tráfico de `/ingest` pasa por el contenedor de la app (Orange Pi); son peticiones pequeñas y en lote.
  - (−) Para PostHog, la IP de origen es la del contenedor. El rewrite de Next no agrega `X-Forwarded-For`, pero pasa
    el que recibe; con Cloudflare o Caddy al frente (los despliegues documentados) llega la IP del visitante y la
    geolocalización es correcta. Expuesta sin proxy, todo se ubica en el servidor; la salida es un proxy que agregue
    la cabecera o mandar directo a PostHog sin `/ingest` (`docs/analitica.md`).
