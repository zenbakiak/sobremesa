#!/usr/bin/env bash
# Uso: guard.sh ARCHIVO... — falla (exit 2) si algún archivo es de los que nadie edita a mano.
# Lo usan `make verificar`, el hook de git pre-commit y el hook PreToolUse de Claude Code.
cd "$(git rev-parse --show-toplevel)" || exit 0
status=0
for f in "$@"; do
  rel=${f#"$PWD"/}
  deny() { echo "Bloqueado ($rel): $1" >&2; status=2; }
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
done
exit $status
