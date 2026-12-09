#!/usr/bin/env bash
# Smoke tests for the hook scripts. Run: .claude/hooks/test-hooks.sh
set -u
cd "$(dirname "$0")"
fail=0

check() { # name expected_exit script json
  local out
  echo "$4" | ./"$3" >/dev/null 2>&1
  out=$?
  if [ "$out" -eq "$2" ]; then echo "ok    $1"; else echo "FAIL  $1 (got $out, want $2)"; fail=1; fi
}

check "block .env edit"          2 protect-sensitive-files.sh '{"tool_input":{"file_path":"/x/.env"}}'
check "block .env.local edit"    2 protect-sensitive-files.sh '{"tool_input":{"file_path":"/x/.env.local"}}'
check "allow .env.example edit"  0 protect-sensitive-files.sh '{"tool_input":{"file_path":"/x/.env.example"}}'
check "block .pem edit"          2 protect-sensitive-files.sh '{"tool_input":{"file_path":"/x/certs/server.pem"}}'
check "allow source edit"        0 protect-sensitive-files.sh '{"tool_input":{"file_path":"/x/src/a.ts"}}'

check "block force-push main"    2 guard-bash.sh '{"tool_input":{"command":"git push --force origin main"}}'
check "block -f push master"     2 guard-bash.sh '{"tool_input":{"command":"git push -f origin master"}}'
check "allow feature push"       0 guard-bash.sh '{"tool_input":{"command":"git push -u origin feature/x"}}'
check "block rm -rf /"           2 guard-bash.sh '{"tool_input":{"command":"rm -rf /"}}'
check "allow rm -rf node_modules" 0 guard-bash.sh '{"tool_input":{"command":"rm -rf node_modules"}}'
check "block cat .env"           2 guard-bash.sh '{"tool_input":{"command":"cat .env"}}'
check "allow cat .env.example"   0 guard-bash.sh '{"tool_input":{"command":"cat .env.example"}}'

check "format missing file"      0 format-file.sh '{"tool_input":{"file_path":"/nope.ts"}}'

export CLAUDE_PROJECT_DIR=/repo
check "developer edits product"   0 factory-guard.sh '{"agent_type":"developer","tool_input":{"file_path":"/repo/server/src/a.ts"}}'
check "developer blocked on board" 2 factory-guard.sh '{"agent_type":"developer","tool_input":{"file_path":"/repo/docs/factory/board.json"}}'
check "tester edits test file"    0 factory-guard.sh '{"agent_type":"tester","tool_input":{"file_path":"/repo/server/src/a.test.ts"}}'
check "tester edits e2e dir"      0 factory-guard.sh '{"agent_type":"tester","tool_input":{"file_path":"/repo/web/e2e/demo.ts"}}'
check "tester blocked on product" 2 factory-guard.sh '{"agent_type":"tester","tool_input":{"file_path":"/repo/server/src/a.ts"}}'
check "orchestrator blocked"      2 factory-guard.sh '{"agent_type":"orchestrator","tool_input":{"file_path":"/repo/web/src/App.tsx"}}'
check "no agent blocked"          2 factory-guard.sh '{"tool_input":{"file_path":"/repo/web/src/App.tsx"}}'
check "no agent edits docs"       0 factory-guard.sh '{"tool_input":{"file_path":"/repo/docs/ARCHITECTURE.md"}}'
check "no agent edits .claude"    0 factory-guard.sh '{"tool_input":{"file_path":"/repo/.claude/agents/tester.md"}}'

exit $fail
