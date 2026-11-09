#!/usr/bin/env bash
# PreToolUse(Edit|Write|MultiEdit): adaptador de Claude Code para scripts/agentes/guard.sh.
# exit 2 = la herramienta no corre y stderr le llega a Claude como motivo.
f=$(jq -r '.tool_input.file_path // empty')
[ -n "$f" ] || exit 0
exec "$CLAUDE_PROJECT_DIR/scripts/agentes/guard.sh" "$f"
