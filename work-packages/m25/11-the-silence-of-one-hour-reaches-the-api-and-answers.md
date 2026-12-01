# WP-M25-11: the silence of one hour reaches the API and answers

format: ctx-256k
status: done
depends-on: WP-M25-06 (the band of the alarm in the shell), WP-M25-10 (the alarm band asks the API without a second prefix)
phase: 25
milestone: m25
context-budget: 40k tokens
spec: specs/10-notifications.md §11.17 (the alarm of the instance, ADR-0048)
spec-lines: 40
changed-lines: 120

files-read:

- apps/web/src/components/alarm-banner.tsx — the band of the alarm
- apps/web/src/lib/api.ts — `apiFetch` and the base of the API
- apps/web/src/components/**tests**/alarm-banner.test.tsx — the test of the band
- apps/api/src/notifications/mute.ts — the silence on the server
- apps/api/src/notifications/routes.ts — the route of the silence
- apps/web/src/settings/my-settings-page.tsx — the pattern of an error text

files-write:

- apps/web/src/components/alarm-banner.tsx — the path of the write, the answer of the server, the text of a failure
- apps/web/src/i18n/locales/de/common.json — the texts of the failure
- apps/web/src/i18n/locales/en/common.json — the texts of the failure
- apps/web/src/components/**tests**/alarm-banner.test.tsx — the assertions of the write
- work-packages/m25/11-the-silence-of-one-hour-reaches-the-api-and-answers.md — this file

interfaces:

- `POST <api-base>/v1/notifications/mute` — the silence of the user, asked by the band
- `GET <api-base>/v1/notifications/mute` — the end of the silence of the user

## Task

The button **„1 Stunde stumm“** did nothing and said nothing.

The write of the silence carried the prefix of the base a second time:
`apiFetch('/api/v1/notifications/mute', …)` builds `/api/api/v1/notifications/mute`
(`apps/web/src/lib/api.ts`), the API answered `404` — and the write had neither an
`onError` nor a text, so the failure stayed invisible. WP-M25-10 had fixed the
three **queries** of the band and left the **write** behind.

1. `apps/web/src/components/alarm-banner.tsx`: the write asks
   `/v1/notifications/mute` — the base of `apiFetch` carries the prefix.
2. `apps/web/src/components/alarm-banner.tsx`: the answer of the server is the end
   of the silence and goes into the query `notification-mute` — the band names the
   remaining minutes at once, without a second request.
3. `apps/web/src/components/alarm-banner.tsx`: a failed write names itself in the
   band (`alarm.banner.errors.*`), so a click that fails is never a click that
   does nothing.
4. `apps/web/src/i18n/locales/{de,en}/common.json`: the texts of the failure.
5. `apps/web/src/components/__tests__/alarm-banner.test.tsx`: the test clicks the
   button and asserts the **exact** address of the write, the silence in the band
   and the text of a failure.
6. `work-packages/m25/11-the-silence-of-one-hour-reaches-the-api-and-answers.md`:
   this file.

## Non-goals

- No change of the routes of the API, of the database or of the silence itself —
  `POST /api/v1/notifications/mute` was and stays correct.
- No change of the texts of the band except the new text of a failure.
- No change of the bell of the shell — its query is right.
- No change of the alarm of a failed delivery (ADR-0052).

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run i18n:check
npm run wp:check
```

Expected: all green; the new assertions fail before the change and pass after it.

## Handoff

- Files changed: `apps/web/src/components/alarm-banner.tsx`,
  `apps/web/src/i18n/locales/de/common.json`,
  `apps/web/src/i18n/locales/en/common.json`,
  `apps/web/src/components/__tests__/alarm-banner.test.tsx`
- Interfaces added: none — the routes of the API stay as they are, only the
  address of the write of the band changes
- Verified: typecheck, lint, test:run, i18n:check, wp:check
- Follow-up WP: none
- Open question: none
