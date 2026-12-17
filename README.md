<div align="center">

<img src="docs/material/logo.png" alt="StörDesk Logo" width="180" />

# StörDesk

**The malfunction desk for buildings and technical assets — structured reports, a ticketed workflow, on-call escalation. Never an emergency call path.**

[![CI](https://github.com/icem0/StoerDesk/actions/workflows/check.yml/badge.svg)](https://github.com/icem0/StoerDesk/actions/workflows/check.yml)
[![Docker](https://img.shields.io/badge/install-docker%20compose-blue)](docs/DEPLOYMENT.md)
[![Postgres](https://img.shields.io/badge/postgres-16-blue)](https://www.postgresql.org)
[![License: MIT](https://img.shields.io/badge/license-MIT-yellow)](LICENSE)
[![Changelog](https://img.shields.io/badge/changelog-CHANGELOG.md-informational)](CHANGELOG.md)

</div>

> [!IMPORTANT]
> **Malfunction reports only — not an emergency call path.** StörDesk accepts reports
> about faults, defects and damage with no danger to people. In case of acute danger to
> humans, fire, escaping hazardous substances or medical emergencies **call 112**
> (fire brigade / ambulance) immediately — that hint is part of the report form and of
> the printed stickers (see [`specs/06-report-form.md`](specs/06-report-form.md)).

## What it is about

StörDesk is a self-hosted web app for caretakers, facility management teams and
technical services (fire alarm, nurse call, smoke vent, burglar alarm and similar
systems). **Anyone on site scans the QR code of an object and reports a fault in
seconds — no account needed.** The office reviews the report, creates the work
order, and offers or assigns it to the on-call technician. Deadlines, escalation
and a tamper-proof history keep every report traceable.

<p align="center">
  <img src="docs/screenshots/report-form.png" alt="The report form on a phone" width="260" />
  &nbsp;&nbsp;
  <img src="docs/screenshots/status.png" alt="The public status page of a report" width="260" />
</p>
<p align="center"><sub>Left: the report form behind a QR code. Right: the status page the reporter gets.</sub></p>

## Features

### Reporting — QR code, no login

- The QR code of an object opens a landing page (`/m/<token>`) with the object, its
  open tickets and the history of earlier reports. The report form is one tap away.
- Fault types as chips (the catalogue is yours to edit), free text, up to **six
  photos** (shrunk in the browser), contact data and the confirmation of the trained
  person (DIN 14675).
- **Works offline**: a report made without a connection waits in the browser and is
  sent later — exactly once.
- Spam protection: honeypot, throttle per IP and per QR token and an optional
  proof-of-work captcha (Altcha) that is only demanded of suspicious reports.
- The reporter gets the ticket number and a public **status page** (`/s/<token>`)
  that shows the state and the public timeline only.
- The notice "In case of fire or danger call 112" always stands above the send button.
- Optional **customer portal** (`/portal`): customers register, see their own open
  tickets and get their stored contacts offered. Off until you switch it on
  under _Settings → Customers_.

### Tickets and workflow

<p align="center"><img src="docs/screenshots/tickets.png" alt="The ticket list with deadline bars" width="760" /></p>

- Every report becomes a ticket (`ST-0001`, …) with a status (new, in review, work
  order created, offered, assigned, accepted, acknowledged, closed, cancelled),
  priority and a **deadline bar** from green to red.
- Workflow steps, statuses, who may do what and the texts are configurable in the
  administration (_Workflow_, _Statuses_). Pauses with a reason stop the clock.
- The office creates tickets internally too, writes comments (internal ones never
  reach the customer), and sends a prepared mail to the reporter.
- **Escalation**: rules on timers and conditions notify the right people or pools —
  for example when a ticket is not reviewed, not accepted or about to miss its deadline.
  An offer that nobody accepts falls back from the on-call person to the group.
- Every change lands in an append-only history per ticket.

<p align="center"><img src="docs/screenshots/ticket.png" alt="A ticket with timeline, workflow steps and history" width="760" /></p>

### Objects, QR codes and stickers

- Object list with search, contacts per object, a QR token per object (regenerable;
  the old one keeps working for 30 days) and CSV import.
- Printable QR sticker sheets (A6 or A4) with the object data, the report call and the
  112 notice. The layout is edited under _Settings → Sticker template_.

<p align="center"><img src="docs/screenshots/stickers.png" alt="QR sticker sheet" width="760" /></p>

### On-call

- Pools, a calendar with shifts, planning and generation of shifts, confirm/decline,
  swap requests with approval, and a personal iCal feed.
- A new ticket is offered to the person on call; the offer is time-limited.

<p align="center"><img src="docs/screenshots/oncall.png" alt="The on-call calendar" width="760" /></p>

### Statistics, dashboard and TV

- Reaction times (median, average, P90), frequency per object, system type and
  priority, deadline compliance, trends — filterable, with **CSV export**.
- A start page with the counts the office needs, and a big-screen view for a wall
  monitor (_Settings → Dashboard & TV_).

<p align="center"><img src="docs/screenshots/stats.png" alt="The statistics page" width="760" /></p>

### Notifications — optional

Messages go through an outbox with retries and fall back to the next channel.
Every channel stays off until you configure it; StörDesk ships no mail, chat or push
server of its own (except an optional ntfy server, see below).

| Channel  | Needs                                                              |
| -------- | ------------------------------------------------------------------ |
| E-mail   | SMTP, or Microsoft 365 over Graph (`MAIL_TRANSPORT=m365`)          |
| ntfy     | an ntfy server (ntfy.sh, your own, or the bundled compose profile) |
| Telegram | a bot token and a chat id                                          |
| Signal   | an existing signal-cli JSON-RPC bridge                             |
| Matrix   | a homeserver, a room and an access token                           |
| WhatsApp | an external bridge you run (HTTP contract, see ADR-0020)           |
| Web Push | VAPID keys, served over HTTPS                                      |

The channels, their test buttons and the per-user settings live in the app
(_Settings → Notification channels_ / _Notifications_).

### Administration

<p align="center"><img src="docs/screenshots/settings.png" alt="The settings menu" width="760" /></p>

- **Users, roles, groups**: five system roles (reporter, office, on-call, manager,
  admin) plus a customer role; custom roles pick from the permission list.
- Fault types, status and workflow, deadlines, escalation, text templates,
  detected errors, branding (name, logo, colours) and sticker template.
- **BMAcloud sync**: a daily, read-only import of assets into the object list;
  contacts can optionally be written back.
- **Integrations**: API keys, webhooks and an OpenAPI description (`/api/docs`).
- **Protocol and log**: who changed what (with before/after), sign-ins, and a
  searchable application log (kept 90 days).
- **Update control**: shows the installed version, checks GitHub and starts a
  deployment through a webhook.

### Offline, PWA and languages

- Installable PWA: report offline; acknowledge, comment and decline tickets offline.
  A rejected write stays visible as a conflict and is never retried silently.
- German (default) and English, switchable per user.

### Security

- httpOnly session cookie, Argon2id password hashes, login rate limit, helmet, CORS.
- A permission model with explicit permission keys; no personal data in the logs.

## Installation

**Requirements:** a Linux server (or any machine) with Docker and the Docker Compose
plugin. Node.js is not needed.

### 1. Get the code and create `.env`

```bash
git clone https://github.com/icem0/StoerDesk.git
cd StoerDesk
cp .env.example .env
```

### 2. Edit `.env`

Open `.env` in an editor and set at least these values. **Do not keep the template
values** — they are public:

| Variable              | What to put there                                                     |
| --------------------- | --------------------------------------------------------------------- |
| `POSTGRES_PASSWORD`   | a long random password (`openssl rand -hex 18`)                       |
| `SESSION_SECRET`      | a random secret, at least 32 characters (`openssl rand -hex 32`)      |
| `SEED_ADMIN_EMAIL`    | the e-mail address of the first administrator                         |
| `SEED_ADMIN_PASSWORD` | the password of the first administrator, at least 12 characters       |
| `CORS_ORIGIN`         | the address you open the app at, e.g. `https://stoerdesk.example.org` |
| `PWA_URL`             | the same address — used in notification links                         |
| `WEB_PORT`            | the host port, default `3080`                                         |
| `TZ`                  | your timezone, default `Europe/Berlin`                                |

The administrator is created on the first start only. If you leave both `SEED_ADMIN_*`
variables empty, no account exists and you cannot sign in — so set them.

> **No editor at hand?** On a machine with Node.js ≥ 22.13, `npm run env:create`
> writes a `.env` with generated secrets and a generated administrator password
> instead of the `cp` step.

Everything else is optional; every variable is explained in [`.env.example`](.env.example).

### 3. Start

```bash
docker compose up -d --build
docker compose ps        # wait until db, api and web are "healthy"/"running"
```

The first build takes a few minutes. Database migrations run automatically at every
start, after a safety dump of the database.

### 4. Sign in

Open **http://localhost:3080** (or your `WEB_PORT`) and sign in with
`SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`.

> [!IMPORTANT]
> **Use HTTPS for everything except `localhost`.** The session cookie is always sent
> with the `Secure` flag by the compose stack, so browsers only accept it over HTTPS
> (or on `http://localhost`). A plain `http://<server-ip>:3080` shows the login page
> but you will not stay signed in. Put a reverse proxy with a certificate (Caddy,
> nginx, Traefik) in front of `WEB_PORT` and point `CORS_ORIGIN` and `PWA_URL` at its
> address. Web Push and the PWA install need HTTPS as well.

Example with Caddy (automatic certificates):

```
stoerdesk.example.org {
    reverse_proxy localhost:3080
}
```

Tell the stack where the proxy sits, so every visitor keeps their own address
and their own rate limit: set `WEB_TRUSTED_PROXIES` in `.env` to the network of
the proxy (for a proxy on the Docker host, `172.16.0.0/12`) and restart the
`web` container. Without it all visitors share the address of the proxy and
the sign-in limit of 5 attempts per minute counts for all of them together.

### 5. First steps in the app

1. Change the administrator password under _Settings → My settings_.
2. Create your **objects** (_Objects_, or import a CSV / connect BMAcloud).
3. Print the **QR stickers** (_Objects → QR stickers_) and put them on site.
4. Create **users** and assign roles (_Users_); create **groups** and **on-call pools**.
5. Review the **fault types**, **deadlines** and **escalation** to your needs.
6. Connect a **notification channel** and use its test button.
7. Scan a sticker with a phone and send a test report.

## Configuration reference

Compose reads `.env`; the compose file itself is never edited. Important groups:

| Variable                                                                | Default           | Meaning                                                            |
| ----------------------------------------------------------------------- | ----------------- | ------------------------------------------------------------------ |
| `WEB_PORT`, `WEB_BIND_ADDRESS`                                          | `3080`, `0.0.0.0` | published port and bind address of the web frontend                |
| `CORS_ORIGIN`                                                           | `…localhost:3080` | allowed browser origin = the public address                        |
| `TZ`                                                                    | `Europe/Berlin`   | timezone of the containers                                         |
| `SESSION_TTL_HOURS`                                                     | `720`             | idle lifetime of a login (sliding, cap `SESSION_MAX_AGE_DAYS`=365) |
| `UPLOAD_MAX_BYTES`                                                      | `10485760`        | maximum size of one photo                                          |
| `ALTCHA_SECRET`                                                         | empty             | enables the proof-of-work captcha                                  |
| `SMTP_*` / `MAIL_TRANSPORT`, `M365_*`                                   | empty             | e-mail (SMTP or Microsoft 365)                                     |
| `NTFY_*`, `TELEGRAM_*`, `SIGNAL_*`, `MATRIX_*`, `WHATSAPP_*`, `VAPID_*` | empty             | notification channels; a channel stays off while empty             |
| `BMA_API_BASE_URL`, `BMA_API_KEY`, `BMA_SYNC_*`                         | BMAcloud API v2   | BMAcloud sync (the key can also be set in the app)                 |
| `GITHUB_REPO`, `GITHUB_BRANCH`                                          | empty, `main`     | update check                                                       |
| `UPDATE_WEBHOOK_URL`, `UPDATE_WEBHOOK_TOKEN`                            | empty             | deploy hook started by the update button                           |
| `BACKUP_INTERVAL_SECONDS`, `BACKUP_RETENTION_DAYS`                      | `86400`, `14`     | periodic backups                                                   |
| `*_VOLUME`, `COMPOSE_PROJECT_NAME`                                      | `stoerdesk_*`     | names of volumes/project — change them to run two instances        |

An access-controlled ntfy server needs read-write for the sender **and** read for the
recipient on the prefix `stoerdesk-*`; see [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md#ntfy).
Web Push needs VAPID keys: [`docs/VAPID-SETUP.md`](docs/VAPID-SETUP.md).

## Operating the stack

What comes up: `db` (PostgreSQL 16), `db-backup-pre-migrate` (dump before every
migration), `api` (Fastify) and `web` (nginx: the PWA and a proxy for `/api/`). Only
`web` publishes a port. Health: `http://localhost:3080/api/v1/health`.

```bash
docker compose ps                  # status
docker compose logs -f api         # API log
docker compose down                # stop, keep the data
docker compose down -v             # stop and DELETE all data
```

**Update**

```bash
git pull
docker compose up -d --build --remove-orphans
```

The same can be started from the browser (version badge in the header) when the
update webhook is set up — see [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

**Backups.** Periodic dumps of the database and the photos run as a profile:

```bash
docker compose --profile backup up -d
```

Restoring is described in [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md#backups). Copy the
`backups` volume off the server — a backup on the same disk is no backup.

**Optional profiles**

```bash
docker compose --profile ntfy up -d                       # own ntfy server (no host port)
docker compose --profile ntfy --profile tunnel up -d      # + Cloudflare Tunnel for ntfy
```

### Troubleshooting

| Symptom                                        | Cause and fix                                                                                                                                                        |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POSTGRES_PASSWORD is missing`                 | `.env` is missing or the value is empty — repeat step 1 and 2                                                                                                        |
| Login page appears, but sign-in does not stick | you use plain HTTP on a non-localhost address — use HTTPS (see above)                                                                                                |
| Cannot sign in at all                          | `SEED_ADMIN_*` was empty at the first start — set them and restart the API (`docker compose up -d`); on an installation that already has users the seed does nothing |
| Everybody gets `rate_limited` at sign-in       | a reverse proxy is in front and `WEB_TRUSTED_PROXIES` is empty — set it to the proxy network (see step 4)                                                            |
| `port is already allocated`                    | change `WEB_PORT`                                                                                                                                                    |
| API refuses requests from the browser          | `CORS_ORIGIN` does not match the address in the browser                                                                                                              |
| Notification says "sent" but nothing arrives   | see the ntfy access note above and use the channel test                                                                                                              |

More in [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md#troubleshooting).

### Smoke test

```bash
sh scripts/docker-smoke.sh   # builds, starts on port 3180, checks health, cleans up
```

## Architecture

Monorepo with npm workspaces — details in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
and [`docs/REPO-MAP.md`](docs/REPO-MAP.md):

| Package           | Stack                                                      | Purpose                                    |
| ----------------- | ---------------------------------------------------------- | ------------------------------------------ |
| `apps/web`        | React + Vite PWA, i18next, TanStack Query, Tailwind, Dexie | Mobile-first, installable, offline-capable |
| `apps/api`        | Fastify, Drizzle, PostgreSQL 16, pg-boss                   | Source of truth: tickets, RBAC, outbox     |
| `packages/shared` | Zod schemas, types, permissions, i18n resources            | Contracts shared by web and API            |

The Compose stack consists of `db` (PostgreSQL 16), `db-backup-pre-migrate` (a
one-shot dump before every migration), `api` (Fastify, applies pending migrations
at start) and `web` (nginx: PWA + reverse proxy), plus the optional `backup`
service.

Conventions across the code base: UUID v7 for ids, server time as the authoritative
clock, errors as `{ code, params }` (never translated text on the wire), structured
Pino logs, no monetary amounts. **The code base is English** — identifiers, comments
and developer docs; only user-facing text is multilingual via i18n (`de` default,
`en` complete).

## Local development

For development only the database runs in Docker, API and web run on the host
(watch mode, hot reload):

```bash
npm install
npm run env:create
docker compose -f docker-compose.dev.yml up -d db
npm run db:migrate -w @stoerdesk/api
npm run dev
```

| Service | URL                                 |
| ------- | ----------------------------------- |
| Web     | http://localhost:5173               |
| API     | http://localhost:3000               |
| Health  | http://localhost:3000/api/v1/health |

## Tooling

| Command                     | Effect                                                           |
| --------------------------- | ---------------------------------------------------------------- |
| `npm run dev`               | starts web and API in watch mode                                 |
| `npm run build`             | builds web (Vite) and API (esbuild)                              |
| `npm run check`             | typecheck, ESLint, Vitest, `i18n:check` — run after every change |
| `npm run typecheck`         | strict TypeScript per workspace                                  |
| `npm run lint` / `lint:fix` | ESLint (flat config)                                             |
| `npm run test` / `test:run` | Vitest in all workspaces                                         |
| `npm run i18n:check`        | de/en key parity and referenced keys                             |
| `npm run format`            | Prettier                                                         |
| `npm run env:create`        | creates `.env` from `.env.example` with generated secrets        |
| `npm run db:migrate`        | apply migrations (`-w @stoerdesk/api`)                           |
| `npm run db:generate`       | create a new Drizzle migration                                   |
| `npm run spec:split`        | mirrors originals in `docs/material/` into `specs/`              |

API integration tests run against a real database via `TEST_DATABASE_URL`
(fallback `DATABASE_URL`); without a reachable database they are skipped.

## Status

The product is developed work package by work package; the current version is in
[`VERSION`](VERSION) and every change is listed in [`CHANGELOG.md`](CHANGELOG.md).

- Build plan: [`PLAN.md`](PLAN.md) (binding scope, stack, phases, WP limits)
- Expanded slices: [`specs/`](specs/) (the expanded chapters)
- Work plan: [`work-packages/`](work-packages/) (M0 … M9)
- Decisions: [`docs/DECISIONS.md`](docs/DECISIONS.md) and `docs/DECISIONS/`

Domain logic (auth, tickets, objects, on-call, notifications, UI) is created **only**
as the implementation of a work package — package by package, never in bulk.

## Contributing

Before writing code, read [`CONTRIBUTING.md`](CONTRIBUTING.md) and
[`AGENTS.md`](AGENTS.md). In short:

1. Domain logic is created **only** as the implementation of a work package from
   `work-packages/`.
2. Conventional Commits with DCO sign-off (`git commit -s`), in English,
   **one work package per commit**.
3. After every change: `npm run check`.
4. Update `docs/REPO-MAP.md` after every work package.
5. UI text exclusively via i18n keys (`de` default, `en` complete); code, comments
   and docs stay English.

Code of conduct: [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md).

## Data protection and security

Report and ticket data contain personal data (name, contact, location).
Foundations in [`docs/COMPLIANCE.md`](docs/COMPLIANCE.md) and [`SECURITY.md`](SECURITY.md).
No secrets in the repository, no PII in logs, tests or fixtures.

## License

MIT — see [LICENSE](LICENSE).
