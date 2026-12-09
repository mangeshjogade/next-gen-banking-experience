# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project status

The repository is being bootstrapped: there is no application code, build, lint or test setup yet. When the stack is chosen, add the real commands here (install, dev server, build, lint, full test run, single test).

## Claude Code setup

Shared configuration lives in `.claude/` and is committed; personal overrides go in `.claude/settings.local.json` or `CLAUDE.local.md` (both gitignored).

### Hooks (`.claude/settings.json`, scripts in `.claude/hooks/`)
- `protect-sensitive-files.sh` (PreToolUse on Edit/Write): blocks edits to `.env*` (except `.env.example`/`.sample`/`.template`), key/cert files, `credentials.json`, `secrets.*`, Terraform state and anything under `.git/`. If a block is wrong, ask the user rather than working around it.
- `guard-bash.sh` (PreToolUse on Bash): blocks force-pushes to main/master/develop/release branches, `rm -rf` of `/`, `~`, `.` or `*`, and printing `.env` files. It matches on the raw command text, so a command that merely contains such a string (e.g. in an `echo`) is blocked too; put test inputs in a script file.
- `format-file.sh` (PostToolUse on Edit/Write): formats the edited file with the project's own formatter if installed (Prettier from `node_modules`, ruff/black, gofmt, rustfmt); no-op otherwise.

Hooks need `jq`; without it they print a warning and allow the call. Exit code 2 from a PreToolUse hook blocks the call. Hook tests: `.claude/hooks/test-hooks.sh`.

### Skills (`.claude/skills/`)
- `banking-code-review`: checklist review of a diff for money arithmetic, idempotency, PII, authorization and audit rules. Run it before committing changes that touch payments, balances, accounts or customer data.

## Domain rules

These apply to all code in this repo (details in the `banking-code-review` skill):
- Money is integer minor units or a decimal type, always paired with a currency; never binary floating point.
- Never log or expose PII, PAN, CVV, credentials or OTPs; never persist CVV.
- Money-moving operations must be idempotent and atomic, and must write audit records.
