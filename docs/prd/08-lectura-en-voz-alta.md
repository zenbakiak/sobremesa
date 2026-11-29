# PRD-08 — Lectura en voz alta y avisos por paso (voz del navegador)

- Estado: terminado 2026-11-13 (en memorias, solo en la vista previa de moderación hasta que exista `/memorias/[slug]`)
- Depende de: PRD-03 (detalle de receta), PRD-07 (títulos `####` en ingredientes y pasos). Para la página pública de
  una memoria, PRD-04 (`/memorias/[slug]`); mientras no exista, aplica a la vista previa de moderación.
- Reemplazado en parte por PRD-09 (2026-11-13): la voz pasa a MP3 pre-generados con Piper y se quita
  `speechSynthesis`. Secciones, texto para la voz, botones y avisos de este PRD se conservan.

## Objetivo
Cocinar con las manos ocupadas: que una persona escuche cada sección de una receta o memoria con un botón ▶ junto a
su título, y que la página le avise en voz alta cuando termine el tiempo de un paso. Sin IA, sin costo y sin carga para
el servidor (Orange Pi): la voz es la del propio dispositivo (Web Speech API, `speechSynthesis`).

## Decisiones (2026-11-13)
1. **Voz del navegador**, no del servidor: `speechSynthesis` con `lang = "es-MX"` (si no hay voz es-MX, la mejor `es-*`
   disponible). Nada se descarga ni se instala; el servidor no cambia.
2. **Sin SSML**: ningún navegador lo interpreta. Las pausas se hacen hablando una oración por `SpeechSynthesisUtterance`
   en cola; velocidad con `rate` (0.95 por defecto).
3. **Un botón ▶ por título**: cada título `####` (h4) que aparezca en los ingredientes, los pasos y el cuerpo de una
   memoria, más los títulos fijos de sección ("Ingredientes", "Preparación", "Paso N").
4. **Avisos solo con tiempo explícito**: la casilla "Avísame cuando termines este paso" aparece solo en pasos cuyo
   texto contiene un tiempo que entiende `parseMinutes` (`@sobremesa/shared`). No se adivinan tiempos.
5. Si el navegador no tiene `speechSynthesis`, no se muestra ningún botón ni casilla (sin mensajes de error).

## Rutas afectadas
| Ruta | Qué cambia |
|---|---|
| `/recetas/[slug]` | ▶ en "Ingredientes", en cada grupo de ingredientes, en "Preparación", en cada paso y en cada `####` de la historia; casilla de aviso en pasos con tiempo |
| `/memorias/[slug]` (PRD-04) y `/plataforma/moderacion/memorias/[id]` | ▶ en cada `####` del cuerpo y en el título de la memoria |

## Requisitos

### 1. Qué lee cada botón
- **Título `####` dentro de Markdown** (pasos, historia, cuerpo de memoria): el título y todo el contenido hasta el
  siguiente título del mismo nivel o superior.
- **"Ingredientes"**: porciones/rendimiento y todas las líneas, agrupadas ("Para la masa: …").
  **Cada grupo** (`h3` que sale de un `#### Título` en `ingredients_text`): su nombre y sus líneas.
- **"Preparación"**: todos los pasos en orden, anunciando "Paso N" antes de cada uno.
  **"Paso N"** (lista numerada del parser): ese paso.
- **Título de una memoria**: título y cuerpo completo.
- El texto se lee como se ve: sin marcas de Markdown, sin URLs (de un enlace se lee solo su texto).

### 2. Texto para la voz (lógica pura, probada)
`features/voz/speech-text.ts` (sin React) convierte lo visible en oraciones para la voz:
- Divide en oraciones (`.`, `!`, `?`, `:`, `;`, saltos de línea) para tener pausas naturales; nunca una oración vacía.
- Expande abreviaturas de cocina para que suenen bien: `g` → gramos, `kg` → kilos, `ml` → mililitros, `l` → litros,
  `tz`/`tza` → taza(s), `cda`/`cdas` → cucharada(s), `cdta`/`cdita` → cucharadita(s), `pza`/`pzas` → pieza(s),
  `min` → minutos, `h`/`hr` → horas, `°C` → grados; fracciones `½ ¼ ¾ 1/2 1/4 3/4 1 1/2` antes de una unidad → "media taza",
  "un cuarto de taza", "tres cuartos de taza", "una taza y media" (concuerda con el género de la unidad: "medio kilo"). Respeta singular/plural ("1 taza", "2 tazas"). Reutiliza `normalizeUnit` de
  `@sobremesa/shared` para reconocer unidades; no duplica la tabla.
- Determinista: misma entrada, misma salida.

### 3. Reproductor (cliente)
- Un solo reproductor por página (`features/voz/`): al dar ▶ en otra sección se cancela la anterior
  (`speechSynthesis.cancel()`).
- El botón cambia entre ▶ "Escuchar <título>" y ■ "Detener" (`aria-label` y `aria-pressed`), con foco visible.
  Botón `ghost` de shadcn con ícono de `lucide-react`, tokens de `globals.css`. Textos en `messages/es.json`.
- La sección que se lee se resalta de forma sutil (token existente) mientras suena.
- Al salir de la página (desmontar) se cancela la lectura.
- Workaround conocido: Chrome corta lecturas largas; por eso se encola por oraciones (requisito 2), no un solo bloque.
- Selección de voz: la primera voz `es-MX` local (`localService`), luego cualquier `es-MX`, luego cualquier `es-*`.
  Las voces llegan tarde en Chrome: escuchar `voiceschanged`.

### 4. "Avísame cuando termines este paso"
- En cada paso con tiempo (`parseMinutes(textoDelPaso)` > 0): casilla con `label`
  "Avísame cuando termines este paso (20 min)". Si un paso menciona varios tiempos, se usa la suma (lo que hoy
  devuelve `parseMinutes`); el `label` muestra el total para que la persona lo vea.
- Al marcarla: cuenta regresiva visible junto al paso (mm:ss, `aria-live="polite"` solo al terminar, no cada segundo)
  y se pide mantener la pantalla encendida (`navigator.wakeLock.request("screen")`, si existe; si falla, se sigue sin él).
- Al terminar: se dice en voz alta "Terminó el paso N. Sigue con el paso N+1: <texto del paso N+1>" (o "Terminó el
  último paso. ¡Buen provecho!"), vibra si se puede (`navigator.vibrate`) y, si la persona dio permiso, muestra una
  notificación del navegador. El permiso de notificaciones se pide **solo** al marcar la primera casilla, nunca al cargar.
- Desmarcar cancela ese aviso. Puede haber varios avisos a la vez (uno por paso).
- El tiempo se calcula contra la hora de fin (`Date.now()`), no contando ticks: si el teléfono congela la pestaña, al
  volver se dispara el aviso atrasado de inmediato.
- Los avisos viven solo en la pestaña: recargar los pierde (aceptado en esta versión).

### 5. Dónde va el código
- `features/voz/`: `speech-text.ts` (puro), `useSpeech.ts` (reproductor), `useStepTimers.ts` (avisos),
  `SpeakButton.tsx`, `StepTimer.tsx`. Componentes cliente solo donde hay estado.
- `components/Markdown.tsx` acepta una opción para añadir ▶ a los `h4` (la sección se arma con los nodos del
  árbol de Markdown, no con el DOM). Por defecto apagada; la encienden `RecipeSteps`, la historia de `RecipeBody` y
  el cuerpo de la memoria.
- `RecipeSteps`, `IngredientList`, `RecipeBody` y la vista de memoria usan `SpeakButton`. Un dominio no importa de
  otro: `features/voz` es compartido y no importa de `recetas` ni `memorias`.

## Fuera de alcance
- Voz del servidor y audio pre-generado (PRD-09, icebox), SSML, control por voz ("siguiente paso"), elegir voz o
  velocidad en una pantalla de configuración, avisos que sobrevivan a una recarga o lleguen con la pestaña cerrada
  (necesitarían service worker + push), leer listados o tarjetas.

## Criterios de aceptación
**Vitest (lógica pura)** — `features/voz/speech-text.test.ts`:
- "2 cdas de azúcar" → "2 cucharadas de azúcar"; "1 tz de leche" → "1 taza de leche"; "½ kg de carne" → "medio kilo de
  carne"; "1 1/2 tz" → "una taza y media".
- "Hornea a 180 °C por 20 min. Deja enfriar." → dos oraciones, con "grados" y "minutos".
- Markdown `[la receta](https://x)` → solo "la receta"; nunca aparece una URL ni `#`, `*`, `_`.
- Una sección vacía da cero oraciones.

**Vitest + Testing Library** (con `speechSynthesis` simulado):
- Receta con `ingredients_text` de dos grupos `####` muestra ▶ en "Ingredientes" y en cada grupo; ▶ del grupo encola
  solo las líneas de ese grupo.
- Instrucciones con `#### Marinar` y `#### Cocinar`: ▶ de "Marinar" lee hasta antes de "Cocinar".
- Instrucciones numeradas: ▶ en cada "Paso N" y en "Preparación".
- Dar ▶ en una sección mientras otra suena llama `cancel()` y la primera vuelve a ▶.
- Sin `window.speechSynthesis` no se renderiza ningún botón ni casilla.
- "Hornea 20 minutos" muestra la casilla con "(20 min)"; "Sirve caliente" no la muestra.
- Avisos con temporizadores falsos: al pasar 20 min se encola "Terminó el paso 2. Sigue con el paso 3: …";
  desmarcar antes cancela; si el reloj salta (pestaña congelada) dispara en cuanto vuelve.
- No se pide permiso de notificaciones al cargar; sí al marcar la primera casilla.

**e2e** (Playwright, receta sembrada con pasos con tiempo; `speechSynthesis` espiado con `page.addInitScript`):
- En `/recetas/[slug]`, ▶ en un paso llama `speak` con el texto de ese paso; el botón pasa a "Detener".
- Marcar "Avísame…" con el reloj de Playwright (`page.clock`) adelantado dispara la frase del siguiente paso.

**QA**: en un teléfono Android y en Safari/iOS real (o, si no hay, Chrome y Safari de escritorio) la voz es en español,
las abreviaturas suenan bien, cambiar de sección detiene la anterior y la pantalla no se apaga durante un aviso.

## Orden sugerido de tareas
1. ingeniero-app: `features/voz/speech-text.ts` con sus pruebas.
2. ingeniero-app: reproductor `useSpeech` + `SpeakButton`; ▶ en ingredientes, pasos, historia (opción `h4` de `Markdown`) y vista de memoria.
3. ingeniero-app: avisos por paso (`useStepTimers` + `StepTimer`) y e2e.
