#!/usr/bin/env bash
# PostToolUse (Edit|Write|MultiEdit): format the edited file with the project's own
# formatter, if one is installed. Never fails the tool call.
set -uo pipefail

command -v jq >/dev/null 2>&1 || exit 0
file_path=$(jq -r '.tool_input.file_path // empty')
[ -z "$file_path" ] || [ ! -f "$file_path" ] && exit 0

root="${CLAUDE_PROJECT_DIR:-$(pwd)}"
cd "$root" || exit 0

case "$file_path" in
  *.js|*.jsx|*.ts|*.tsx|*.mjs|*.cjs|*.json|*.css|*.scss|*.md|*.yml|*.yaml|*.html)
    [ -x node_modules/.bin/prettier ] && node_modules/.bin/prettier --write --log-level warn "$file_path" >/dev/null 2>&1 ;;
  *.py)
    if command -v ruff >/dev/null 2>&1; then ruff format -q "$file_path"
    elif command -v black >/dev/null 2>&1; then black -q "$file_path"; fi ;;
  *.go)
    command -v gofmt >/dev/null 2>&1 && gofmt -w "$file_path" ;;
  *.rs)
    command -v rustfmt >/dev/null 2>&1 && rustfmt --edition 2021 "$file_path" ;;
esac

exit 0
