# WP-M53-03: the user stores his mobile number

format: ctx-256k
status: done
depends-on: WP-M53-02
phase: 53
milestone: m53
context-budget: 80k tokens
spec: specs/04-oncall.md §4a.11.2
spec-lines: 60
changed-lines: 300

files-read:

- PLAN.md §3, §6, §17
- apps/api/src/auth/routes.ts
- apps/web/src/settings/my-settings-page.tsx
- packages/shared/src/schemas/auth.ts

files-write:

- apps/api/src/db/schema.ts
- apps/api/src/db/migrations/0077_user_mobile_phone.sql
- apps/api/src/db/migrations/meta/_journal.json
- packages/shared/src/schemas/auth.ts
- packages/shared/src/schemas/user.ts
- apps/api/src/auth/routes.ts
- apps/web/src/settings/my-settings-page.tsx
- apps/web/src/i18n/locales/de/common.json
- apps/web/src/i18n/locales/en/common.json
- apps/api/src/auth/__tests__/me-mobile-phone.integration.spec.ts

interfaces:

- `users.mobile_phone`, `PATCH /api/v1/users/me` `mobilePhone`, `/me` `mobilePhone`

## Task

1. Migration `0077` with the column and its check.
2. The schema of `/me` and of the own update take the number.
3. The field „Mobiltelefon“ in `/settings/me`.
4. Test: write, read, clear, refuse an invalid value.

## Non-goals

- No display in the readiness (WP-M53-04).

## Acceptance

```bash
npm run check
```

## Handoff

- The number is written only when the field was edited, so a form filled
  before `/me` answered never clears a stored number.

- Follow-up WP: WP-M53-04
