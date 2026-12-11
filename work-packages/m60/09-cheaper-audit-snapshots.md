# WP-M60-09: the protocol reads the target of a write once

format: ctx-256k
status: done
depends-on: WP-M60-08
phase: 60
milestone: m60
context-budget: 30k tokens
spec: docs/DECISIONS/0071-the-protocol-of-the-instance.md
spec-lines: 40
changed-lines: 120

files-read:

- apps/api/src/audit/routes.ts

files-write:

- apps/api/src/audit/recorder.ts
- apps/api/src/audit/__tests__/audit.integration.spec.ts
- apps/api/src/audit/__tests__/answer-is-the-target.test.ts

interfaces:

- `answerIsTheTarget(before, answered)`

## Task

The protocol read the target of every `PUT`, `PATCH` and `DELETE` before and
after the write with an internal `GET`; a target without a single read searched
the whole parent list, so a write could cost four internal requests.

1. When the answer of the write is the target itself — an object with exactly the
   keys of the snapshot before — it is the state after the write; the second
   read is skipped. Any other answer (a `204`, `{ id }`, another shape) still
   reads again, so no diff gets worse.
2. A parent list past the payload limit (256 KB) is not searched; the entry then
   carries the body of the request, as a `POST` does.

## Non-goals

- No read per route straight from the database (`config.audit.read`): the two
  steps above remove the second read for every route that answers with its target.

## Acceptance

```bash
npm run check
```

## Handoff

- A route answering `204` still reads twice; a direct read can follow if the
  protocol shows up in a profile.
