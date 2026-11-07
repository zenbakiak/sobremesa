#!/usr/bin/env bash
# `make verificar`: lo que todo agente corre antes de terminar un turno con cambios de código.
# Revisa los archivos cambiados respecto a HEAD (guard + lint) y, si hay código, corre make test + pnpm typecheck.
cd "$(git rev-parse --show-toplevel)" || exit 1
here=$(dirname "$0")
# Cambiados, nuevos y borrados; de un renombre van origen y destino. (Sin mapfile: macOS trae bash 3.2.)
files=()
while IFS= read -r f; do files+=("$f"); done < <(git -c core.quotePath=false status --porcelain --untracked-files=all | cut -c4- |
  awk '{ n = split($0, a, / -> /); for (i = 1; i <= n; i++) print a[i] }' | sed 's/^"\(.*\)"$/\1/')
[ ${#files[@]} -eq 0 ] && { echo "Sin cambios."; exit 0; }

"$here/guard.sh" "${files[@]}" || exit 2
"$here/lint.sh" "${files[@]}" || exit 2

printf '%s\n' "${files[@]}" | grep -E '^(server|worker|packages|apps/web|apps/sobremesa-app)/' | grep -qvE '\.md$' || exit 0
out=$(make test 2>&1 && pnpm typecheck 2>&1) && { echo "make verificar: todo en verde."; exit 0; }
printf 'make test / pnpm typecheck fallan. Corrígelo antes de terminar (o explica por qué no es tuyo):\n%s\n' \
  "$(tail -60 <<<"$out")" >&2
exit 2
