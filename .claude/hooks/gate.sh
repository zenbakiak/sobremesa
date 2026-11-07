#!/usr/bin/env bash
# Stop / SubagentStop: adaptador de Claude Code para `make verificar` (scripts/agentes/verificar.sh).
# exit 2 = Claude (o el subagente) sigue trabajando con stderr como instrucción.
input=$(cat)
# Ya se le regresó una vez en este turno: no lo encicles (p. ej. otro agente en paralelo tiene el árbol a medias).
[ "$(jq -r '.stop_hook_active // false' <<<"$input")" = true ] && exit 0
# Solo los ingenieros escriben código; qa, Explore, etc. no se bloquean.
agent=$(jq -r '.agent_type // empty' <<<"$input")
[ "$(jq -r .hook_event_name <<<"$input")" = SubagentStop ] && [ -n "$agent" ] && [[ $agent != ingeniero-* ]] && exit 0
exec "$CLAUDE_PROJECT_DIR/scripts/agentes/verificar.sh" >/dev/null
