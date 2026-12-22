# Work packages — finished rows of the follow-up table

Archived verbatim out of the `Open follow-ups` table of `work-packages/README.md` (WP-M60-10): every row with the status `done` up to phase 59.

| WP         | Content                                                                     | Status                  | WP file |
| ---------- | --------------------------------------------------------------------------- | ----------------------- | ------- |
| WP-M1-01   | monorepo workspaces, strict TS, ESLint/Prettier/Vitest                      | done                    | yes     |
| WP-M1-02   | Compose stack, `Dockerfile`, complete `.env.example`                        | done                    | yes     |
| WP-M1-03   | Drizzle base schema, `0000_base_tables`, UUID v7                            | done                    | yes     |
| WP-M1-04   | i18n skeleton, server `t()`, `i18n:check`, lint rule                        | done                    | yes     |
| WP-M1-05   | RBAC tables, `0001_rbac_tables`, system role seed                           | done                    | yes     |
| WP-M1-06   | Argon2id hash and the bootstrap administrator seed                          | done                    | yes     |
| WP-M1-07   | session core and the shared auth schemas                                    | done                    | yes     |
| WP-M1-07b  | `sessionPlugin`, `requireUser`, login/logout/me, limit                      | done                    | yes     |
| WP-M1-08   | effective permissions and `requirePermission`                               | done                    | yes     |
| WP-M1-09   | admin users API (list, create, update)                                      | done                    | yes     |
| WP-M1-10   | English CI step names and governance files                                  | done                    | yes     |
| WP-M1-10b  | valid GitHub issue forms with the 112-only notice                           | done                    | yes     |
| WP-M1-10c  | English `docs/` placeholders                                                | done                    | yes     |
| WP-M1-10f  | traceable CI run, job and step names                                        | done                    | yes     |
| WP-M1-10h  | CI on the version tag, version carried by the run name                      | done                    | yes     |
| WP-M1-10i  | publish run label carries one line of "what is new"                         | done                    | yes     |
| WP-M1-09c  | `usePermission` and the admin users UI                                      | done                    | yes     |
| WP-M1-09d  | admin roles UI                                                              | done                    | yes     |
| WP-M1-09e  | login form, logout button and route guard in `apps/web`                     | done                    | yes     |
| WP-M1-10d  | English ADRs and `docs/DECISIONS.md`                                        | done                    | yes     |
| WP-M1-11   | `docs/REPO-MAP.md` English and current                                      | done                    | yes     |
| WP-M1-12   | Playwright smoke test "login as admin works"                                | done                    | yes     |
| WP-M1-13   | UI layout shell with header and navigation                                  | done                    | yes     |
| WP-M1-14   | base seed keeps an existing administrator untouched                         | done                    | yes     |
| WP-M2-00   | core object tables and demo seed                                            | done                    | yes     |
| WP-M2-01   | object list CRUD API                                                        | done                    | yes     |
| WP-M2-02   | QR generation, regeneration, public resolution                              | done                    | yes     |
| WP-M2-02b  | QR demo tokens and daily pg-boss cleanup                                    | done                    | yes     |
| WP-M2-03   | printable QR sticker sheets (A6/A4 web print)                               | done                    | yes     |
| WP-M1-15   | app version visible in the web shell                                        | done                    | yes     |
| WP-M1-16   | current git version in the deployment environment                           | done                    | yes     |
| WP-M1-17   | responsive shell with a settings gear next to version                       | done                    | yes     |
| WP-M2-04   | ticket tables, events, photos and the counter                               | done                    | yes     |
| WP-M2-04b  | public `POST /api/v1/public/tickets` with idempotency                       | done                    | yes     |
| WP-M2-04c  | report photo upload to the uploads volume                                   | done                    | yes     |
| WP-M2-05   | public report form UI at `/m/:token` (web)                                  | done                    | yes     |
| WP-M2-05b  | photo upload with client canvas compression                                 | done                    | yes     |
| WP-M2-05c  | report form smoke E2E in de and en                                          | done                    | yes     |
| WP-M2-06   | public ticket status API by `status_token`                                  | done                    | yes     |
| WP-M2-06b  | public status page at `/s/:token` (web)                                     | done                    | yes     |
| WP-M2-07   | report throttle table and suspicion detection                               | done                    | yes     |
| WP-M2-07b  | Altcha captcha API primitives                                               | done                    | yes     |
| WP-M2-07c  | spam decision on the report create path                                     | done                    | yes     |
| WP-M2-07d  | honeypot field and Altcha widget in the form (web)                          | done                    | yes     |
| WP-M2-08   | duplicate hint: open tickets and public comment                             | done                    | yes     |
| WP-M2-09   | offline report — Dexie outbox and send flow                                 | done                    | yes     |
| WP-M2-09a  | service worker and offline sync                                             | done                    | yes     |
| WP-M2-09b  | offline E2E test                                                            | done                    | yes     |
| WP-M2-10   | phase 2 exit-criterion E2E (report → status page)                           | done                    | yes     |
| WP-M2-11   | object list UI (read): searchable, filterable table                         | done                    | yes     |
| WP-M2-12   | object create UI                                                            | done                    | yes     |
| WP-M2-13   | object edit UI                                                              | done                    | yes     |
| WP-M2-14   | object delete UI (soft delete)                                              | done                    | yes     |
| WP-M2-15   | internal ticket creation API (server)                                       | done                    | yes     |
| WP-M2-16   | internal ticket creation UI (web)                                           | done                    | yes     |
| WP-M2-17   | ticket list API (server)                                                    | done                    | yes     |
| WP-M2-17b  | ticket list UI (web)                                                        | done                    | yes     |
| WP-M2-18a  | ticket detail API (server)                                                  | done                    | yes     |
| WP-M2-18b  | ticket detail UI (web)                                                      | done                    | yes     |
| WP-M2-19a  | DB migration for ticket workflow columns                                    | done                    | yes     |
| WP-M2-19b  | transitionTicket() state machine                                            | done                    | yes     |
| WP-M2-19c  | workflow API routes                                                         | done                    | yes     |
| WP-M2-19d  | workflow UI actions                                                         | done                    | yes     |
| WP-M2-20   | navigation for tickets and objects                                          | done                    | yes     |
| WP-M2-21   | ticket list filters (open, overdue) and ordering                            | done                    | yes     |
| WP-M2-22   | start page with ticket capture as primary action                            | done                    | yes     |
| WP-M2-23   | ticket list links and query parameters                                      | done                    | yes     |
| WP-M2-24   | administration home page                                                    | done                    | yes     |
| WP-M1-18   | publish chain: no cancelled run, correct `latest`                           | done                    | yes     |
| WP-M1-19   | one tag per push for every commit                                           | done                    | yes     |
| WP-M1-20   | the push command in the governance documents                                | done                    | yes     |
| WP-M1-21   | serialised promotion of `latest`                                            | done                    | yes     |
| WP-M1-22   | the app version reads version tags only                                     | done                    | yes     |
| WP-M1-23   | record of the login card and version display (3e1c0f8)                      | done                    | yes     |
| WP-M1-24   | record of the RBAC/admin bootstrap on API start (71fd066)                   | done                    | yes     |
| WP-M1-25   | record of the CI db tests and publish queue (3 commits)                     | done                    | yes     |
| WP-M1-26   | record of the configurable login rate limit (2 commits)                     | done                    | yes     |
| WP-M1-27   | record of the end-of-session commit rule (7e64dd1)                          | done                    | yes     |
| WP-M1-28   | CI hardening: pre-push guard, promote gate, deploy job, smoke fails         | done                    | yes     |
| WP-M2-25   | grouped settings menu in the shell                                          | done                    | yes     |
| WP-M2-26   | back links in the admin pages                                               | done                    | yes     |
| WP-M2-27   | show a hint when internal ticket creation fails                             | done                    | yes     |
| WP-M2-28   | logo and top-level buttons in the shell header                              | done                    | yes     |
| WP-M2-29   | branding settings API (company name)                                        | done                    | yes     |
| WP-M2-30   | branding input field in the administration                                  | done                    | yes     |
| WP-M2-31   | company name in the shell header                                            | done                    | yes     |
| WP-M2-32   | record of the BMAcloud decision commit `a6804ed`                            | done                    | yes     |
| WP-M2-33   | BMAcloud read-only client and its environment                               | done                    | yes     |
| WP-M2-34   | the `bma_sync_runs` table (migration `0007`)                                | done                    | yes     |
| WP-M2-35   | the BMAcloud sync service (mapping, conflicts)                              | done                    | yes     |
| WP-M2-36   | BMAcloud admin API and the scheduled sync job                               | done                    | yes     |
| WP-M2-36b  | `GET /admin/bma-sync/schedule` for the page prefill                         | done                    | yes     |
| WP-M2-37   | BMAcloud sync page in the administration                                    | done                    | yes     |
| WP-M2-38   | BMAcloud sync card on the administration home                               | done                    | yes     |
| WP-M2-39   | external-maintained badge in the object list                                | done                    | yes     |
| WP-M2-40   | fault template archive schema and shared contracts                          | done                    | yes     |
| WP-M2-40b  | fault template admin and public catalog API                                 | done                    | yes     |
| WP-M2-40c  | fault template administration UI                                            | done                    | yes     |
| WP-M2-40d  | fault template entry on the administration home                             | done                    | yes     |
| WP-M2-40e  | public report form uses the live fault catalog                              | done                    | yes     |
| WP-M2-40f  | internal create and detail use the live fault catalog                       | done                    | yes     |
| WP-M2-41   | bootstrap standard fault types                                              | done                    | yes     |
| WP-M2-41b  | E2E fault-chip labels of the bootstrap list                                 | done                    | yes     |
| WP-M2-42   | bootstrap the standard fault types on the API start                         | done                    | yes     |
| WP-M2-43   | self-update decision (ADR-0004), spec 18 and WP plan                        | done                    | yes     |
| WP-M2-44   | admin update page — clean PWA update (stage 1)                              | done                    | yes     |
| WP-M2-45   | BMAcloud bearer key in `settings` and its admin routes                      | done                    | yes     |
| WP-M2-46   | the scheduled pull reads the effective bearer key                           | done                    | yes     |
| WP-M2-47   | API-key field on the BMAcloud sync page                                     | done                    | yes     |
| WP-M2-48   | host update agent decision (ADR-0006) and work plan                         | done                    | yes     |
| WP-M2-49   | shared contracts: `system.update` and the update schemas                    | done                    | yes     |
| WP-M2-50   | the `update_runs` table and migration `0009`                                | done                    | yes     |
| WP-M2-51   | the update agent service core (`apps/agent`)                                | done                    | yes     |
| WP-M2-52   | the update agent HTTP server                                                | done                    | yes     |
| WP-M2-53   | the agent image, compose service and env wiring                             | done                    | yes     |
| WP-M2-53b  | the compose invocation of the agent and its image in the smoke test         | done                    | yes     |
| WP-M2-54   | the admin update API                                                        | done                    | yes     |
| WP-M2-55   | the host update section in the admin update page                            | done                    | yes     |
| WP-M2-56   | documentation of the host update                                            | done                    | yes     |
| WP-M2-57   | the status route names the reason of an unreachable agent                   | done                    | yes     |
| WP-M2-58   | the page shows why the agent is not reachable                               | done                    | yes     |
| WP-M2-59   | the agent generates its own token (state volume)                            | done                    | yes     |
| WP-M2-60   | the API reads the token from the state volume                               | done                    | yes     |
| WP-M2-61   | the admin page carries the guide for the host update                        | done                    | yes     |
| WP-M2-62   | documentation of the token without the environment                          | done                    | yes     |
| WP-M2-63   | the update availability check of the admin page                             | done                    | yes     |
| WP-M2-64   | objects.external_type behind migration 0010                                 | done                    | yes     |
| WP-M2-65   | the BMAcloud contract knows the Anlagentyp                                  | done                    | yes     |
| WP-M2-65b  | the sync writes the external system type                                    | done                    | yes     |
| WP-M2-66   | the object list shows the system type                                       | done                    | yes     |
| WP-M2-67   | the migration snapshot chain is complete again                              | done                    | yes     |
| WP-M2-68   | the update run carries the failure output of the agent                      | done                    | yes     |
| WP-M2-69   | `update_runs.error_detail` and the API answer                               | done                    | yes     |
| WP-M2-70   | the host update page shows the failure output                               | done                    | yes     |
| WP-M2-71   | the host update works in panel (Arcane) deployments                         | done                    | yes     |
| WP-M2-72   | the host update runs as a shell script without the agent                    | done                    | yes     |
| WP-M2-73   | the panel build fetches the current sources                                 | done                    | yes     |
| WP-M2-74   | the host update shows the version and starts with a button                  | done                    | yes     |
| WP-M2-75   | `ticket.delete` permission key (admin only)                                 | done                    | yes     |
| WP-M2-76   | `ticket_purges` append-only log of hard-deleted tickets                     | done                    | yes     |
| WP-M2-77   | `DELETE /api/v1/tickets/:ticketNo` for cancelled tickets                    | done                    | yes     |
| WP-M2-78   | "Endgültig löschen" button on the ticket detail page                        | done                    | yes     |
| WP-M2-80   | remove systems level from DB schema                                         | done                    | yes     |
| WP-M2-81   | remove systems level from shared schemas                                    | done                    | yes     |
| WP-M2-82   | remove systems level from ticket API                                        | done                    | yes     |
| WP-M2-83   | remove systems level from object API                                        | done                    | yes     |
| WP-M2-84   | remove systems level from report form                                       | done                    | yes     |
| WP-M2-85   | remove systems level from internal create                                   | done                    | yes     |
| WP-M2-86   | remove systems level from object UI                                         | done                    | yes     |
| WP-M2-87   | remove systems level from i18n                                              | done                    | yes     |
| WP-M2-88a  | remove systems level from API tests part 1                                  | done                    | yes     |
| WP-M2-88b  | remove systems level from API tests part 2                                  | done                    | yes     |
| WP-M2-88c  | remove systems level from web test and seed                                 | done                    | yes     |
| WP-M2-89   | public report optional title with the branding switch (backend)             | done                    | yes     |
| WP-M2-90   | public QR resolve carries `titleEnabled`                                    | done                    | yes     |
| WP-M2-90b  | branding page title checkbox                                                | done                    | yes     |
| WP-M2-90c  | report form optional title field                                            | done                    | yes     |
| WP-M2-91   | always visible ticket detail action panel with inline fields                | done                    | yes     |
| WP-M2-91b  | mobile-first ticket list cards                                              | done                    | yes     |
| WP-M2-92   | `users.theme` column and migration 0016                                     | done                    | yes     |
| WP-M2-92b  | theme through the session and the login response                            | done                    | yes     |
| WP-M2-92c  | theme in the shared schemas and in the admin user API                       | done                    | yes     |
| WP-M2-92d  | theme class in the shell and light palette in styles.css                    | done                    | yes     |
| WP-M2-92e  | theme select in the user settings (users page)                              | done                    | yes     |
| WP-M2-93   | `users.given_name`/`users.family_name` and migration 0018                   | done                    | yes     |
| WP-M2-94   | name fields in the shared schemas and the admin user API                    | done                    | yes     |
| WP-M2-94b  | name fields in the users page UI                                            | done                    | yes     |
| WP-M2-95   | internal ticket creation honours the branding title switch                  | done                    | yes     |
| WP-M2-98   | reporter metadata columns and migration 0028                                | done                    | yes     |
| WP-M2-98b  | internal create accepts report time, channel and reporter kind              | done                    | yes     |
| WP-M2-98c  | internal create form captures reporter, channel and report time             | done                    | yes     |
| WP-M2-98d  | timeline shows report time and capture time                                 | done                    | yes     |
| WP-M2-98e  | ticket detail shows report time, channel and reporter kind                  | done                    | yes     |
| WP-M3-01   | offline background sync matches the API path                                | done                    | yes     |
| WP-M3-02   | the update script removes the images it replaces                            | done                    | yes     |
| WP-M3-02b  | the update agent removes the images it replaces                             | done                    | yes     |
| WP-M3-03   | the agent start command finds the project dir on the host                   | done                    | yes     |
| WP-M3-04   | the start command pins `--project-directory` and fills `.env`               | done                    | yes     |
| WP-M3-04b  | der Startbefehl bricht ohne `docker-compose.yml` ab                         | done                    | yes     |
| WP-M3-05   | shared error code `update_step_timeout` for self-update                     | done                    | yes     |
| WP-M3-06   | the update agent run can never hang forever                                 | done                    | yes     |
| WP-M3-07   | the update contract (spec §18, ADR-0007) and the GitHub client              | done                    | yes     |
| WP-M3-08   | the update API: `check` and `start` with the environment keys               | done                    | yes     |
| WP-M3-09   | the deployment configuration of the update control                          | done                    | yes     |
| WP-M3-10   | the update menu in the shell header                                         | done                    | yes     |
| WP-M3-11   | the removal of the update agent                                             | done                    | yes     |
| WP-M3-12   | the documentation of the new update control                                 | done                    | yes     |
| WP-M3-13   | the not found page and the error boundary of the router                     | done                    | yes     |
| WP-M3-14   | the update menu tells a lost connection from a refused webhook              | done                    | yes     |
| WP-M3-15   | host deploy hook for the update menu (`npm run deploy:hook`)                | done                    | yes     |
| WP-M3-16   | update.sh compares the running version, not the folder                      | done                    | yes     |
| WP-M3-17   | forced pre-migration database dump before the API starts                    | done                    | yes     |
| WP-M4-01   | Ticket workflow E2E test — complete workflow with audit trail               | done                    | yes     |
| WP-M4-06   | fix ticket hard-delete blocked by append-only trigger                       | done                    | yes     |
| WP-M5-01   | the outbox stores queued internal actions (Dexie v2)                        | done                    | yes     |
| WP-M5-02   | `internal_action_receipts` table and migration 0013                         | done                    | yes     |
| WP-M5-03   | `applyInternalAction`: replay-safe acknowledge/comment/decline              | done                    | yes     |
| WP-M5-04   | `clientUuid` on the action routes + internal comment route                  | done                    | yes     |
| WP-M5-05   | the detail page queues actions offline and replays them                     | done                    | yes     |
| WP-M5-06   | conflict UI: failed and conflicting offline writes stay visible             | done                    | yes     |
| WP-M5-07   | stale-while-revalidate cache for internal ticket reads                      | done                    | yes     |
| WP-M5-08   | offline internal actions E2E — phase 5 exit criterion                       | done                    | yes     |
| WP-M5-09   | sign-out clears the `internal-tickets` cache                                | done                    | yes     |
| WP-M5-10   | comment POST sends its client uuid; standalone comment box                  | done                    | no      |
| WP-M5-11   | comment composer facelift and readable history entries                      | done                    | no      |
| WP-M5-12   | missing ticket event and source translations                                | done                    | no      |
| WP-M5-13   | remaining admin error-code translations                                     | done                    | no      |
| WP-M5-14   | history actor names from the directory, not the login                       | done                    | no      |
| WP-M5-15   | history actors as name or "Extern: name"                                    | done                    | no      |
| WP-M5-16   | workflow E2E expects the actor name, not the actor kind                     | done                    | yes     |
| WP-M5-17   | the ticket view shows a write immediately                                   | done                    | yes     |
| WP-M5-18   | comment confirmation and browser spell check                                | done                    | yes     |
| WP-M6-01   | phase-6 specification, ADR-0008 and work-package split                      | done                    | yes     |
| WP-M6-02   | shared deadline and timeline contracts                                      | done                    | yes     |
| WP-M6-03   | per-priority deadlines on ticket creation                                   | done                    | yes     |
| WP-M6-04   | `ticket_pauses` table and migration 0014                                    | done                    | yes     |
| WP-M6-05   | pause service                                                               | done                    | yes     |
| WP-M6-06   | pause routes and acknowledge auto-close                                     | done                    | yes     |
| WP-M6-07   | escalation rule definitions                                                 | done                    | yes     |
| WP-M6-08   | escalation scan and event writer                                            | done                    | yes     |
| WP-M6-09   | pg-boss escalation job                                                      | done                    | yes     |
| WP-M6-10   | timeline and pause data in the ticket API                                   | done                    | yes     |
| WP-M6-11   | web timeline bar and pause controls                                         | done                    | yes     |
| WP-M6-12   | list mini timeline and remaining time                                       | done                    | yes     |
| WP-M6-13   | phase-6 exit criterion and record                                           | done                    | yes     |
| WP-M6-14   | deadline and reaction settings contract (shared schema)                     | done                    | yes     |
| WP-M6-14b  | deadline settings route `GET/PUT /api/v1/settings/deadlines`                | done                    | yes     |
| WP-M6-15   | deadline admin page `DeadlinesPage` (de/en)                                 | done                    | yes     |
| WP-M6-16   | `/admin/deadlines` route and the available menu entry                       | done                    | yes     |
| WP-M6-17   | effective deadline hours readable with `ticket.create`                      | done                    | yes     |
| WP-M6-18   | priority select shows the configured deadline                               | done                    | yes     |
| WP-M7-01   | ntfy channel adapter and its env wiring                                     | done                    | yes     |
| WP-M7-02   | ntfy channel unit test                                                      | done                    | yes     |
| WP-M7-03   | ntfy QR code, onboarding and i18n label                                     | done                    | yes     |
| WP-M7-04   | outbox rows in the ticket create transaction                                | done                    | yes     |
| WP-M7-04b  | the localized ntfy action label                                             | done                    | yes     |
| WP-M7-04c  | the outbox drain worker, its retries and its pg-boss schedule               | done                    | yes     |
| WP-M7-05   | the notification channel fallback chain                                     | done                    | yes     |
| WP-M7-06   | the phase-7 exit criterion and record                                       | done                    | yes     |
| WP-M7-07   | the e-mail channel adapter over SMTP (nodemailer, ADR-0009)                 | done                    | yes     |
| WP-M7-08   | the Telegram channel adapter over the Bot API (`fetch`)                     | done                    | yes     |
| WP-M7-09   | the Web Push (VAPID) channel adapter over `web-push` (ADR-0010)             | done                    | yes     |
| WP-M7-10   | matrix and signal channels — locale, deep link and the localized label      | done                    | yes     |
| WP-M8-01   | phase-8 specification, ADR-0011 and the work-package split                  | done                    | yes     |
| WP-M8-02   | on-call tables and migration 0020                                           | done                    | yes     |
| WP-M8-03   | DST-safe on-call slot calculation                                           | done                    | yes     |
| WP-M8-04   | on-call pool API                                                            | done                    | yes     |
| WP-M8-05   | on-call settings and shift planning service                                 | done                    | yes     |
| WP-M8-06   | on-call shift and settings routes                                           | done                    | yes     |
| WP-M8-07   | shift confirm and decline                                                   | done                    | yes     |
| WP-M8-08   | swap request and atomic acceptance service                                  | done                    | yes     |
| WP-M8-09   | swap routes                                                                 | done                    | yes     |
| WP-M8-10   | on-call ticket coupling and warnings                                        | done                    | yes     |
| WP-M8-11   | on-call offer timeout to the group                                          | done                    | yes     |
| WP-M8-12   | personal on-call iCal feed                                                  | done                    | yes     |
| WP-M8-13   | on-call administration page                                                 | done                    | yes     |
| WP-M8-13b  | pending swap list route `GET /api/v1/oncall/swaps`                          | done                    | yes     |
| WP-M8-14   | my on-call shifts page                                                      | done                    | yes     |
| WP-M8-14b  | on-call self-service read routes                                            | done                    | yes     |
| WP-M8-15   | offline shift confirm and decline                                           | done                    | yes     |
| WP-M8-16   | phase-8 exit criterion and record                                           | done                    | yes     |
| WP-M9-01   | dashboard and statistics specification, ADR-0012 and phase-9 split          | done                    | yes     |
| WP-M9-02   | `tickets.is_test` flag                                                      | done                    | yes     |
| WP-M9-03   | statistics SQL views                                                        | done                    | yes     |
| WP-M9-04   | shared dashboard and statistics contracts                                   | done                    | yes     |
| WP-M9-05   | dashboard service                                                           | done                    | yes     |
| WP-M9-06   | dashboard route                                                             | done                    | yes     |
| WP-M9-07   | dashboard SSE stream                                                        | done                    | yes     |
| WP-M9-08   | dashboard settings                                                          | done                    | yes     |
| WP-M9-09   | TV display route                                                            | done                    | yes     |
| WP-M9-10   | statistics: reaction times and frequency                                    | done                    | yes     |
| WP-M9-11   | statistics: objects and compliance                                          | done                    | yes     |
| WP-M9-12   | statistics routes                                                           | done                    | yes     |
| WP-M9-13   | statistics CSV export                                                       | done                    | yes     |
| WP-M9-14   | web dashboard                                                               | done                    | yes     |
| WP-M9-15   | web statistics page                                                         | done                    | yes     |
| WP-M9-16   | web TV page                                                                 | done                    | yes     |
| WP-M9-17   | web dashboard settings                                                      | done                    | yes     |
| WP-M9-18   | phase-9 exit criterion and record                                           | done                    | yes     |
| WP-M9-19   | dashboard tiles without the burning-now list                                | done                    | yes     |
| WP-M9-20   | ticket list order: open tickets by the deadline                             | done                    | yes     |
| WP-M9-21   | ticket list rows with the timeline in the middle                            | done                    | yes     |
| WP-M9-22   | milestone markers on the timeline bar                                       | done                    | yes     |
| WP-M9-23   | one reading point for the branding title switch                             | done                    | yes     |
| WP-M9-24   | ticket view honours the branding title switch                               | done                    | yes     |
| WP-M9-25   | internal creation form honours the branding title switch                    | done                    | yes     |
| WP-M9-26   | record: object list facelift (commit `d1e34eb` without a WP)                | done                    | yes     |
| WP-M9-27   | ticket_purges append-only and reason length cap (SEC-013)                   | done                    | yes     |
| WP-M9-28   | shared LIKE escaping for ticket and object search (SEC-012)                 | done                    | yes     |
| WP-M9-29   | ticket number validated at the entry points (SEC-015)                       | done                    | yes     |
| WP-M9-30   | workflow, delete, photo and comment route hardening                         | done                    | yes     |
| WP-M9-31   | report photo preflight before the ticket transaction (SEC-014)              | done                    | yes     |
| WP-M9-32   | branding logo magic-byte check (SEC-019)                                    | done                    | yes     |
| WP-M9-33   | iCal feed expiry, active recheck, log redaction (SEC-005/011)               | done                    | yes     |
| WP-M9-34   | SESSION_SECRET min length + logout cookie presence (SEC-016/006)            | done                    | yes     |
| WP-M9-35   | remove the dead prefix on the on-call pools plugin (SEC-010)                | done                    | yes     |
| WP-M9-36   | public comment route: status token + throttle (SEC-004, API)                | done                    | yes     |
| WP-M9-37   | public comment web flow: honeypot + captcha + mismatch notice               | done                    | yes     |
| WP-M9-38   | BMAcloud credentials GET needs object.import (SEC-009)                      | done                    | yes     |
| WP-M9-39   | the dashboard stream captures its baseline before the first snapshot        | done                    | yes     |
| WP-M10-01  | API and hardening specification, ADR-0013/0014 and phase-10 split           | done                    | yes     |
| WP-M10-02  | API-key table, shared contracts and migration                               | done                    | yes     |
| WP-M10-03  | admin API-key routes and hashing service                                    | done                    | yes     |
| WP-M10-04  | admin API-key page                                                          | done                    | yes     |
| WP-M10-05  | bearer API-key authentication and scope guard                               | done                    | yes     |
| WP-M10-06  | OpenAPI document under `/api/docs`                                          | done                    | yes     |
| WP-M10-07  | external object API with updated-since, upsert and bulk                     | done                    | yes     |
| WP-M10-08  | external ticket API and API-key work-order update                           | done                    | yes     |
| WP-M10-09  | webhook endpoints, table and admin API                                      | done                    | yes     |
| WP-M10-10  | webhook delivery worker with HMAC and backoff                               | done                    | yes     |
| WP-M10-11  | webhook admin page and OpenAPI paths                                        | done                    | yes     |
| WP-M10-12  | CSV parsing, mapping and preview service                                    | done                    | yes     |
| WP-M10-13  | CSV import preview and commit routes                                        | done                    | yes     |
| WP-M10-14  | CSV import page                                                             | done                    | yes     |
| WP-M10-15  | privacy retention job                                                       | done                    | yes     |
| WP-M10-16  | personal-data export and erasure routes                                     | done                    | yes     |
| WP-M10-17  | uploads backup, restore procedure and drill                                 | done                    | yes     |
| WP-M10-18  | phase-10 exit criterion and record                                          | done                    | yes     |
| WP-M10-19  | dashboard evaluations: average durations, no worst value                    | done                    | yes     |
| WP-M10-19b | evaluation block on the dashboard start page                                | done                    | yes     |
| WP-M10-30  | the open tickets of the snapshot carry the mini timeline and the last event | done                    | yes     |
| WP-M10-31  | one list of the open tickets for the dashboard and the wall display         | done                    | yes     |
| WP-M10-32  | the start page shows the statistics and the open tickets                    | done                    | yes     |
| WP-M10-33  | the readiness calendar of the office                                        | done                    | yes     |
| WP-M10-34  | the on-call page shows the calendar and the own readiness                   | done                    | yes     |
| WP-M10-35  | "Bereitschaft" becomes a menu entry of its own                              | done                    | yes     |
| WP-M10-36 | one display for the dashboard and the wall monitor, links off on the wall | done | yes |
| WP-M10-40 | shell header: logo left, menu centred, mobile tab strip | done | yes |
| WP-M10-41 | readiness calendar: two month grids, KW column, state colours | done | yes |
| WP-M10-20 | fault catalog ordered by recent usage in the report and office forms | done | yes |
| WP-M10-20b | fault catalog management screen keeps its alphabetical order | done | yes |
| WP-M10-21 | dashboard snapshot carries the most frequent fault | done | yes |
| WP-M10-21b | most frequent fault on the dashboard start page | done | yes |
| WP-M11-11 | ticket detail names the reported fault type | done | yes |
| WP-M11-12 | the internal report-time warning is German again | done | yes |
| WP-M11-01 | detected errors — specification, ADR and phase-11 split | done | yes |
| WP-M11-02 | `detected_errors`-Tabelle und `tickets.detected_error_keys` | done | yes |
| WP-M11-03 | API CRUD `/api/v1/detected-errors` | done | yes |
| WP-M11-04 | Close-Route akzeptiert Kommentar und festgestellte Fehler | done | yes |
| WP-M11-05 | Statistik: `byDetectedError` und View-Erweiterung | done | yes |
| WP-M11-06 | Admin-UI `DetectedErrorsPage` (CRUD, archivieren) | done | yes |
| WP-M11-07 | Ticket-Detail Close-Panel mit festgestellten Fehlern | done | yes |
| WP-M11-08 | Statistik-UI `byDetectedError`-Chart | done | yes |
| WP-M11-09 | Integrationstests (API, Close, Statistik) | done | yes |
| WP-M11-10 | Phase-11 Exit-Kriterium und Record | done | yes |
| WP-M12-01 | acceptance criteria slice and phase-12 split | done | yes |
| WP-M12-02 | acceptance end-to-end suite for items 1–12 | done | yes |
| WP-M12-03 | escalation-stage catalog — shared contract and settings API | done | yes |
| WP-M12-04 | admin UI for escalation stages | done | yes |
| WP-M12-05 | manual escalation write API | done | yes |
| WP-M12-06 | ticket detail — menu removed, escalation section added | done | yes |
| WP-M12-07 | settings overview page `/settings`, grouped by topic | done | yes |
| WP-M12-08 | shell gear opens the settings page — dropdown removed | done | yes |
| WP-M12-09 | ticket detail — e-mail icon and cancel in the header, no back button | done | yes |
| WP-M13-01 | escalation stages as the workflow milestones — spec, ADR-0017, phase split | done | yes |
| WP-M13-02 | shared contracts of the escalation configuration | done | yes |
| WP-M13-03 | the escalation tables and the migration `0031` | done | yes |
| WP-M13-04 | the seed of the stages and the rules | done | yes |
| WP-M13-05 | the configuration API of the escalation | done | yes |
| WP-M13-06 | the engine on the database rules | done | yes |
| WP-M13-07a | the webhook event type of the escalation | done | yes |
| WP-M13-07b | the actions of a fired rule (notify, webhook, history) | done | yes |
| WP-M13-08 | the reachable stages of a ticket | done | yes |
| WP-M13-09 | the stage selection replaces the workflow buttons | done | yes |
| WP-M13-10 | the removal of the old escalation API | done | yes |
| WP-M13-11 | the removal of the old shared contracts | done | yes |
| WP-M13-12 | the removal of the old administration page | done | yes |
| WP-M13-13 | the cleanup of the texts and of the legacy settings | done | yes |
| WP-M13-14 | the administration page of the escalation | done | yes |
| WP-M13-15 | the rule editor and the condition builder | done | yes |
| WP-M13-16 | the action editor | done | yes |
| WP-M13-17 | the exit criterion of the escalation phase | done | yes |
| WP-M13-18 | the escalation page speaks the language of the interface | done | yes |
| WP-M14-01 | the administration home disappears — its links live in the settings menu | done | yes |
| WP-M14-02 | the administration pages lead back to the settings menu | done | yes |
| WP-M14-03 | the messenger channels — spec, ADR-0019, ADR-0020, phase split | done | yes |
| WP-M14-04 | the configuration of the channels in the database (migration 0033) | done | yes |
| WP-M14-05 | the API of the channel configuration | done | yes |
| WP-M14-06 | the administration page of the channels | done | yes |
| WP-M14-07 | the content of a message and the urgency of ntfy | done | yes |
| WP-M14-08 | the accounts of the users | done | yes |
| WP-M14-09 | the Telegram linking via a one-time code | done | yes |
| WP-M14-10 | the own channels — the page and the Telegram section | done | yes |
| WP-M14-11 | the Matrix account linking | done | yes |
| WP-M14-12 | the Matrix section of the settings page | done | yes |
| WP-M14-13 | the ntfy onboarding with the QR of the subscription | done | yes |
| WP-M14-14 | the WhatsApp Web bridge as a channel | done | yes |
| WP-M14-15 | the chats of the bridge and the WhatsApp Web account | done | yes |
| WP-M14-16 | the selection of the channels per event type — the API | done | yes |
| WP-M14-17 | the selection of the channels per event type in the settings page | done | yes |
| WP-M14-18 | the mandatory minimum channels of critical tickets | done | yes |
| WP-M14-19 | the warning on a failed channel | done | yes |
| WP-M14-20 | the notifications of the internal ticket creation | done | yes |
| WP-M14-21 | the exit criterion of the messenger channels | done | yes |
| WP-M14-22 | the prepared send view replaces the e-mail and the pdf views (out of band) | done | yes |
| WP-M14-23 | the escalation administration fully localized (out of band) | done | yes |
| WP-M14-24 | the escalation administration explains itself (out of band) | done | yes |
| WP-M14-25 | stage names label the reached-stage condition values (out of band) | done | yes |
| WP-M14-26 | the readiness allocation — spec, ADR-0021 and the split of the chain | done | yes |
| WP-M14-27 | the outbox and the preferences know the readiness (migration 0039) | done | yes |
| WP-M14-28 | the readiness message, the shift enqueue and the shift branch of the drain | done | yes |
| WP-M14-29 | the allocation and a swap request enqueue their rows | done | yes |
| WP-M14-30 | an assigned readiness can be accepted (confirmable `DRAFT`) | done | yes |
| WP-M14-31 | an unconfirmed readiness reminds once | done | yes |
| WP-M14-32 | the readiness selection of the technician in the settings page | done | yes |
| WP-M14-34 | the prepared send view offers an HTML copy instead of the e-mail button (out of band) | done | yes |
| WP-M14-33 | the ntfy deep link of the QR carries the host (out of band) | done | yes |
| WP-M14-35 | configurable ticket statuses in the database (replaces hardcoded enum) | done | yes |
| WP-M14-36 | ticket status management API (CRUD for statuses) | done | yes |
| WP-M14-37 | ticket status management UI (admin page for statuses) | done | yes |
| WP-M14-38 | the ticket transitions — spec, ADR-0025 and the split of the chain | done | yes |
| WP-M14-38a | the transition table in the database (migration 0041) | done | yes |
| WP-M14-38b | the transition contracts and the transition service | done | yes |
| WP-M14-38c | the workflow engine reads the transition table | done | yes |
| WP-M14-39 | the ticket transition administration API (CRUD) | done | yes |
| WP-M14-39b | ticket transition management UI (admin page for transitions) | done | yes |
| WP-M14-40 | status_change as escalation action — the database layer (migration 0042) | done | yes |
| WP-M14-40b | the status_change contract and the engine (config jsonb, dispatcher) | done | yes |
| WP-M14-40c | status_change in the escalation administration UI | done | yes |
| WP-M14-41 | time-based conditions for escalation rules (night/day workflows) | done | yes |
| WP-M14-42 | work order as free text (API core: migration, schema, workflow, detail) | done | yes |
| WP-M14-43 | work order as free text (UI + i18n) | done | yes |
| WP-M14-44 | work order text column in the ticket list API | done | yes |
| WP-M14-45 | ntfy delivers the selected events to the topic of the user (out of band) | done | yes |
| WP-M14-46 | the ntfy QR survives a missing Telegram bot (out of band) | done | yes |
| WP-M14-47 | ntfy counts as configured only after the code came back (out of band) | done | yes |
| WP-M14-48 | the administration confirms the ntfy code (out of band) | done | yes |
| WP-M14-49 | a failed ntfy test send explains itself (out of band) | done | yes |
| WP-M14-50 | every ntfy error code explains itself (out of band) | done | yes |
| WP-M14-51 | the ntfy access token reaches every send (out of band) | done | yes |
| WP-M14-52 | ntfy 401 and 403 name the access token (out of band) | done | yes |
| WP-M14-53 | the ntfy request carries a timeout (out of band) | done | yes |
| WP-M14-54 | the own channels page links to the channel administration (out of band) | done | yes |
| WP-M14-55 | the test send and the verification request carry a JSON body (out of band) | done | yes |
| WP-M14-56 | a rejected test request names its status and code (out of band) | done | yes |
| WP-M14-57 | the copied ntfy curl is one shell command (out of band) | done | yes |
| WP-M14-58 | the escalation stage chain — spec, ADR-0023 and the split (out of band) | done | yes |
| WP-M14-59 | the stage chain in the database (migration 0037) (out of band) | done | yes |
| WP-M14-60 | the shared contracts and the chain validator (out of band) | done | yes |
| WP-M14-61 | the seed carries the stage chain (out of band) | done | yes |
| WP-M14-62 | the stage set is replaced as one validated chain (out of band) | done | yes |
| WP-M14-63 | the escalation engine reads the stage chain (out of band) | done | yes |
| WP-M14-64 | the available stages come from the stage chain (out of band) | done | yes |
| WP-M14-65 | the administration adds, removes and chains stages (out of band) | done | yes |
| WP-M14-66 | the stage tab of the administration is tested (out of band) | done | yes |
| WP-M14-67 | the configurable stage chain satisfies its criterion (out of band) | done | yes |
| WP-M14-68 | every notification message links to its ticket (out of band) | done | yes |
| WP-M14-69 | ntfy as an optional Compose profile (ADR-0024) | done | yes |
| WP-M14-70 | setup script for the ntfy access control list and token (ADR-0024) | done | yes |
| WP-M14-71 | Cloudflare Tunnel profile for ntfy (ADR-0024) | done | yes |
| WP-M14-72 | random ntfy topic per user and backup of the ntfy volume (ADR-0024) | done | yes |
| WP-M14-72b | the subscription QR shows the stored ntfy topic (follow-up of 72) | done | yes |
| WP-M14-73 | the phase-14 record is closed (the stale status fields, the roadmap) | done | yes |
| WP-M14-74 | the tunnel token does not stop the core stack (the Docker smoke test) | done | yes |
| WP-M14-75 | the tunnel dependency is a valid compose schema (the Docker smoke test) | done | yes |
| WP-M14-76 | the office work-order route accepts the free text (out of band) | done | yes |
| WP-M14-77 | the ticket view names the reason of a failed action (out of band) | done | yes |
| WP-M14-78 | the offered stages come from the transition table (out of band) | done | yes |
| WP-M14-79 | the offer and assign actions — spec, ADR-0026 and the split (out of band) | done | yes |
| WP-M14-80 | the offer and assign actions in the database (0043, 0044) (out of band) | done | yes |
| WP-M14-81 | the shared contracts of the offer and assign actions (out of band) | done | yes |
| WP-M14-82 | the engine offers and assigns a ticket (out of band) | done | yes |
| WP-M14-82b | the offer names the responsible person and the technicians are notified | done | yes |
| WP-M14-83 | the configuration service knows the target of an action (out of band) | done | yes |
| WP-M14-84 | the administration offers and assigns (out of band) | done | yes |
| WP-M14-85 | the ticket view names the assignees (out of band) | done | yes |
| WP-M14-85b | the ticket view test proves the assignees (split child of 85) | done | yes |
| WP-M14-86 | the acknowledge result is a selection (follow-up of 78) | done | yes |
| WP-M14-87 | the readiness calendar names state, technician and pool (out of band) | done | yes |
| WP-M14-88 | the notify action selects a recipient and an ntfy priority (out of band) | done | yes |
| WP-M14-89 | the notify engine delivers to the selected recipient (out of band) | done | yes |
| WP-M14-90 | the administration selects the notify recipient and priority (out of band) | done | yes |
| WP-M14-91 | the first escalation stage fires when a ticket is created (out of band) | done | yes |
| WP-M14-92 | the first escalation stage is never deleted (out of band) | done | yes |
| WP-M14-93a | the note action carries no key (split child of 93, out of band) | done | yes |
| WP-M14-93b | the note action writes a ticket comment (split child of 93, out of band) | done | yes |
| WP-M14-93c | the tests and the spec prove the note action (split child of 93, out of band) | done | yes |
| WP-M14-94 | the time sequence of a rule gets its own frame (out of band) | done | yes |
| WP-M14-94b | the module map names the frame of the time sequence (split child of 94) | done | yes |
| WP-M14-95 | the module map names the escalation changes of phase 14 (out of band) | done | yes |
| WP-M14-96 | the API tests follow the numbered rules (out of band) | done | yes |
| WP-M14-97 | the remaining API tests follow the numbered rules (out of band) | done | yes |
| WP-M14-98 | the contract knows the numbered keys (out of band) | done | yes |
| WP-M14-99 | the migration numbers the rules and their actions (out of band) | done | yes |
| WP-M14-99b | the test of the numbering migration (split child of 99, out of band) | done | yes |
| WP-M14-100 | the service derives the keys (out of band) | done | yes |
| WP-M14-101 | the administration numbers the rules (out of band) | done | yes |
| WP-M14-102 | the action editor numbers the actions (out of band) | done | yes |
| WP-M14-103 | the spec and the module map name the taxonomy (out of band) | done | yes |
| WP-M14-104 | the shared test follows the numbered defaults (out of band) | done | yes |
| WP-M14-105 | a chain has one first stage (out of band) | done | yes |
| WP-M14-106 | the service protects only the first stage (out of band) | done | yes |
| WP-M14-107 | the administration protects the first stage only (out of band) | done | yes |
| WP-M14-108 | the spec names the single first stage (out of band) | done | yes |
| WP-M14-109 | the action editor deletes a chosen action (out of band) | done | yes |
| WP-M14-110 | the rule form shows no number (out of band) | done | yes |
| WP-M14-111 | the action editor shows the number as a label (out of band) | done | yes |
| WP-M14-112 | the condition builder shows the mode below the conditions (out of band) | done | yes |
| WP-M14-113 | the shared contract knows the clock of a stage (out of band) | done | yes |
| WP-M14-114 | the engine and the service use the clock of a stage (out of band) | done | yes |
| WP-M14-115 | the API tests follow the chain of the defaults (out of band) | done | yes |
| WP-M14-116 | the shared contract knows the stage NEW (out of band) | done | yes |
| WP-M14-117 | the migration adds the stage NEW (out of band) | done | yes |
| WP-M14-118 | the spec and the module map name the stage NEW (out of band) | done | yes |
| WP-M14-119 | channel repair UI — the translated `lastError` and the own-topic test (out of band) | done | yes |
| WP-M14-120 | the internal notification inbox — spec and split (out of band) | done | yes |
| WP-M14-120a | the database and the contracts of the notification messages (out of band) | done | yes |
| WP-M14-120b | the delivery layer records every personal message (out of band) | done | yes |
| WP-M14-120c | the API of the notification inbox (out of band) | done | yes |
| WP-M14-120d | the inbox page (out of band) | done | yes |
| WP-M14-120e | the bell in the shell with the unread count (out of band) | done | yes |
| WP-M14-121 | the test of the own topic needs a route of the own user (out of band) | done | yes |
| WP-M14-122 | the bell opens the messages of the inbox (out of band) | done | yes |
| WP-M14-123 | the ntfy setup guide names the topic-prefix ACL (out of band) | done | yes |
| WP-M14-124 | the web-push subscription endpoint (out of band) | done | yes |
| WP-M14-125 | the service worker shows the push message (out of band) | done | yes |
| WP-M14-126a | the web-push card (out of band) | done | yes |
| WP-M14-126b | the web-push card on the settings page (out of band) | done | yes |
| WP-M14-127 | the bell opens the inbox page in one click (out of band) | done | yes |
| WP-M14-128 | the inbox names the setup page when web push is not set up (out of band) | done | yes |
| WP-M14-129 | the ticket number without the year — spec, ADR-0027 and the split (out of band) | done | yes |
| WP-M14-129a | the year-free number — the counter, the contract and the assertions (out of band) | done | yes |
| WP-M14-129b | a number of the yearly counter still resolves through the API (out of band) | done | yes |
| WP-M14-129c | a malformed number is still rejected at every entry point (out of band) | done | yes |
| WP-M14-130 | the health of the notification channels — ADR-0028, the spec and the split (out of band) | done | yes |
| WP-M14-130a | the dead subscription is named and removed (out of band) | done | yes |
| WP-M14-130b | the outbox learns the instance row of the warning (out of band) | done | yes |
| WP-M14-130c | the daily check warns over another channel (out of band) | done | yes |
| WP-M14-131 | the permission key of the names of the readiness (out of band) | done | yes |
| WP-M14-132 | the readiness calendar names the technicians only with the permission (out of band) | done | yes |
| WP-M14-133 | the roles page edits one role at a time (out of band) | done | yes |
| WP-M14-134 | the priority of the object deviates from the standard — ADR-0029, the spec and the split (out of band) | done | yes |
| WP-M14-134a | the table of the priority deviations (out of band) | done | yes |
| WP-M14-134b | the contracts of the priority and of the standard (out of band) | done | yes |
| WP-M14-134c | the service reads and writes the deviation (out of band) | done | yes |
| WP-M14-134d | the routes answer the standard and the deviations (out of band) | done | yes |
| WP-M14-134e | the ticket takes the priority of the object (out of band) | done | yes |
| WP-M14-134f | the object form carries the priority (out of band) | done | yes |
| WP-M14-134g | the administration shows the standard and the deviations (out of band) | done | yes |
| WP-M14-134h | the route and the menu entry of the defaults (out of band) | done | yes |
| WP-M14-134i | the create form starts from the priority of the object (out of band) | done | yes |
| WP-M14-135 | the fallbacks of the escalation page carry the values of ADR-0008 (out of band) | done | yes |
| WP-M14-141 | the admin sees which message arrived at which user — the spec and the split (out of band) | done | yes |
| WP-M14-141a | the permission key and the contracts of the filter (out of band) | done | yes |
| WP-M14-141b | the API of the filtered inbox (out of band) | done | yes |
| WP-M14-141c | the filter under `/notifications` (out of band) | done | yes |
| WP-M14-142 | the browser answers for its own push subscription (out of band) | done | yes |
| WP-M14-143 | the inbox asks this browser (out of band) | done | yes |
| WP-M14-144 | the server answers whether it holds the device of this browser (out of band) | done | yes |
| WP-M14-145 | the card asks the server about this device (out of band) | done | yes |
| WP-M14-146 | the inbox asks the server about this device (out of band) | done | yes |
| WP-M14-147 | the readiness shift in the conditions of the escalation — the spec and the split (out of band) | done | yes |
| WP-M14-147a | the condition of the readiness shift in the shared contract (out of band) | done | yes |
| WP-M14-147b | the engine reads the readiness (out of band) | done | yes |
| WP-M14-147c | the configuration service checks the pool of the condition (out of band) | done | yes |
| WP-M14-147d | the administration offers the pool in the condition (out of band) | done | yes |
| WP-M14-148 | the administration sets a new password for a colleague — ADR-0031, the spec and the split (out of band) | done | yes |
| WP-M14-148a | the column of the open password change (out of band) | done | yes |
| WP-M14-148b | the contracts of the open password change (out of band) | done | yes |
| WP-M14-148c | the session knows the open password change (out of band) | done | yes |
| WP-M14-148d | the administration sets the one-time password (out of band) | done | yes |
| WP-M14-148e | the colleague sets his own password (out of band) | done | yes |
| WP-M14-148f | the administration hands the one-time password over (out of band) | done | yes |
| WP-M14-149 | the internal comment never leaves the office — ADR-0034, the spec and the split (out of band) | done | yes |
| WP-M14-149a | the catalogue knows the key of the internal comment (out of band) | done | yes |
| WP-M14-149b | the API writes the internal comment (out of band) | done | yes |
| WP-M14-149c | the prepared send view leaves the internal comments out (out of band) | done | yes |
| WP-M14-149d | the settings know the colour of the internal comment (out of band) | done | yes |
| WP-M14-149e | the colour of the internal comment under „Darstellung“ (out of band) | done | yes |
| WP-M14-149f | the offline queue carries the internal comment (out of band) | done | yes |
| WP-M14-149g | the ticket view writes and shows the internal comment (out of band) | done | yes |
| WP-M14-150 | the assignment names a technician and the notification reaches him — ADR-0033, the spec and the split (out of band) | done | yes |
| WP-M14-150a | the contracts of the new targets and their consumers (out of band) | done | yes |
| WP-M14-150b | the distribution names the technician (out of band) | done | yes |
| WP-M14-150c | the claim and the acceptance name the technician (out of band) | done | yes |
| WP-M14-150d | the administration names the technician and the assigned recipient (out of band) | done | yes |
| WP-M14-151 | the readiness calendar names the technician of every shift (out of band) | done | yes |
| WP-M14-152 | the ticket history names the escalation and the notification — the spec and the split (out of band) | done | yes |
| WP-M14-152a | the outbox event names its rule, its stage and its addressee (out of band) | done | yes |
| WP-M14-152b | the escalation names the target it was configured for (out of band) | done | yes |
| WP-M14-152c | the ticket history names stage, channel, recipient and target (out of band) | done | yes |
| WP-M14-153 | the milestones of the ticket view are buttons next to each other (out of band) | done | yes |
| WP-M14-154 | the shift history shows who did what and when — the spec and the split (out of band) | done | yes |
| WP-M14-154a | the shift history route names the people and the step (out of band) | done | no |
| WP-M14-154b | the shift dialog shows the history on click (out of band) | done | no |
| WP-M14-155 | the start page is the ticket list, the wall display shows reports and statistics (out of band) | done | yes |
| WP-M14-156 | the readiness calendar marks the current day specially (out of band) | done | yes |
| WP-M15-00 | the notifications page test names the German texts (out of band) | done | yes |
| WP-M15-01 | the duty windows — the spec, ADR-0035 and the split | done | yes |
| WP-M15-02 | the shared contracts and the window generator | done | yes |
| WP-M15-03 | the API and the planner read the windows | done | yes |
| WP-M15-04 | the administration edits the duty windows | done | yes |
| WP-M15-05 | the duty windows satisfy their criterion | done | yes |
| WP-M15-06 | the readiness calendar hint names the marker in German (out of band) | done | yes |
| WP-M15-07 | the duty windows belong to the pool — contracts and storage (out of band) | done | yes |
| WP-M15-07b | the duty windows belong to the pool — the API (out of band) | done | yes |
| WP-M15-07c | the duty windows belong to the pool — the administration (out of band) | done | yes |
| WP-M15-07d | the duty windows belong to the pool — the spec and the tests (out of band) | done | yes |
| WP-M15-08 | the web push card names the cause of a failing test send (out of band) | done | yes |
| WP-M15-09 | the channel card explains a failure with the texts of its channel (out of band) | done | yes |
| WP-M15-10 | the web push test send names that no device is subscribed (out of band) | done | yes |
| WP-M15-11 | the web push card names an incomplete trio on its row (out of band) | done | yes |
| WP-M16-00 | the accent colour — the spec, ADR-0036 and the split | done | yes |
| WP-M16-01 | the accent colour reaches the API (contracts and branding routes) | done | yes |
| WP-M16-02 | the accent colour sits under „Darstellung“ (the field and the swatch) | done | yes |
| WP-M16-03 | the shell paints the accent colour of the server (the ramp and the classes) | done | yes |
| WP-M16-04 | the bell becomes an entry of the header menu | done | yes |
| WP-M16-05 | the shell fits a phone and the phase-16 criterion | done | yes |
| WP-M16-07 | the accent classes exist and paint the menu | done | yes |
| WP-M16-08 | the primary action of the daily surfaces follows the accent | done | yes |
| WP-M16-09 | the objects and the settings of the colleagues follow the accent | done | yes |
| WP-M16-11 | the sort direction of the ticket list sits under „Darstellung“ | done | yes |
| WP-M16-10a | the administration follows the accent — the users and the roles | done | yes |
| WP-M16-10b | the administration follows the accent — the groups and the standard texts | done | yes |
| WP-M16-10c | the administration follows the accent — the statuses | done | yes |
| WP-M16-10d | the administration follows the accent — the escalation | done | yes |
| WP-M16-10e | the administration follows the accent — the readiness and the defaults of the tickets | done | yes |
| WP-M16-10f | the administration follows the accent — the keys and the webhooks | done | yes |
| WP-M16-10g | the administration follows the accent — the channels, the delivery and the update | done | yes |
| WP-M16-10h | the administration follows the accent — the detected errors | done | yes |
| WP-M16-06 | the colour picker of the colours under „Darstellung“ (out of band) | done | yes |
| WP-M16-12 | the localisation closes the notification and the shell text (out of band) | done | yes |
| WP-M17-00 | the recipient chooses the way — the spec, ADR-0037 and the split | done | yes |
| WP-M17-01 | the escalation delivers over the way of the recipient (the API) | done | yes |
| WP-M17-02 | the administration separates the target from the way | done | yes |
| WP-M17-03 | the own page names the way of the escalation | done | yes |
| WP-M18-01 | the entries of the house in the ticket history are framed (ADR-0038) | done | yes |
| WP-M18-02 | a ticket without an object — spec, ADR and the split | done | yes |
| WP-M18-03 | the object „Ohne Objekt" and the field `object_info_text` | done | yes |
| WP-M18-04 | the API stores `object_info_text` and pins the object in the list | done | yes |
| WP-M18-05 | the internal form offers „Ohne Objekt" and the object info field | done | yes |
| WP-M18-06 | QR, stickers, import and deletion protect „Ohne Objekt" | done | yes |
| WP-M18-07 | statistics count tickets without an object | done | yes |
| WP-M18-08 | tests for tickets without an object | done | yes |
| WP-M19-01 | the assignment names one technician and its status — spec and ADR-0039 | done | yes |
| WP-M19-02 | ticket columns `assignment_status` and `assigned_by_user_id` | done | yes |
| WP-M19-03 | assignee pool as an escalation setting | done | yes |
| WP-M19-04 | assignment service and refusal chain | done | yes |
| WP-M19-05 | routes of the assignment and the `assign` action mode | done | yes |
| WP-M19-06 | picker of the ticket view and pool editor | done | yes |
| WP-M19-07 | notices of the assignment (assignee and assigner) | done | yes |
| WP-M19-08 | retire `ticket_assignees` | done | yes |
| WP-M14-157 | the PWA manifest carries the icons the browser needs (out of band) | done | no |
| WP-M14-158 | the new user gets its own page (out of band) | done | yes |
| WP-M14-159 | the new role gets its own page (out of band) | done | yes |
| WP-M14-160 | the new group gets its own page (out of band) | done | yes |
| WP-M14-162 | the new fault type gets its own page (out of band) | done | yes |
| WP-M14-163 | the new detected error gets its own page (out of band) | done | yes |
| WP-M14-164 | the new API key gets its own page (out of band) | done | yes |
| WP-M14-165 | the new webhook gets its own page (out of band) | done | yes |
| WP-M14-166 | the new status gets its own page (out of band) | done | yes |
| WP-M14-167 | the new transition gets its own page (out of band) | done | yes |
| WP-M14-168 | the new readiness pool gets its own page (out of band) | done | yes |
| WP-M14-169 | the new escalation stage gets its own page (out of band) | done | yes |
| WP-M14-161 | the delivery problem is a link and can be quit — the spec and the split (out of band) | done | yes |
| WP-M14-161a | the delivery problems of the API and their quittature (out of band) | done | yes |
| WP-M14-161b | the page of the delivery problems (out of band) | done | yes |
| WP-M14-161c | the badge of the settings menu is the link to the problems (out of band) | done | yes |
| WP-M14-161d | the delivery problems name their cause in the interface language (out of band) | done | yes |
| WP-M14-170 | the web push sends with one VAPID trio (out of band) | done | yes |
| WP-M14-171 | a failing web push names its cause (out of band) | done | yes |
| WP-M14-172 | the device registers itself again when the key of the server changed (out of band) | done | yes |
| WP-M14-173 | the operator guide names the diagnosis of the web push (out of band) | done | yes |
| WP-M14-175 | the web push failure names its cause and the next step (out of band) | done | yes |
| WP-M14-176 | the web push sends through the library of the built API (out of band) | done | yes |
| WP-M14-177 | the inbox works as an alarm — the retroactive record of commit `d8d2d0e6` (out of band) | done | yes |
| WP-M14-178 | the alarm tone of the browser has a test (out of band) | done | yes |
| WP-M14-179 | the click on the pushed alarm opens the ticket in the app that is already running | done | yes |
| WP-M0-01 | local startability with Compose | done | yes |
| WP-M0-02 | resilient start order | done | yes |
| WP-M0-03 | binding plan anchor | done | yes |
| WP-M0-04 | repeatable Docker smoke test | done | yes |
| WP-M0-05 | build and push workflow for versioned images | done | yes |
| WP-M1-09b | admin roles API | done | yes |
| WP-M1-10e | follow-up closure rule and open backlog | done | yes |
| WP-M2-96 | admin shell navigation links | done | yes |
| WP-M2-97 | redirect to the ticket detail after internal creation | done | yes |
| WP-M2-99 | branding title switch saves immediately | done | yes |
| WP-M2-100 | photos on internal ticket creation | done | yes |
| WP-M4-02 | groups administration API | done | yes |
| WP-M4-03 | groups administration UI | done | yes |
| WP-M4-04 | groups link on the administration home | done | yes |
| WP-M4-05 | ticket cancel, un-cancel and hard delete for cancelled tickets | done | yes |
| WP-M4-07 | ticket detail UI redesign | done | yes |
| WP-M4-08 | ticket photos as a gallery | done | yes |
| WP-M4-09a | branding company logo API and schema | done | yes |
| WP-M4-09b | branding company logo administration UI | done | yes |
| WP-M4-10 | top-right options dropdown on the ticket detail | done | yes |
| WP-M4-11 | branded PDF view of a ticket | done | yes |
| WP-M4-12 | branded e-mail view of a ticket | done | yes |
| WP-M4-13 | cancellation comment overlay on the ticket detail | done | yes |
| WP-M4-14 | favicon from the company logo | done | yes |
| WP-M4-15 | user-group membership API | done | yes |
| WP-M4-15b | member panel on the groups page | done | yes |
| WP-M4-15c | users page shows the groups of a user | done | yes |
| WP-M4-16 | ticket detail cancel menu instead of always-visible fields | done | yes |
| WP-M14-174 | the assigned technician name in the ticket list (out of band) | done | yes |
| WP-M16-11a | the backend sort direction | done | yes |
| WP-M16-11b | the frontend sort direction | done | yes |
| WP-M16-11c | the page tests for the sort direction | done | yes |
| WP-M16-11d | reverse ticket history direction under „Darstellung“ | done | yes |
| WP-M16-13 | the blocked delete of a fault type explains itself on hover (out of band) | done | yes |
| WP-M16-14 | the localized name and the row menu — the spec, ADR-0043 and the split (out of band) | done | yes |
| WP-M16-15 | the shared row menu and the helper of the localized name (out of band) | done | yes |
| WP-M16-16 | the fault types show the localized name (out of band) | done | yes |
| WP-M16-17 | the detected errors show the localized name (out of band) | done | yes |
| WP-M16-18 | the ticket statuses show the localized name (out of band) | done | yes |
| WP-M16-19 | the stages of the escalation show the localized name (out of band) | done | yes |
| WP-M16-20a | the groups and the roles carry the row menu (out of band) | done | yes |
| WP-M16-20b | the users carry the row menu (out of band) | done | yes |
| WP-M16-20c | the webhooks and the API keys carry the row menu (out of band) | done | yes |
| WP-M16-20d | the readiness pools carry the row menu (out of band) | done | yes |
| WP-M16-21 | the API integration tests get the time their migration needs (out of band) | done | yes |
| WP-M16-22 | the row menu escapes the scroll container (out of band) | done | yes |
| WP-M16-24 | the order of the list and the direction of the history — the spec and the split | done | yes |
| WP-M16-24a | the API orders the list the way the office wants | done | yes |
| WP-M16-24b | the list page asks for the order of the office | done | yes |
| WP-M16-24c | the contract and the pages follow the renamed direction | done | yes |
| WP-M16-24d | the texts of the switch name the history | done | yes |
| WP-M20-01 | the duty blocks — spec, ADR-0040 and the split | done | yes |
| WP-M20-02 | the shared blocks and the pattern | done | yes |
| WP-M20-03 | the API stores the pattern and generates the blocks | done | yes |
| WP-M20-04 | the pool carries the duty blocks | done | yes |
| WP-M20-05 | the administration edits the blocks | done | yes |
| WP-M20-06 | the coupling reads the pattern | done | yes |
| WP-M20-07 | the iCal feed reads the pattern | done | yes |
| WP-M20-08 | the duty blocks satisfy their criterion | done | yes |
| WP-M21-01 | the normalisation of the plan — spec, ADR-0044 and the split | done | yes |
| WP-M21-02 | the shared normalisation of the duty blocks | done | yes |
| WP-M21-03 | the API reads and writes the normalised plan | done | yes |
| WP-M21-04 | the administration names the normalisation | done | yes |
| WP-M22-01 | the service worker takes over at once — the install of the app and the shell without a stale cache | done | yes |
| WP-M23-01 | the readiness view plans the shifts — the share button of the calendar and the weekly plan in the readiness view | done | yes |
| WP-M23-03 | the swap race waits for both acceptances — the test of the race no longer loses the winner | done | yes |
| WP-M23-04 | the iCal URL is complete and visible — the address of the feed with host and scheme, named in a panel of the frame | done | yes |
| WP-M23-05 | the admin deletes a shift that was never confirmed — even after it started (ADR-0047) | done | yes |
| WP-M23-06 | the shift dialog carries the actions of the admin — assign, publish, delete | done | yes |
| WP-M23-07 | the list of the open shifts in the readiness view | done | yes |
| WP-M23-08 | a reassignment notifies the new technician | done | yes |
| WP-M23-09 | the repeated reminder of a shift that was not accepted — a rising urgency and the manual reminder of the admin | done | yes |
| WP-M23-09a | the setting of the repeated reminder — `oncall.reminder_repeat_h` | done | yes |
| WP-M23-09b | the reminder of a shift repeats — the sweep counts and sends again | done | yes |
| WP-M23-09c | the administration sets the interval of the reminder | done | yes |
| WP-M23-09d | the urgency of the reminder rises — ntfy and the push of the browser | done | yes |
| WP-M23-09e | the admin reminds a shift by hand — `POST /api/v1/oncall/shifts/:id/remind` | done | yes |
| WP-M23-09f | the button „Erinnern" in the actions of the admin | done | yes |
| WP-M23-10 | the admin hands a shift over — a confirmed or swapped shift goes to another technician | done | yes |
| WP-M23-09g | the test of the manual reminder configures its own chain | done | yes |
| WP-M24-01 | the user owns the channels, the administration names the reach (ADR-0045) | done | yes |
| WP-M24-02 | the accounts carry their target and their confirmation | done | yes |
| WP-M24-03 | the shared contracts of the channels, the rule and the compliance | done | yes |
| WP-M24-04 | the route of the rule of the administration | done | yes |
| WP-M24-05 | the own accounts of the user carry their state | done | yes |
| WP-M24-06 | the delivery goes over the channels of the user — split into WP-M24-06a … WP-M24-06g | done | yes |
| WP-M24-06a | the own page loses the selection per event type | done | yes |
| WP-M24-06b | the channels send to the target of the user | done | yes |
| WP-M24-06c | the delivery goes over the channels of the user | done | yes |
| WP-M24-06d | the readiness selection leaves the web — the stale test of the removed block and its labels | done | yes |
| WP-M24-06e | the routes of the selection leave the API | done | yes |
| WP-M24-06f | the exit criterion names a channel the instance has — the rule of the administration is refused for a channel the instance does not have | done | yes |
| WP-M24-06g | the accent test waits for the colour of the instance — the acceptance test reads the painted colour after the answer of the branding | done | yes |
| WP-M24-07 | the broadcast of the installation goes to the mail addresses of the users | done | yes |
| WP-M24-08 | the code over the channel confirms the account | done | yes |
| WP-M24-09 | the mail address of the user and the room of the user | done | yes |
| WP-M24-15 | the compliance of the users | done | yes |
| WP-M24-16 | the own page names the channels of the user — the retroactive record of the commit `f58d1450` | done | yes |
| WP-M24-17 | the mailbox of the instance in `/admin/email` | done | yes |
| WP-M24-18 | the rule and the channels of the users in the administration | done | yes |
| WP-M24-19 | the exit criterion of the phase | done | yes |
| WP-M24-20 | the log of the mailbox | done | yes |
| WP-M24-21 | the code of a user reaches the channel of the installation — the effective configuration of the administration (the row wins over the environment) and the cause of a refused send (out of band) | done | yes |
| WP-M25-01 | the alarm of the instance (ADR-0048) | done | yes |
| WP-M25-02 | the shared contracts of the alarm and of the mute | done | yes |
| WP-M25-03 | the route of the alarm of the installation | done | yes |
| WP-M25-04 | the silence of one hour | done | yes |
| WP-M25-05 | the administration of the alarm | done | yes |
| WP-M25-06 | the band of the alarm in the shell | done | yes |
| WP-M25-07 | the warning of the setup as a large band of the shell and the exit criterion of the phase (profile `ctx-256k`) | done | yes |
| WP-M25-08 | the pushed alarm asks the page for the sound | done | yes |
| WP-M25-09 | the settings page frees the tone of this browser | done | yes |
| WP-M25-10 | the alarm band asks the API without a second prefix — the band stands again and the tone of the browser plays | done | yes |
| WP-M25-11 | the silence of one hour reaches the API and answers — the write of the silence carries no second prefix and a failed write names itself in the band | done | yes |
| WP-M26-01 | the statistics know only phases with data — the phase `firstResponse` is gone (ADR-0049) | done | yes |
| WP-M26-02 | the dashboard knows the phase neither — the block of the evaluations carries three averages | done | yes |
| WP-M26-03 | the statistics name the readable text — the groupings carry the labels of the fault types and the detected errors | done | yes |
| WP-M26-04 | the statistics show the trends — the averages of the reaction times and of the processing time per bucket | done | yes |
| WP-M26-05 | the diagrams carry an axis and the objects a ranking | done | yes |
| WP-M26-06 | the axis of the diagrams shows round numbers — the scale of the axis and the unit of the values | done | yes |
| WP-M27-01 | the spec of the sticker template and ADR-0050 — the geometry, the appearance, the catalog of the sheets and the print in blocks | done | yes |
| WP-M27-03 | the administration of the sticker template at `/admin/sticker-template` — the geometry of the sheet and the look of the label | done | yes |
| WP-M27-04a | the sheet from the geometry — the blocks of the grid, the measures of the label and the print classes | done | yes |
| WP-M27-04b | the page prints the chosen sheet — the select of the sheet, the look of the installation and the preview of the administration | done | yes |
| WP-M27-05 | the filter of the list of the stickers — search, place and activity on the server, select all and select none | done | yes |
| WP-M27-06 | the criterion of the phase — every sheet of the catalog prints in its own grid | done | yes |
| WP-M28-01 | the tests of the web share one environment per worker — the pool `vmThreads` of the web project | done | yes |
| WP-M28-02 | the integration tests of the API share one migrated template database — the pool of the test databases, the lock of the file and the cleanup between the files | done | yes |
| WP-M28-03 | the static gates of the check run in parallel — typecheck, lint, i18n and wp beside each other | done | yes |
| WP-M28-04 | the assertions of the migrations read the schema of the database instead of the text of the files | done | yes |
| WP-M28-04b | the assertions of the migrations read the schema — the second part: the on-call tables, the notifications, the users, the administration, the webhooks and the configuration | done | yes |
| WP-M29-01 | the specification of the menu and the administration pages — §14.10/§14.11, ADR-0051, PLAN.md §14/§16, phase table | done | yes |
| WP-M29-02 | the symbols of the surface — the shared `Icon` component and the symbols of the header menu | done | yes |
| WP-M29-03 | the settings menu is single-column — symbols, descriptions, search, collapsible sections, work surfaces leave the menu | done | yes |
| WP-M29-05 | every channel its own page — `/admin/channels/:kind` with Matrix as the first channel page | done | yes |
| WP-M29-06 | one shell for the administration — the `admin-layout.tsx` hull and the first batch of pages | done | yes |
| WP-M29-07 | one shell for the administration — the second batch of pages | done | yes |
| WP-M29-08 | one shell for the administration — the third batch of pages | done | yes |
| WP-M29-09 | the exit criterion of the phase — one `<main>` per page, symbols and descriptions in the menu, `i18n:check` green | done | yes |
| WP-M29-10 | the settings keep every path — the menu names every module of the administration again, the symbol gets room beside the text, the four topic pages of WP-M29-04 are gone | done | yes |
| WP-M29-11 | the sections of the menu never fold away — every entry of the settings stands visible, the search field filters | done | yes |
| WP-M30-01 | the message is a task and the delivery attempt is the protocol — the spec and ADR-0052 | done | yes |
| WP-M30-02 | the task of the user — the table `notification_items`, the write rule and the API of the tasks | done | yes |
| WP-M30-03 | the protocol of the administration — `/admin/notifications` with the attempts of the delivery | done | yes |
| WP-M30-04 | the inbox shows the tasks — the readable text, the deep link, the read receipt and the count | done | yes |
| WP-M30-05 | the alarm of a failed delivery — the task of the administration, throttled | done | yes |
| WP-M30-06 | the criterion of the phase — one task per user and event, the protocol and the alarm of a failure | done | yes |
| WP-M30-07 | the record of the packages of phase 30 — the commit `cb6baaec` carried the work of WP-M30-03 … WP-M30-07 under the subject of the parallel session (profile `ctx-128k`) | done | yes |
| WP-M31-01 | the decisions of the customer portal — ADR-0053 … ADR-0056 | done | yes |
| WP-M31-02 | the specification of the customer portal — the slice §19 and the amendment of the RBAC chapter | done | yes |
| WP-M31-03 | the role `customer` and the contracts of the portal — the permissions, the system role and the Zod contracts | done | yes |
| WP-M31-04 | the data model of the phase — the migration `0062` with `account_tokens` and `object_assignments` | done | yes |
| WP-M31-05 | the object carries its trained people — the assignments in the API and in the edit page of the object | done | yes |
| WP-M31-06 | the registration of the customer — the token, the mail and the public routes | done | yes |
| WP-M31-07 | the pages of the portal — the sign in, the registration and the activation (profile `ctx-256k`) | done | yes |
| WP-M31-08 | the portal of the customer — his own open tickets and their history | done | yes |
| WP-M31-09 | the report by QR code registers the customer — the three checkboxes of the form and the transaction of the report | done | yes |
| WP-M31-10 | the ticket carries the customer — the field of the internal creation and the list of the office | done | yes |
| WP-M31-11 | the action `notify_reporter` — the mail to the reporter as an action of the escalation | done | yes |
| WP-M31-12 | the administration of the action and of the templates of the portal | done | yes |
| WP-M31-13 | the criterion and the documentation of the phase — the acceptance test, the module map, the plan and the changelog | done | yes |
| WP-M31-14 | the customer decides about the messages of his ticket — the switch in the portal | done | yes |
| WP-M31-15 | the customer sees the reports of his address — the tickets that carry his e-mail address | done | no |
| WP-M31-16 | the administration knows the customer — the name of the role and the hint for the customer of an object | done | yes |
| WP-M31-17 | the customer finds the registration at the login of the homepage — the link, the tab of the URL and the way into the portal | done | yes |
| WP-M43-01 | the decision and the specification of the switch — ADR-0062 and the chapters §19.13/§19.14 | done | yes |
| WP-M43-03 | the effect of the switches — the availability, the portal, the sign in and the report form | done | yes |
| WP-M43-04 | the page of the administration — `/admin/customers` and the entry of the settings menu | done | yes |
| WP-M32-01 | the assignment names a target of the installation — the spec §7.14, ADR-0057 and the plan | done | yes |
| WP-M32-02 | the assignment carries its target — the contract, the columns of the ticket, the service and the routes | done | yes |
| WP-M32-03 | the action `assign` names a target — the escalation assigns the first member of the target | done | yes |
| WP-M32-04 | the interface assigns a target — the administration loses the tab _Pool der Office_, the picker names the pools and the groups | done | yes |
| WP-M32-05 | the pool of the office is gone — the setting, the former fields of the contract and the stored actions | done | yes |
| WP-M33-01 | the templates of the e-mail carry a standard text — a localized standard text per kind of message and a reset-to-standard button per template field | done | yes |
| WP-M34-01 | the shift that has not started is released by the admin — every state is deletable while `starts_at` lies in the future; a shift that started keeps the rule of ADR-0047 (ADR-0058) | done | yes |
| WP-M34-02a | the API tells the technician that his duty is gone — the event `oncall.released` for the delete of a shift and for the handover to another technician | done | yes |
| WP-M34-02b | the inbox names the release of the shift — the readable text of the task and the name of the event in the protocol | done | yes |
| WP-M37-01 | the overview names the rule of the administration — the answer of the compliance carries the required channels and the minimum number of channels; the page marks the mandatory channels and names the count and what is missing | done | yes |
| WP-M37-02 | the ntfy setup and the code confirmation open with their channel — the topic of the user with its QR code, the test of the own topic and the confirmation of the code appear when the channel is opened | done | yes |
| WP-M37-03 | the remaining channels open with their button — Telegram, Matrix, the e-mail, the web push and WhatsApp Web show their setup only while their channel is open; the data of a channel is read when its channel is open | done | yes |
| WP-M35-03 | the ticket overview opens open — the option „nur offene“ is gone, the checkbox „Erledigte anzeigen“ takes the completed tickets in, and the filters sit in a menu behind the Filter button (ADR-0059, out of band) | done | yes |
| WP-M36-01 | an explanation of a place is a help popover — the scope, `specs/13-ui.md` §14.13, ADR-0060 and the plan of the phase | done | yes |
| WP-M36-02 | the help popover and the info symbol exist once — `help-popover.tsx`, the name `info` in `IconName`, the namespace `help` | done | yes |
| WP-M36-03 | an entry of the settings menu shows its name alone — no description under the name, the whole explanation opens behind the ⓘ of the row, the name is bigger, the search matches the panel text | done | yes |
| WP-M36-04 | every guarded page names itself with one info symbol — the shell renders one page-level ⓘ beside the version, a page that explains itself renders none | done | yes |
| WP-M36-05 | the administration names its keys and its blocks in a panel — the `title=` of the statuses, the detected errors, the text templates, the readiness page, the users, the channel form and the row menu move to the panel | done | yes |
| WP-M36-06 | the readiness and the tickets name their marks in a panel — the readiness cell, the shift actions, the deadline of a row and the milestones of the timeline | done | yes |
| WP-M36-07 | the statistics, the objects and the notification cards name their marks in a panel — the glossary of the statistics, the values of a diagram outside the hover, the sticker sheet, the web push card and the ntfy card | done | yes |
| WP-M36-08 | the interface reads itself one step bigger — the root font size of `styles.css`, the 11 hard `text-[Npx]` classes to rem, the meta text to `text-slate-300` | done | yes |
| WP-M36-09 | the notifications page hides its description behind the info symbol — the hint of the own-channels overview opens in the panel of its ⓘ | done | yes |
| WP-M38-01 | the way of the code and the landing page of the customer — the ADR-0061, §7.10 of the report form and the landing page of the customer in §19.5 | done | yes |
| WP-M38-02 | the public view of an open ticket of the object — the contract, the API and the page with the comment of the object | done | yes |
| WP-M38-03 | the scan opens the landing page of the object — `/m/:token` names the open tickets of the object, the form moves to `/m/:token/neu` | done | yes |
| WP-M38-04 | the landing page of the customer — `/portal` with the open tickets first, one open ticket opens its detail, a customer lands in his portal | done | yes |
| WP-M39-01 | the update starts even when the versions cannot be compared — the start refuses only the proven up-to-date state, the panel offers the button in the unknown state and names the consequence | done | yes |
| WP-M40-01 | the double tap does not zoom the page — `touch-action: manipulation` forbids the browser zoom of a double tap and keeps the pinch zoom | done | yes |
| WP-M41-01 | the mailbox of the administration is a configured channel — the saved SMTP configuration reaches the test send, the notifications of the tickets and the escalation chain | done | yes |
| WP-M41-02 | the e-mail channel is named in the lists of the channels — the rule of the administration, the stages of the escalation, the fallback of a user and the warning of a broken channel | done | yes |
| WP-M42-01 | the failed delivery reaches the mailbox of the administration — every failed delivery writes a task for `notification.read_all` into the mailbox only, the settings page loses its warning badge | done | yes |
| WP-M44-01 | the escalation administration names its explanations in panels — the intro of the page moves into the panel of the page-level ⓘ and the deadline, the chain, the start event, the clock, the condition, the actions and the recipient of a notification stand behind the ⓘ of their place (ADR-0060, out of band) | done | yes |
| WP-M46-07 | the escalation configuration exports and imports as JSON — buttons on `/admin/escalation`, the import merges and never replaces, a preview, missing references block it | done | yes |
| WP-M46-13 | the admin deletes the past with a right of its own — `oncall.delete_past`, `DELETE …?past=true`, three warnings in the shift dialog, no release message, ADR-0066 | done | yes |
| WP-M47-01 | the inbox is a notification system — `subject_key`/`occurrences`/`last_at` with migration `0070` merging duplicates, upsert per subject, enriched list (ticket, stage, reason, group, deliveries), terminal tickets done, `read-all`, category/group filters and `hasMore` in the API, ADR-0068 | done | yes |
| WP-M47-02 | the inbox page is a notification system — entry with priority, object, short text, status, stage, reason, group and way, opening reads, „Alle als gelesen“, sections by day, filters by kind and group, „Mehr laden“ | done | yes |
| WP-M48-01 | the mailbox sends over SMTP or Microsoft 365 — `transport` `smtp`/`m365`, Graph `sendMail` with client credentials, one send function for the adapter and the portal, `M365_*` fallback, ADR-0069 | done | yes |
| WP-M48-02 | the mailbox page offers both ways to send — choice „Versandart“, fields and help per way, error texts | done | yes |
| WP-M52-01 | the workflow page reads as a numbered chain — rules are added, activated and removed per stage, the rule condition is named the display condition (ADR-0073), the trigger help texts | done | yes |
| WP-M52-02 | a note chooses its visibility and a status change names a stage — `history.internal`, `status_change.toStage` (the event of the stage sets the status), the stage list in the action editor, „Statuswechsel“ | done | yes |
| WP-M52-03 | the stages have IDs and no hierarchy — no numbered rail and no predecessor in the editor, a new stage asks ID and names, drag-and-drop arranges the view, „Bedingung #1#2“ and a light line between an action and its conditions | done | yes |
| WP-M52-04 | a stage has exactly one rule, created with the stage — „Regel hinzufügen/entfernen“ leave the page, a unique index per stage, migration `0082` merges several rules into the first | done | yes |
| WP-M52-05 | one action „Zuweisen“ replaces „Anbieten“ and „Zuweisen“ — target technician, group or pool, the technician always accepts, the first of a group who accepts gets the ticket, migration `0083` converts stored `offer` actions | done | yes |
| WP-M52-06 | a stage reaches one event and its button carries the name of the stage — no fixed button labels in the ticket view, migration `0084` | done | yes |
| WP-M50-01 | the audit log of the installation — migration `0072`, the `onResponse` recorder, four levels, `log.read`/`log.write`, `/api/v1/admin/logs`, the page `/admin/logs` with filter, level selector and copy button | done | yes |
| WP-M50-02 | the log records everything — the Pino capture stream (application and jobs), `auth.*` events, migration `0073` triggers for ticket, on-call and data changes, the source filter | done | yes |
| WP-M50-03 | nothing escapes the log — migration `0074` puts the trigger on every table (changed columns), `POST /api/v1/client-logs` and the browser reports, `system.*` events of the process | done | yes |
| WP-M51-01 | the landing page shows the object and its history — object data, „Historie“ of all tickets, optional sign-in/registration | done | yes |
| WP-M51-02 | the object keeps its contacts — `object_contacts`, CRUD, ADR-0074 | done | yes |
| WP-M51-02b | the page of the contacts — `/admin/contacts`: search, add, edit, delete | done | yes |
| WP-M51-03 | the report offers and saves the contact of the object — staff and customer form, opt-in | done | yes |
| WP-M51-04 | the contacts sync with BMAcloud in both directions — pull of Ansprechpartner and Auftraggeber, push behind `bma.contacts.push` | done | yes |
| WP-M51-04b | the BMAcloud page switches the contact push — switch on `/admin/bma-sync`, error text on `/admin/contacts` | done | yes |
| WP-M48-03 | the Microsoft 365 mailbox can sign in as a user (API) — delegated `Mail.Send` over the device code, refresh token as the secret, `/me/sendMail`, ADR-0072 | done | yes |
| WP-M48-03b | the mailbox page signs in as a user — choice „Anmeldung bei Microsoft“, code and account, error texts | done | yes |
| WP-M48-04 | the channel overview shows the users, the channels and the rule — user × channel table, configure button per channel, rule with every channel, Signal/Telegram/Matrix/WhatsApp „coming soon“, no channel form on the overview | done | yes |
| WP-M48-05 | a mail goes to a confirmed address only — no broadcast to login addresses, no e-mail row without a confirmed address, never a mail as fallback, ADR-0075 | done | yes |
| WP-M48-06 | the sign-in names the account without User.Read — ID token (`openid profile email`), public-client error text, AADSTS number on the page | done | yes |
| WP-M48-07 | the customer portal and the confirmation code wait for the tested mailbox — reason `not_verified`, the code also over Microsoft 365, the state on `/admin/email` and `/admin/channels` | done | yes |
| WP-M53-01 | the admin offers a shift to the pool — offer, first claim wins, `GET /offers`, three readiness events (API) | done | yes |
| WP-M53-02 | the pool sees and takes the offer — dialog button, section „Angebotene Schichten“, inbox labels (web) | done | yes |
| WP-M53-03 | the user stores his mobile number — `users.mobile_phone`, `/settings/me` | done | yes |
| WP-M53-04 | the shift names its contacts — technician and overlapping shifts with mobile numbers | done | yes |
| WP-M53-05 | the shift carries comments with `@` mentions — append-only, only the mentioned are notified | done | yes |
| WP-M53-06 | the user sets his own reminder — lead in hours or days, own priority | done | yes |
| WP-M53-07 | the year of the readiness is printed for the audit — PDF with print date and version | done | yes |
| WP-M53-08 | the plan offers a shift to a pool or a user group, every row of the plan opens the dialog with the comments | done | yes |
| WP-M53-09 | parallel shifts can be planned and keep their place — slot key instead of `(pool_id, starts_at)`, stable order start/pool/slot | done | yes |
| WP-M53-10 | the condition „Bereitschafts-Schicht“ means a reachable duty — confirmed, active now, a technician with the required channels (ADR-0079) | done | yes |
| WP-M53-11 | the action „Bereitschaftslage notieren“ — an internal comment with the active shifts, technicians, mobile numbers and reachability | done | yes |
| WP-M53-11b | the editor offers „Bereitschaftslage notieren“ in the type choice of an action (web) | done | yes |
| WP-M53-12 | the readiness calendar names the mobile number beside the technician | done | yes |
| WP-M53-13 | the plan of a pool is one shift per week — one weekly shift with every block as pattern, `pattern_blocks`, ADR-0080 | done | yes |
| WP-M53-13b | the readiness note and the year report read the pattern list | done | yes |
| WP-M53-13c | the texts of the duty plan name one shift per week (web) | done | yes |
| WP-M53-14 | the offers sit with the own shifts — the section „Angebotene Schichten“ with „Übernehmen“ moves under „Meine Bereitschaftsschichten“ (web) | done | yes |
| WP-M53-15 | the answer waits on top — „Warten auf deine Antwort“ at the top of `/oncall`, „Bestätigen“/„Übernehmen“ in the shift dialog, offers of a pool without a group reach every user with `oncall.confirm` (API + web) | done | yes |
| WP-M53-16 | the column names the assignment — „Technik“ becomes „Zugewiesen an“ in the weekly plan, the open shifts and the shift dialog (web) | done | yes |
| WP-M56-01 | the legal data of the instance — `legal.*` settings, completeness check, public read of the generated texts, ADR-0081 | done | yes |
| WP-M56-02 | the page „Rechtliches“ in the administration — form, preview, warning band, `ntfy.sh` warning | done | yes |
| WP-M56-03 | the public pages /impressum and /datenschutz, the footers on every page and the mail footer | done | yes |
| WP-M56-04 | the privacy version at registration, the contact retention and `409 legal_incomplete` (API) — `last_used_at`, `contactsDeleted` | done | yes |
| WP-M56-04b | the notice at the point of collection in the web forms — privacy checkbox, Art. 14 text, photo warning | done | yes |
| WP-M56-05 | the storage guard test and the privacy templates — inventory test, record of processing, processor list | done | yes |
| WP-M57-01 | registration after the report with the object link — form after the report, QR token on register and sign-in | done | yes |
| WP-M57-02 | contacts in the shape of BMAcloud — first and last name, migration, pull/push, `matchContact` | done | yes |
| WP-M57-02b | contacts in the shape of BMAcloud (web) — report form, picker, contact admin | done | yes |
| WP-M57-03 | the new Ansprechpartner — change request, office approval, BMAcloud write and re-pull | done | yes |
| WP-M57-03b | the new Ansprechpartner (web) — question after the registration, open requests on the contacts page | done | yes |
| WP-M58-01 | the service register, the public consent read and the cookie section of the notice (contract, API) | done | yes |
| WP-M58-02 | the page „Cookies & Einwilligung“ in the administration (UI) | done | yes |
| WP-M58-03 | the consent banner, the gate, the script loader and the footer link (UI) | done | yes |
| WP-M58-04 | the anonymous proof of consent and its retention (API) | done | yes |
| WP-M59-01 | ticket comments mention colleagues with @ — normal and internal (API) | done | yes |
| WP-M59-02 | the comment field mentions colleagues with @ (UI) | done | yes |
| WP-M58-05 | the legal footer and the cookie settings on the shell, the status page, the history, the portal and the wall display (UI) | done | yes |
| WP-M69-01 | the readiness answers first — the answer block keeps its place, the own shifts above the calendar, bounded lists and „Schicht hinzufügen“ for an overlapping duty (web) | done | yes |
