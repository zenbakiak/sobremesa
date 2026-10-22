#!/usr/bin/env bash
# PreToolUse(Edit|Write|MultiEdit): niega ediciones que rompen reglas del proyecto.
# exit 2 = la herramienta no corre y stderr le llega a Claude como motivo.
f=$(jq -r '.tool_input.file_path // empty')
[ -n "$f" ] || exit 0
cd "$CLAUDE_PROJECT_DIR" || exit 0
rel=${f#"$PWD"/}
deny() { echo "Bloqueado ($rel): $1" >&2; exit 2; }

case ${rel##*/} in
  .env.example) ;;
  .env|.env.*) deny "los secretos los edita una persona, no un agente. Documenta la variable en .env.example." ;;
esac

case $rel in
  */pb_data/*|pb_data/*) deny "es la base de datos local; cámbiala con una migración o vía la API." ;;
  server/migrations/*)
    # Versionado en HEAD = ya aplicado en alguna base. collections.json y seed_*.json los embebe 1_initial/2_nutrition.
    git cat-file -e "HEAD:$rel" 2>/dev/null &&
      deny "migración ya versionada (o archivo que una embebe). Crea una nueva: server/migrations/N_descripcion.go." ;;
esac
exit 0
