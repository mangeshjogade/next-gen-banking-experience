#!/usr/bin/env bash
# PreToolUse (Bash): block clearly destructive or secret-leaking commands.
# Exit 2 = block the tool call; stderr is shown to Claude.
set -euo pipefail

if ! command -v jq >/dev/null 2>&1; then
  echo "guard-bash: jq not installed, skipping check" >&2
  exit 0
fi

cmd=$(jq -r '.tool_input.command // empty')
[ -z "$cmd" ] && exit 0

block() { echo "Blocked: $1" >&2; exit 2; }

# Force-push to protected branches
if echo "$cmd" | grep -Eq 'git\s+push\b.*(--force\b|--force-with-lease\b|\s-f\b)' &&
   echo "$cmd" | grep -Eq '\b(main|master|develop|release[/-][^ ]*)\b'; then
  block "force-push to a protected branch (main/master/develop/release). Ask the user first."
fi

# Recursive delete of root, home or the whole project
if echo "$cmd" | grep -Eq 'rm\s+(-[a-zA-Z]*r[a-zA-Z]*f|-[a-zA-Z]*f[a-zA-Z]*r)[a-zA-Z]*\s+(/|~|\$HOME|\.|\*)(\s|$)'; then
  block "recursive delete of /, ~, . or *."
fi

# Printing secret files to the transcript
if echo "$cmd" | grep -Eq '\b(cat|less|more|head|tail|bat)\b[^|;&]*(^|[ /])\.env(\s|$|\.(local|prod|production|staging))'; then
  block "reading .env files into the transcript. Reference variable names instead of values."
fi

exit 0
