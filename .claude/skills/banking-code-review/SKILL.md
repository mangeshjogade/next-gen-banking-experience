---
name: banking-code-review
description: Review code changes against banking-specific correctness and compliance rules (money arithmetic, PII handling, idempotency, auditability, authorization). Use when reviewing a diff or PR, or before committing code that touches payments, balances, accounts, customer data or authentication.
---

# Banking code review

Review the current diff (`git diff` plus staged changes, or the PR/branch the user names) against the checklist below. Report only real findings, each with `file:line`, what is wrong, and the concrete failure it causes. Rank most severe first. If nothing is found, say so.

## Checklist

### Money
- Amounts are never stored or computed as binary floating point (`float`, `double`, JS `number` for arithmetic). Use integer minor units (cents) or a decimal type.
- Every amount carries its currency; no arithmetic across currencies without an explicit conversion.
- Rounding mode is explicit (e.g. banker's rounding) and happens once, at a defined boundary.
- Debits and credits balance; no path creates or loses money (partial failure, retries, early returns).

### Idempotency and concurrency
- Payment/transfer endpoints accept an idempotency key and return the original result on replay.
- Balance updates are atomic (transaction, row lock, or optimistic version check); no read-modify-write races.
- External calls (payment rails, card networks) are not repeated blindly on timeout.

### Customer data (PII)
- No PII, account numbers, card numbers (PAN), CVV, passwords, tokens or OTPs in logs, error messages, analytics events or URLs.
- PAN/account numbers are masked in UI and responses except where strictly required.
- CVV is never persisted.

### Authorization
- Every account/transaction access checks that the caller owns or is permitted to access that resource (no IDOR via path/query ids).
- Sensitive actions (adding payees, changing limits, contact details) require step-up auth where the product defines it.

### Auditability
- State changes to accounts, payments and limits write an audit record (who, what, when, before/after).
- Ledger/transaction records are append-only; corrections are new entries, not updates or deletes.

### Input and errors
- Amounts validated: positive, within limits, correct precision for the currency.
- Errors returned to clients do not leak internals (stack traces, SQL, other customers' data).
