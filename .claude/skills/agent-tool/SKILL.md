---
name: agent-tool
description: Add or change a tool the Realtime voice agent can call (server handler, schema in the session config, policy, audit, masking). Use when the agent needs a new capability such as a new banking query or a new kind of draft.
---

# Add or change an agent tool

Tools are declared in the Realtime session config (server, `server/src/realtime/`) and executed on the server (`server/src/tools/`). The browser only relays: it receives `response.function_call_arguments.done` on the `oai-events` data channel, POSTs to `/api/tools/:name`, then returns the result with `conversation.item.create` (`function_call_output`, same `call_id`) and `response.create`.

## Rules

- **Category first.** Every tool is one of:
  - *read*: returns data, no side effects;
  - *draft*: creates a pending draft with an idempotency key, never moves money;
  - *ui*: `render_ui` only.
  Never add a tool that executes a payment, transfer or any irreversible change. Execution goes through the step-up approval flow (`server/src/payments/`), triggered by the customer in the UI.
- **Least data.** Return only the fields the agent needs to speak and compose UI. Identifiers are masked (last 4). Raw values for display go into the A2UI data model on the server side, not into the tool result.
- **Validate input** with a schema (shared types in `shared/types/`); reject unknown fields. Amounts are integer cents plus currency.
- **Audit.** Every call writes an audit record: tool name, category, data scopes touched, outcome, duration. Never log PII or full identifiers.
- **Description quality.** The tool `description` is what the model reads: say when to use it and when not to, in one or two sentences.

## Steps

1. Input/output types in `shared/types/tools.ts`.
2. Handler in `server/src/tools/<name>.ts`, registered in the tool registry with its category and data scopes.
3. Tool definition (`type: "function"`, `name`, `description`, JSON Schema `parameters`) added to the session config tool list.
4. If it returns UI, compose A2UI from catalog components only (see the `a2ui-catalog-component` skill); the server validates before sending.
5. Unit test the handler against the fake-data seed, including masking and rejection of bad input.
6. Run the `banking-code-review` skill on the diff.
