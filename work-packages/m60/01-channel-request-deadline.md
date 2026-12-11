# WP-M60-01: every notification channel ends a request that never answers

format: ctx-256k
status: done
depends-on: WP-M14-53
phase: 60
milestone: m60
context-budget: 40k tokens
spec: specs/10-notifications.md
spec-lines: 80
changed-lines: 260

files-read:

- PLAN.md §11, §17
- apps/api/src/notifications/channels/ntfy.ts
- apps/api/src/notifications/outbox.ts

files-write:

- apps/api/src/notifications/channels/deadline.ts
- apps/api/src/notifications/channels/telegram.ts
- apps/api/src/notifications/channels/matrix.ts
- apps/api/src/notifications/channels/signal.ts
- apps/api/src/notifications/channels/whatsapp.ts
- apps/api/src/notifications/channels/m365.ts
- apps/api/src/notifications/channels/email.ts
- apps/api/src/integrations/bmacloud/client.ts
- apps/api/src/notifications/channels/__tests__/deadline.test.ts

interfaces:

- `withDeadline(fetchImpl, onTimeout, timeoutMs?)`, `CHANNEL_TIMEOUT_MS` (10 s)
- machine code `http_timeout` for Telegram, Matrix, Signal, WhatsApp and Microsoft 365
- `SMTP_TIMEOUT_MS` (20 s), `BMA_TIMEOUT_MS` (30 s)

## Task

Only ntfy had a deadline (WP-M14-53). Every other channel called `fetch` without
one, and the outbox drains its rows one after the other: a bridge that accepts
the connection and never answers held every other alarm back for the five
minutes of the undici defaults, three times per row.

1. `withDeadline` wraps a transport: the request is aborted through its signal
   after `CHANNEL_TIMEOUT_MS` and the deadline is raced as well, so a transport
   that ignores the signal still ends; the caller builds the error with its own
   class and the code `http_timeout`.
2. Telegram, Matrix, Signal, WhatsApp and every Graph request of Microsoft 365
   use it.
3. SMTP gets `connectionTimeout`, `greetingTimeout` and `socketTimeout` of 20 s
   instead of the minutes of nodemailer; the BMAcloud client gets 30 s.
4. Tests: a hanging transport ends as `http_timeout` for every bridge channel;
   other errors pass unchanged; a request in time is untouched.

## Non-goals

- ntfy keeps its own deadline and its tests.
- No configurable deadline per installation (the ten seconds of ntfy proved enough).
- The outbox loop itself is unchanged (WP-M60-06 wakes it).

## Acceptance

```bash
npm run check
```

## Handoff

- The text of `http_timeout` already exists in the channel administration.
