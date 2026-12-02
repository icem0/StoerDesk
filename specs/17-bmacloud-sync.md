# StörDesk — Specification Slice 17: BMAcloud object sync

This slice covers chapter 17: pulling the maintenance objects (Anlagen) of the
BMAC cloud API v2 into the StörDesk object list. It is new content (no supplied
original); `PLAN.md` §11 and §19 hold the binding summary until this slice is
reviewed.

## 17.1 Purpose

The object list (`specs/02-data-model.md` §4.3) is filled from BMAcloud by a
daily, read-only pull. Each Anlage becomes exactly one StörDesk object
(`specs/02-data-model.md` §4.3.1: `object_no` is user input, unique over
`lower(object_no)`).

## 17.2 Source

API v2, OpenAPI 3.0 at `https://www.bmacloud.de/api-spec/v2/api.yaml`, server
`https://bmacloud.de/api/v2/`, auth `Authorization: Bearer <key>` (hex string),
rate limit 240 requests per window.

Read-only endpoints used:

- `GET /anlagen` (optional `?nr=`): complete object set, one call per run.
- `GET /anlagen/{aid}`: a single object (reference).
- `GET /anlagengruppen`, `GET /anlagentypen`, `GET /schnittstellen`: reference
  data (groups, BMA types, interfaces) — informational only in v1.

Not used (write endpoints): `POST /anlagen`, `PUT /anlagen/{id}/melder`,
`PUT /anlagen/{id}/status`. `PUT /anlagen/{id}` is used for the contact fields
only (§17.8, WP-M50-04); every other call is a `GET`.

## 17.3 Mapping (one Anlage = one object)

| StörDesk field | Source             | Rule                                                                               |
| -------------- | ------------------ | ---------------------------------------------------------------------------------- |
| object_no      | nr                 | verbatim (dots allowed, e.g. `10297_02.11`); a value with whitespace is a conflict |
| name           | firma + anlagenort | `firma`; append `–` + `anlagenort` when present and different                      |
| street         | str                | verbatim (house number included); `house_number` stays null                        |
| postal_code    | plz                | trimmed                                                                            |
| city           | ort                | verbatim                                                                           |
| active         | status             | `true` iff `status === 'active'` (`sleep` → inactive)                              |
| external_id    | aid                | stable system key                                                                  |
| qr_token       | —                  | generated on insert (WP-M2-02), never rotated by sync                              |

Not imported into the object: `ppmail`, `notizen`, `bemerkung`, `assetnr`.
The contact fields `ansprechpVN/NN`, `mail`, `tel`, `ansprechpAGVN/NN`,
`mailAG`, `telAG` go into `object_contacts` (§17.8). `notes` is never touched
by the sync.

## 17.4 Sync behaviour

- Match by `external_id` (aid) first, then by `lower(object_no)`.
- Objects with `external_id`: BMAcloud wins for name, street, postal_code,
  city, active flag. `notes`, contact fields, `qr_token` remain local.
- Local object without `external_id` colliding on `object_no`: conflict,
  recorded in the run log, never overwritten.
- Anlagen missing from the pull: `active = false` (soft deactivation); never
  deleted (`tickets.object_id` RESTRICT).
- Each run writes one row to `bma_sync_runs`: started_at, finished_at, status,
  total/created/updated/unchanged/deactivated counts, conflicts (jsonb), error
  code.

## 17.5 Schedule, credentials and trigger

pg-boss queue `bma-anlage-sync`, cron `BMA_SYNC_CRON` (default `15 3 * * *`),
toggle `BMA_SYNC_ENABLED` / DB setting `bma.sync.enabled` / `bma.sync.cron`.
The bearer key is resolved per run: the `settings` row `bma.api.key` first, the
`BMA_API_KEY` environment as fallback, no key = unconfigured (ADR-0005). Admin
API (`object.read` / `object.write` / `object.import`):

- `GET /api/v1/admin/bma-sync/runs` — run history with counters and conflicts.
- `POST /api/v1/admin/bma-sync/run` — manual pull ("Jetzt abgleichen").
- `GET /api/v1/admin/bma-sync/schedule` — the effective schedule pair, i.e. the stored
  `settings` rows with the `BMA_SYNC_*` environment as fallback.
- `PATCH /api/v1/admin/bma-sync/schedule` — cron and enabled flag.
- `GET /api/v1/admin/bma-sync/credentials` — `{ configured, source }` with
  `source` = `db` | `env` | `none`; the stored key is never answered.
- `PUT /api/v1/admin/bma-sync/credentials` — stores the trimmed key
  (1–512 characters) in `bma.api.key`; the answer is `{ configured: true, source: 'db' }`.
- `DELETE /api/v1/admin/bma-sync/credentials` — deletes the row, so the
  environment fallback applies again.

The key is write-only: it never appears in an answer, a log line, a run row or an
error payload; every `settings` read stays key-scoped, so no listing exposes it.
A stored key needs no API restart — the trigger and the pg-boss job read it per run.

Admin UI page `/admin/bma-sync`: run table, conflict table, trigger button,
cron setting, API-key field with its source and a delete action. Object list shows
a badge for externally maintained objects.

## 17.6 Rate limit

One `GET /anlagen` call per run (plus at most three reference calls); far below
240 per window. `GET /anlagen/{aid}/status` (live Mängel) is intentionally not
called in v1 — 478 calls would exceed the limit.

## 17.7 Non-goals

- No write into BMAcloud beyond the contact fields of §17.8.
- No automatic ticket creation from Mängel.
- No seeding of `systems` from `anlagentypen`.
- No hard delete of disappeared objects.

## 17.8 Contacts in both directions (WP-M50-04, ADR-0073)

Verified against `https://www.bmacloud.de/api-spec/v2/api.yaml` on 2026-12-02:
BMAcloud keeps **one** Ansprechpartner (`ansprechpVN`, `ansprechpNN`, `mail`,
`tel`) and **one** Auftraggeber (`ansprechpAGVN`, `ansprechpAGNN`, `mailAG`,
`telAG`) per Anlage, both writable with `PUT /anlagen/{id}` (the whole
`Anlagendaten` body). There is no contact endpoint, no change time, no
since-filter and no webhook.

- **Pull.** Every run mirrors both slots into `object_contacts` with
  `source = 'bma'`, `external_id = <aid>:ansprechp` / `<aid>:auftraggeber` and
  the role „Ansprechpartner (BMAcloud)“ / „Auftraggeber (BMAcloud)“. A slot
  without a name, or without mail and phone, removes its row. A slot whose
  address is already stored for the object (from a report) takes that row
  over. BMAcloud wins on the pull.
- **Push.** The edit of a mirrored row writes the slot into BMAcloud first
  (`GET /anlagen/{id}`, contact fields replaced, read-only fields dropped,
  `PUT /anlagen/{id}`), then the local row. The name is split at the last
  space into first names and last name. A failed write leaves the local row
  unchanged (`502 bma_request_failed`).
- **Switch.** The push needs the setting `bma.contacts.push = true` (off by
  default); without it a mirrored row answers `409
object_contact_managed_by_bma` and is changed in BMAcloud. A mirrored row is
  never deleted in StörDesk (`409`): the next pull would bring it back.
- Contacts from reports or from the office stay local; BMAcloud has no slot
  for them.
