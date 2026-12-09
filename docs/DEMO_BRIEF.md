# Demo brief: reimagining the banking experience with real-time AI

## Purpose

A demo for C-level executives showing how next-generation AI tools (the OpenAI Realtime API for live voice, and the A2UI protocol for agent-generated interfaces) can deliver a banking experience that is both **rich** and **secure**. All data is fake.

## Audience and delivery

- **Live pitch:** run locally on a presenter laptop and projected, following a scripted storyline.
- **Follow-up:** a hosted URL that executives can try themselves, protected by a shared passcode, with a session time cap and a daily usage budget. Hosting platform to be decided later.
- **Resilience:** an offline replay mode (hidden hotkey) plays recorded turns and UI with no network, in case the API or venue Wi-Fi fails.

## Persona (fictional)

**Maya Chen**, owner of **Ember & Oak Coffee Roasters**, a specialty roastery in the US. Maya is three customers in one:

| Relationship | Product | Story hooks |
|---|---|---|
| Small business | Business checking + business savings | Café card-terminal income, wholesale café clients on net-30 invoices (two overdue), seasonal green-bean shipments, payroll for 6 staff |
| Credit card consumer | Personal rewards credit card | Mixed spend, some of it business purchases that should be separated |
| Home loan | 30-year fixed mortgage | Balance, rate, next payment, years remaining |

Market conventions: USD, US terminology (checking, ACH, mortgage), US number and date formats.

## Interaction model

Voice first, with text as a fallback. Maya speaks naturally; the assistant replies **by voice and** by composing rich on-screen UI (cards, charts, forms) from the bank's trusted component catalog. Responsive for phone and desktop.

## Hero moments

### 1. One view of everything
Maya: *"How am I doing this month?"*
The assistant gives a spoken summary and builds a dashboard: business cash position and trend, card spend split business vs personal, mortgage balance and next payment, and one proactive insight.

### 2. Business cash-flow help
Maya: *"Can I afford the green-bean shipment next week?"*
1. The assistant forecasts the next 30 days and shows a shortfall on a chart.
2. It proposes options: nudge two overdue wholesale clients, move funds from savings, or a short-term line of credit.
3. Maya picks "move from savings and pay the supplier"; the assistant drafts the transfer and the supplier payment as a review form.
4. Maya confirms with **step-up authentication**; money moves; a receipt card appears and the forecast chart updates live.

## Security, visible on screen

1. **Step-up authentication on money movement.** The assistant can only *draft* a payment. Execution happens only when Maya approves it in a bank-owned confirmation card plus step-up check. The model has no tool that moves money.
2. **Trusted component catalog.** The assistant can only render pre-approved bank components through A2UI. Anything outside the catalog (including attempts to inject HTML or script) is rejected, and the rejection appears in the audit log. The demo stages one such attempt.
3. **Audit trail panel.** A live side panel logs every tool call, the data scopes it touched, every UI the agent rendered and every decision, for explainability.

Also built in, though not a hero moment: account and card numbers are masked, and the model only ever sees masked identifiers.

## Branding

Re-skinnable. Ships with a neutral placeholder brand ("Demo Bank") driven by theme tokens (colours, logo, typography, radius) so the institution's brand can be applied internally without code changes.

## Out of scope

Real customer data, real payment rails, real authentication providers, production compliance certification.
