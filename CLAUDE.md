@AGENTS.md

## Claude Code

Las instrucciones del proyecto viven en `AGENTS.md` (arriba) y en el `AGENTS.md` de cada capa; los `CLAUDE.md` de las capas solo los importan.
`.claude/` es un adaptador, no una segunda fuente de reglas:
- `/orquestar <pedido>` (`.claude/skills/orquestar`) carga `docs/agentes/orquestar.md`; los subagentes de `.claude/agents/`
  (`ingeniero-api`, `ingeniero-frontend`, `ingeniero-app`, `qa`) cargan su rol de `docs/agentes/`.
- Hooks (`.claude/settings.json`) que llaman a `scripts/agentes/`: `guard.sh` antes de editar, `lint.sh` después de editar,
  y `gate.sh` (= `make verificar`) al terminar un turno o un ingeniero.
