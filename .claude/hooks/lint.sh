#!/usr/bin/env bash
# PostToolUse(Edit|Write|MultiEdit): adaptador de Claude Code para scripts/agentes/lint.sh.
# exit 2 = stderr le llega a Claude para que lo corrija (el archivo ya se escribió).
f=$(jq -r '.tool_input.file_path // empty')
[ -n "$f" ] || exit 0
exec "$CLAUDE_PROJECT_DIR/scripts/agentes/lint.sh" "$f"
