# ADR-0069: The audit log of the installation

- Status: accepted
- Date: 2026-12-01
- Stakeholders: administration
- Amends: `specs/01-rbac.md` (two permissions), PLAN §3 (logs stay English, codes only)

## Context

The installation has an append-only trail per ticket (`ticket_events`) and per
shift (`oncall_events`), and Pino lines on the console of the container. The
administration has no place to answer „who did what, when?" for the whole
instance: a changed role, a rejected login, a deleted object or an API key that
calls the API leave a line in the container log at best, and that log is gone
with the container.

## Decision

1. **One table `app_logs`** (migration `0071`): id (UUID v7, so the id order is
   the time order and the page cursor), time, level, source, action, method,
   route pattern, status, duration, `actor_id`, error `code`, request id and a
   `details` object. `actor_id` has no foreign key: the log outlives a user.
2. **Every request is an entry.** The hook `onResponse` writes who (user or
   API key), when, which route pattern and which status. The pattern is stored,
   never the URL with its query string; path parameters only when they are
   UUIDs. No body, no header, no IP, no e-mail: the readable name of the actor is
   resolved when the log is read.
3. **Four levels** `error` (5xx), `warn` (4xx), `info` (a write), `debug` (a
   read). The administration chooses the recorded level in the settings row
   `logging.level` (default `info`); entries below it are not written. Once a
   level is chosen it also drives the Pino level of the process; before that
   `API_LOG_LEVEL` stays in charge.
4. **Two permissions, `log.read` and `log.write`, for the `admin` role only.**
   Changing the level is itself written as an entry, whatever the new level is.
5. **Retention of 90 days**: the process deletes older entries on start and every
   six hours.
6. **The page `/admin/logs`** has its own entry „Protokoll" in the settings menu:
   filters (level from/exact, period, user, method, result class, source,
   error code, free text), the level selector, „load more", and a button at the
   top right of every entry that copies the entry as JSON to the clipboard.

7. **Everything is recorded, not only requests (WP-M48-02).**
   - Every Pino line of the process — the application, the scheduled jobs, the
     request handlers — passes the capture stream (`logging/capture.ts`) and is
     written as `source: app` when its level reaches the recorded level; the
     request lifecycle lines stay on the console only, the recorder writes the
     richer entry. The console follows the chosen level as well.
   - Login, failed login (reason code, never the e-mail) and logout are entries
     of `source: auth`.
   - Migration `0072` adds triggers: every ticket event (`source: ticket`), every
     on-call event (`source: oncall`) and every insert, update and delete of the
     configuration and workflow tables (`source: data`, table, operation and row
     id — never a column value) write an entry, whatever code path changed the
     data. The tables that change all day long (`tickets`, `oncall_shifts`,
     `outbox`, `webhook_deliveries`, `api_keys`) write their updates at `debug`.

## Consequences

- A write error of the log never fails a request; it is a Pino error line.
- The table grows with the traffic at level `debug`; `info` is the default for
  that reason.
- Domain events beyond one request (a job, an escalation firing) can join as
  `source` values later; they are not part of this decision.
