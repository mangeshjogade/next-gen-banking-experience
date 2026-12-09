#!/usr/bin/env bash
# PreToolUse (Edit|Write|MultiEdit|NotebookEdit): enforce the software factory roles.
#   developer       -> may edit anything except the factory board/activity files
#   tester          -> may edit test files only
#   anyone else     -> (orchestrator, or a session started without the factory agent)
#                      may edit only factory/tooling files, never product code
# Exit 2 = block the tool call; stderr is shown to Claude.
set -euo pipefail

if ! command -v jq >/dev/null 2>&1; then
  echo "factory-guard: jq not installed, skipping check" >&2
  exit 0
fi

input=$(cat)
file_path=$(jq -r '.tool_input.file_path // .tool_input.notebook_path // empty' <<<"$input")
agent=$(jq -r '.agent_type // empty' <<<"$input")
[ -z "$file_path" ] && exit 0

root="${CLAUDE_PROJECT_DIR:-$(pwd)}"
rel="${file_path#"$root"/}"

case "$rel" in
  docs/factory/board.json|docs/factory/activity.jsonl)
    echo "Blocked: $rel is written only by the factory CLI (node scripts/factory.mjs ...)." >&2
    exit 2 ;;
esac

case "$agent" in
  developer)
    exit 0 ;;
  tester)
    case "$rel" in
      *.test.*|*.spec.*|tests/*|*/tests/*|test/*|*/test/*|__tests__/*|*/__tests__/*|e2e/*|*/e2e/*|fixtures/*|*/fixtures/*)
        exit 0 ;;
    esac
    echo "Blocked: the tester may only edit test files, not '$rel'. Report the defect to the orchestrator instead of fixing product code." >&2
    exit 2 ;;
  *)
    case "$rel" in
      .claude/*|docs/*|CLAUDE.md|CLAUDE.local.md|scripts/factory.mjs|.gitignore|/tmp/*)
        exit 0 ;;
    esac
    case "$file_path" in
      /tmp/*) exit 0 ;;
    esac
    echo "Blocked: all product work goes through the software factory. Add a task with 'node scripts/factory.mjs add ...' and delegate it to the developer subagent (agent: ${agent:-none})." >&2
    exit 2 ;;
esac
