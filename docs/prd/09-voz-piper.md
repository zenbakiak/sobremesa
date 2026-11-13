# PRD-09 — Voz pre-generada con Piper en el servidor

- Estado: terminado 2026-11-13. Pendiente de hardware: construir la imagen `linux/arm64`, generar audio real con las
  dos voces y medir tiempo y RAM en la Orange Pi (criterio de QA de abajo). En desarrollo no se pudo: el paquete de
  Piper para macOS está roto y no había Docker.
- Depende de: PRD-08 (secciones, texto para la voz, reproductor y avisos por paso; todo se conserva)

## Objetivo
Una voz en español clara e igual en todos los dispositivos, también en teléfonos baratos cuya voz del sistema suena
robótica o no tiene español. Sin costo por uso y corriendo en la Orange Pi.

## Decisiones (2026-11-13)
1. **Motor: Piper** ([OHF-Voice/piper1-gpl](https://github.com/OHF-Voice/piper1-gpl), GPL-3.0, compatible con la
   AGPL del proyecto; se usa como programa aparte, no se enlaza). Offline, ARM64, voces `es_MX`.
   Es una red neuronal pequeña (VITS), **no un LLM**: no hay prompts ni proveedores; no le aplica la regla de LLM.
2. **Pre-generar, nunca en la ruta de lectura**: el audio se produce una vez cuando una receta o memoria se publica o
   cambia su texto. La Orange Pi trabaja una vez por receta, no por visita. Sin endpoint que sintetice texto arbitrario
   (sería una puerta para saturar la Orange Pi).
3. **Corre en `worker/`**, con el mismo patrón que los embeddings: el servidor marca qué falta y el worker lo toma al
   consultar cada `POLL_MS`. Un registro a la vez.
4. **Mismas secciones que PRD-08**, calculadas por **una sola implementación** en `packages/shared` que usan la web y el
   worker (si cada uno calculara las suyas, los audios no coincidirían con los botones).
5. **También los avisos por paso** se pre-generan ("Terminó el paso N. Sigue con el paso N+1: …", "Terminó el último
   paso. ¡Buen provecho!"): los pasos se conocen al publicar, así que el aviso suena con la misma voz.
6. **Formato MP3 mono ~48 kbps** (lo reproduce todo navegador, incluido Safari/iOS; Opus/Ogg no es seguro en iOS).
   Conversión con `ffmpeg`. Cada audio guarda el hash de su texto, voz y parámetros: lo que no cambió no se regenera.
7. **Sin SSML**: Piper no lo interpreta. Las pausas salen de dividir en oraciones (`speech-text`) y de
   `--sentence-silence`; la pronunciación, de la expansión de abreviaturas que ya existe.

## Requisitos

### 1. `packages/shared/src/speech.ts` (puro, `node:test`)
- Se mueve aquí, sin cambiar su comportamiento, lo puro de PRD-08: `toSpeech`/`speakable`
  (`apps/sobremesa-app/features/voz/speech-text.ts`), el árbol de Markdown sin HTML (`markdownTree`), la numeración de
  pasos (`recipeSteps`, `instructionsSpeech`), `groupSpeech` y la frase del aviso (`stepDoneSpeech`). La web importa de
  `@sobremesa/shared`; los archivos movidos se borran de la web (sin duplicados). Las pruebas se mueven con ellos.
- Nuevo: `speechSections(record)` para una receta o una nota → `{ key, sentences }[]`, con claves estables:
  `ingredients`, `ingredients:<grupo>`, `preparation`, `step:<n>`, `h4:<campo>:<n>`, `notice:<n>`, `memory`.
  Mismo orden y mismo texto que hoy lee cada ▶.
- `speechHash(sentences, voice)` determinista (SHA-256 de las oraciones unidas + nombre de la voz + parámetros).
- Las frases de los avisos viven aquí (no en `messages/es.json`), porque las usa el worker; la web las toma de aquí.
- Sigue la regla de `packages/`: determinista, sin red ni reloj, sin `enum`, imports con `.ts`.
  `mdast-util-from-markdown` pasa a ser dependencia de `packages/shared`.

### 2. Esquema y servidor (Go)
- Migración nueva: colección `speech_audio` con `recipe` (relación opcional a `recipes`), `note` (relación opcional a
  `notes`), `section` (texto), `hash` (texto), `voice` (texto), `audio` (archivo, 1, `audio/mpeg`, ≤ 5 MB),
  `duration_ms` (número). Índice único (`recipe`, `note`, `section`).
- API rules: listar/ver solo si el padre está publicado (`recipe.status = "published" || note.status = "published"`);
  crear/editar/borrar solo superusuario (reglas `null`). Un `reader` o anónimo no ve audios de borradores.
- Migración: campo `speech_pending` (bool) en `recipes` y `notes`. Hook: se pone en `true` al publicar y al cambiar
  `instructions`, `ingredients_text`/`ingredient_lines`, `story`, `servings`, `yield` o el cuerpo/título de una nota
  estando publicada. Cambiar solo campos que no se leen (p. ej. `cover`) no lo marca.
- `docs/api.md` y `docs/arquitectura.md` (§5.2 y diagrama) documentan la colección y el flujo.

### 3. Worker (`worker/src/speech.ts`)
- En cada ciclo toma **un** registro publicado con `speech_pending = true`, calcula `speechSections`, y por cada
  sección cuyo `hash` no coincide con el guardado genera el audio: Piper → WAV → `ffmpeg` → MP3; sube o reemplaza la
  fila de `speech_audio`. Borra las filas de secciones que ya no existen. Al final, `speech_pending = false`.
- Carga el modelo **una vez por registro** (no un proceso de Piper por oración). Ejecuta con `execFile`/`spawn`
  (argumentos en arreglo, nunca una cadena de shell) y con tiempo límite; si Piper o ffmpeg fallan, se registra el
  error con el id del registro y se reintenta en el siguiente ciclo sin tumbar el worker ni los embeddings.
- Si `PIPER_BIN` no está configurado, el worker no hace nada de voz (los embeddings e importaciones siguen igual).
- `.env.example`: `PIPER_BIN`, `PIPER_VOICE` (`es_MX-claude-high` | `es_MX-ald-medium`), `PIPER_SENTENCE_SILENCE`
  (0.35), `FFMPEG_BIN`. Las voces se buscan en `MODELS_DIR` y se descargan de `rhasspy/piper-voices` si faltan.
- `worker/Dockerfile`: instala `ffmpeg` y Piper, y funciona en `linux/arm64` y `linux/amd64`.
  El README del worker explica cómo correrlo en desarrollo (macOS: los paquetes de Piper para Mac están rotos; usar el
  contenedor o Linux).

### 4. Web (`apps/sobremesa-app`)
- La página de receta (componente de servidor) lee los `speech_audio` del registro y, con `speechSections` +
  `speechHash`, pasa a cada ▶ la URL del MP3 **solo si el hash coincide** con el texto actual.
- El reproductor de `features/voz` gana una fuente de audio: un solo `HTMLAudioElement` por página. Mismo
  comportamiento que hoy (uno a la vez, ▶/■, avisos en cola, aviso interrumpe ▶ y ▶ interrumpe aviso).
- Avisos: usan el MP3 de `notice:<n>`. iOS solo deja reproducir audio después de un gesto: al marcar la casilla se
  "desbloquea" el elemento de audio (reproducción silenciosa breve) para que el aviso suene después.
- Sin audio para una sección (recién publicada, worker apagado): su ▶ no se muestra; un paso sin MP3 de aviso no
  muestra la casilla. Se elimina `speechSynthesis` de la web (código, pruebas y simulador `lib/test/speech.ts` pasan a
  `HTMLAudioElement`). Nada cambia en SSR: los botones dependen de datos del servidor, no del navegador.
- Tiempo real: la página ya se suscribe a la receta; se agrega `speech_audio` del registro para que los ▶ tomen el
  audio en cuanto el worker lo sube.

## Respuestas (2026-11-13)
1. **Voces**: `es_MX-claude-high` (dataset Apache-2.0) y `es_MX-ald-medium` (Unlicense), las dos instaladas en la
   imagen del worker. `PIPER_VOICE` elige cuál se usa (por defecto `es_MX-claude-high`); como la voz entra en el hash,
   cambiarla regenera todo poco a poco. Se escuchan las dos en la Orange Pi y se decide el valor por defecto.
2. **Sin audio todavía: el ▶ y la casilla de aviso se ocultan** hasta que existe el MP3 de esa sección con el hash
   actual. Se quita la voz del navegador (`speechSynthesis`) por completo: no hay respaldo.
3. **Orange Pi Zero 3** (4 núcleos Cortex-A53, 4 GB de RAM). Piper y `ffmpeg` van **dentro del contenedor del worker**
   (`worker/Dockerfile`, imagen multi-arquitectura que funcione en `linux/arm64`). Los MP3 se guardan como archivos de
   PocketBase, es decir, en el volumen `pb_data` (o en S3 si está configurado). El worker **no** monta `pb_data`: sube
   los archivos por la API como superusuario (dos procesos escribiendo en el directorio de SQLite lo corromperían).
   Las voces van al volumen `models` que ya tiene el worker, descargadas una vez (como MiniLM).
   Medir en la Orange Pi el tiempo de una receta típica y la RAM pico (MiniLM ~120 MB + voz ~60–110 MB).

## Fuera de alcance
- Síntesis en la ruta de lectura, voces clonadas, varios idiomas, SSML, streaming, elegir voz desde la UI.

## Criterios de aceptación
- (node:test, shared) `speechSections` de una receta da las mismas oraciones que hoy lee cada ▶ (las pruebas de PRD-08
  siguen en verde tras moverse); `speechHash` cambia si cambia el texto o la voz, y no si no.
- (Go, `newEnv(t)`) publicar una receta pone `speech_pending`; cambiar solo `cover` no; un anónimo y un `reader` no
  listan audios de una receta en borrador; solo el superusuario crea filas de `speech_audio`.
- (node:test, worker, con Piper y ffmpeg simulados) no regenera una sección con el mismo hash; borra las de secciones
  eliminadas; un fallo de Piper deja `speech_pending = true` y no detiene el ciclo; sin `PIPER_BIN` no hace nada.
- (Vitest) el ▶ usa el MP3 cuando el hash coincide y no cuando no; un aviso usa el MP3 de `notice:<n>`; las pruebas de
  cancelación y cola de PRD-08 siguen en verde con la fuente de audio.
- (e2e) con un `speech_audio` sembrado, ▶ en un paso reproduce su MP3 (se espía `HTMLMediaElement.play`).
- QA: con Piper real en desarrollo, publicar una receta deja sus audios en `speech_audio` y los ▶ los reproducen; en la
  Orange Pi, una receta típica queda lista en < 2 min sin afectar las lecturas.

## Orden sugerido de tareas
1. ingeniero-api: mover lo puro a `packages/shared/src/speech.ts` + `speechSections`/`speechHash` (la web pasa a importarlo; las pruebas de la web siguen en verde).
2. ingeniero-api: migración de `speech_audio` y `speech_pending`, hook y pruebas Go; docs.
3. ingeniero-api: worker con Piper + ffmpeg, pruebas, `.env.example` y README.
4. ingeniero-app: reproductor con fuente de audio, URLs por sección en la página, avisos con MP3, tiempo real, e2e.
