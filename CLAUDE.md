# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

An executive demo of a reimagined banking experience: a voice-first assistant (OpenAI Realtime API over WebRTC) that composes rich, secure UI through the A2UI v1.0 protocol, for a fictional customer who is a small-business owner, credit card holder and mortgage customer. All data is fake. Read `docs/DEMO_BRIEF.md` (persona, storyline, security moments) and `docs/ARCHITECTURE.md` (design and build phases) before making changes.

## Commands

npm workspaces `shared/` (`@ngb/shared`, builds to `dist/`, consumed by both others), `server/` (`@ngb/server`, Express) and `web/` (`@ngb/web`, React + Vite). Dependency versions are pinned exactly. Run from the repo root:

- Install: `npm install`
- Dev (server on :8787 via `tsx watch`, Vite on :5173 proxying `/api`): `npm run dev`
- Build: `npm run build` (builds `shared` first; `build`, `typecheck` and `test` all rebuild `shared` so its `dist/` is current)
- Lint: `npm run lint` (ESLint flat config, `eslint.config.js`)
- Typecheck: `npm run typecheck`
- Full test run: `npm test`
- Single Vitest test by name: `npm test -w @ngb/web -- -t "renders the app shell"` (swap `@ngb/web` for `@ngb/server` or `@ngb/shared`; run `npm run build:shared` first if `shared/dist` is missing)
- Format: `npm run format` (Prettier; `npm run format:check` to verify)
- Playwright in replay mode: not set up yet (later task).

## Architecture rules that span files

- **The OpenAI key stays on the server.** The browser gets only a short-lived `ek_` key from `POST /api/realtime/session` (which calls `/v1/realtime/client_secrets`). The model is set by `OPENAI_REALTIME_MODEL`.
- **The browser relays tool calls; the server does everything else.** Tool calls arrive on the `oai-events` data channel and are POSTed to `/api/tools/:name`; handlers, data access, policy and audit live in `server/`.
- **The banking A2UI catalog is the UI security boundary.** `shared/catalog/banking.catalog.json` is the single source of truth. The server validates every A2UI message with ajv before sending it, and the web `MessageProcessor` is registered only with this catalog. The model lays out components and binds them to data paths; the server fills the data model.
- **The model never moves money.** Tools are read, draft or `render_ui` only. Execution happens only through the customer's approval action plus step-up check (`server/src/payments/`); approval actions are never forwarded to the model.
- **Everything the agent does is audited** to an append-only log streamed to the presenter panel over SSE.
- **Offline replay must keep working.** UI or tool changes that affect a storyline need the replay updated (`demo-replay` skill). Playwright e2e runs on replays, so tests need no API key.
- **Branding is theme tokens only** (`web/src/theme/`); components never hard-code colours or the brand name ("Demo Bank" placeholder).

## Software factory (all work goes through it)

Every change to the product is planned, built, verified and tracked by three agents (`.claude/agents/`):

| Agent | Model | Role |
|---|---|---|
| `orchestrator` | Opus | Main session (`"agent": "orchestrator"` in `.claude/settings.json`). Plans tasks, delegates, reviews diffs, commits. Has no Edit/Write tools and may spawn only `developer` and `tester`. |
| `developer` | Sonnet | Implements one task by id, then moves it to `testing`. Does not commit. |
| `tester` | Haiku | Writes and runs tests against the task's acceptance criteria and reports PASS/FAIL. Can edit test files only. |

Task lifecycle: `backlog → in_progress → testing → done`, with `rework` (tester FAIL) and `blocked` (after 3 attempts or a missing decision). A task is `done` only after a tester PASS and the orchestrator's review; commits start with the task id (`T-004: ...`).

- **Board and log** live in `docs/factory/board.json` and `docs/factory/activity.jsonl`, and are written only by the CLI `node scripts/factory.mjs add|move|note|list|show` (always pass `--by <agent>`). A file lock serialises parallel writers.
- **Live dashboard:** `node scripts/factory.mjs serve`, then open http://localhost:4400 (`docs/factory/index.html`, polls every 2 s).
- **Activity capture:** hooks call `node scripts/factory.mjs hook` on SubagentStart/SubagentStop and on Edit/Write/Bash/Agent tool use, tagged with the hook's `agent_type` (`main` when no agent is set).
- **Enforcement:** `factory-guard.sh` blocks product-code edits by anyone except the developer (and test-file edits by the tester). Sessions without the orchestrator agent may edit only factory and tooling files (`.claude/`, `docs/`, `CLAUDE.md`, `scripts/factory.mjs`). Claude Code reads the `agent` setting at session start, so a session that was already running when it was added is not the orchestrator.

## Claude Code setup

Shared configuration lives in `.claude/` and is committed; personal overrides go in `.claude/settings.local.json` or `CLAUDE.local.md` (both gitignored).

### Hooks (`.claude/settings.json`, scripts in `.claude/hooks/`)
- `protect-sensitive-files.sh` (PreToolUse on Edit/Write): blocks edits to `.env*` (except `.env.example`/`.sample`/`.template`), key/cert files, `credentials.json`, `secrets.*`, Terraform state and anything under `.git/`. If a block is wrong, ask the user rather than working around it.
- `guard-bash.sh` (PreToolUse on Bash): blocks force-pushes to main/master/develop/release branches, `rm -rf` of `/`, `~`, `.` or `*`, and printing `.env` files. It matches on the raw command text, so a command that merely contains such a string (e.g. in an `echo`) is blocked too; put test inputs in a script file.
- `factory-guard.sh` (PreToolUse on Edit/Write): factory role enforcement, see above.
- `format-file.sh` (PostToolUse on Edit/Write): formats the edited file with the project's own formatter if installed (Prettier from `node_modules`, ruff/black, gofmt, rustfmt); no-op otherwise.

Hooks need `jq`; without it they print a warning and allow the call. Exit code 2 from a PreToolUse hook blocks the call. Hook tests: `.claude/hooks/test-hooks.sh`.

### Skills (`.claude/skills/`)
- `banking-code-review`: checklist review of a diff for money arithmetic, idempotency, PII, authorization and audit rules. Run it before committing changes that touch payments, balances, accounts or customer data.
- `a2ui-catalog-component`: add or change a component in the banking catalog (schema, React implementation, validation tests, agent instructions).
- `agent-tool`: add or change a Realtime agent tool (category, masking, schema, audit).
- `demo-replay`: record or update offline replays. Recording needs a live API key, so the user records; never hand-write assistant turns and present them as a real recording.

## Domain rules

These apply to all code in this repo (details in the `banking-code-review` skill):
- Money is integer minor units or a decimal type, always paired with a currency; never binary floating point.
- Never log or expose PII, PAN, CVV, credentials or OTPs; never persist CVV.
- Money-moving operations must be idempotent and atomic, and must write audit records.
