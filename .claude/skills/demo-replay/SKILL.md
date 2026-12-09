---
name: demo-replay
description: Record, update or debug an offline replay of a demo storyline (replays/*.json), used as the no-network fallback during the live pitch and by the Playwright e2e tests. Use after changing UI, tools or the demo script in a way that affects a recorded storyline.
---

# Record or update a demo replay

Replays live in `replays/<storyline>.json` and are played by `web/src/replay/`. They contain a timeline of events with relative timestamps: user and assistant transcripts, tool calls and results, A2UI messages, data-model updates and step-up events. Optional assistant audio sits next to the JSON.

## Recording (needs a real API key, so the user does this)

Recording a fresh replay needs a live Realtime session. Ask the user to:
1. Run the app locally with their `OPENAI_API_KEY` in `.env`.
2. Turn on the dev-only recorder, run the storyline from `docs/DEMO_BRIEF.md`, and save.

Do not fabricate a recording by hand-writing assistant turns and presenting it as real.

## Editing an existing replay (fine to do directly)

Small edits are fine when the storyline is unchanged but the UI contract moved, for example a renamed catalog prop or a new data-model path:
- Keep event order and timestamps.
- Every A2UI message in the replay must still pass server catalog validation: run the replay validation test.
- Keep fake data consistent with `server/src/data/` (same balances, names, invoice numbers).

## Checks

- Replay validation test passes (all A2UI messages valid against the current catalog).
- Playwright e2e for the storyline passes in replay mode.
- Play it once end to end in the browser with the hidden hotkey, and confirm it needs no network.
