# Guía: desarrollar `sobremesa-app` con el orquestador y Figma

La nueva web (`apps/sobremesa-app`) se construye por PRD (`docs/prd/`) con el skill `/orquestar` de Claude Code,
usando el diseño de Figma como base. Esta guía es el paso a paso.

## 0. Una sola vez

1. **Entorno**: `make setup` (crea `.env`, dependencias y cuentas locales). Requisitos en `docs/desarrollo.md`.
2. **Conector de Figma** en Claude Code: en claude.ai → Configuración → Conectores, activa **Figma** e inicia sesión con la
   cuenta que ve el archivo [Sobremesa-Prototipo-JC](https://www.figma.com/design/CA2dcYBkrDW7WEd1mvuwbQ/Sobremesa-Prototipo-JC).
   En Claude Code, `/mcp` debe listar `claude.ai Figma` como conectado. Prueba: pide *"¿quién soy en Figma?"* (usa `whoami`, no gasta cupo).
3. **Skills de Figma** (recomendado): instala el plugin oficial de Figma para Claude Code (`/plugin` → busca *figma*), que trae
   `figma-design-to-code`. Si no está, el orquestador usa el skill que sirve el propio MCP.
4. **Rama**: el trabajo vive en `feature/sobremesa-app`. Cada PRD puede ir en su propia rama desde ahí (`feature/sobremesa-app-prd-01`, …).

## 1. El cupo de Figma (léelo antes de empezar)

El plan **Starter** de Figma permite **~20 lecturas del MCP al mes** (`get_design_context`, `get_screenshot`,
`get_metadata`…). Por eso (ADR-0011):

- Toda lectura se guarda en `docs/diseno/` y nunca se repite. Ingenieros y QA no llaman a Figma.
- `docs/diseno/README.md` lleva la tabla de presupuesto: revísala antes de pedir pantallas nuevas.
- Para los PRD 01–06 hacen falta unas 8 lecturas (Home, Tipografías, Búsqueda, Menú de cuenta, Login escritorio/móvil, Tarjeta postal, y
  quizá una más). Caben en el cupo de un mes si nadie lee de más.
- **Si se agota**: en Figma selecciona el frame → clic derecho → *Copy/Paste as* → *Copy as PNG* (guárdalo en
  `docs/diseno/capturas/<nodo>-<nombre>.png`) y, en *Dev Mode*, copia el CSS/código del frame a
  `docs/diseno/contexto/<nodo>-<nombre>.md`. Es gratis y el orquestador lo usa igual.
- Con un plan Professional (200 lecturas/día) se puede relajar esta regla; actualiza ADR-0011.

**Diseñar en Figma para que el agente lo entienda mejor** (no gasta cupo):
- Nombra los frames por pantalla (`Home`, `Receta`, `Login – móvil`) y las capas por función (`Header`, `RecipeCard`), no `Frame 241`.
- Usa auto layout y **variables** para colores, tipografía y espaciado: `get_design_context` las devuelve como tokens.
- Marca la versión vigente (p. ej. una sección *Listo para desarrollo*) y deja las versiones viejas (`Homev2…v5`) fuera.
- Cuando una pantalla cambie, avisa: el orquestador la vuelve a leer (una lectura) y reemplaza su copia.

## 2. Ejecutar un PRD

Abre Claude Code en la raíz del repo y escribe:

```
/orquestar PRD-01 docs/prd/01-fundamentos.md
```

Qué hace el orquestador:
1. Lee `AGENTS.md`, el PRD y los ADR 0008–0012. Si el PRD tiene **preguntas abiertas**, te las hace antes de seguir.
2. Revisa `docs/diseno/`. Si falta una pantalla del PRD, la lee de Figma **una vez** y la guarda (contexto + captura + presupuesto).
3. Divide el PRD en tareas por capa con criterio de aceptación: `ingeniero-api` si hace falta esquema o rutas
   (p. ej. blog o contacto en PRD-05), `ingeniero-app` para la web.
4. Por tarea: ingeniero → `qa` (pruebas, lint, e2e y comparación con la captura de Figma) → hasta 3 vueltas.
5. Cierra con `make check` en verde y actualiza el estado en `docs/prd/README.md`. No hace commit salvo que lo pidas.

Orden recomendado (cada uno en su propia sesión o tras `/clear`):

```
/orquestar PRD-01 docs/prd/01-fundamentos.md
/orquestar PRD-02 docs/prd/02-inicio.md
/orquestar PRD-03 docs/prd/03-recetas-y-busqueda.md
/orquestar PRD-06 docs/prd/06-cuenta.md
/orquestar PRD-04 docs/prd/04-memorias.md
/orquestar PRD-05 docs/prd/05-paginas-institucionales.md
```

Pedidos más chicos también funcionan: `/orquestar ajustar el carrusel de inicio al nodo 247:92272 en móvil`.

## 3. Pedirle algo concreto de Figma

- **Una pantalla nueva**: pega el enlace con `node-id` (clic derecho en el frame → *Copy link to selection*):
  `/orquestar implementar la pantalla de receta https://www.figma.com/design/CA2dcYBkrDW7WEd1mvuwbQ/...?node-id=123-456`
  El orquestador convierte `123-456` en `123:456`, lo lee, lo guarda en `docs/diseno/` y lo asigna a `ingeniero-app`.
- **Releer una pantalla que cambió**: `/orquestar el diseño del nodo 247:92272 cambió; actualiza la copia y la portada`.
- **Tokens**: si defines variables en Figma, pide `/orquestar sincronizar tokens desde las variables de Figma` (una lectura con
  `get_variable_defs`) → se actualiza `app/globals.css`.

## 4. Revisar el resultado

```bash
make dev-server   # :8090
make dev-app      # :3001  (la web anterior sigue en make dev-web, :3000)
pnpm --filter @sobremesa/app test     # Vitest
pnpm --filter @sobremesa/app e2e      # Playwright (con dev-server arriba)
make check                            # lo que corre CI
```

El e2e necesita `make dev-server` arriba (si no, falla al inicio con "PocketBase no responde") y arranca la app solo.
Antes de correr, `e2e/global-setup.ts` siembra registros con prefijo `e2e-` (una receta publicada, una en borrador y una
memoria) usando el superusuario de `PB_SUPERUSER_EMAIL` / `PB_SUPERUSER_PASSWORD` (del entorno o del `.env` de la raíz,
que crea `make setup`); `e2e/global-teardown.ts` los borra al terminar, y una corrida interrumpida se limpia en la siguiente.

La foto del inicio se genera desde `docs/diseno/assets/inicio/hero.png` con `node scripts/hero.ts` (dentro de la app).

El reporte final de `qa` incluye qué verificó y las diferencias visuales con la captura de Figma. Para guardar:
*"haz commit"* (mensajes en inglés, en imperativo).

## 5. Dónde está cada cosa

| Qué | Dónde |
|---|---|
| Alcance y criterios de aceptación | `docs/prd/` |
| Decisiones técnicas | `docs/adr/0008`–`0012` |
| Copia del diseño y presupuesto de Figma | `docs/diseno/` |
| Orquestador | `docs/agentes/orquestar.md` (en Claude Code, `/orquestar`; en Cursor, `/orquestar`; en otros agentes, "sigue `docs/agentes/orquestar.md` para …") |
| Agentes | `docs/agentes/ingeniero-app.md`, `qa.md`, `ingeniero-api.md` |
| Reglas de la capa | `apps/sobremesa-app/AGENTS.md` |
| Revisión de cambios (guard, Prettier/ESLint, pruebas) | `make verificar` (`scripts/agentes/`); en Claude Code corre sola vía `.claude/hooks/` |
