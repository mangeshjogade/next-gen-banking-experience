# Architecture and build plan

Companion to [DEMO_BRIEF.md](./DEMO_BRIEF.md). Verified against the A2UI v1.0 spec (stable, June 2026), `@a2ui/react` / `@a2ui/web_core` 0.17 and the `openai` Node SDK 7.x Realtime types.

## Stack

| Layer | Choice |
|---|---|
| Language | TypeScript everywhere, npm workspaces |
| Web | React + Vite, `@a2ui/react` + `@a2ui/web_core` (official renderer, A2UI v1.0), CSS variables for theming |
| Server | Node + Express, `openai` SDK, `ajv` for catalog validation |
| Voice | OpenAI Realtime API over WebRTC, model from `OPENAI_REALTIME_MODEL` (default `gpt-realtime-2.1`) |
| Tests | Vitest (unit), Playwright (e2e, runs in replay mode so it needs no network or API key) |

## Repository layout

```
web/                    React app (customer UI + presenter panel)
  src/a2ui/             Banking catalog React implementations, processor wiring
  src/realtime/         WebRTC session, data-channel event handling
  src/replay/           Recorder and offline player
  src/theme/            Theme tokens (brand re-skin lives here)
server/                 Express API
  src/realtime/         Client-secret minting, session instructions
  src/tools/            Agent tool handlers (read-only banking queries, drafts)
  src/payments/         Draft store, step-up verification, execution
  src/a2ui/             Catalog validation, A2UI message composition
  src/audit/            Audit log + SSE stream
  src/data/             Fake data seed (Maya Chen persona)
shared/                 Code and schemas used by both
  catalog/              Banking catalog JSON Schema (single source of truth)
  types/                Money, account, tool I/O types
replays/                Recorded demo sessions for offline mode (JSON)
```

## Runtime flow

```
Browser                                   Server                        OpenAI
  │ 1. passcode ─────────────────────────▶ │ set signed session cookie
  │ 2. POST /api/realtime/session ───────▶ │ POST /v1/realtime/client_secrets ──▶
  │ ◀──────────── ephemeral key (ek_…) ─── │ (instructions + tool list in session config)
  │ 3. WebRTC SDP to /v1/realtime/calls with ek_ ─────────────────────────────▶ │
  │ ◀═══════════ audio + data channel "oai-events" ═══════════════════════════▶ │
  │ 4. response.function_call_arguments.done (name, call_id, arguments)
  │ 5. POST /api/tools/:name ────────────▶ │ policy check → handler → audit
  │ ◀── { result (masked), a2ui: [...] } ─ │ A2UI validated against catalog
  │ 6. render a2ui via MessageProcessor
  │ 7. conversation.item.create (function_call_output) + response.create ───▶ │
```

- The OpenAI API key never leaves the server. The browser only receives a short-lived `ek_` key.
- The browser is a relay for tool calls; **all tool logic, data access and policy run on the server**.
- The audit panel subscribes to `GET /api/audit/stream` (SSE).

## How the agent builds UI (A2UI)

- **Banking catalog.** `shared/catalog/banking.catalog.json` is a JSON Schema catalog (A2UI v1.0 format, own `catalogId`) of high-level, bank-owned components, for example `BalanceSummary`, `AccountTile`, `CashFlowForecastChart`, `SpendBreakdown`, `MortgageSnapshot`, `InsightCallout`, `OptionCards`, `PaymentDraftReview`, `Receipt`, plus layout primitives reused from the A2UI basic catalog (`Column`, `Row`, `Card`, `Text`, `Button`, `Divider`).
- **The model composes, the server owns data.** The model calls one UI tool, `render_ui`, with a surface id and a flat A2UI component list that binds to data by JSON Pointer (`{"@path": "/business/forecast"}`). The server fills the surface's data model from its own fake-data store. The model never handles raw values it could misstate, and never sees unmasked identifiers.
- **Validation.** The server validates every A2UI message with `ajv` against the catalog before sending it to the browser. Unknown components, extra properties, raw HTML strings or script-like URLs are rejected, and the rejection is written to the audit log (this is the staged "injection attempt" in the demo). The browser's `MessageProcessor` is only registered with the banking catalog, so it is a second line of defence.
- **Live updates.** After a payment executes, the server pushes `updateDataModel` for the affected paths (balance, forecast) so charts update without the model re-rendering.

## Agent tools

Read-only, return masked data:
- `get_customer_overview`, `get_business_cashflow`, `get_cashflow_forecast`, `get_card_spend`, `get_mortgage`, `list_overdue_invoices`

Draft-only, never move money:
- `draft_transfer`, `draft_payment`, `draft_invoice_reminder`. Each creates a pending draft on the server with an idempotency key and returns a `PaymentDraftReview` surface.

UI:
- `render_ui` (see above).

There is **no execute tool**. Approval is a renderer action, not a model action.

## Step-up approval flow

1. `PaymentDraftReview` has an Approve button whose A2UI action (`approve_draft`, with the draft id in `context`) is handled by the web app, **not forwarded to the model**.
2. The web app opens a bank-owned step-up modal (simulated passkey/biometric prompt, with a demo one-time code as fallback) that the agent cannot render or trigger.
3. `POST /api/payments/:draftId/approve` with the step-up proof. The server verifies it, executes the draft atomically against the fake ledger (integer cents, idempotent on the draft id) and writes an audit record.
4. The web app tells the model the outcome with `conversation.item.create` so it can narrate, and the server pushes `updateDataModel` to refresh balances and the forecast.

## Audit trail

Every tool call, A2UI render, validation rejection, draft, step-up challenge and execution is appended to an in-memory, append-only log (who, what, data scopes, outcome, timestamp) and streamed to the presenter panel. No PII or full identifiers are logged.

## Offline replay

- **Record:** a dev-only toggle captures the session timeline (user and assistant transcripts, tool calls, A2UI messages, data-model updates, step-up events) with relative timestamps into `replays/<name>.json`. Assistant audio is optional and stored alongside.
- **Play:** a hidden hotkey switches the app to replay mode; the player feeds the recorded events through the same `MessageProcessor` and UI paths, with captions instead of live audio if no audio was recorded. No network calls.
- Playwright e2e tests run against replays, so CI needs no API key.

## Security and access (hosted mode)

- Shared passcode exchanged for a signed, httpOnly session cookie; all `/api` routes require it.
- Rate limit on `/api/realtime/session`; each Realtime session capped (for example 10 minutes); daily session-minute budget enforced server-side.
- `OpenAI-Safety-Identifier` header set on client-secret requests with a per-visitor hashed id.
- Secrets only from environment variables (`.env` locally, platform secrets when hosted); `.env.example` documents them.

## Theming

`web/src/theme/theme.json` holds brand name, logo path, colour palette, typography and radius, applied as CSS variables. The banking catalog components read only from these variables, so a re-skin is a config change.

## Build phases

1. **Scaffold:** workspaces, Vite app, Express server, shared types, lint/format/test tooling, theme tokens, fake-data seed.
2. **Voice loop:** passcode, client-secret minting, WebRTC connection, transcripts, text fallback, tool relay.
3. **A2UI:** banking catalog schema, React components, server validation, `render_ui`; hero moment 1.
4. **Money movement:** drafts, step-up modal, approval endpoint, ledger, live data updates; hero moment 2.
5. **Audit panel and presenter view:** SSE log, "how it works" overlays, staged injection attempt.
6. **Replay and hardening:** recorder, player, Playwright tests on replays, rate limits and budget, responsive polish.

## Risks

- **Voice latency when the model writes A2UI JSON.** Mitigated by high-level catalog components (small component lists) and speaking before rendering. Fallback: a `show_view` tool with server-side layout presets.
- **A2UI renderer is pre-1.0 (0.17).** Pin exact versions.
- **Realtime model names change.** The model is an environment variable.
