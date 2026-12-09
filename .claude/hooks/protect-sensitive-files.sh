#!/usr/bin/env bash
# PreToolUse (Edit|Write|MultiEdit): block writes to secrets and credential files.
# Exit 2 = block the tool call; stderr is shown to Claude.
set -euo pipefail

if ! command -v jq >/dev/null 2>&1; then
  echo "protect-sensitive-files: jq not installed, skipping check" >&2
  exit 0
fi

file_path=$(jq -r '.tool_input.file_path // empty')
[ -z "$file_path" ] && exit 0
name=$(basename "$file_path")

case "$name" in
  .env.example|.env.sample|.env.template) exit 0 ;;
  .env|.env.*|*.pem|*.key|*.p12|*.pfx|*.jks|*.keystore|id_rsa*|id_ed25519*|credentials.json|secrets.*|*.tfstate|*.tfstate.*)
    echo "Blocked: '$file_path' looks like a secrets/credentials file. Edit it manually, or use a *.example template instead." >&2
    exit 2 ;;
esac

case "$file_path" in
  */.git/*)
    echo "Blocked: do not edit files inside .git/ directly." >&2
    exit 2 ;;
esac

exit 0
