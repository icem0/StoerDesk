# Repository map

Updated after every work package. Max. 200 lines, one sentence per module, directory tree down to level 3 only. The columns are the contract: a new module gets exactly one row with its purpose and its public API in the file of its area under `docs/repo-map/` (rule: `AGENTS.md` _Structure discipline_).

## Structure

```
apps/
├── web/                         React + Vite PWA: i18next, TanStack Query, Tailwind
│   ├── src/
│   │   ├── admin/               UsersPage, UserCreatePage (`/admin/users/new`, WP-M14-158), RolesPage, GroupsPage, BmaSyncPage, EscalationPage (`/admin/workflow`, „Workflow“; `/admin/escalation` redirects, WP-M13-14), DeadlinesPage (`/admin/deadlines`), TextTemplatesPage, OncallPage (`/admin/oncall`, WP-M8-13), ApiKeysPage (`/admin/api-keys`, WP-M10-04), WebhooksPage (`/admin/webhooks`, WP-M10-11), StatusPage (`/admin/statuses`, WP-M14-37), DeliveryPage (`/admin/delivery`, WP-M14-161b) — the guarded admin screens
│   │   ├── auth/                LoginForm, LogoutButton, RequireSession, PasswordChangeForm (WP-M14-148e), usePermission
│   │   ├── components/          Shell, AppVersion, NotFoundPage, RouteErrorPage, DetailTile (WP-M72-01) — layout shell with centred header menu (mobile tab strip), version badge, not found page
│   │   ├── features/            customer/portal-auth-page.tsx, customer/portal-activate-page.tsx, customer/portal-tickets-page.tsx (WP-M31-06…08); dashboard/display.tsx, dashboard/recent-tickets.tsx, dashboard/tv-page.tsx (WP-M9-16/31/36); objects/sticker-page.tsx (WP-M2-03), objects/sticker-sheet.tsx (WP-M27-04a), objects/object-import-page.tsx (WP-M10-14); tickets/report-form-page.tsx, image-compress.ts, photo-upload.tsx (WP-M2-05/05b), status-page.tsx (WP-M2-06b), ticket-detail-page.tsx (WP-M2-18b/19d/M4-05/M4-06/91/07/M12-06/M14-153), ticket-send-page.tsx (WP-M14-22), offline-action-banner.tsx, use-internal-actions.ts (WP-M5-05/06), ticket-timeline.tsx (WP-M6-11); settings/NtfySubscription.tsx (WP-M7-03), settings/sticker-template-page.tsx (WP-M27-03); oncall/my-shifts-page.tsx (WP-M8-14, WP-M10-34), oncall/use-shift-actions.ts (WP-M8-15), oncall/readiness-calendar.tsx (WP-M10-33, WP-M10-41, WP-M14-87/132/151/156), oncall/planning-section.tsx, oncall/shift-admin-actions.tsx (WP-M23-06), oncall/open-shifts-section.tsx (WP-M23-07), oncall/shift-detail-dialog.tsx (WP-M14-154b), stats/stats-page.tsx (WP-M9-15)
│   │   ├── i18n/                i18next setup + locales/{de,en}/<ns>.json
│   │   ├── lib/                 apiFetch client (credentials, ApiError), build version, service-worker route predicates (sw-routes.ts) and the precache/background-sync/stale-while-revalidate routes (sw.ts), the optional alarm tone of the inbox (alarm-tone.ts)
│   │   ├── routes/              react-router route table
│   │   ├── App.tsx, main.tsx    shell and React root
│   │   └── styles.css           Tailwind entry, light theme palette (WP-M2-92d), the accent ramp of the instance (WP-M16-03)
│   ├── e2e/                     auth.spec.ts (WP-M1-12), report-form.spec.ts (WP-M2-05c), workflow.spec.ts (WP-M4-01), offline-internal.spec.ts (WP-M5-08, drives the WP-M12-06 action buttons), sticker-print.spec.ts (WP-M27-06) — Playwright smoke tests
│   └── nginx-pwa.conf.template  PWA nginx config, /api/ proxy to ${API_UPSTREAM}, the hardening set (CSP, nosniff, X-Frame-Options, Referrer-Policy, HSTS) on every location that serves a file of the app
├── api/                         Fastify + Drizzle + postgres-js + pg-boss
│   ├── src/
│   │   ├── index.ts             buildServer: plugins, error envelope, health route
│   │   ├── openapi.ts           external OpenAPI 3.1 document + `/api/docs` and `/api/docs/json` (WP-M10-06/11)
│   │   ├── admin/               users.ts, roles.ts, groups.ts, api-keys.ts — admin HTTP layer
│   │   ├── webhooks/            endpoints.ts admin CRUD + secret-once (WP-M10-09); delivery.ts collection, HMAC signing and backoff (WP-M10-10)
│   │   ├── auth/                password, session, sessionPlugin, apiKeyPlugin (+test probe), routes, guard (permission + scope), api-keys.ts (hash/verify/generate)
│   │   ├── config/              env schema (Zod), .env lookup
│   │   ├── db/                  schema, client, migrate, seeds, migrations/, __tests__/
│   │   ├── update/              routes.ts, github.ts, installed-version.ts — the admin API of the update control
│   │   ├── notifications/       channels/{index,signal,matrix,ntfy,email,telegram,web-push,whatsapp}, outbox drain worker, config.ts (the effective channel configuration of WP-M14-04), verification.ts (the ntfy one-time-code proof of WP-M14-47), delivery.ts (the delivery problems and their quittature, WP-M14-161a); the configuration of the channels, the accounts of the users and the linking of Telegram, Matrix, ntfy and WhatsApp Web are specified in `specs/10-notifications.md` (WP-M14-03)
│   │   ├── privacy/             routes.ts personal-data export and erasure routes guarded by `user.write` (WP-M10-16)
│   │   ├── oncall/              pools.ts pool routes guarded by `oncall.read`/`oncall.admin` (WP-M8-04); routes.ts shift/settings routes (WP-M8-06); planning service (WP-M8-05) reading the duty windows of the pool (WP-M15-07); confirm/decline (WP-M8-07), swap service (WP-M8-08), swap routes incl. the `oncall.admin` swap list (WP-M8-09, WP-M8-13b), coupling.ts ticket coupling and warnings (WP-M8-10), ical.ts personal iCal feed (WP-M8-12)
│   │   ├── dashboard/           service.ts snapshot builder with the evaluation averages (WP-M9-05, WP-M10-19), routes.ts snapshot+stream routes (WP-M9-06/07), stream.ts SSE change probe (WP-M9-07)
│   │   ├── stats/               filters.ts shared range and dimension predicate (WP-M9-10), reaction-times.ts phase aggregates (WP-M9-10), frequency.ts bucket series and groupings (WP-M9-10), objects.ts top objects (WP-M9-11), compliance.ts compliance and declines (WP-M9-11), routes.ts JSON + CSV routes (WP-M9-12/13), export.ts CSV serializer (WP-M9-13)
│   │   ├── customers/           registration.ts (the account and the token of the link), mail.ts (the mails of the portal), public-routes.ts (the public routes), routes.ts (the portal of the customer) — WP-M31-05…08
│   │   ├── objects/             assignments.ts the trained people of an object (WP-M31-05); service.ts CRUD + external.ts PUT upsert/bulk (WP-M10-07) + import.ts CSV parse/preview/commit (WP-M10-12) + import-routes.ts CSV import routes (WP-M10-13) + qr.ts token/regenerate/resolve (WP-M2-01/02)
│   │   ├── settings/            branding.ts (WP-M2-29), dashboard.ts TV token + thresholds (WP-M9-08), deadlines.ts per-priority hours (WP-M6-14b), text-templates.ts fault catalog (WP-M2-40b), privacy.ts retention windows (WP-M10-15), sticker-template.ts the sticker template (WP-M27-02)
│   │   ├── jobs/                qr-cleanup.ts, bma-sync.ts, webhooks.ts, privacy-retention.ts — daily QR, BMA sync, per-minute webhook delivery and the daily 03:30 privacy retention run via pg-boss
│   │   ├── locations/           service.ts — the request for a position of a colleague and the answer of the colleague (§20.2, §20.5, ADR-0089, WP-M71-01/03), routes.ts — the routes of the position (§20.5, WP-M71-03)
│   │   ├── maps/                tiles.ts — the source of the tiles, the filling of the template, the cache of the process, the route `GET /api/v1/maps/tiles/:z/:x/:y.png` and the public route `GET /api/v1/public/map-tiles/:capability/:z/:x/:y.png` with the capability of the ticket (§20.9, WP-M71-04/05b)
│   │   ├── integrations/        bmacloud/{client,sync,routes}.ts — read client, sync, admin API
│   │   └── tickets/             report.ts, photos.ts, status.ts, spam.ts, altcha.ts, duplicates.ts, workflow.ts, workflow-routes.ts, delete.ts, delete-routes.ts, internal.ts, internal-actions.ts, detail.ts, list.ts, pauses.ts (WP-M2-04/19/77), external.ts external ticket create/work-order (WP-M10-08)
│   ├── scripts/                 copy-migrations.mjs (ships .sql into dist)
│   └── drizzle.config.ts        drizzle-kit: schema, out src/db/migrations
└── ...

packages/
└── shared/                      source package, no build step
    ├── src/
    │   ├── permissions.ts       permission catalog + DEFAULT_ROLES (single source)
    │   ├── schemas/             api-key.ts, webhook.ts, auth.ts, user.ts, role.ts, object.ts, object-import.ts, privacy.ts (WP-M10-16), ticket.ts, location.ts (§20.4, WP-M71-03), text-template.ts, update.ts, dashboard.ts, stats.ts, sticker.ts (WP-M27-02) (api + web)
    │   ├── seed/, i18n/         standard-texts.ts (WP-M2-00, WP-M2-41); t.ts + server.{de,en}.json
    │   └── index.ts             barrel export
    └── ...

PLAN.md                          binding build plan (scope, stack, phases, WP limits)
specs/                           expanded slices 00–20 (a placeholder defers to PLAN.md); the notification slice is reviewed for phase 14 (WP-M14-03)
work-packages/                   one Markdown file per WP (m0–m3, m5, m7–m15) + README backlog
docs/                            ARCHITECTURE, COMPLIANCE, DECISIONS + DECISIONS/ (ADRs), DEPLOYMENT,
                                 GLOSSARY, I18N, REPO-MAP + repo-map/ (module tables per area), history/ (phase records), WP-TEMPLATE, WP-TEMPLATE-256k, SYSTEMPROMPT, material/
.github/workflows/               check.yml (quality gates, tag trigger) + build.yml (GHCR) + tag-main.yml (tag a GitHub merge)
.github/ISSUE_TEMPLATE/          issue forms: bug, feature, security (112-only notice)
.husky/                          pre-commit (lint), commit-msg (DCO), post-commit/post-merge (tag)
scripts/                         check (the gate of the repository, WP-M28-03), create-env, docker-smoke, e2e-acceptance, i18n-check, ntfy-setup, orchestrate, push-release, restore-drill, split-spec, update, version-file, wp-check
Dockerfile                       multi-stage image build (targets api, web)
ntfy/server.yml                  ntfy server config of the optional "ntfy" Compose profile (ADR-0024, WP-M14-69; deny-all ACL, behind-proxy)
docker-compose.yml               full stack: db, db-backup-pre-migrate, api, web, optional backup profile (dumps + uploads archive + read-only ntfy archive, WP-M14-72), optional ntfy profile (self-hosted ntfy server, no host port), optional tunnel profile (cloudflared, the only public ntfy path, WP-M14-71)
docker-compose.{dev,local,debug}.yml  local database, local build, host port override
AGENTS.md, CONTRIBUTING.md, SECURITY.md, CODE_OF_CONDUCT.md, README.md, CHANGELOG.md, LICENSE
```

## Modules (update after every WP)

The module table is split by area so an agent loads only the part it works in. A new module gets one row in the file of its area:

- [`docs/repo-map/api-db.md`](repo-map/api-db.md) — API: database, schema and migrations (40 modules)
- [`docs/repo-map/api-tickets.md`](repo-map/api-tickets.md) — API: tickets (20 modules)
- [`docs/repo-map/api-notifications.md`](repo-map/api-notifications.md) — API: notifications and channels (33 modules)
- [`docs/repo-map/api-oncall.md`](repo-map/api-oncall.md) — API: readiness (on-call) (18 modules)
- [`docs/repo-map/api-stats.md`](repo-map/api-stats.md) — API: statistics and dashboard (12 modules)
- [`docs/repo-map/api-objects.md`](repo-map/api-objects.md) — API: objects, customers and BMAcloud (17 modules)
- [`docs/repo-map/api.md`](repo-map/api.md) — API: all other modules (50 modules)
- [`docs/repo-map/web-features.md`](repo-map/web-features.md) — Web: features (51 modules)
- [`docs/repo-map/web-admin.md`](repo-map/web-admin.md) — Web: administration (46 modules)
- [`docs/repo-map/web.md`](repo-map/web.md) — Web: all other modules (35 modules)
- [`docs/repo-map/shared.md`](repo-map/shared.md) — Shared package (23 modules)
- [`docs/repo-map/repo.md`](repo-map/repo.md) — Repository: scripts, CI, Docker, docs (25 modules)

## Conventions (short form, details in `specs/00-conventions.md` and `PLAN.md` §3/§4.1)

- Language: code, comments, logs and developer documentation in English; user-facing text
  only through i18n keys (`de` default, `en` complete).
- Errors: `{ code, params }`, never translated text in logs or payloads; logging: Pino,
  structured, no PII in plain text.
- IDs: UUID (UUID v7 as database default), timestamps are server time; tests: Vitest per
  workspace, Playwright for E2E (WP-M1-12).
- Commits: Conventional Commits, `Signed-off-by` (DCO), one WP = one commit = one tag.

## Implementation status

History of the phases: [`docs/history/repo-map-implementation-status.md`](history/repo-map-implementation-status.md). The backlog of record is the `Open follow-ups` table of `work-packages/README.md`.
