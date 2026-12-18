# 01 — RBAC (roles and permissions)

**Chapter:** 3 + 4.1
**Scope:** ~200 lines
**Status:** taken from `PLAN.md` §5/§6 and reviewed for WP-M1-05; §3.6 from
`PLAN.md` §4/§15 and reviewed for WP-M1-07

> The source of this slice is `PLAN.md` §5 (roles, permission categories) and §6
> (tables); §3.6 comes from `PLAN.md` §4 (Auth) and §15 (Security). Chapter
> numbers stay stable. Details that `PLAN.md` settled are marked **(plan)**.

## 3 — Roles and permissions

### 3.1 Roles

`reporter_anon` is **not** a database role; it is the public capability of the
report form (`/m/<qr_token>`). A new installation starts with five default roles
(decided by the owner on 2026-12-18); the keys are internal and stable, the label
is what people see:

| Role                | Label                      | Purpose                                                                                                              |
| ------------------- | -------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `reporter_internal` | Meldender Mitarbeiter      | Facility staff; creates reports, comments, adds photos                                                               |
| `office`            | Bereitschafts-Distribution | The on-call manager: plans and assigns shifts, maintains the on-call pools, decides swaps, distributes tickets        |
| `oncall`            | Service-Mitarbeiter        | The technician of the on-call pool: takes, accepts, declines, acknowledges and closes tickets; confirms and swaps shifts |
| `admin`             | Administration             | Always every right; cannot be changed or deleted                                                                     |
| `customer`          | Kunde                      | The customer of an installation: his own tickets and his own objects (`specs/19-customer-portal.md` §19.1, ADR-0053) |

The former default role `manager` (Leitung) is no longer part of the bootstrap: an
installation that needs it creates it over the role API. Installations that
already have it keep it.

All of them are **system roles** (`roles.is_system = true`). They are a bootstrap:
the seed creates them from `packages/shared/src/permissions.ts` on the first run
of an installation, and afterwards they belong to the administration, which may
change their rights or delete them (§3.8). Only `admin` cannot be changed or
deleted and always holds every right. Custom (non-system) roles are never created
or changed by the seed; they arrive through the role API (§3.8).

### 3.2 Permission model

- Permission keys are constants in `packages/shared/src/permissions.ts` — the
  single source of truth, type-checked through `PermissionKey`.
- Effective permissions of a user: the **union of the role permissions**, plus
  explicit allows from `user_permissions`, minus explicit **denials** from
  `user_permissions`. A denial always wins. **(plan)**
- The only enforcement point is the server: the Fastify `preHandler`
  `requirePermission(...keys)` with OR semantics; without a match it returns
  `403` with the error code `forbidden`. The UI only hides actions through
  `usePermission`.
- Session and role data are read from the database per request, so a permission
  change takes effect without a new login.
- Permissions are transferred as keys, never as translated text.

### 3.3 Role–permission matrix

Short names: `ri` = `reporter_internal` (Meldender Mitarbeiter), `of` =
`office` (Bereitschafts-Distribution), `oc` = `oncall` (Service-Mitarbeiter),
`ad` = `admin`, `cu` = `customer` (Kunde). `ad` holds **every** permission.
The matrix is the bootstrap of a new installation; afterwards the
administration changes it over the role API (§3.8).

| Key                       | ri  | of  | oc  | ad  | cu  |
| ------------------------- | --- | --- | --- | --- | --- |
| `ticket.read`              | x   | x   | x   | x   |     |
| `ticket.create`            | x   | x   |     | x   |     |
| `ticket.review`            |     | x   |     | x   |     |
| `ticket.assign`            |     | x   |     | x   |     |
| `ticket.offer`             |     | x   |     | x   |     |
| `ticket.claim`             |     |     | x   | x   |     |
| `ticket.accept`            |     |     | x   | x   |     |
| `ticket.decline`           |     |     | x   | x   |     |
| `ticket.acknowledge`       |     |     | x   | x   |     |
| `ticket.close`             |     | x   | x   | x   |     |
| `ticket.reopen`            |     | x   |     | x   |     |
| `ticket.cancel`            |     | x   |     | x   |     |
| `ticket.delete`            |     |     |     | x   |     |
| `ticket.comment`           | x   | x   | x   | x   |     |
| `ticket.comment.internal`  |     | x   | x   | x   |     |
| `ticket.photo.read`        | x   | x   | x   | x   |     |
| `ticket.photo.write`       | x   | x   | x   | x   |     |
| `ticket.customer.read`     |     |     |     | x   | x   |
| `ticket.location`          |     | x   | x   | x   |     |
| `object.read`              | x   | x   | x   | x   |     |
| `object.write`             |     |     |     | x   |     |
| `object.delete`            |     |     |     | x   |     |
| `object.regenerate_qr`     |     |     |     | x   |     |
| `object.import`            |     |     |     | x   |     |
| `object.customer.read`     |     |     |     | x   | x   |
| `object.assign`            |     |     |     | x   |     |
| `oncall.read`              |     | x   | x   | x   |     |
| `oncall.plan`              |     | x   |     | x   |     |
| `oncall.confirm`           |     |     | x   | x   |     |
| `oncall.swap`              |     |     | x   | x   |     |
| `oncall.admin`             |     | x   |     | x   |     |
| `oncall.read_names`        |     | x   | x   | x   |     |
| `oncall.delete_past`       |     |     |     | x   |     |
| `user.read`                |     | x   |     | x   |     |
| `user.write`               |     |     |     | x   |     |
| `role.read`                |     |     |     | x   |     |
| `role.write`               |     |     |     | x   |     |
| `settings.read`            |     | x   | x   | x   |     |
| `settings.write`           |     |     |     | x   |     |
| `apikey.read`              |     |     |     | x   |     |
| `apikey.write`             |     |     |     | x   |     |
| `stats.read`               |     | x   |     | x   |     |
| `stats.export`             |     |     |     | x   |     |
| `notification.read`        | x   | x   | x   | x   |     |
| `notification.write`       | x   | x   | x   | x   |     |
| `notification.read_all`    |     |     |     | x   |     |
| `system.update`            |     |     |     | x   |     |
| `log.read`                 |     |     |     | x   |     |
| `log.write`                |     |     |     | x   |     |
| `audit.read`               |     |     |     | x   |     |

Totals: 50 keys — `ri` 8, `of` 23, `oc` 19, `ad` 50, `cu` 2.

Assignments beyond the wording of `PLAN.md` §5, decided in this review **(plan)**:

- `notification.read` / `notification.write` cover the **user's own** channel
  configuration (§12: users pick channels per event type). Mandatory minimum
  channels for `critical` are a setting, not a separate permission.
- `settings.read` is needed by roles that display deadline and on-call values
  (dashboard, ticket detail, calendar) without being allowed to change them.
- Objects are maintained by the admin: `object.write`, `object.import`,
  `object.delete` and `object.regenerate_qr` belong to no other default role
  (since 2026-12-18 `office` is the on-call distribution, not the object office).
- `ticket.photo.write` belongs to reporting, to the distribution and to the
  technician.
- `oncall.read_names` is the right to the **names** of the technicians of the
  readiness calendar (`PLAN.md` §8): the calendar itself needs `oncall.read`,
  the names are a right of their own, so a role can read the plan of the
  readiness without learning who has it. `office` (Bereitschafts-Distribution),
  `oncall` (Service-Mitarbeiter) and `admin` hold the key; another role takes it
  over the role API (§3.8). The gate is in the web app —
  the API keeps answering the names to `oncall.read` (the members of a pool are
  the candidates of a swap), the UI hides what the role may not see
  (`specs/01-rbac.md` §3.7).
- `notification.read_all` is the right to the **messages of other users**
  (`specs/10-notifications.md` §11.16): the inbox of a user stays personal and
  shows only the own messages. The key belongs to no default role — the
  administration assigns it to a role over the role API (§3.8); `admin` holds it
  through the catalogue. The gate is in the API: without the key the answer
  holds the own messages and a request for the messages of another user
  answers `403 forbidden`.
- `ticket.comment.internal` is the right to the **internal comment** — the note
  that never reaches the customer (ADR-0034): it is neither printed nor sent
  with the prepared send view. `office` (Bereitschafts-Distribution) and
  `oncall` (Service-Mitarbeiter) hold it by default; `admin` holds it through
  the catalogue. The gate is in the API: the route
  `POST /api/v1/tickets/:ticketNo/comments/internal` answers `403 forbidden`
  without the key. The key guards the **write**; a colleague who may not write
  a note still reads the notes of the others.
- `ticket.location` is the right to share **the own position**
  (`specs/20-location-sharing.md` §20.5, ADR-0089): the roles of the house
  carry it — `office`, `oncall` and `admin` — because the technician of the
  readiness answers the request of the workflow with his own position; without
  the right he could not answer it at all. The role `customer` never carries
  it. The key guards the **answer** of the colleague; the readers of the ticket
  see the position with `ticket.read`.
- `ticket.close` belongs to `office` and to `oncall`: the technician closes
  the work he finished himself (2026-12-18).
- `oncall.plan` and `oncall.admin` belong to `office` (Bereitschafts-Distribution):
  it plans, assigns and publishes the shifts, maintains the pools and decides
  the swaps (2026-12-18).
- `oncall.delete_past` is the right to delete a **shift of the past** that
  keeps its place in the history (ADR-0066, `specs/04-oncall.md` §4a.3): a
  confirmed, swapped or published shift that started. The key belongs to no
  default role — the administration assigns it to a role or to a colleague;
  `admin` holds it through the catalogue. The gate is in the API: the delete
  with `past=true` answers `403 forbidden` without the key, and the web app
  offers the third warning step only to a user who holds it.

### 3.4 Permission catalog

Catalog in `packages/shared/src/permissions.ts`, grouped by category; the value is
the key (multi-word keys use `snake_case`, for example `object.regenerate_qr`):

```
ticket.read, ticket.create, ticket.review, ticket.assign, ticket.offer,
ticket.claim, ticket.accept, ticket.decline, ticket.acknowledge, ticket.close,
ticket.reopen, ticket.cancel, ticket.delete, ticket.comment, ticket.photo.read,
ticket.photo.write, ticket.comment.internal, ticket.customer.read,
ticket.location
object.read, object.write, object.delete, object.regenerate_qr, object.import,
object.customer.read, object.assign
oncall.read, oncall.plan, oncall.confirm, oncall.swap, oncall.admin,
oncall.read_names, oncall.delete_past
user.read, user.write
role.read, role.write
settings.read, settings.write
apikey.read, apikey.write
stats.read, stats.export
notification.read, notification.write, notification.read_all
system.update
log.read, log.write
```

This catalog is the only place where keys are added. `DEFAULT_ROLES` in the same
file assigns the permissions to the six system roles, so the database seed, the
API guard and the UI all read the **same** source.

### 3.5 Seed and protection

- `apps/api/src/db/seed-rbac.ts` is idempotent and runs on every start: the
  permission catalog is upserted. The default roles of `DEFAULT_ROLES` are created
  with their rights only on the first run (no `admin` role yet); a later run never
  rewrites the rights of a role the administration changed and never brings back
  a role it deleted. `admin` is ensured on every run with every catalog key, so a
  key added by an update reaches it at once. A new key that another default role
  should hold on installed systems needs a migration. Running the seed twice
  changes nothing.
- `admin` always holds every right: a user with the role `admin` resolves to the
  whole catalog, and an explicit denial (§3.10) does not apply to him.
- Custom (non-system) roles and all `user_permissions` rows are never touched by
  the seed.
- A database trigger blocks `DELETE` only on the `admin` role, so `admin` can
  never be lost and always keeps all rights: the trigger raises the message
  `system_role_protected` (SQLSTATE `P0001`). Every other system role and every
  custom role may be deleted by an admin when it is no longer held by users.
  The service-level guards are part of the role API (§3.8).
- Role changes are not audited in phase 1; an audit event for role and permission
  edits arrives with the admin UI (WP-M1-09).

### 3.6 Session and the `me` endpoint

Reviewed for WP-M1-07, taken from `PLAN.md` §4 (Auth) and §15 (Security).

| Concern               | Decision                                                                                                                                                                                                             |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cookie                | name `session`, value = 256-bit random token (base64url), `httpOnly`, `SameSite` from `COOKIE_SAME_SITE` (default `lax`), `Secure` from `COOKIE_SECURE`, `Path=/`, `Max-Age` = `SESSION_TTL_HOURS`                   |
| `sessions.token_hash` | SHA-256 of the token as hex — the token itself is never stored, the unique index makes a stolen row unusable as a cookie **(plan)**                                                                                  |
| Cookie signature      | none: the database lookup is authoritative, `SESSION_SECRET` is not used by sessions                                                                                                                                 |
| Login                 | e-mail trimmed and lower case (as in the base seed), `verifyPassword`; unknown e-mail, wrong password and `active = false` all answer the same `401` with `{ code: 'invalid_credentials' }` — no account enumeration |
| Rate limit            | login route: 5 requests per minute per IP, then `429` (`PLAN.md` §15)                                                                                                                                                |
| `loadSession`         | one query over `sessions ⋈ users` filtered by token hash and `expires_at > now`; expired rows are deleted on read; inactive users count as no session → `401` with `{ code: 'session_invalid' }`                     |
| `request.user`        | set per request by the session plugin: `{ id, email, locale, roles }` (role keys, read from the database every request, see §3.2); otherwise unset                                                                   |
| `GET /api/v1/me`      | `200` with `{ user: { id, email, locale, roles } }`, never translated text                                                                                                                                           |
| Effective permissions | resolved by the service function of WP-M1-08 (§3.2); `/me` gains the `permissions` array with that package                                                                                                           |
| Logout                | deletes the session row, clears the cookie, answers `204` also without a session                                                                                                                                     |
| CSRF                  | phase 1 relies on `SameSite=Lax` plus the JSON-only API (`PLAN.md` §15); token-based CSRF stays an open decision                                                                                                     |
| Session cleanup       | expired rows are removed on read; a scheduled purge job arrives with the pg-boss jobs package                                                                                                                        |

### 3.7 Permission guard

Reviewed for WP-M1-08, taken from §3.2 and `PLAN.md` §5.

| Concern           | Decision                                                                                                                                                                                                                                                                         |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Service function  | `loadEffectivePermissions(database, userId)` — union of the role permissions plus explicit `allow` rows, minus every explicit `deny` row; returns sorted catalog keys (`PermissionKey[]`), never text. Two queries: role union, then the `user_permissions` overrides **(plan)** |
| Per-request cache | the promise is cached on the request (`request.effectivePermissions`), so several guards in one request resolve once, not once per query; no cross-request cache — a change acts without a new login (§3.2)                                                                      |
| Guard             | `requirePermission(database, ...keys)` preHandler with OR semantics; anonymous → `401 { code: 'session_invalid' }`, no match → `403 { code: 'forbidden', params: {} }`                                                                                                           |
| `GET /api/v1/me`  | gains `permissions` (the sorted effective keys) next to `roles`, still no translated text; the login answer uses the same schema, so it carries them too **(plan)**                                                                                                              |
| Probe route       | `GET /api/v1/_test/require-permission/:keys` (comma-separated keys) registered only when `NODE_ENV=test`, so the guard is testable over HTTP; never registered in `development` or `production` **(plan)**                                                                       |
| UI side           | `usePermission` reads the `permissions` array of `/me`; hiding is cosmetic, the server stays the only enforcement point (§3.2)                                                                                                                                                   |

### 3.8 Role API

Reviewed for WP-M1-09b, taken from §3.1, §3.4, §3.5 and `PLAN.md` §16. The role API
is the only runtime path that creates or changes roles; the seed stays the authority
for the six system roles (§3.1, §3.5).

| Concern                             | Decision                                                                                                                                                                                                                                                                                                                                      |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Identity                            | `roles.key` addresses a role in routes and payloads — keys are unique (§4.1) and are what the seed, the guard and the UI use; the UUID stays internal **(plan)**                                                                                                                                                                              |
| `GET /api/v1/roles` (`role.read`)   | all roles ordered by key with `key`, `isSystem`, the sorted `permissionKeys` and `userCount` (holders from `user_roles`); keys only, never translated text **(plan)**                                                                                                                                                                         |
| `POST /api/v1/roles` (`role.write`) | creates a **custom** role (`is_system = false`): `key` matches `^[a-z][a-z0-9_]{1,63}$`, `permissionKeys` de-duplicated; an existing or reserved key answers `409 { code: 'role_key_taken' }`; `201` with the role summary **(plan)**                                                                                                         |
| Permission validation               | every key must be in the catalog (`isPermissionKey`, §3.4) before anything is written: `422 { code: 'unknown_permission_key', params: { fields: ['permissionKeys'], permissionKeys } }` **(plan)**                                                                                                                                            |
| `PATCH /api/v1/roles/:key`          | replaces `permissionKeys` when supplied; `key` and `isSystem` are immutable; `admin` answers `409 { code: 'system_role_protected' }` because it always keeps all rights, every other role may be edited, an unknown role `404 { code: 'role_not_found' }` **(plan)**                                                                          |
| `DELETE /api/v1/roles/:key`         | `admin` answers `409 system_role_protected` (the service guard of §3.5, the `protect_system_roles` trigger stays the backstop); every other role may be deleted when it is no longer held by users (`409 { code: 'role_in_use', params: { fields: ['key'], userCount } }` otherwise); success `204` and `role_permissions` cascade **(plan)** |
| Effect                              | grants are resolved per request (§3.2), so a changed role acts on the next request without a new login — asserted through `GET /api/v1/me` **(plan)**                                                                                                                                                                                         |
| Body and path errors                | parsed manually like the user API: `400 { code: 'invalid_request', params: { fields } }` with field paths, never e-mail addresses or secrets **(plan)**                                                                                                                                                                                       |

| `PUT /api/v1/roles/:key/users` (`role.write` **and** `user.write`) | sets the holders of a role: the body `{ userIds }` is the complete list of users that carry the role afterwards; unknown users answer `400 invalid_request` with `fields: ['userIds']`, `admin` answers `409 system_role_protected`. The second right is required because a role can grant every right of its permission set, so a role editor alone cannot hand a role to a colleague (§3.10) **(plan)** |
| Labels | `labelDe` and `labelEn` (1–64 characters, trimmed) are required on `POST` and optional on `PATCH`; every role summary carries both (§3.11). `admin` stays read-only, labels included **(plan)** |

Out of scope: role renames by key, role copying and any audit trail (§3.5).
The explicit rights of a user are §3.10.

### 3.9 The one-time password of the administration

The office hands a new colleague an account without inventing a password for
them: the administration sets a **one-time password**, the colleague replaces it
with a secret of their own at the first login (ADR-0031).

| Concern                 | Decision                                                                                                                                                                                                                                            |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The flag                | `users.must_change_password` (boolean, not null, default `false`, migration `0051_users_must_change_password.sql`) — `true` means: the password of the account is a one-time password                                                               |
| The one-time password   | the server generates it: 20 characters out of an alphabet without the ambiguous characters `O`, `0`, `I`, `l`, `1` — it is read aloud, copied and typed by hand, so it stays unambiguous (`generateTemporaryPassword`, WP-M14-148d)                 |
| The reset               | `POST /api/v1/users/:id/password` behind `user.write`: the hash of the new password is written, the flag is set and the sessions of that user are deleted — the old password and every open session of the account die with the reset (WP-M14-148d) |
| The answer of the reset | `{ temporaryPassword }` — the plaintext of the one-time password. It exists once, in this answer; it is never stored, never logged and never answered a second time (the rule of the write-only secrets of ADR-0005)                                |
| The session             | the login answer and `GET /api/v1/me` carry `mustChangePassword`; the session reads the flag per request, so a reset takes effect without a new login (WP-M14-148c)                                                                                 |
| The block               | while the flag is set, every guarded route answers `403 { code: 'password_change_required' }` — the account exists and may log in, but it may not work before the password belongs to the user (WP-M14-148c)                                        |
| The own password        | `PATCH /api/v1/users/me` with a `password` writes the own password and clears the flag; the route stays reachable while the flag is set, and `GET /api/v1/me` stays readable — both are the two exemptions of the block (WP-M14-148c)               |
| The sessions            | the reset deletes every session of the target user, the own change deletes every session except the current one — a password change ends the sessions of the other devices                                                                          |
| The user list           | `GET /api/v1/users` carries `mustChangePassword` per row, so the administration sees which colleagues still hold a one-time password (WP-M14-148d)                                                                                                  |

Out of scope: a password reset by e-mail, a link with a token, a password
policy beyond the minimum length of 12 characters and an audit trail of the
password changes (§3.5).

### 3.10 Explicit rights of a user

A colleague may get a right on top of his roles, or lose one that his roles
grant. The administration sets both on the user form (`PATCH /api/v1/users/:id`
behind `user.write`):

- `permissionAllow` — keys that are granted in addition to the roles,
- `permissionDeny` — keys that are refused whatever the roles grant.

The bodies replace the stored rows of `user_permissions` (§3.2) when supplied; the
other list stays. Unknown keys answer `422 unknown_permission_key`; a key that is
allowed and denied at once answers `400 invalid_request`, because the denial would
silently win. The user list (`GET /api/v1/users`) answers both lists per row. The
resolution of the effective rights is §3.2 and §3.7 and does not change **(plan)**.

The user form shows every permission of the catalog with one choice: _as the role_
(default), _allow_ or _deny_. The roles form lists the colleagues of the installation
and sets the holders of the role (`PUT` of §3.8). Both are two sides of one
assignment: a user can be chosen in the role and the role in the user.

### 3.11 Labels and grouping in the administration

Roles and permissions are keyed records, like the other catalogs of the installation
(`detected_errors` is the pattern, §4.1):

- **Roles** carry a key (the stable identifier, §3.8) and a label in German and English
  (`labelDe`, `labelEn`). The six system roles are labelled by migration `0088` and
  reset by no seed run; a custom role gets its labels on creation. The interface shows
  the label of the current language and the key as a secondary text.
- **Permissions** are translated in `admin.permissions` of the web namespace `settings`,
  with the dots of the key replaced by underscores (`ticket.comment.internal` →
  `ticket_comment_internal`, because the i18n library reads dots as nesting). The group
  of a permission is `admin.permissionGroups`. Both languages are complete (`i18n:check`).
- The permission lists of the roles and of the user form are grouped by the categories
  of the catalog (`PERMISSIONS` in `packages/shared/src/permissions.ts`): tickets,
  objects, on-call, users, roles, settings, API keys, statistics, notifications,
  system, log and history. Every key is shown with its label and, in small print, the key.

## 4.1 — Tables (RBAC)

All tables use UUID v7 primary keys (ADR-0002) and UTC timestamps; join tables use
composite keys.

| Table              | Columns                                                                               | Notes                                                            |
| ------------------ | ------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `roles`            | `id`, `key` (unique), `label_de`, `label_en`, `is_system`, `created_at`, `updated_at` | six system roles from the seed; labels (§3.11), migration `0088` |
| `permissions`      | `id`, `key` (unique), `created_at`                                                    | catalog, 40 rows                                                 |
| `role_permissions` | `role_id`, `permission_id`, `created_at`                                              | composite PK, FK `cascade`                                       |
| `user_roles`       | `user_id`, `role_id`, `created_at`                                                    | composite PK, index on `role_id`                                 |
| `user_permissions` | `user_id`, `permission_id`, `effect`, `created_at`                                    | `effect IN ('allow','deny')`, denial wins                        |

Out of scope for WP-M1-05: `api_keys` (phase 10), object groups (no work package),
role change history, group-based permissions.

Effective rights are resolved by a SQL view or a service function in WP-M1-08
(`requirePermission`), not enforced by the schema.
