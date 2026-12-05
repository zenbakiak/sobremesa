# Analítica

La nueva web (`apps/sobremesa-app`) puede medir visitas con **Google Analytics 4** y **PostHog** (ADR-0015). Cada
herramienta se enciende solo si su variable tiene valor; sin ella no se carga ningún script ni se hace ninguna
petición. La web anterior (`apps/web`) no tiene analítica (está congelada, ADR-0008).

| Variable en `.env` | Llega al build como | Valor |
|---|---|---|
| `GA_MEASUREMENT_ID` | `NEXT_PUBLIC_GA_MEASUREMENT_ID` | ID de medición de GA4 (`G-XXXXXXX`) |
| `POSTHOG_KEY` | `NEXT_PUBLIC_POSTHOG_KEY` | *Project API key* de PostHog (`phc_…`) |
| `POSTHOG_HOST` | `NEXT_PUBLIC_POSTHOG_HOST` | `https://us.i.posthog.com` (por omisión) o `https://eu.i.posthog.com` |

Las tres se **integran en el build**: después de cambiarlas hay que reconstruir la imagen
(`docker compose up -d --build app`). Reiniciar el contenedor no basta. Un ID de GA que no tenga la forma `G-…` o un
host de PostHog que no sea una URL hacen fallar el build, a propósito.

## Google Analytics 4

### Crear la propiedad

1. Entra a <https://analytics.google.com> con la cuenta de Google del laboratorio (no con una personal).
2. **Administrar** (engrane, abajo a la izquierda) → **Crear** → **Cuenta**. Nombre: `LabNL Sobremesa`. Deja las
   opciones de compartir datos como prefieras (ninguna es necesaria).
3. **Crear propiedad**: nombre `Sobremesa`, **zona horaria** `(GMT-06:00) Hora de México — Monterrey`
   (`America/Monterrey`) y **moneda** `Peso mexicano (MXN)`. La zona horaria define dónde corta cada día en los
   informes; cámbiala después y los datos viejos no se recalculan.
4. Detalles del negocio y objetivos: elige los que apliquen (por ejemplo, *Entender el tráfico web*). No cambian
   lo que se mide.
5. **Flujo de datos** → **Web**: URL `https://<dominio-de-la-web>` y nombre `Sobremesa web`. Deja **Medición
   mejorada** (*enhanced measurement*) **activada**.
6. Copia el **ID de medición** (`G-XXXXXXX`) que aparece en los detalles del flujo: es `GA_MEASUREMENT_ID`.

### Ajustes de la propiedad

- **Medición mejorada** (flujo web → engrane de *Medición mejorada*): deja activadas *Vistas de página* y, dentro
  de sus opciones avanzadas, **"Cambios de página según los eventos del historial de navegación"**. La web cambia de
  página sin recargar; con esa casilla GA4 cuenta cada navegación. La web no manda `page_view` por su cuenta, así que
  apagarla deja de contar todo salvo la primera página.
- **Retención de datos** (Administrar → Recopilación y modificación de datos → Retención de datos): **14 meses**
  (el máximo de la versión gratuita; por omisión son 2). Solo afecta a las exploraciones; los informes estándar no
  caducan.
- **Tráfico interno**: Administrar → Flujos de datos → el flujo web → *Configurar etiqueta* → *Mostrar más* →
  **Definir tráfico interno**: una regla `internal` con las IP de la oficina. Luego, en Administrar →
  Recopilación y modificación de datos → **Filtros de datos**, el filtro *Internal Traffic* viene en estado
  *Prueba*; cámbialo a **Activo** cuando veas que funciona (un filtro activo descarta los datos para siempre).
- **Indicadores de Google** (Google Signals; Administrar → Recopilación y modificación de datos → Recopilación de datos) y compartir datos (Administrar → Detalles de la cuenta): déjalos apagados; no se usan. En una propiedad nueva vienen apagados: si ves un botón «Empezar», no lo presiones.

### Verificar

1. Con la web construida con el ID, abre `https://<dominio-de-la-web>` en una ventana normal (sin bloqueador).
2. En GA4, **Informes → Tiempo real**: en menos de un minuto aparece 1 usuario y el evento `page_view`. Navega a
   otra página desde el menú y debe sumarse otro `page_view`.
3. Para ver cada evento con detalle, **Administrar → DebugView** con la extensión *Google Analytics Debugger* del
   navegador encendida.
4. Si no llega nada: en las herramientas del navegador (pestaña *Red*) debe haber una petición a
   `www.googletagmanager.com/gtag/js?id=G-…` y otras a `google-analytics.com/g/collect`. Si no está la primera, la
   imagen se construyó sin la variable.

## PostHog

### Crear el proyecto

1. Regístrate en <https://posthog.com> y elige la **región** de la nube: **US** o **EU**. No se puede cambiar
   después; define `POSTHOG_HOST`:
   - US → `https://us.i.posthog.com` (es el valor por omisión, puedes dejar `POSTHOG_HOST` vacía).
   - EU → `https://eu.i.posthog.com`.
2. Crea la organización (`LabNL`) y el proyecto (`Sobremesa web`). En el asistente de instalación no hace falta
   seguir ningún paso: la web ya trae el código.
3. **Project settings → General → Project API key**: copia la clave `phc_…`; es `POSTHOG_KEY`. Es pública (viaja en
   el JavaScript de la página); no la confundas con una *Personal API key*, que es secreta y no se usa aquí.

### Ajustes del proyecto

- **Authorized URLs** (Project settings → *Toolbar* / *Web analytics*): agrega `https://<dominio-de-la-web>` de
  staging y de producción. Es lo que permite abrir la barra de herramientas y los mapas de calor sobre el sitio.
- **Session replay** (Project settings → *Session replay*): actívalo. La web ya pide enmascarar todos los campos de
  formulario (`maskAllInputs`); en *Privacy and masking* deja **Mask all inputs** encendido para que coincida.
  Si alguna parte de una página muestra datos personales, agrégale la clase `ph-no-capture`.
- **Tráfico interno** (Project settings → *Product analytics* → **Filter out internal and test users**): actívalo y
  agrega filtros como *Host* `does not contain` `localhost` y `127.0.0.1`, y la propiedad *IP* para las oficinas.
  Este filtro se aplica a los informes; los eventos se siguen guardando.
- **IP de los visitantes**: si no la necesitas, en Project settings → *General* activa **Discard client IP data**.

### Cómo llega PostHog a la web

El navegador no habla directo con PostHog: manda todo a `/ingest` en el mismo dominio de la web, y Next lo reenvía
(`next.config.ts`): `/ingest/static/*` a los archivos de PostHog (`us-assets.i.posthog.com` o
`eu-assets.i.posthog.com`) y el resto a `POSTHOG_HOST`. Así los bloqueadores no cortan las peticiones. `/ingest` no
pasa por `proxy.ts` (no recibe cabeceras de caché de la web); con el borde de Cloudflare encendido, la regla 1 de
`docs/despliegue.md` lo deja en manos de las cabeceras que manda PostHog, y nada más.

**IP y geolocalización.** Para PostHog, la petición sale del contenedor de la app, no del navegador. El reenvío de
Next **no agrega** `X-Forwarded-For` por su cuenta, pero **sí pasa tal cual** las cabeceras que recibe
(`X-Forwarded-For`, `CF-Connecting-IP`, `X-Real-IP`; comprobado con un servidor que imprime las cabeceras). PostHog
toma la IP del visitante de `X-Forwarded-For`, así que la ubicación es correcta solo si delante de la app hay un
proxy que la ponga: `cloudflared`/Cloudflare y Caddy lo hacen por omisión. Si la app se expone directo, sin proxy al
frente, todos los eventos llevan la IP (y la ciudad) del servidor. Las salidas, si eso importa: poner un proxy que
agregue `X-Forwarded-For` (Caddy, nginx), o quitar `api_host: '/ingest'` y mandar directo a `POSTHOG_HOST`
(geolocalización exacta, pero los bloqueadores cortan esos eventos). GA4 no pasa por aquí: el navegador le habla
directo.

Con sesión iniciada, la web identifica a la persona **solo por su id de PocketBase** (`posthog.identify(id)`), sin
correo ni nombre; al cerrar sesión llama a `posthog.reset()` y PostHog la trata otra vez como anónima.

### Eventos de producto

Además de lo automático (`$pageview`, `$pageleave`, `$autocapture`), la web manda estos eventos. Sus propiedades
llevan solo el estado de la acción, **nunca el texto que escribe la persona** (ni la búsqueda, ni la nota al autor,
ni el contenido de un recuerdo). Rutas relativas a `apps/sobremesa-app/`.

| Evento | Qué mide | Propiedades | Archivo |
|---|---|---|---|
| `search_submitted` | Una búsqueda desde el panel del encabezado (texto escrito o búsqueda reciente) | — | `features/busqueda/components/SearchPanel.tsx` |
| `bookmark_toggled` | Alguien con sesión guarda o quita una receta de su perfil | `saved` | `components/SaveButton.tsx` |
| `content_like_toggled` | Un ♥ dado o quitado a una receta, memoria o foto | `liked` | `components/Heart.tsx` |
| `memory_submitted` | Un recuerdo enviado a revisión | `memory_kind` | `features/plataforma/pegar/components/PasteForm.tsx` |
| `recipe_submitted_for_review` | Una receta enviada a revisión | `is_new_recipe` | `features/plataforma/editor/components/RecipeForm.tsx` |
| `moderation_decision_completed` | Una receta o memoria aprobada o devuelta | `content_kind`, `decision` (`approved`/`sent_back`) | `features/plataforma/moderacion/components/ReviewActions.tsx` |
| `profile_updated` | Un perfil guardado | `avatar_updated` | `features/cuenta/components/ProfileForm.tsx` |
| `account_deleted` | Una cuenta cancelada | — | `features/cuenta/components/DeleteAccountConfirm.tsx` |
| `hero_slide_saved` | Una diapositiva de la portada creada o editada | `action` (`created`/`updated`), `active` | `features/plataforma/portada/components/SlideForm.tsx` |
| `faq_saved` | Una pregunta frecuente creada o editada | `action` (`created`/`updated`), `active` | `features/plataforma/preguntas/components/FaqForm.tsx` |

Los eventos de un ♥ o de guardar se cuentan al pedir el cambio (la web lo muestra al instante); si el servidor lo
rechaza, no se manda otro evento. Los demás se mandan solo cuando el servidor aceptó la acción.

**Errores del navegador.** Con `capture_exceptions`, PostHog recoge los errores que nadie atrapó (*Error tracking*).
Los que atrapa `app/global-error.tsx` (cuando falla el layout raíz) los reporta él mismo con `reportError()`.

**Errores del servidor.** Cuando Next falla al construir una página, en una ruta o en una acción,
`onRequestError` (`instrumentation.ts` → `features/analitica/server-errors.ts`) manda un `$exception` con
`posthog-node`, directo a `POSTHOG_HOST` (no por `/ingest`) y sin esperar lote: lo sube antes de responder.

- **Qué manda**: el error (tipo, mensaje y pila; en producción React oculta el mensaje de los componentes de
  servidor y queda el `digest`), `routerKind`, `routePath`, `routeType`, `renderSource`, `revalidateReason`, la ruta
  pedida (`path`, con su query) y el `method`. Una página que falla suele llegar dos veces (Next la reporta al generar
  el HTML y el payload de React), con el mismo `digest`.
- **Qué no manda**: cabeceras, cookies ni cuerpo de la petición.
- **Quién**: la sesión de PocketBase vive en el navegador (`localStorage`), así que el servidor no la ve. Usa el
  `distinct_id` de la cookie de `posthog-js` (`ph_<clave>_posthog`): con sesión es el id de PocketBase, así el error
  queda junto a los eventos de esa persona; sin la cookie, PostHog le pone un id sin perfil de persona.
- **Variables**: `POSTHOG_KEY` y `POSTHOG_HOST` **en tiempo de ejecución** (`environment` de `app` en
  `docker-compose.yml`; `make dev-app` también las pasa). No usa las `NEXT_PUBLIC_*`: Next las incrusta en el
  código del servidor al construir. Sin `POSTHOG_KEY` no se manda nada. Si PostHog no responde o rechaza el envío,
  la web responde igual y el log muestra `[PostHog] N event(s) were not delivered…` (lo escribe posthog-node). Un
  `POSTHOG_HOST` mal escrito sale como `PostHog: could not report a server error` (el mensaje nombra
  `NEXT_PUBLIC_POSTHOG_HOST`, pero en el servidor la variable es `POSTHOG_HOST`).
- **Verificar**: con PocketBase apagado, abre `/perfil/<cualquier-id>` (responde 500). En **Error tracking** o
  **Activity** aparece un `$exception` con `$lib = posthog-node` y `routePath = /perfil/[id]`.

**Cómo agregar un evento.** Todo pasa por `lib/analytics.ts`; ningún archivo importa `posthog-js` salvo
`features/analitica/posthog.ts`.

1. Agrega el evento y sus propiedades al tipo `AnalyticsEvents` de `lib/analytics.ts` (nombre en `snake_case`,
   en pasado: `algo_hecho`). Solo propiedades de estado (booleanos, tipos, decisiones); nada que haya escrito la
   persona.
2. Llama a `track("algo_hecho", { … })` donde la acción ya ocurrió (después de que el servidor la aceptó).
3. En la prueba del componente, simula el módulo
   (`vi.mock("@/lib/analytics", () => ({ track }))`) y comprueba el nombre y las propiedades; la prueba debe fallar
   si quitas la llamada.
4. Agrega la fila a esta tabla.

`track()` no hace nada sin `POSTHOG_KEY` ni mientras `posthog-js` no ha cargado (lo carga `PostHogAnalytics` bajo
demanda al montar la página): lo que llegue antes se descarta. Por eso `lib/analytics.ts` no importa `posthog-js` y
la librería sigue fuera del JavaScript principal.

### Verificar

1. Abre `https://<dominio-de-la-web>` sin bloqueador.
2. En PostHog, **Activity** (o **Live events**): aparece `$pageview` al cargar y otro en cada navegación desde el
   menú; al cerrar la pestaña, `$pageleave`; al dar clic en enlaces y botones, `$autocapture`.
3. Inicia sesión: llega un `$identify` y, en **Persons**, una persona cuyo *distinct ID* es el id de PocketBase.
4. En **Session replay** aparece la grabación unos minutos después, con los campos tapados.
5. Haz una búsqueda o da un ♥: llega `search_submitted` o `content_like_toggled` (tabla de arriba).
6. Si no llega nada: en la pestaña *Red* del navegador deben verse peticiones a `/ingest/…` con respuesta 200. Un 404
   en `/ingest/static/…` significa que la imagen se construyó sin `POSTHOG_KEY` (sin clave no hay reenvío).

### Source maps

El JavaScript que llega al navegador está minificado: sin ayuda, un `$exception` muestra `chunks/1es93….js`, línea 1,
columna 48 213. Al construir la imagen, el build puede subir a PostHog los *source maps* del navegador para que
**Error tracking** muestre el archivo y la línea reales. Lo hace `scripts/sourcemaps.ts` con el CLI oficial
(`@posthog/cli`, versión fija en `features/analitica/sourcemaps.ts`), que se descarga con `npx` solo en la etapa de
build de la imagen y solo si va a subir; no es dependencia de la app ni queda en la imagen final.

**Qué hace el build** (`apps/sobremesa-app/Dockerfile`, en el mismo `RUN` que `next build`):

1. Con las dos credenciales del CLI **y** `POSTHOG_KEY`, `next.config.ts` enciende `productionBrowserSourceMaps`.
   Sin alguna de ellas no se genera ningún mapa y el build queda igual que antes.
2. `posthog-cli sourcemap inject` agrega a cada *chunk* un id (`_posthogChunkIds`) y lo escribe también en su mapa;
   con ese id PostHog empata cada error con su mapa.
3. `posthog-cli sourcemap upload --delete-after` sube los mapas y los borra.
4. Pase lo que pase, el script borra cualquier `.map` que quede en `.next/static`: la imagen nunca lleva uno y
   `/_next/static/**/*.map` responde 404.

**Si la subida falla** (clave mala, PostHog caído) el build **solo avisa** (`PostHog source maps: upload FAILED`) y
sigue: un problema con PostHog no debe bloquear un despliegue. Ese build queda sin mapas (los errores se ven
minificados) y los *chunks* conservan su comentario `sourceMappingURL`, que apunta a un archivo que no existe (404).
Corrige la clave y vuelve a construir.

**Credenciales** (son secretas; van en el `.env` del servidor, nunca en el repositorio):

| Variable en `.env` | Qué es |
|---|---|
| `POSTHOG_CLI_TOKEN` | *Personal API key* de PostHog con el permiso de error tracking |
| `POSTHOG_CLI_ENV_ID` | Id numérico del proyecto de PostHog |
| `GIT_SHA` (opcional) | El commit que se construye; nombra el *release* de los mapas |

- **Crear la clave**: en PostHog, avatar → **Account settings → Personal API keys → Create personal API key**.
  Nombre `sobremesa source maps`; organización y proyecto: solo el de la web; scopes: solo **Error tracking →
  Write** (`error_tracking:write`). Copia la clave (`phx_…`) al crearla: después no se vuelve a mostrar.
- **Id del proyecto**: **Project settings → General → Project ID**; es también el número de la URL
  (`/project/<id>/…`).
- **Host**: el CLI sube a la app de la misma nube que `POSTHOG_HOST` (`https://us.posthog.com` o
  `https://eu.posthog.com`); no hay que configurarlo.

`docker-compose.yml` las pasa como **build secrets** de Docker (`secrets` de `app`, leídos del entorno del host o de
`.env`), no como `ARG`: solo existen durante ese `RUN` y no quedan en ninguna capa ni en el historial de la imagen.
`GIT_SHA` no es secreto y llega como `ARG`; el contexto de Docker no trae `.git`, así que se pasa al construir:

```sh
GIT_SHA=$(git rev-parse HEAD) docker compose up -d --build app
```

Sin `GIT_SHA` los mapas suben igual, sin *release* (el CLI avisa `no release could be resolved`); el empate por id
de *chunk* funciona igual.

**Verificar**:

1. En el log del build (`docker compose build --progress=plain app`) aparece
   `PostHog source maps: uploading to https://…posthog.com`, luego `found N pairs` y `injecting done` del CLI, y al
   final `deleted N .map file(s)`. Sin credenciales dice `nothing uploaded` y `deleted 0 .map file(s)`.
2. En PostHog, **Error tracking → Settings → Symbol sets** (*Source maps*) aparecen los archivos subidos.
3. Ningún mapa se sirve: `curl -sI https://<dominio-de-la-web>/_next/static/chunks/<un-chunk>.js.map` responde 404.
4. Provoca un error en el navegador: en la consola de la página, `setTimeout(() => { throw new Error("prueba source
   maps") })`. En **Error tracking**, la pila de ese `$exception` muestra rutas del código (`features/…`,
   `node_modules/…`) en vez de `chunks/….js`. Las pilas que salen de la consola apuntan a código de la consola; para
   una prueba fiel, usa un error real de la web.

## Qué va en cada entorno

| Entorno | `GA_MEASUREMENT_ID` | `POSTHOG_KEY` / `POSTHOG_HOST` |
|---|---|---|
| Local (`make dev-app`) y pruebas | vacía | vacías |
| Staging (`https://<dominio-de-staging>`) | vacía, o una propiedad de GA4 aparte | un proyecto de PostHog aparte |
| Producción (`https://<dominio-de-la-web>`) | la propiedad de producción | el proyecto de producción |

- En local, dejarlas vacías mantiene limpios los datos. Para probar la integración, ponlas en `.env` y corre
  `make dev-app` (las pasa como `NEXT_PUBLIC_*`); bórralas al terminar.
- Staging no debe mezclar sus visitas con las de producción: usa otra propiedad u otro proyecto, o déjalo apagado.
- Después de editar `.env` en el servidor: `docker compose up -d --build app`. Con la caché de borde encendida,
  purga Cloudflare (el HTML guardado no trae los scripts nuevos).
- Ningún ID ni clave real va en el repositorio: solo en el `.env` de cada servidor.

## Privacidad

Qué se envía, y a quién:

- **Google Analytics 4** (Google): páginas visitadas, de dónde llega la visita, tipo de dispositivo y navegador,
  idioma, ubicación aproximada (Google no guarda la IP completa en GA4), clics de salida, desplazamiento y descargas
  (medición mejorada). Usa cookies propias (`_ga`, `_ga_<id>`).
- **PostHog** (PostHog Inc., en la región elegida): páginas visitadas y salidas, clics y envíos de formulario
  (*autocapture*, sin el valor de los campos), los eventos de producto de la tabla de arriba (sin ningún texto
  escrito por la persona), errores del navegador, grabación de la sesión con **todos los campos enmascarados**,
  dispositivo, navegador, ubicación aproximada y, con sesión, el **id de PocketBase** de la persona. Ni el correo ni
  el nombre. Guarda su estado en una cookie y en `localStorage` (`ph_<clave>_posthog`).

El **aviso de privacidad** del sitio debe decir que se usan estas dos herramientas, para qué (entender cómo se usa
el recetario y mejorarlo), qué datos reciben, que ninguna recibe correo ni nombre, y cómo pedir que se borren los
datos de una persona (en PostHog se borra a la persona desde *Persons*; en GA4, con la herramienta *Data deletion
requests*). Hasta que el aviso lo diga, deja las variables vacías en producción.
