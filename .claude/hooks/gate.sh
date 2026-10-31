#!/usr/bin/env bash
# Stop / SubagentStop: no se termina un turno con pruebas o tipos en rojo.
# exit 2 = Claude (o el subagente) sigue trabajando con stderr como instrucción.
input=$(cat)
# Ya se le regresó una vez en este turno: no lo encicles (p. ej. otro agente en paralelo tiene el árbol a medias).
[ "$(jq -r '.stop_hook_active // false' <<<"$input")" = true ] && exit 0
# Solo los ingenieros escriben código; qa, Explore, etc. no se bloquean.
agent=$(jq -r '.agent_type // empty' <<<"$input")
[ "$(jq -r .hook_event_name <<<"$input")" = SubagentStop ] && [ -n "$agent" ] && [[ $agent != ingeniero-* ]] && exit 0

cd "$CLAUDE_PROJECT_DIR" || exit 0
# Sin cambios de código sin commit, nada que verificar.
git status --porcelain -- server worker packages apps/web apps/sobremesa-app | grep -qvE '\.md$' || exit 0

out=$(make test 2>&1 && pnpm typecheck 2>&1) && exit 0
printf 'make test / pnpm typecheck fallan. Corrígelo antes de terminar (o explica por qué no es tuyo):\n%s\n' \
  "$(tail -60 <<<"$out")" >&2
exit 2
