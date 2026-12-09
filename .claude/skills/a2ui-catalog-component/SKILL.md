---
name: a2ui-catalog-component
description: Add or change a component in the bank's trusted A2UI catalog (schema, React implementation, server validation, agent instructions). Use when the agent needs a new kind of on-screen card, chart or form, or when an existing catalog component's properties change.
---

# Add or change an A2UI catalog component

The banking catalog is the security boundary for agent-generated UI: the agent can only render what is in it. Keep components **high-level and bank-owned** (e.g. `CashFlowForecastChart`, not a generic `SvgPath`), so the agent's component lists stay small and it cannot assemble arbitrary UI.

Protocol: A2UI v1.0. Renderer: `@a2ui/react` with `MessageProcessor` from `@a2ui/web_core`. Read `docs/ARCHITECTURE.md` ("How the agent builds UI") first.

## Steps

1. **Schema** in `shared/catalog/banking.catalog.json`, under `components`:
   - `"component": {"const": "<Name>"}` discriminator, `"additionalProperties": false`.
   - Data-carrying props accept a binding (`{"@path": "/..."}`) so values come from the server's data model, not from the model's text. Literal strings only for labels and titles.
   - No prop may accept HTML, CSS, script, or arbitrary URLs. Use enums for variants and icons.
   - Money props are objects `{ amountMinor: integer, currency: "USD" }`, never floats.
   - Single child: `child` (id). Multiple: `children` (array of ids or a template).
2. **React implementation** in `web/src/a2ui/components/<Name>.tsx`, registered in the banking catalog passed to the `MessageProcessor`. Style only with theme CSS variables (`web/src/theme/`); responsive for phone and desktop. Format money with the shared money formatter. Mask identifiers (show last 4 only).
3. **Actions**: if the component has buttons, give each A2UI action an explicit `event.name`. Decide where it is handled: actions that approve or move money (`approve_draft`) are handled by the web app and the server, and are **never forwarded to the model**.
4. **Agent instructions**: add one line describing when to use the component and its key props to the catalog's `instructions` field (it is fed into the Realtime session instructions).
5. **Tests**:
   - Server validation test: a valid instance passes; an instance with an extra prop, an HTML string or an unknown component is rejected and produces an audit entry.
   - Component render test with a sample data model.
6. If the component appears in a demo storyline, re-record the affected replay (see the `demo-replay` skill).
