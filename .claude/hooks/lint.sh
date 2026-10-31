#!/usr/bin/env bash
# PostToolUse(Edit|Write|MultiEdit): formatea y revisa el archivo recién guardado.
# exit 2 = stderr le llega a Claude para que lo corrija (el archivo ya se escribió).
f=$(jq -r '.tool_input.file_path // empty')
[ -f "$f" ] || exit 0
cd "$CLAUDE_PROJECT_DIR" || exit 0
rel=${f#"$PWD"/}
problems=""
flag() { problems+="- $1"$'\n'"$2"$'\n'; }

case $rel in
  *.go) err=$(gofmt -w "$f" 2>&1) || flag "gofmt no pudo formatearlo (error de sintaxis)" "$err" ;;
  *.json) jq empty "$f" 2>/dev/null || flag "JSON inválido" "$(jq empty "$f" 2>&1)" ;;
esac

case $rel in
  worker/*.ts|packages/*.ts)
    hits=$(grep -nE '^\s*(export\s+)?(declare\s+)?(const\s+)?enum\s|^\s*(export\s+)?namespace\s' "$f") &&
      flag "enum/namespace no es sintaxis borrable; Node no lo ejecuta sin build. Usa un objeto 'as const' o un union type." "$hits"
    hits=$(grep -nE "(from|import)\s*\(?\s*['\"]\.\.?/[^'\"]*['\"]" "$f" | grep -vE "\.(ts|json)['\"]") &&
      flag "imports relativos sin extensión .ts" "$hits" ;;
esac

case $rel in
  apps/sobremesa-app/*.ts|apps/sobremesa-app/*.tsx)
    # ponytail: solo si la app ya tiene dependencias instaladas; antes del scaffold no hay nada que correr.
    bin=apps/sobremesa-app/node_modules/.bin
    if [ -x "$bin/eslint" ]; then
      "$bin/prettier" --write --log-level warn "$f" >/dev/null 2>&1
      err=$(cd apps/sobremesa-app && ./node_modules/.bin/eslint --fix "${f#"$PWD/apps/sobremesa-app/"}" 2>&1) ||
        flag "eslint encontró problemas que no pudo corregir solo" "$err"
    fi ;;
esac

case $rel in
  worker/src/llm.ts|worker/src/llm.test.ts) ;;
  *.ts|*.tsx|*.go)
    hits=$(grep -nE 'api\.anthropic\.com|api\.openai\.com|generativelanguage\.googleapis|@anthropic-ai/|["'\'']openai["'\'']' "$f") &&
      flag "llamada a proveedor de LLM fuera de worker/src/llm.ts (LLM solo como último recurso, desde el worker)" "$hits" ;;
esac

[ -z "$problems" ] && exit 0
printf 'Revisión de %s:\n%s' "$rel" "$problems" >&2
exit 2
