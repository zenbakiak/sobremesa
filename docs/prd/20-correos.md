# PRD-20 — Correos con el estilo Sobremesa (plantillas y envíos)

- Estado: **terminado 2026-11-28**.
- Depende de: PRD-06 (cuenta), PRD-11 (corazones), PRD-17 (perfil; `users` con campos ocultos).
- Diseño: `docs/diseno/emails/propuestas/a-cenefa.html`, `b-mosaico.html`, `c-carta.html` (las tres se aprueban).
  Contenidos: `docs/diseno/emails/contenido/*.txt`. Assets ya existentes en `apps/sobremesa-app/public/`
  (`cenefa`, `inicio-mesa`, `perfil-cabecera`, `semblanza-mosaico`, `sobremesa-logo.png`, `sobremesa-logo-blanco.png`).
- Rama: `feature/correos` desde `develop`. Commits sin coautoría de agentes.
- Capas: servidor (`ingeniero-api`: plantillas Go, envíos, cron, migración, rutas) → `apps/sobremesa-app`
  (`ingeniero-app`: páginas de contraseña, baja de cuenta, notificaciones, selector de plantilla).

## Objetivo
Todos los correos de Sobremesa salen con una de tres plantillas de la marca, elegida por un admin según la
temporada o campaña, y cubren: bienvenida, corazones recibidos, seguimiento semanal, restablecer contraseña y
baja de cuenta, además de verificar el correo al registrarse.

## Plantillas (las tres)
| Clave | Nombre | Rasgos |
|---|---|---|
| `cenefa` | Cenefa | cenefa de talavera arriba y abajo, crema, logo manuscrito, título serif itálico, botón píldora caléndula, la mesa como cierre |
| `mosaico` | Mosaico | cabecera cobalto con el mosaico y logo blanco, tarjeta blanca con capitular caléndula, botón cobalto |
| `carta` | Carta | carta en papel sobre mosaico tenue, saludo "Querida/o …:", botón de contorno, el logo firma al final |

Reglas comunes (compatibles con clientes de correo):
- HTML de tablas, estilos en línea, ancho máx. 600 px, una columna en móvil, `lang="es"`, texto de vista previa
  oculto, `alt` en imágenes y versión **texto plano** de cada correo.
- Imágenes por URL absoluta (`PUBLIC_APP_URL` + ruta) en **PNG/JPG** (Outlook no muestra WebP): un script sharp
  genera `public/correo/*.png|jpg` desde los assets actuales. Las fuentes web (Playfair, Source Serif, Poppins)
  son mejora progresiva con respaldo Georgia/Arial; el logo siempre es imagen.
- El fondo con `background-image` (mosaico) tiene color sólido de respaldo.
- Pie en todas: "Por favor no respondas a este correo. Si tienes dudas, escríbenos a {{contacto}}." y, en los
  correos de notificación (corazones, seguimiento), el enlace de baja de notificaciones.
- `{{contacto}}` = `hola@sobremesa.eat` como variable `MAIL_CONTACT` en `.env` (con su entrada en `.env.example`).

### Cómo se construyen
- Una carpeta `server/mail/templates/` con `layout_<plantilla>.html` (cabecera, pie, estilos de cada plantilla) y un
  bloque de contenido por correo (`verify`, `welcome`, `likes`, `follow_up`, `reset_password`, `delete_account`) en
  `html/template` de Go: el contenido se escribe una vez y se viste con cualquiera de las tres plantillas.
- **Archivos HTML exportados**: un comando (`./sobremesa mail export`, o `make correos`) genera en
  `docs/diseno/emails/html/<plantilla>/<correo>.html` los 21 archivos estáticos (3 × 7). Los de PocketBase
  (verificación y restablecer contraseña) usan sus marcadores (`{APP_NAME}`, `{APP_URL}`,
  `{TOKEN}`, `{RECORD:name}`) para poder pegarse en el dashboard `/_/ → Settings → Mail templates`.
- Además, el servidor aplica la plantilla activa a los correos propios de PocketBase con
  `OnMailerRecordVerificationSend` y `OnMailerRecordPasswordResetSend`, así no hay que pegarlos a mano cada vez que se cambia.

### Plantilla activa
- Colección `mail_settings` (un registro) con `template` (select `cenefa|mosaico|carta`, default `cenefa`).
  Lectura y escritura solo `role = "admin"`.
- `/plataforma/correos` (solo admins, en el menú de cuenta como Portada y Preguntas): elegir la plantilla, con una
  vista previa de cada correo en cada plantilla (iframe con el HTML que renderiza el servidor:
  `GET /api/sobremesa/mail/preview/{template}/{mail}`, solo admin) y un botón "Enviarme una prueba".

## Correos
Textos tal como están en `contenido/` (se corrigen solo erratas y lenguaje incluyente: "Bienvenidx", "nosotrxs").

| Correo | Asunto | Cuándo | Botón |
|---|---|---|---|
| Verificación (texto abajo, por aprobar) | Confirma tu correo para sentarte a la mesa | al registrarse con correo y contraseña |
| Bienvenida (`user_registered.txt`) | ¡Bienvenidx a Sobremesa! | al verificar el correo; con OAuth, al crear la cuenta | "Comparte tu primera receta" → `/plataforma/recetas/new` |
| Corazones (`like-notification.txt`) | ¡{{nombre}}, a alguien le ha encantado tu receta! | **resumen diario** (ver abajo) | "Ver tu receta" |
| Seguimiento (`follow-up.txt`) | ¿Qué vamos a cocinar esta semana? | **semanal** | 3 recetas + "Comparte un platillo" |
| Restablecer contraseña (`reset-password.txt`) | ¿Olvidaste tu contraseña? | al pedirlo en `/recuperar` | "Restablecer contraseña" + el enlace en texto |
| Baja de cuenta (`cancel-account.txt`) | ¿Te vas? | al pedir la baja en `/cuenta` | "Cancelar mi cuenta" (enlace de confirmación) |

### Verificación de correo
- El registro con correo y contraseña pide `requestVerification` de PocketBase; el enlace apunta a
  `/verificar?token=…` de la web (`confirmVerification`) y de ahí a `/entrar` o a la cuenta con un aviso.
- Sin verificar se puede entrar y navegar, pero **no** se crean recetas ni recuerdos (regla de API
  `@request.auth.verified = true`) y no se envían notificaciones; un aviso en la cuenta permite reenviar el correo
  (límite: 1 por minuto). Las cuentas existentes y las de OAuth se marcan verificadas (migración).
- Texto propuesto (no hay `.txt`; se aprueba con este PRD):
  > ¡Hola, {{nombre}}! Gracias por unirte a Sobremesa: recetario de comidas y memorias familiares.
  > Para terminar de apartar tu lugar en la mesa, confirma tu correo: **[Confirmar mi correo]**.
  > Si el botón no funciona, copia y pega este enlace en tu navegador: {{enlace}}
  > Si no creaste una cuenta en Sobremesa, ignora este correo.

### Corazones: resumen diario
- Un cron de PocketBase (`app.Cron()`, 1 vez al día, 9:00 America/Monterrey) junta por autor los corazones nuevos
  en sus recetas publicadas desde el último envío (`users.likes_notified_at`, campo oculto).
- Un correo por persona con la lista: "¡Invitadx le ha gustado tu receta! <receta>" (corazón sin cuenta) o
  "¡<nombre> le ha gustado tu receta! <receta>" (con cuenta); con más de 10, las 10 más recientes y "y N más".
- Sin corazones nuevos, no hay correo. Los corazones propios no cuentan.

### Seguimiento semanal
- Cron semanal (lunes 10:00 America/Monterrey) a toda cuenta con notificaciones activas y correo verificado o de
  OAuth: 3 recetas publicadas recientes (no propias), con foto, título y enlace; luego "¿Quieres compartir un
  platillo con nosotrxs?" → `/plataforma/recetas/new`.

### Notificaciones y baja de notificaciones
- Migración: `users.email_notifications` (bool, default true, también para cuentas existentes), editable solo por la
  persona; interruptor "Recibir correos de notificaciones" en `/cuenta/configuracion`.
- Enlace de baja en corazones y seguimiento: `GET /api/sobremesa/mail/unsubscribe?token=…` (token firmado con el
  id de la persona y propósito, sin sesión) → apaga `email_notifications` y muestra una página de confirmación
  en la web (`/correos/baja`). También cabecera `List-Unsubscribe`.
- Bienvenida, contraseña y baja de cuenta son transaccionales: se envían siempre.

### Restablecer contraseña (flujo nuevo en la web)
- `/recuperar`: correo → `requestPasswordReset` de PocketBase; siempre responde "Si el correo existe, te enviamos
  un enlace" (no revela si la cuenta existe).
- `/restablecer?token=…`: nueva contraseña y confirmación → `confirmPasswordReset`; luego a `/entrar`.
- Enlace "¿Olvidaste tu contraseña?" en `/entrar`. La URL del correo apunta a `/restablecer` de la web
  (`PUBLIC_APP_URL`), no a la página de PocketBase.

### Baja de cuenta (flujo nuevo)
- En `/cuenta/configuracion`: "Cancelar mi cuenta" → `POST /api/sobremesa/account/delete-request` (con sesión)
  envía el correo "¿Te vas?" con un enlace firmado de un solo uso que caduca en 24 h.
- `/cuenta/baja?token=…`: confirmación explícita ("Sí, cancelar mi cuenta") →
  `POST /api/sobremesa/account/delete` con el token:
  - se borran correo, nombre, foto, biografía, guardados, corazones dados y la sesión: el registro de `users`
    queda anonimizado (nombre "Invitadx", correo imposible, sin contraseña ni OAuth vinculados) o se borra y el
    contenido se reasigna a una cuenta "Invitadx" del sistema (decide `ingeniero-api` según las relaciones con
    `cascadeDelete`; el criterio es el de abajo);
  - **recetas y recuerdos publicados se quedan**, firmados "Invitadx", sin enlace a perfil;
  - borradores y recetas en revisión se borran.
- El correo de baja dice que el contenido se queda y que puede retirarlo antes desde su cuenta.

## Envío
- SMTP de PocketBase (Settings → Mail). En producción, **Resend** por SMTP (`smtp.resend.com`, puerto 465 TLS,
  usuario `resend`, contraseña = API key de Resend; el dominio remitente verificado en Resend). Se configura con
  variables de entorno documentadas en `.env.example` (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`,
  `MAIL_SENDER_ADDRESS`, `MAIL_SENDER_NAME`) aplicadas al arrancar si están definidas; la API key la pone una
  persona en el `.env` de toronja. En desarrollo sin SMTP, los correos se registran en el log (no fallan).
- Los envíos del cron van en serie con un pequeño respiro entre correos; un fallo se registra y no detiene el lote.

## Fuera de alcance
- Correos de moderación (receta aprobada/devuelta) y de recuerdos: se agregan después reutilizando las plantillas.
- Editor de textos de los correos desde `/plataforma` (los textos viven en las plantillas Go).
- Programar la plantilla por calendario (el admin la cambia a mano).
- Inglés.

## Criterios de aceptación
- Go:
  - cada correo se renderiza en las tres plantillas sin error, escapa el nombre y el título (sin HTML inyectado) y
    trae versión de texto plano;
  - el resumen de corazones agrupa por autor, distingue Invitadx/nombre, ignora corazones propios y ya avisados, no
    envía sin novedades ni a quien apagó notificaciones;
  - el seguimiento elige 3 recetas publicadas no propias y respeta `email_notifications`;
  - el token de baja de notificaciones y el de baja de cuenta se rechazan alterados, caducados o reutilizados;
  - tras la baja, la cuenta no puede entrar, sus datos personales no aparecen en ninguna API, sus recetas y recuerdos
    publicados siguen visibles firmados "Invitadx" y sus borradores ya no existen;
  - `mail_settings` y la vista previa solo para admin; la plantilla activa se usa en todos los envíos, incluido el
    restablecimiento de contraseña de PocketBase;
  - el comando de exportación genera los 21 HTML.
- Go (verificación): sin verificar no se crean recetas ni recuerdos; el reenvío respeta el límite; la bienvenida
  sale al verificar (una sola vez) y al crear con OAuth.
- Vitest: formularios de `/recuperar`, `/restablecer`, `/verificar`, `/cuenta/baja` (validación, estados, no revela si existe el
  correo); interruptor de notificaciones; selector de plantilla solo para admin.
- e2e: pedir restablecer contraseña muestra el aviso neutro; con un token válido se cambia la contraseña y se entra;
  un admin cambia la plantilla y la vista previa cambia; un no-admin no ve "Correos" y `/plataforma/correos` lo rechaza.
- Los 21 HTML exportados se ven bien a 600 y 390 px en Chrome y no usan WebP. `make check` en verde.

## Decisiones tomadas con la persona
- Se usan las tres plantillas; un admin elige la activa según temporada o campaña.
- También se entregan los archivos HTML (para PocketBase).
- Corazones en resumen diario; seguimiento semanal a quien no se dio de baja.
- Baja de cuenta: el contenido publicado se queda, anonimizado como "Invitadx".
- Contacto: `hola@sobremesa.eat`.
- Se verifica el correo al registrarse; la bienvenida llega al verificar.
- Producción envía con Resend (SMTP).

## Preguntas abiertas
- Ninguna (texto de verificación aprobado tal cual).

## Notas de cierre
- Se agregó un 7.º correo: el aviso de PocketBase de inicio de sesión nuevo (`auth_alert`), en español y con la
  plantilla activa; por eso se exportan 21 HTML. OTP y MFA siguen apagados; el cambio de correo se rechaza (403)
  porque la web no tiene página para confirmarlo.
- Baja de cuenta: el registro de `users` se anonimiza en su lugar (`deleted = true`, nombre "Invitadx"); también se
  borran las recetas archivadas. `/api/sobremesa/memories` devuelve `author: ""` para cuentas canceladas.
- Las fotos del seguimiento usan la miniatura de PocketBase, que para originales WebP se sirve como PNG (con prueba).
- Texto corregido: "¡A <nombre> le ha gustado tu receta!".
- Producción: poner la API key de Resend y `MAIL_SENDER_ADDRESS` en el `.env` de toronja, verificar el dominio en
  Resend y regenerar los HTML con `PUBLIC_APP_URL=… make correos` si se van a pegar en PocketBase.
