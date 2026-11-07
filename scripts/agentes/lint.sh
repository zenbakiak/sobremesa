#!/usr/bin/env bash
# Uso: lint.sh ARCHIVO... — formatea y revisa cada archivo; exit 2 con la lista de problemas en stderr.
# Lo usan `make verificar` y el hook PostToolUse de Claude Code.
cd "$(git rev-parse --show-toplevel)" || exit 0
problems=""
for f in "$@"; do
  rel=${f#"$PWD"/}
  [ -f "$rel" ] || continue
  flag() { problems+="- $rel: $1"$'\n'"$2"$'\n'; }

  case $rel in
    *.go) err=$(gofmt -w "$rel" 2>&1) || flag "gofmt no pudo formatearlo (error de sintaxis)" "$err" ;;
    *.json) jq empty "$rel" 2>/dev/null || flag "JSON inválido" "$(jq empty "$rel" 2>&1)" ;;
  esac

  case $rel in
    worker/*.ts|packages/*.ts)
      hits=$(grep -nE '^\s*(export\s+)?(declare\s+)?(const\s+)?enum\s|^\s*(export\s+)?namespace\s' "$rel") &&
        flag "enum/namespace no es sintaxis borrable; Node no lo ejecuta sin build. Usa un objeto 'as const' o un union type." "$hits"
      hits=$(grep -nE "(from|import)\s*\(?\s*['\"]\.\.?/[^'\"]*['\"]" "$rel" | grep -vE "\.(ts|json)['\"]") &&
        flag "imports relativos sin extensión .ts" "$hits" ;;
  esac

  case $rel in
    apps/sobremesa-app/*.ts|apps/sobremesa-app/*.tsx)
      # ponytail: solo si la app ya tiene dependencias instaladas; antes de `make setup` no hay nada que correr.
      bin=apps/sobremesa-app/node_modules/.bin
      if [ -x "$bin/eslint" ]; then
        "$bin/prettier" --write --log-level warn "$rel" >/dev/null 2>&1
        err=$(cd apps/sobremesa-app && ./node_modules/.bin/eslint --fix "${rel#apps/sobremesa-app/}" 2>&1) ||
          flag "eslint encontró problemas que no pudo corregir solo" "$err"
      fi ;;
  esac

  case $rel in
    worker/src/llm.ts|worker/src/llm.test.ts) ;;
    *.ts|*.tsx|*.go)
      hits=$(grep -nE 'api\.anthropic\.com|api\.openai\.com|generativelanguage\.googleapis|@anthropic-ai/|["'\'']openai["'\'']' "$rel") &&
        flag "llamada a proveedor de LLM fuera de worker/src/llm.ts (LLM solo como último recurso, desde el worker)" "$hits" ;;
  esac
done

[ -z "$problems" ] && exit 0
printf 'Revisión:\n%s' "$problems" >&2
exit 2
