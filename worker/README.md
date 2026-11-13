# worker/

Proceso Node (≥ 24, TypeScript sin build) que entra a PocketBase como superusuario y, cada `POLL_MS`, hace:
embeddings (`recipe_index`), importaciones (`imports`) y voz pre-generada (`speech_audio`). También sirve `POST /embed`
para el vector de las búsquedas. Arquitectura en `docs/arquitectura.md` §5.2; variables en `.env.example`.

```sh
make dev-worker        # lee ../.env
pnpm --filter @sobremesa/worker typecheck
node --test 'worker/src/**/*.test.ts'
```

## Voz (PRD-09)

Una receta o nota publicada con `speech_pending = true` (lo marca el servidor) se convierte, sección por sección, en
MP3: Piper → WAV → `ffmpeg` → MP3 mono a 48 kbps, subido a `speech_audio` por la API. Las secciones y su hash salen de
`speechSections`/`speechHash` de `@sobremesa/shared`, las mismas que usa la web; una sección cuyo hash no cambió no se
regenera. Un proceso de Piper por registro (el modelo se carga una vez). Si Piper o ffmpeg fallan, se registra el error
con el id, el registro queda como estaba y se reintenta a los 5 min sin frenar a los demás. Sin `PIPER_BIN` no hay voz.

Cambiar `PIPER_VOICE` o `PIPER_SENTENCE_SILENCE` regenera todo poco a poco: en cada ciclo sin pendientes, el worker
toma **un** registro publicado que tenga filas de `speech_audio` con otra `voice` u otros `params` y lo procesa como
si estuviera pendiente (las filas de registros no publicados se quedan como están).

- **Piper**: [piper1-gpl](https://github.com/OHF-Voice/piper1-gpl) (paquete `piper-tts` de PyPI, GPL-3.0), instalado
  en la imagen en `/opt/piper` y usado como programa aparte (no se enlaza; compatible con la AGPL del proyecto).
  Su wheel trae espeak-ng y tiene versiones para `linux/arm64` (Orange Pi) y `linux/amd64`.
- **Voces** (`PIPER_VOICE`): `es_MX-claude-high` (por defecto) y `es_MX-ald-medium`, de
  [rhasspy/piper-voices](https://huggingface.co/rhasspy/piper-voices), fijadas a la revisión
  `6b9cfaacb4fb2e02a9621227e3c1a48bec9710c3`. Se descargan la primera vez a `MODELS_DIR/piper/` (`.onnx` y
  `.onnx.json`; el volumen `models`, como MiniLM) y se comprueba el SHA-256 de cada archivo antes de usarlo: si no
  coincide, se borra, el registro queda pendiente y se vuelve a descargar en el siguiente intento.
  Licencias del dataset, confirmadas en el `MODEL_CARD` de esa revisión (2026-11-13):
  `es/es_MX/claude/high` → Apache-2.0 ([HirCoir/Piper-TTS-Spanish](https://huggingface.co/spaces/HirCoir/Piper-TTS-Spanish));
  `es/es_MX/ald/medium` → Unlicense ([rmcpantoja/Ald_Mexican_Spanish_speech_dataset](https://huggingface.co/datasets/rmcpantoja/Ald_Mexican_Spanish_speech_dataset);
  afinada desde `es_ES-davefx-medium`, cuyo `MODEL_CARD` en esa revisión dice dataset CC0). La voz entra en el
  hash: cambiarla regenera todo poco a poco (ver arriba). Otra voz u otra
  revisión: revisar su `MODEL_CARD` y actualizar `VOICES_URL`/`VOICES` (rutas y SHA-256) en `src/speech.ts`.
- **Desarrollo**: en macOS los paquetes de Piper están rotos (el wheel busca `espeak-ng-data` en una ruta de la máquina
  donde se compiló). Usa el contenedor (`docker compose up worker`) o Linux:
  `python3 -m venv .venv && .venv/bin/pip install piper-tts==1.8.0`, y en `.env`
  `PIPER_BIN=/ruta/a/.venv/bin/piper` (y `ffmpeg` instalado). Las pruebas simulan Piper y ffmpeg; no los necesitan.
