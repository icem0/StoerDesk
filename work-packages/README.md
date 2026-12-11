# Work Packages

A work package (WP) is the smallest complete implementation unit.
One WP = one model run = one commit. The binding plan is [`PLAN.md`](../PLAN.md);
the size limits are in `PLAN.md` §17 and `AGENTS.md`.

Naming: `work-packages/<phase-or-milestone>/<nr>-<slug>.md`
Dependencies: header `depends-on: WP-XX-YY, ...`

## Phases and milestones

| Directory   | Content                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | WPs                                                                                                                                                                                                                                             |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [m0](m0/)   | Phase 0: startability, plan anchor, Docker smoke test, image publishing                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | 5                                                                                                                                                                                                                                               |
| [m1](m1/)   | Phase 1: foundation (monorepo, Compose, DB, i18n, RBAC, auth, admin UI, CI)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | 40                                                                                                                                                                                                                                              |
| [m2](m2/)   | Phase 2: report online (objects, QR, report form, status page, spam, offline)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | 71                                                                                                                                                                                                                                              |
| [m3](m3/)   | Phase 3: offline sync closure and the update control (check + deploy webhook)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | 15                                                                                                                                                                                                                                              |
| [m4](m4/)   | Phase 4: ticket workflow online — the E2E test for the complete workflow, plus the out-of-band packages for the groups, the ticket actions, the branding logo, the PDF and e-mail views and the membership API                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | 19                                                                                                                                                                                                                                              |
| [m5](m5/)   | Phase 5: offline internal actions — queue, receipts, replay, conflicts                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | 9                                                                                                                                                                                                                                               |
| [m7](m7/)   | Phase 7: ntfy channel adapter, channel test, ntfy onboarding, outbox, drain worker, fallback chain, exit criterion, e-mail channel adapter, Telegram channel adapter, matrix and signal locale/deep link                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | 11                                                                                                                                                                                                                                              |
| [m8](m8/)   | Phase 8: on-call calendar — pools, DST slots, planning, confirm/decline, swaps, ticket coupling, iCal, offline shift actions                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | 16                                                                                                                                                                                                                                              |
| [m9](m9/)   | Phase 9: dashboard and statistics — test flag, SQL views, contracts, dashboard service/route/SSE/settings, TV display, statistics services/routes/CSV, web dashboard, statistics page, TV page, dashboard settings, exit criterion                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | 18                                                                                                                                                                                                                                              |
| [m10](m10/) | Phase 10: API and hardening — API keys, external object/ticket API, webhooks, OpenAPI, CSV import, privacy retention/export, backup/restore drill, exit criterion, dashboard evaluation averages, recent-usage fault catalog order, dashboard most-frequent fault                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | 24                                                                                                                                                                                                                                              |
| [m11](m11/) | Phase 11: detected errors — admin catalog (CRUD, archive), close with comment + detected errors, statistics `byDetectedError`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | 10                                                                                                                                                                                                                                              |
| [m12](m12/) | Phase 12: acceptance — criteria slice mirrored from PLAN.md §20, end-to-end acceptance suite for items 1–12                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | 2                                                                                                                                                                                                                                               |
| [m13](m13/) | Phase 13: escalation logic — workflow stages, waiting deadlines per priority, conditions, actions, stage selection in the ticket view, the localized administration page                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | 18                                                                                                                                                                                                                                              |
| [m14](m14/) | Phase 14: administration consolidation and messenger channels — the administration home disappears into the settings menu, the channels become configurable, the accounts are linked, the readiness allocation announces itself, the workflow and the escalation stages become a configurable chain (WP-M14-35 … WP-M14-44 — WP-M14-38 split into WP-M14-38a … WP-M14-38c — WP-M14-58 … WP-M14-67) and ntfy becomes an optional Compose profile (WP-M14-69 … WP-M14-72) — **closed** (WP-M14-73 … WP-M14-75) — out of band again for the office (WP-M14-76 … WP-M14-78) and the escalation offers and assigns tickets (WP-M14-79 … WP-M14-85 with the split children WP-M14-82b and WP-M14-85b), with the office reports on the ticket view and on the readiness calendar (WP-M14-86, WP-M14-87), the inbox of the internal notification layer and its bell (WP-M14-120 … WP-M14-120e, WP-M14-122, WP-M14-127) and the web-push channel of the browser (WP-M14-124 … WP-M14-126b), the ticket number without the year (WP-M14-129 … WP-M14-129c), the health of the notification channels (WP-M14-130 … WP-M14-130c), the priority of the object deviates from the standard (WP-M14-134 … WP-M14-134i), the admin view of the inbox (WP-M14-141 … WP-M14-141c), the assignment that names a technician (WP-M14-150 … WP-M14-150d) and the internal comment that never reaches the customer (WP-M14-149 … WP-M14-149g) and the readiness calendar that names the technician of every shift (WP-M14-151) and the milestones of the ticket view as buttons (WP-M14-153) | 128                                                                                                                                                                                                                                             |
| [m15](m15/) | Phase 15: duty windows of the readiness — the plan knows a duty window per weekday beside the continuous plan (the spec and ADR-0035, the shared contracts and the generator, the API and the planner, the administration form, the exit criterion), and the windows belong to the pool (WP-M15-07 … WP-M15-07d), and the web push card names the cause of a failing test send and explains every failure with the texts of its channel (WP-M15-08, WP-M15-09), and the test send of the web push names that no device is subscribed (WP-M15-10), and the card names an incomplete VAPID trio (WP-M15-11)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | 14                                                                                                                                                                                                                                              |
| [m16](m16/) | Phase 16: the facelift of the interface — the accent colour (the spec and ADR-0036, the contracts and the API, the field under „Darstellung“, the accent ramp of the shell), the bell inside the header menu, the shell on a phone                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | 6                                                                                                                                                                                                                                               |
| [m17](m17/) | Phase 17: the way of the escalation — the recipient of an escalation decides over which channel it arrives (the spec and ADR-0037, the API, the administration, the own page)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | 4                                                                                                                                                                                                                                               |
| [m18](m18/) | Phase 18: the entries of the house in the ticket history — the internal event types as one shared list, the frame in the colour under „Darstellung“, the prepared send view leaves them out (ADR-0038)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | 1                                                                                                                                                                                                                                               |
| [m19](m19/) | Phase 19: the assignment of the office — one technician per ticket with a status (`offered`, `accepted`, `declined`), a configurable assignee pool, a refusal passes to the next member, the assigner is notified (ADR-0039)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | 8                                                                                                                                                                                                                                               |
| [m20](m20/) | Phase 20: duty blocks of the readiness — a block spans consecutive weekdays with a daily pattern, one shift per block per week (the spec and ADR-0040, the shared blocks, the API stores the pattern, the pool carries the blocks, the administration edits the blocks, the coupling and the iCal feed read the pattern, the exit criterion)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | 8                                                                                                                                                                                                                                               |
| [m21](m21/) | Phase 21: the normalisation of the duty plan — consecutive days with the same duty window form one block; the plan of a pool is normalised where it is read and written (the spec and ADR-0044, the shared normalisation, the API, the administration)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | 4                                                                                                                                                                                                                                               |
| [m22](m22/) | Phase 22: the installability of the web app — a new service worker takes over at once, the shell of the app never comes from a stale cache (WP-M22-01)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | 1                                                                                                                                                                                                                                               |
| [m23](m23/) | Phase 23: the readiness view plans the shifts — the share button of the calendar replaces the section of the iCal URL, the weekly plan moves from the administration into the readiness view (WP-M23-01), the iCal URL is complete and visible (WP-M23-04), the admin assigns and deletes the shifts that were not accepted (WP-M23-05 … WP-M23-08) and the reminder of a shift that was not accepted repeats with a higher urgency (WP-M23-09)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | 8                                                                                                                                                                                                                                               |
| [m25](m25/) | Phase 25: the alarm of the instance — the sound and its interval are settings of the installation, the silence of one hour is the decision of the user, the alarm band shines on every page and the warning of an unfulfilled setup is a large band (WP-M25-01 … WP-M25-11)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | 11                                                                                                                                                                                                                                              |
| [m29](m29/) | Phase 29: the settings are operable — the settings menu is single-column with a symbol and a description per entry, a search field and sections that never fold away; every path of the settings stays in the menu, every channel gets its own page; every page renders exactly one `<main>` landmark (WP-M29-01 … WP-M29-11, ADR-0051) — **closed**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | 11                                                                                                                                                                                                                                              |
| [m24](m24/) | Phase 24: the user owns the channels — the selection per event type ends, a channel counts only when a code over the channel confirmed it, the administration names the required channels and the minimum number, the mail is HTML with a template per kind of message and the mailbox of the instance is administered in `/admin/email` (WP-M24-01)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | 22                                                                                                                                                                                                                                              |
| [m26](m26/) | Phase 26: the statistics read themselves — a phase without a data source is no phase, the groupings name the readable text instead of the machine key, the page shows the trends of the reaction time and of the processing time and the diagrams carry an axis (WP-M26-01, ADR-0049)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | 5                                                                                                                                                                                                                                               |
| [m27](m27/) | Phase 27: the sticker is a template — the sticker carries the geometry of the sheet and the look of the label as a setting of the installation, the label sheets of an A4 (21, 52 or 104 labels) and the free grid replace the two formats of today, the sheet is printed in blocks of the grid and the list of the objects to print is filtered on the server (WP-M27-01 … WP-M27-06, ADR-0050)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | 7                                                                                                                                                                                                                                               |
| [m28](m28/) | Phase 28: the gate answers in a minute — the tests of the web share one environment per worker, the integration tests of the API share one migrated template database, the static gates of the check run in parallel and the assertions of the migrations read the schema of the database instead of the text of the files (WP-M28-01 … WP-M28-04b)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | 5                                                                                                                                                                                                                                               |
| [m30](m30/) | Phase 30: the message is a task and the delivery attempt is the protocol — the inbox of a user shows one task per user and event with its readable text and its deep link, the administration reads the attempts of the delivery on `/admin/delivery`, and a delivery that fails finally becomes a task of the administration over its own confirmed channels (WP-M30-01 … WP-M30-06, ADR-0052)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | 6                                                                                                                                                                                                                                               |
| [m31](m31/) | Phase 31: the customer portal — the customer is a user with the role `customer`, the office assigns the trained person of an object, the customer registers himself over a link in the mail, the portal shows his open tickets, the report by QR code registers him and confirms the trained person, and the mail to the reporter is an action of the escalation (WP-M31-01 … WP-M31-11, ADR-0053 … ADR-0056)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | 11                                                                                                                                                                                                                                              |
| [m32](m32/) | Phase 32: the assignment uses the pools of the installation — the assignment names a readiness pool, a user group or one technician (ADR-0057); the members of the target are the chain of the refusal; the setting `escalation.assignee_pool` and the tab _Pool der Office_ are gone (WP-M32-01 … WP-M32-05)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | 5                                                                                                                                                                                                                                               |
| [m33](m33/) | Phase 33: the templates of the e-mail carry a standard text — the mailbox offers a localized standard text per kind of message and a reset-to-standard button above every template field (WP-M33-01)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | 1                                                                                                                                                                                                                                               |
| [m34](m34/) | Phase 34: the release of a shift — a shift that has not started is deleted in every state, and the technician who had the shift is informed (ADR-0058, WP-M34-01 … WP-M34-02b)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | 3                                                                                                                                                                                                                                               |
| [m37](m37/) | Phase 37: the overview of the own channels — the page `/settings/notifications` names every channel with its state, marks the mandatory channels of the rule of the administration, names the number of the channels that are set up and what is still missing, and the setup of a channel opens only when its own button is clicked (WP-M37-01 … WP-M37-03); out of band: the ticket overview opens open and its filters sit in a menu (WP-M35-03, ADR-0059)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | 3                                                                                                                                                                                                                                               |
| [m38](m38/) | Phase 38: the way of the code and the landing page of the customer — the scan of a QR code opens the landing page of the object (the open tickets first, the report form at `/m/<qr_token>/neu`), the public view of an open ticket of the object shows the number, the status, the deadline, the public events and the public comments, the QR token of the object is the capability of a comment on such a ticket, and the customer gets the landing page `/portal` with his open tickets first and the closed ones below (ADR-0061, WP-M38-01 … WP-M38-04) — **out of band**, the phase 36 stays open                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | 4                                                                                                                                                                                                                                               |
| [m36](m36/) | Phase 36: an explanation of a place is a help popover — one component with the info symbol opens a panel at the place, never a hover-only tooltip; the explanation exists in two tiers in the namespace `help`; the settings menu keeps a readable summary visible and puts the detail behind the ⓘ of the row; every guarded page carries one page-level ⓘ in the shell and a help page carries none; the 27 `title=` tooltips migrate; the interface reads one step bigger (ADR-0060, WP-M36-01 … WP-M36-09)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | 9                                                                                                                                                                                                                                               |
| [m39](m39/) | Phase 39: the update starts without a comparison — the update menu of the administration offers the button „Update starten“ also when the versions cannot be compared; a comparison that GitHub refuses is an unknown state, not a proof that nothing is newer (WP-M39-01) — **out of band**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | 1                                                                                                                                                                                                                                               |
| [m40](m40/) | Phase 40: the double tap does not zoom the page — the report form and the ticket list stay at the place the finger touched, while the pinch zoom stays available (WP-M40-01) — **out of band**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | 1                                                                                                                                                                                                                                               |
| [m41](m41/) | Phase 41: the mailbox of the administration is a configured channel — the saved SMTP configuration wins over the environment of the installation: the test send, the notifications of the tickets and the escalation chain use it (WP-M41-01, WP-M41-02) — **out of band**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | 2                                                                                                                                                                                                                                               |
| [m42](m42/) | Phase 42: the failed delivery reaches the mailbox (WP-M42-01)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | 1                                                                                                                                                                                                                                               |
| [m43](m43/) | Phase 43: the customer portal is switched on — the administration decides in `/admin/customers` whether the instance has a customer portal and whether a customer may register himself; both are off by default and the registration needs a cleanly set up mailbox (WP-M43-01 … WP-M43-04, ADR-0062)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | 4                                                                                                                                                                                                                                               |
| [m44](m44/) | Phase 44: the explanations of the escalation administration behind the info symbol — the always-visible explanation paragraphs of `/admin/escalation` move into the panels of the ⓘ of their place (WP-M44-01) — **out of band**, the phase 36 stays open                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | 1                                                                                                                                                                                                                                               |
| [m45](m45/) | Phase 45: the waiting clock of an escalation rule is a condition (ADR-0064) — the leaf `timer_expired` names a start value and a delay per priority or a percent of the timeline, the rule fields `reference`/`minutes`/`percent` and the frame „Zeitliche Abfolge“ are gone, migration `0069` converts installed configurations and the administration offers the timer in the condition builder (WP-M45-00 … WP-M45-04) — **closed**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | 5                                                                                                                                                                                                                                               |
| [m46](m46/) | Phase 46: the escalation administration saves a draft — no field sends a request on its own, one bar with „Speichern“/„Verwerfen“ validates and saves stages and rules one after the other, a changed condition field resets its operator and value, and the API serializes the writes of the configuration with an advisory lock (WP-M46-01); the channel settings save what was typed, an open ticket follows the final flag of its status, the German locale is German and the public entry asks once (WP-M46-02 … WP-M46-06); the readiness planning keeps its free days, generates its range only, never staffs a shift without a technician, asks before it deletes and shows the pattern and the double booking (WP-M46-08 … WP-M46-12); the admin deletes the past of the readiness with the right `oncall.delete_past` after three warnings (WP-M46-13, done) — **planned**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | 13                                                                                                                                                                                                                                              |
| [m50](m50/) | Phase 50: the audit log of the installation — `app_logs`, the recorded level, the admin API and the page `/admin/logs` with filters and a copy button per entry (WP-M50-01, WP-M50-02, WP-M50-03, ADR-0075)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | 3                                                                                                                                                                                                                                               |
| [m47](m47/) | Phase 47: the inbox is a notification system — one entry per user, event and subject, a repeated message updates and counts the entry, the entry carries ticket, stage, reason, group and the way, a terminal status finishes it, opening reads, „mark all as read“, sections, filters by kind and group, „load more“ (WP-M47-01, WP-M47-02, ADR-0068)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | 2                                                                                                                                                                                                                                               |
| [m48](m48/) | Phase 48: the mailbox sends over SMTP or Microsoft 365 — basic auth of Exchange Online ends in December 2026, Graph `sendMail` with client credentials as a second way (WP-M48-01 … WP-M48-06, ADR-0069, ADR-0072, ADR-0075)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | 7                                                                                                                                                                                                                                               |
| [m49](m49/) | Phase 49: the protocol of the instance „Protokoll (Log)“ — `audit_events` records every change of the administration with the values before and after, sign-in and sign-out with the IP address, append-only for 365 days; `GET /api/v1/audit` and the page `/admin/protocol` show it together with the ticket, readiness, purge, escalation, sync and update histories, guarded by `audit.read` (WP-M49-01 … WP-M49-03, ADR-0071)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | 3                                                                                                                                                                                                                                               |
| [m52](m52/) | Phase 52: the polish of the workflow page — the display condition of a stage decides its button on the ticket (ADR-0073), rules are added, switched and removed per stage, a note action chooses internal or normal and a status change names a workflow stage, the stages have IDs and no hierarchy and the conditions are numbered after their action (WP-M52-01 … WP-M52-03)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | 3                                                                                                                                                                                                                                               |
| [m53](m53/) | Phase 53: the readiness works together — the admin offers a shift to the pool and the first member takes it, every user stores his mobile number and an open shift names its technician and the parties of the overlapping shifts, a shift carries comments from its planning on and notifies only users named with `@`, every user sets his own reminder before his shifts with his own priority, and the year of the readiness prints as a PDF for the audit (WP-M53-01 … WP-M53-13c, ADR-0078, ADR-0079, ADR-0080) — **closed**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | 16                                                                                                                                                                                                                                              |
| [m54](m54/) | Phase 54: the design is set up further and the phone comes first — touch of iOS and Android, redrawn symbols, background, gradient, logo and app icon under „Darstellung“, the colours of the readiness pools, the workflow stages and the notification kinds at their own settings (WP-M54-01 … WP-M54-06)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | 6                                                                                                                                                                                                                                               |
| [m55](m55/) | Phase 55: one frame for every page and its colour under „Darstellung“ (WP-M55-01)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | 1                                                                                                                                                                                                                                               |
| [m56](m56/) | Phase 56: legal notices and data protection of the instance — the legal data in the administration, `/impressum` and `/datenschutz` generated from it and from the live configuration, footers and mail footer, the notice at the point of collection, the retention of contacts, the storage guard (ADR-0081, WP-M56-01 … WP-M56-05)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | the operator enters the legal data once, every page links the imprint and the privacy notice, an incomplete data set locks the registration but never the fault report, and a new storage key without an entry in the inventory fails the build |
| [m57](m57/) | Phase 57: registration from the report and the BMAcloud contact — the form after the report with the automatic object link, contacts with first and last name, matching against the Ansprechpartner of BMAcloud, the change request approved by the office and written into BMAcloud (ADR-0082, WP-M57-01 … WP-M57-03b)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | a reporter registers in one step after the report and is linked to the object; BMAcloud stays the system of record                                                                                                                              |
| [m58](m58/) | Phase 58: the consent banner — a service register the operator configures, banner with equal accept/reject, gate and script loader, anonymous proof of consent (ADR-0084)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| [m59](m59/) | Phase 59: ticket comments mention colleagues with `@` — normal and internal, `ticket.mentioned` notice (ADR-0085) | 2 |
| [m60](m60/) | Phase 60: hardening from the review of 2026-12-11 — channel deadlines, the real visitor address, the captcha key, the help behind the info icon, the outbox wake, shared jobs, buffered log and audit, slimmer docs (WP-M60-01 …) | 1 |

| [m42](m42/) | Phase 42: the failed delivery reaches the mailbox of the administration — every outbox row that ends `FAILED` writes a task for the users with `notification.read_all` into their mailbox only (no channel, no outbox row), also when a later channel of the chain still delivers, throttled to one task per channel and machine code per hour; the settings page carries no warning badge any more (WP-M42-01, ADR-0062) — **out of band** | 1 |

Every `m0`, `m1`, `m2` and `m3` document carries `format: small-model` except the four first
foundation scope documents `WP-M1-01` … `WP-M1-04`; `npm run wp:check` reports those four
as legacy and skips them. `small-model` is the former name of the profile `ctx-128k` and
stays valid. A new work package for a 256k context window carries
`format: ctx-256k` and holds one feature from the database to the user interface in one
commit (`PLAN.md` §17); its template is `docs/WP-TEMPLATE-256k.md`. A package that was rewritten from a legacy plan and split is
recognisable by its children: `WP-M1-07` → `WP-M1-07b`, `WP-M1-09` → `WP-M1-09b` …
`WP-M1-09e`, `WP-M1-10` → `WP-M1-10b` … `WP-M1-10e`, `WP-M2-02` → `WP-M2-02b`,
`WP-M2-04` → `WP-M2-04b`/`WP-M2-04c`, `WP-M2-05` → `WP-M2-05b`/`WP-M2-05c`, `WP-M2-06` →
`WP-M2-06b`, `WP-M2-07` → `WP-M2-07b` … `WP-M2-07d`, `WP-M2-19` → `WP-M2-19a` …
`WP-M2-19d`, `WP-M14-38` → `WP-M14-38a` … `WP-M14-38c`. `WP-M1-23` … `WP-M1-27` are **retroactive records**: they do not announce
work, they document phase 1 commits that landed without a work package, so that the
record is complete (`AGENTS.md`, _Open follow-ups (mandatory closure)_).
**WP-M1-28** hardens the CI chain itself: the pre-push tag guard, the publish-gated
promotion, the post-promote deploy job and the Docker smoke test that no longer skips.

## Status

> **Current state:** **Phase 0 is complete** — **WP-M0-01**, **WP-M0-02**,
> **WP-M0-03**, **WP-M0-04** and **WP-M0-05** are implemented (local startability,
> resilient start order, binding plan anchor, repeatable Docker smoke test
> `scripts/docker-smoke.sh` with the guarded CI job `docker-smoke`, and the
> `build and push` workflow that publishes versioned GHCR images after `check`).
> The smoke run itself is proven by CI, because the development container has no
> Docker.
> In Phase 1 **WP-M1-01** until **WP-M1-08** are implemented (foundation, Compose,
> Drizzle base tables, i18n skeleton, RBAC tables + system role seed, bootstrap
> administrator seed with Argon2id, session core: token, token hash in `sessions`,
> delete-on-read of expired rows, cookie options, plus the auth HTTP layer:
> `sessionPlugin` with `request.user`, the `requireUser` preHandler and the
> login/logout/me routes with the login rate limit). The legacy auth package was
> rewritten into the small-model format and split, because it would have written six
> source files (`PLAN.md` §17: max. 3–4): **WP-M1-07** (implemented — shared login/me
> schemas and the session core) and **WP-M1-07b** (implemented — `sessionPlugin`,
> the `requireUser` preHandler and the login/logout/me routes with the login rate
> limit). `specs/01-rbac.md` gained §3.6 (session and `me`) for them.
> `specs/01-rbac.md` also gained §3.7 (permission guard) and **WP-M1-08**
> (`08-require-permission.md`) was rewritten into the small-model format and is
> implemented as well: effective permissions (role union, plus allows, minus
> denials) cached per request, `requirePermission` with OR semantics, the
> `permissions` array in login and `/me`, and the probe route that exists only when
> `NODE_ENV=test`.
> **WP-M1-09** (`09-admin-users-roles-ui.md`) was rewritten into the small-model
> format and split. The first package is implemented as the admin users API:
> `GET`, `POST` and `PATCH /api/v1/users` with `user.read` / `user.write` guards,
> shared user schemas, Argon2id password hashing, transactional role links,
> duplicate e-mail and unknown role key errors, and a last-active-admin guard. The
> role API, `usePermission`, the admin users UI and the admin roles UI move to
> WP-M1-09b–WP-M1-09d.
> **WP-M1-09b** (`09b-role-api.md`) is implemented as the admin roles API:
> `GET /api/v1/roles` plus `POST`, `PATCH` and `DELETE /api/v1/roles/:key` with
> `role.read` / `role.write` guards, shared role schemas, catalog-validated
> permission keys and the service-level guards of `specs/01-rbac.md` §3.5 — seeded
> system roles answer `409 system_role_protected`, a role still held by users
> `409 role_in_use`. `specs/01-rbac.md` gained §3.8 for it.
> **WP-M1-09c** (`09c-users-ui.md`) and **WP-M1-09d** (`09d-roles-ui.md`) are implemented as
> the admin UI on top of those APIs: `useMe`/`usePermission` in `apps/web/src/auth`, the
> `UsersPage` at `/admin/users` and the `RolesPage` at `/admin/roles` — role table with grant
> counts and user counts, create/edit/delete for custom roles, a permission checkbox grid
> built from `PERMISSION_KEYS`, and seeded system roles read-only.
> **WP-M1-09e** (`09e-login-form-guard.md`) closes the open login-UI question of WP-M1-07 and
> WP-M1-09: `LoginForm` and `LogoutButton` in `apps/web/src/auth/login-form.tsx`, the
> `RequireSession` guard wrapping both `/admin/*` routes, the signed-in state in the shell and
> the `common:auth.*` fixtures — the phase 1 exit criterion "login as admin works" is now
> reachable and WP-M1-12 can drive it.
> **WP-M1-10** (`10-ci-workflow.md`) was rewritten into the small-model format and
> shrunk: its CI, `LICENSE`, `README.md`, `CHANGELOG.md`, `dependabot.yml` and PR
> template items are already delivered (WP-M1-01, the deployment commits, WP-M0-05),
> so it now covers only the English CI step name and the German governance files
> (`CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`). The broken issue forms go
> to **WP-M1-10b** (implemented — the three `.github/ISSUE_TEMPLATE/` forms are valid
> GitHub issue forms again, with the 112-only emergency notice, and are ignored by
> Prettier), the German `docs/` placeholders to **WP-M1-10c** (implemented —
> `docs/ARCHITECTURE.md`, `docs/COMPLIANCE.md`, `docs/GLOSSARY.md` and `docs/I18N.md`
> are English and separate the live routes from the planned modules) and the German
> ADRs to **WP-M1-10d**.
> The example objects, systems and standard texts that
> the legacy WP-M1-06 also listed moved to the new **WP-M2-00**
> (`00-core-tables-seed.md`), because `PLAN.md` §16 puts objects in phase 2;
> `WP-M2-01` now depends on WP-M2-00 and WP-M2-00 waits for a filled
> `specs/02-data-model.md`. **WP-M1-10e** (`10e-follow-up-closure-rule.md`) is
> implemented as the governance rule _Open follow-ups (mandatory closure)_ in
> `AGENTS.md`, the _Current state and open backlog_ subsection in `PLAN.md` §16 and
> the table below. **WP-M1-10d** (`10d-adrs-english.md`) is implemented — `docs/DECISIONS.md`
> and both ADRs are English — and **WP-M1-11** (`11-repo-map.md`) is implemented as well:
> the legacy plan was rewritten into the small-model format and `docs/REPO-MAP.md` is now
> English throughout, lists every phase 1 module once, and matches the directory tree
> (168 lines, limit 200). With that every `docs/` file is English, so no language deviation
> is left. `WP-M1-12` implements the phase 1 exit criterion — its Playwright smoke test
> passes against a real throwaway database in German and in English, and phase 1 is closed
> once this commit is pushed; phase 2 has started with **WP-M2-00** — implemented: the four
> core object tables behind migration `0002_core_object_tables`, the localized
> `STANDARD_TEXTS` in `packages/shared/src/seed/` and the idempotent `seed-demo.ts`;
> `specs/02-data-model.md` was filled from `PLAN.md` §6 and reviewed (`object_no` is user
> input, unique over `lower(object_no)`, `_` allowed — `specs/02-data-model.md` §4.3.1).
> **WP-M2-01** adds the object list CRUD API (`/api/v1/objects` with search/filter,
> system sync and soft delete); `specs/08-objects-api.md` §9.1 was filled and reviewed
> for it. **WP-M2-02** is implemented as the QR token layer: `apps/api/src/objects/qr.ts`
> generates the 22-character token on create, `POST /:objectNo/regenerate-qr` retires the
> old token in `old_qr_tokens` (migration `0003_old_qr_tokens`) for 30 days or immediately,
> and public `GET /api/v1/public/qr/:token` resolves current and retired active tokens;
> `specs/08-objects-api.md` §9.2 and `specs/02-data-model.md` §4.7 carry the contract, and
> its split child **WP-M2-02b** is implemented as well: the demo seed generates and
> backfills `qr_token`, and `deleteExpiredQrTokens` runs daily through the pg-boss queue
> `qr-token-cleanup`. **WP-M2-03** is implemented as the printable QR sticker sheets of the
> web app: `StickerPage` at `/objects/stickers` prints A6 or A4 sheets through
> `window.print()` — QR of `<origin>/m/<token>`, object name, object number, report call
> and the 112 notice on every card — and `specs/08-objects-api.md` §9.3 was filled and
> reviewed for it.
> The phase 1 record is closed: every `m1` document now carries a `status:` line, and
> **WP-M1-23** … **WP-M1-27** are retroactive records for the seven phase 1 commits that
> landed without a work package.
> The phase 2 record is closed the same way: **WP-M2-32** records commit `a6804ed`, which
> landed the BMAcloud contract (`specs/17-bmacloud-sync.md`, ADR-0003, the `PLAN.md` §11
> block) with neither a work package nor a WP id in its subject, and it deletes the stray
> `apps/web/apps/web/src/__tests__/diag.test.tsx` that commit committed outside the source
> tree. `a6804ed` wrote **no implementation** — no client, no `bma_sync_runs` table, no
> `BMA_*` environment key, no route, no page — so the plan text of §11 is documentation
> until **WP-M2-33** … **WP-M2-39** (created with the record) are implemented; **WP-M2-33**
> (the read-only client and its `BMA_*` environment) is done. The stale
> `status:` lines of `09` … `31` now say what the code already does, and the stale
> `Follow-up WP:` line of `26` is corrected: it named a file that never existed.
> The remaining WPs are working plans and are implemented
> only after approval — WP by WP, never in bulk. A WP counts as done only when code,
> tests, lint, typecheck and docs agree and the corresponding commit is pushed.
>
> **Phase 7 started** with the `m7` packages: **WP-M7-01** is implemented (the ntfy
> channel adapter `sendNtfyNotification` in `apps/api/src/notifications/channels/ntfy.ts`,
> wired into `configuredChannels` and its `.env.example` keys `NTFY_URL`/`NTFY_TOPIC`) and
> **WP-M7-02** (`02-ntfy-channel-test.md`) is implemented as its vitest suite — mocked
> `fetch` posts the JSON payload (title, message and the single `view` action labelled
> `Öffnen`) to `${NTFY_URL}/${NTFY_TOPIC}` with `content-type: application/json`, the channel
> still sends when `pwaUrl` is empty, and a non-2xx answer throws `NtfyError` `http_error`.
> **WP-M7-03** (`03-ntfy-qr-code.md`) is implemented: `apps/web/src/features/settings/NtfySubscription.tsx`
> renders a `qrcode.react` card whose QR carries the subscription address
> `${NTFY_PUBLIC_URL}/${NTFY_TOPIC}` of `docs/DEPLOYMENT.md` — the values arrive as props or from the
> build-time `VITE_NTFY_PUBLIC_URL` / `VITE_NTFY_TOPIC` pair, and a `deepLink` switch renders the
> `ntfy://<topic>` payload of the app instead. The labels `ntfy.subscribe`, `ntfy.qrLabel` and
> `ntfy.appHint` are added to the `common` namespace in `de` and `en`, and the card renders nothing
> while the channel is not configured. **WP-M7-04** (`04-notification-outbox.md`) is implemented:
> `0019_notification_outbox` adds the `notification_channels`, `push_subscriptions` and `outbox`
> tables (the `state` check `PENDING`/`SENT`/`FAILED`, `attempts` default `0`, the
> `outbox(state, created_at)` index, `notification_channels` and `push_subscriptions` are rows only,
> no routes yet), `notifications/outbox.ts` exposes `enqueueOutbox(database, ticket, env)` that inserts
> one `PENDING` row per channel of `configuredChannels(env)` (never an HTTP call), and `report.ts`
> calls it inside the create transaction after the ticket and its `created` event so a channel failure
> can never lose the event; the row carries only the machine-readable message parameters
> `{ ticketNo, priority, objectName }` (no photo, no contact data). Its announced follow-up was
> split before any code was written (`PLAN.md` §17: the worker needs `outbox.ts` next to the
> direct-start wiring in `index.ts`, which exceeds the four-file budget together with the label
> files): **WP-M7-04b** (`04b-outbox-worker-and-label.md`) is implemented as the **localized
> ntfy `view` action label** — `server.{de,en}.json` gained `notification.action_label`
> (`Öffnen` / `Open`) and `NtfyConfig` the optional `locale` of the shared `ServerLocale`, so
> the payload label is `t(locale, 'notification.action_label')` and the hard-coded German
> literal of WP-M7-01 is gone. **WP-M7-04c** (`04c-outbox-drain-worker.md`) is **implemented**:
> `apps/api/src/notifications/outbox.ts` claims the oldest `PENDING` row atomically with one
> `UPDATE ... WHERE state = 'PENDING'` plus the `(state, created_at)` index of migration 0019,
> sends through `configuredChannels(env)`, retries up to three attempts with backoff, writes
> `SENT`/`FAILED` plus one `notification_sent`/`notification_failed` event per row, and
> `startNotificationOutboxJob` follows the `jobs/bma-sync.ts` shape (one short-lived pool per
> job, `createQueue`/`work`/`schedule` every minute) and is started only from the direct API
> start next to the other pg-boss jobs. **WP-M7-05** (`05-channel-fallback-chain.md`) is
> implemented as the second half of the phase 7 exit criterion: an exhausted row escalates
> to the next channel of the chain in `configuredChannels` order (`escalationChain`), a
> `PENDING` fallback row with the same ticket and the same machine-readable target params
> is queued in the same transaction as the `notification_failed` event — only when the
> ticket has no pending row for that channel already — and the drain claims it in the same
> run; `OutboxDrainResult` gained `fallback` with the log code `channel_fallback`.
> **WP-M7-06** (`06-phase-7-exit-criterion.md`) is **implemented** as the phase-7 exit
> criterion: `apps/api/src/notifications/__tests__/notification-exit.integration.spec.ts`
> runs the real API on a throwaway database — the only `PENDING` outbox row of a
> ticket sits on the failing signal channel, `drainOutbox` ends it `FAILED` after
> three attempts, queues the `PENDING` fallback row of the next channel of
> `escalationChain` in the same transaction and claims it in the same run, where a
> local Matrix mock answers and the row ends `SENT` — and the `GET /api/v1/tickets/:ticketNo`
> answer carries exactly one `notification_failed` (`attempts: 3`) and one
> `notification_sent` event next to the `created` event; a second drain over the terminal
> rows writes no event and no row and the last channel of the chain ends `FAILED`
> without a fallback. Phase 7 is closed, no product code changed.

**WP-M7-07** (`07-smtp-channel-adapter.md`) is **implemented** as the e-mail channel the
phase-7 content line of `PLAN.md` §16 and `PLAN.md` §12 name: `apps/api/src/notifications/channels/email.ts`
sends the notification over SMTP with `nodemailer` (ADR-0009 — the plan fixes no SMTP
library and the `SMTP_PORT=587` default needs a STARTTLS upgrade Node cannot do), keeps
the adapter shape of WP-M7-01 (`EmailConfig` from the existing `SMTP_*` keys, `EmailError`
with `no_sender`/`send_failed`, the transport factory as injectable last parameter) and
the message content of WP-M7-04 (subject `message.title`, body plus a `\n\n<label>:
<pwaUrl>` deep link labelled `t(locale, 'notification.action_label')`, no photo, no
contact data). `configuredChannels(env)` gained the `email` entry — configured only when
`SMTP_HOST` and `SMTP_FROM` are set — appended last, so the escalation chain of WP-M7-05
is signal → matrix → ntfy → email; the worker, `escalationChain` and migration `0019`
needed no change.

**WP-M7-08** (`08-telegram-channel-adapter.md`) is **implemented** as the Telegram channel:
`apps/api/src/notifications/channels/telegram.ts` posts the notification as JSON (`chat_id`,
`text`) to `sendMessage` of the Telegram Bot API with plain `fetch` — no library, no ADR, the
transport of ntfy and Matrix — keeping the adapter shape of WP-M7-07 (`TelegramConfig` from the
existing `TELEGRAM_*` keys, `TelegramError` with `no_token`/`http_error`, `fetch` as its
injectable last parameter) and the message content of WP-M7-04 (`${title}\n${body}` plus a
`\n\n<label>: <pwaUrl>` deep link labelled `t(locale, 'notification.action_label')`, no photo,
no contact data). `configuredChannels(env)` gained the `telegram` entry — configured only when
`TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` are both set — appended last, so the escalation
chain of WP-M7-05 is now signal → matrix → ntfy → email → telegram; the worker, `escalationChain`
and migration `0019` needed no change. Telegram account linking via a one-time code (§12) stays
a later WP; Web Push (VAPID) is WP-M7-09.

**WP-M7-09** (`09-web-push-channel-adapter.md`) is **implemented** as the sixth notification
channel: `apps/api/src/notifications/channels/web-push.ts` delivers `${title}\n${body}` plus the
deep link labelled `notification.action_label` through the `web-push` library
(ADR-0010 — encrypted payloads and VAPID JWT signing are not hand-written locally);
`WebPushConfig` reads `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY`/`VAPID_SUBJECT` — configured
only when all three are set — `sendWebPushNotification` throws `WebPushError('no_keys')`
without keys and wraps transport failures as `send_failed`, never leaking the endpoint,
the keys or the private key; an empty subscription list is a successful no-op. The chain entry
in `channels/index.ts` reads the `push_subscriptions` rows of WP-M2-95 (endpoint, p256dh,
auth) over a short-lived database pool, so the escalation chain of WP-M7-05 is now
signal → matrix → ntfy → email → telegram → webpush. The PWA push registration (subscribe
in the web app, `notification_permissions` and the admin failure warning of §12), per-event
channel selection and `pushUrl` as an escalation parameter stay unimplemented.

**Phase 11 is complete and phase 12 acceptance starts.** Every phase-11 follow-up
is closed — `WP-M11-02` … `WP-M11-10` plus `WP-M11-11` and `WP-M11-12` are done and
no `Follow-up WP:` or `Open question:` line stays open in `work-packages/m11/`.
**WP-M12-01** mirrors the acceptance summary of `PLAN.md` §20 (items 1–12) into
`specs/16-acceptance.md` — the original book chapters 18 + 19 were not supplied —
maps every item to the implemented surfaces and announces the split **WP-M12-02**,
the acceptance end-to-end suite for items 1–12
(`scripts/e2e-acceptance.mjs`).
The phase-5 offline E2E `apps/web/e2e/offline-internal.spec.ts` was repaired out of band
after WP-M12-06 and WP-M12-08 removed both dropdowns: the two acknowledge tests still
opened the options dropdown and waited for a button that no longer exists, so they now
click the acknowledge button of the escalation section directly (14/14 Playwright tests
green against the real database and Chromium). The same spec was made deterministic again
after a CI run lost the reload race of the conflict banner: `onActionChange` in
`apps/web/src/lib/outbox.ts` announces every write to an `internal_actions` row,
`useInternalActions` re-reads the rows of its ticket and the conflict is asserted on the
open page before the reload (WP-M5-06 conflict UI).

**WP-M12-02 is done and phase 12 is closed.** `scripts/e2e-acceptance.mjs` drives the
twelve items of `specs/16-acceptance.md` §16.1 in one ordered run against a throwaway
database and the running API/web pair; the run prints `acceptance: 11/12 verified` —
items 1–10 and 12 `PASS`, item 11 `UNVERIFIED` by design (the web app has no
push-subscription registration, so only the delivery side is proven). The run found one
real product defect: the workflow transition never wrote `acknowledged_at`, so the
timeline of an acknowledged ticket never stopped (§16.1/5). `transitionTicket` now writes
the workflow columns of `PLAN.md` §7 for its milestones, and the new integration test
`apps/api/src/tickets/__tests__/workflow-columns.integration.spec.ts` proves it. The
runner itself was repaired where it still addressed the pre-WP-M13-09 UI (disabled
acknowledge confirm) and now turns one unexpected error into that item's `FAIL` instead
of aborting the remaining verdicts.

**WP-M12-09** moves the e-mail export and the cancel button of the ticket detail view
into the header: the export is an icon button (envelope, 44 px target, `aria-label` from
`detail.menu.email`) next to the cancel button, both sit at the top right next to the
status and priority badges and leave the escalation section, which keeps the workflow
actions and the permanent delete. The way back to the list is deleted for good: the
`list` entry of the action list, its handler branch and the `detail.back` /
`detail.menu.back` labels of `de` and `en` are gone.

**WP-M13-01 … WP-M13-17** implement the escalation logic of ADR-0017: the five
workflow milestones become the escalation stages, a stage is a milestone to be
reached and its deadline is the waiting time per priority, the rules, the
conditions and the actions live in the database and are maintained in
`/admin/escalation`, the ticket view selects a stage instead of pressing one
button per workflow step, and the former manual stage catalogue (`office`,
`group`, `assignee`, `manager`), the `escalation_set` event and
`POST /api/v1/tickets/:ticketNo/escalate` are removed. **WP-M13-18** localizes that
page: stage names follow the language of the interface and the closed vocabularies
(the reference events, the condition fields and operators, the action types and the
channels) show their i18n label instead of the raw key, with the broken German texts
repaired.

**Phase 14 has started.** **WP-M14-01** removes the standalone administration
home at `/admin`: every administration module is a link of the settings menu at
`/settings`, the retired address redirects there and the texts of the removed
page are gone in `de` and `en`. **WP-M14-02** turns the back links of the
administration and settings pages to the settings menu. **WP-M14-03** is the
working plan of the messenger channels of the phase — ntfy, Telegram, Matrix and
WhatsApp Web: `specs/10-notifications.md` carries the reviewed contract,
ADR-0019 decides that the configuration of the channels and the accounts of the
users live in the database (the environment stays the fallback) and ADR-0020
decides that WhatsApp Web is an external bridge of the operator — StörDesk
ships no browser and no WhatsApp session. The phase is split into
**WP-M14-04 … WP-M14-21** and is implemented in numeric order.
**WP-M14-04** is implemented: migration `0033_notification_channel_config.sql`
gives `notification_channels` the columns `kind` (unique), `enabled`, `label`,
`config` (jsonb) and the write-only `secret` and creates `notification_accounts`
and `notification_preferences` (§11.3, §11.4); the new service
`apps/api/src/notifications/config.ts` answers the effective configuration per
kind with `readChannelConfiguration(database, env)` — a row wins over the
environment, a kind without a row keeps its environment values, a disabled
channel is not configured — with `secretSet` instead of the secret (ADR-0005).

**Phase 14, out of band (WP-M14-22, requested by the office):** the e-mail view
and the pdf view of a ticket become one prepared send view. The ticket detail
header replaces the envelope icon with a paper plane ("Versenden" / "Send") that
opens `/tickets/:ticketNo/send` — `apps/web/src/features/tickets/ticket-send-page.tsx`
prepares the branded ticket and offers the two buttons "Als PDF speichern"
(`window.print()` with the A4 print CSS) and "E-Mail versenden" (prefilled
`mailto:` with subject, body and the deep link to the ticket detail) on top.
All history events show in full (date, label, actor and event text), every
block — each event row, each photo, each field section — avoids page-break
cuts (`print:break-inside-avoid`) and the photos are eager so they appear in
the printout; `ticket-email-page.tsx`, `ticket-pdf-page.tsx` and the routes
`/tickets/:ticketNo/email` and `/tickets/:ticketNo/pdf` are gone.

**Phase 14, out of band (WP-M14-34, requested by the office):** a `mailto:`
body is plain text only — no e-mail program ever receives HTML through it. So
the "E-Mail versenden" button of the prepared send view is removed (the
server-side e-mail send returns as a later WP) and replaced by "Kopieren
(HTML)": `copyPreparedHtml` selects `[data-testid="ticket-send-content"]` and
copies the prepared ticket to the clipboard with the browser's HTML flavour
(`execCommand('copy')` first, `ClipboardItem` as the fallback) so the user
pastes the formatted ticket into their e-mail program; the hint line names
the paste step and the `email.*` texts leave `de` and `en`.

**Phase 14, out of band (WP-M14-26 … WP-M14-32, requested by the office):** the
readiness allocation announces itself. The office complained that an assigned
readiness cannot be accepted and that the allocation never reaches the
technician. **WP-M14-26** is the spec and decision package: `specs/04-oncall.md`
§4a.3, §4a.4 and §4a.9 plus `specs/10-notifications.md` §11.4, §11.5, §11.7,
§11.10, §11.12 and §11.14 carry the rules, ADR-0021 decides that `oncall.assigned`,
`oncall.swap_requested` and `oncall.unconfirmed_reminder` are notification events,
that the technician selects their channels for them in
`/settings/notifications`, that the outbox gains `event_type` and a nullable
`shift_id` and that a `DRAFT` readiness is confirmable. The children are
implemented in numeric order: **WP-M14-27** (migration `0039`), **WP-M14-28**
(the readiness message, the shift enqueue, the shift branch of the drain),
**WP-M14-29** (the allocation and a swap request enqueue their rows),
**WP-M14-30** (a `DRAFT` readiness answers a confirm), **WP-M14-31** (one
reminder per unconfirmed shift from the escalation scan) and **WP-M14-32**
(the readiness selection on the settings page). No product code in the spec
package.

**WP-M14-29** is implemented: `createShift` and the assign branch of `updateShift`
in `apps/api/src/oncall/service.ts` enqueue `oncall.assigned` for the technician
in the transaction node the shift write already uses, and `requestSwap` in
`apps/api/src/oncall/swaps.ts` enqueues `oncall.swap_requested` for the
requesting technician and for a named target colleague — a request to the whole
pool notifies only the requester. The rows are written through
`enqueueOncallOutbox` of WP-M14-28, never in a channel call (§11.7);
`assignedAnnouncementQueued` keeps the allocation announcement idempotent: a
shift whose `oncall.assigned` row is still `PENDING` or already `SENT` queues no
second row. `apps/api/src/oncall/__tests__/allocation-notifications.integration.spec.ts`
drives the real routes on a throwaway database and asserts the selected channel
of a technician who selected one and the instance chain for one who did not.

**WP-M14-30** is implemented: `CONFIRMABLE_STATES` in `apps/api/src/oncall/confirm.ts`
holds `DRAFT` and `PLANNED`, so the assigned technician — or an admin — accepts their
assigned readiness; the acceptance sets `state = CONFIRMED` and `confirmed_at` and
writes the single append-only `confirmed` `oncall_events` row in the same transaction,
while the decline rule (`PLANNED`/`CONFIRMED` only), the `oncall_shift_started` rule and
the `clientUuid` idempotency stay. `apps/web/src/features/oncall/my-shifts-page.tsx`
renders the confirm button for a `DRAFT` shift of the own technician next to `PLANNED`
— a `DRAFT` shift of another technician still shows no action and decline and swap keep
their states. `apps/api/src/oncall/__tests__/confirm.integration.spec.ts` proves the
`200` of a `DRAFT` confirm, the idempotent repeat and the `409 oncall_invalid_shift_state`
of a `DECLINED` and an `UNFILLED` shift.

**WP-M14-31** is implemented: `enqueueOncallReminders(database, env, now)` in
`apps/api/src/oncall/coupling.ts` selects every `DRAFT` or `PLANNED` shift with a
technician that has not started and starts within `oncall.reminder_unconfirmed_h`
and queues one `oncall.unconfirmed_reminder` row per shift through
`enqueueOncallOutbox` of WP-M14-28 in its own transaction — a shift that already
has such a row (`PENDING` or `SENT`) is skipped, so one reminder per shift.
`apps/api/src/jobs/escalation.ts` runs that sweep after the offer timeout inside
the existing per-minute `ticket-escalation` job and logs only the
`remindersQueued` counter, never a shift id (ADR-0021, `specs/10-notifications.md`
§11.7). `apps/api/src/oncall/__tests__/reminder-notification.integration.spec.ts`
proves the window, the idempotent second scan, the `CONFIRMED` shift, the
out-of-window shift and the slot without a technician writing nothing and the
counter of the scan result.

**WP-M14-32** is implemented: the readiness block of `/settings/notifications`
(`apps/web/src/settings/notifications-page.tsx`) renders the three readiness event
types of §11.4 as their own rows below the ticket-event selection section of
WP-M14-17 — one row per readiness event type with one checkbox per configured
channel (a channel that is not configured is not offered), a user without a saved
row for a readiness event type sees the row with "the channels of the instance"
(the fallback of §11.4); toggling a readiness checkbox feeds the same shared
selection state, saved through `PUT /api/v1/notifications/preferences` of WP-M14-16
(no API, schema or migration change). The block carries the settings namespace
keys `settings.notifications.events.oncall.assigned` = "Bereitschaft allocation"
/ "Readiness allocation", `oncall.swap_requested` = "Swap request" / "Swap
requested" and `oncall.unconfirmed_reminder` = "Unconfirmed reminder" / "Unconfirmed
shift reminder" in de and en; `apps/web/src/settings/__tests__/readiness-selection.test.tsx`
proves the three rows with the German labels, the checkbox state for a saved
readiness row, the "channels of the instance" fallback, the missing checkboxes
of an unconfigured channel and the shared PUT body shape.

**Phase 14 (WP-M14-35, WP-M14-36): the ticket statuses become configuration.**
**WP-M14-35** is implemented: migration `0034_ticket_statuses.sql` gives `ticket_statuses`
the columns `key`, `names` (jsonb `de`/`en`), `color`, `position`, `active` and `is_terminal`
and `apps/api/src/db/seed/statuses.ts` seeds the nine statuses of `PLAN.md` §7 idempotently
on the direct API start. Its fixed-key CHECK contradicted its own goal — no new status could
ever be created — so a `fix(api)` commit added migration `0040_ticket_status_key_format.sql`:
the CHECK becomes a key-format CHECK (`^[A-Z][A-Z0-9_]{0,39}$`, the form ADR-0023 uses for
stage keys) and `apps/api/src/db/schema.ts` follows. **WP-M14-36** is implemented as the
status administration API: `apps/api/src/tickets/status-service.ts` reads, creates, edits and
deletes rows — the answer carries `ticketCount`, the key of an existing status is immutable
(the open question of WP-M14-36 resolved: a renamed key would break the workflow, the stages
and the tickets that reference it) — and `status-routes.ts` answers `GET`/`POST`/`PATCH`/`DELETE`
`/api/v1/admin/statuses` behind `settings.read`/`settings.write`: a malformed body is
`400 invalid_request` with the field paths, a taken key `409 status_key_taken`, an unknown key
`404 status_not_found`, a status a ticket still carries `409 status_in_use` with its number and
the last active status is never switched off or deleted (`409 status_last_active`). The shared
contracts `ticketStatusCreateRequestSchema`, `ticketStatusUpdateRequestSchema`,
`ticketStatusResponseSchema` and `ticketStatusListResponseSchema` of `packages/shared/src/schemas/ticket.ts`
bind request and answer. `apps/api/src/tickets/__tests__/status-management.integration.spec.ts`
proves the rules on a throwaway database. **WP-M14-37** is implemented as the status
administration UI: `apps/web/src/admin/status-page.tsx` (`StatusPage`) renders the
`ticket_statuses` table — key, the names de/en, the colour, the position, the active and
terminal flags and the `ticketCount` — behind `settings.read` at `/admin/statuses`,
`settings.write` offers the create form and the per-row edit/delete buttons;
`apps/web/src/admin/status-form.tsx` (`StatusForm`) validates create and edit bodies
client-side against the shared schemas and the key of an existing status stays immutable.
A delete goes through a confirmation dialog and answers `409 status_in_use` / `409 status_last_active`
by name. WP-M14-38 … WP-M14-41, WP-M14-54 and WP-M14-70 … WP-M14-72 stay open in numeric order.

**Phase 14, out of band (WP-M14-33, requested by the office):** the ntfy deep
link carries the host. The office wants the subscription QR of the own
channels page to land in the ntfy app and subscribe automatically. The ntfy
docs state that the app opens and subscribes a topic with the host-carrying
deep link `ntfy://<host>/<topic>` (a `https://<host>/<topic>/subscribe` is not
possible on Android) and that an insecure server takes `?secure=false` — the
payload `ntfy://<topic>` of WP-M7-03 and WP-M14-13 lacked the host. **WP-M14-33**
is implemented: the deep-link branch of `subscriptionValue` in
`apps/web/src/features/settings/NtfySubscription.tsx` and the `deepLink` of
`GET /api/v1/notifications/accounts/ntfy` in `apps/api/src/notifications/routes.ts`
now build the documented host-carrying form. No credential, token or user id
enters the QR or the deep link — ntfy offers no URL-login scheme and ADR-0005
keeps every secret write-only, so a protected topic is unlocked by a login in
the ntfy app itself.

**The ntfy access token reaches every send (WP-M14-51, out of band in phase 14,
requested by the office; WP-M14-52 and WP-M14-53).** The office runs
its own ntfy server that requires an access token. The test send answered
`403 Veröffentlichung verweigert` and blamed a claimed topic — the key had been
saved in the write-only `secret` of the `ntfy` row (and in `NTFY_TOKEN`) since
WP-M14-04, but `readChannelConfiguration` never carried it, so it reached
neither the test send of WP-M14-05, nor the verification code of WP-M14-47,
nor the outbox drain. **WP-M14-51** is implemented: ADR-0022 decides that the
access token of the ntfy server **is** the secret of the channel (§11.2 needs
no new column, no new environment key and no new route); `ChannelConfiguration.token`
carries it to the send — schema-stripped, never answered, never logged — and
`effectiveNtfyConfig`, the admin test registry and `effectiveEnv` of the drain
put it into the `Authorization` header of the adapter of WP-M7-01. The two ntfy
settings commits that landed before it without a WP id — `6ec9444` (the
copy-to-clipboard curl, the clickable subscription link and the `NTFY_TOKEN`
key) and `eb3f6d7` (the separate ntfy test topic removed from the card) — are
recorded here as part of this record. **WP-M14-52**
(`52-ntfy-401-and-403-name-the-access-token.md`) and **WP-M14-53**
(`53-the-ntfy-request-carries-a-timeout.md`) are implemented in numeric order: the
administration explains a `401`/`403` as a missing or wrong access token
instead of a claimed topic, and the publish request gains a timeout so an
unreachable server answers `http_timeout`.

**The own channels page names the channel administration (WP-M14-54 announced,
out of band in phase 14, requested by the office).** The office read the two
notification surfaces as one block and asked for the way back: `Settings →
Benachrichtigungen` and `Administration → Channels` repeat the channel list, the
ntfy subscription QR and the word "ntfy" — that split is specced and deliberate
(`specs/10-notifications.md` §11.12 names both pages, PLAN.md §17 keeps the
secrets, the test send and the minimum channels behind `notification.write` and
§11.4 needs the configured kinds to offer the selection checkboxes). What was
missing is the cross-link: WP-M14-48 links from the administration to the own
page, the own page only offers a back link to `/settings`. **WP-M14-54** adds the
missing link line on `/settings/notifications`; the two pages are not merged.

**The channel test send and the verification request carry a JSON body (WP-M14-55,
out of band in phase 14, requested by the office; done).** The office reported
`admin.channels.errors.FST_ERR_CTP_EMPTY_JSON_BODY` on the ntfy card: neither the
test message nor the one-time code reached the API, so the target stayed
_unverified_ and produced no outbox row. Removing the separate ntfy test topic
(`eb3f6d7`) also removed the request body, while the page still sent
`content-type: application/json` — Fastify 5 rejects an empty body with that
content type before the route runs, so the optional-body contract of §11.11 was
never reached. **WP-M14-55** sends `body: JSON.stringify({})` on both requests;
the routes, their schemas and the saved row as test target (WP-M14-51) stay.

**The escalation stage chain becomes configurable (WP-M14-58, out of band in
phase 14, requested by the office; drafted, not implemented).** The office needs
a configurable number of escalation stages: an intermediate step is added when a
dispatch needs one, an inapplicable step is removed, and every stage names its
predecessor — or none. Today `PUT /api/v1/escalation/stages` only renames,
reorders and deactivates the five fixed keys and ADR-0017 forbids any other
stage (`escalation_stages_key_check`, `z.enum(ESCALATION_STAGE_KEYS)`).
**WP-M14-58** is the spec extension (`specs/07-escalation.md` §7.11), ADR-0023
(supersedes decision 1 of ADR-0017) and the split of **WP-M14-59 … WP-M14-67**:
database (`0037_escalation_stage_chain`, the `predecessor` and `reached_by`
columns, the cascade key) → shared contracts and the chain validator → seed →
replace-all stage-set API → engine on the chain → available stages of the ticket
view → administration UI and texts → page tests → exit criterion. WP-M14-35 and
WP-M14-38 (configurable statuses and transitions) are the prerequisites for
stages that reach new workflow events; they stay in numeric order before this
chain.

**Every notification message links to its ticket (WP-M14-68, out of band in
phase 14, requested by the office; done).** §11.5 already demanded "the deep
link into the ticket", but every adapter linked `env.PWA_URL` — the root of the
PWA — so a recipient in Telegram or ntfy had to find the ticket again by hand.
**WP-M14-68** adds the `deepLink` option of `NotificationChannel.send` in
`apps/api/src/notifications/channels/index.ts` (the registry passes it to every
adapter, the PWA root stays the fallback) and `ticketDeepLink(pwaUrl, ticketNo)`
in `apps/api/src/notifications/outbox.ts`, which `drainOutbox` hands to the send
as `<pwa-url>/tickets/<ticket-number>` — the same link on a fallback row of the
escalation chain. The link carries the ticket number only, never a `status_token`,
a credential or contact data; the readiness link to `/oncall` (ADR-0021) stays
with WP-M14-28.

**ntfy as an optional Compose profile (WP-M14-69, out of band in phase 14,
requested by the office; done).** ADR-0024 decision 1 makes the self-hosted
ntfy server a Compose profile next to `backup`. **WP-M14-69** adds the service
`ntfy` to `docker-compose.yml` with `profiles: [ntfy]`, the image pinned by
`${NTFY_IMAGE:-binwiederhier/ntfy}`, the command `serve`, `restart:
unless-stopped`, the json-file logging of the other services, the `backend`
network and **no `ports:` entry** — without the profile nothing starts and the
external ntfy path keeps working. `ntfy/server.yml` (mounted read-only at
`/etc/ntfy/server.yml`) carries `auth-file` and `auth-default-access: deny-all`,
`behind-proxy: true` with `proxy-forwarded-header: CF-Connecting-IP`, the cache
file and `base-url: ${NTFY_BASE_URL}` substituted by ntfy from the container
environment; the named volume `ntfydata` holds `/var/lib/ntfy`. `.env.example`
gains `NTFY_IMAGE`, `NTFY_BASE_URL` and `NTFY_HOSTNAME` next to the empty
`NTFY_TOKEN`, which the setup script of WP-M14-70 fills. No secret is in a file
of the repository; `docker compose config` with and without `--profile ntfy` is
unverified in this container (no Docker daemon) and CI runs the smoke test.

**WP-M14-38 is split before any code (WP-M14-38, the follow-up of WP-M14-37).** The
statuses became rows in WP-M14-35 … WP-M14-37, but the steps between them stayed the
code map `TRANSITIONS` in `apps/api/src/tickets/workflow.ts` — a status an
administrator adds has no step into it and none out of it, and the CHECK
`tickets_status_check` of migration `0004` still limits `tickets.status` to the nine
keys. The announced package needed five source files, over the four of `PLAN.md` §17,
so it is split: **WP-M14-38a** writes the table (`0041_ticket_transitions.sql`: both
statuses as foreign keys to `ticket_statuses.key` with `ON DELETE cascade`, `event_key`
unique per `from_status`, the nullable `condition_json`, the 22 seeded steps of `PLAN.md`
§7 plus the nine status rows the keys need, `tickets_status_check` dropped, the Drizzle
mirror, the journal), **WP-M14-38b** adds the shared contract and
`readTicketTransitions`/`resolveTransition`, **WP-M14-38c** makes `transitionTicket()`
read the table (`409 invalid_transition` for an unknown or inactive step, the workflow
columns still keyed by `event_key`). ADR-0025 decides the shape; `specs/07-escalation.md`
gains §7.13. No product code in this commit.

**WP-M14-38a is implemented (out of band in phase 14, the first child of WP-M14-38).**
Migration `0041_ticket_transitions.sql` creates `ticket_transitions` — `id` (UUID v7),
`from_status` and `to_status` as foreign keys to `ticket_statuses.key` with `ON DELETE
cascade`, `event_key` with the unique index
`ticket_transitions_from_status_event_key_key` over `(from_status, event_key)`, an index
over `to_status`, the nullable `condition_json` (stored, evaluated only from WP-M14-41)
and `active` — and seeds it idempotently: the nine default statuses (the values of
`apps/api/src/db/seed/statuses.ts`) and the 22 steps of `PLAN.md` §7 (`ON CONFLICT …
DO NOTHING`). `tickets_status_check` of migration `0004` is dropped (ADR-0025 decision
5), the schema mirror `ticketTransitions` follows and the journal reaches `0041`.
`apps/api/src/db/__tests__/ticketTables.integration.spec.ts` no longer expects the
status CHECK — a `DONE`-style key stays on the ticket as history, the priority and
source checks stay enforced. WP-M14-38b and WP-M14-38c stay open in numeric order.

**WP-M14-38b is implemented (out of band in phase 14, the second child of WP-M14-38).**
`packages/shared/src/schemas/ticket.ts` gains the row contract of §7.13 —
`TicketTransition { id, fromStatus, toStatus, eventKey, condition, active }` behind
`ticketTransitionSchema`, both statuses bound to the key format of
`ticketStatusKeySchema` (they are foreign keys to `ticket_statuses.key`), the event
key bound to `ticketTransitionEventKeySchema` (`^[a-z][a-z0-9_]{0,39}$`, the form of
the events of `PLAN.md` §7) and `ticketTransitionNotFoundCode = 'transition_not_found'`.
`apps/api/src/tickets/transition-service.ts` reads the rows of `ticket_transitions` —
active and inactive — ordered by `from_status` and `event_key` through that schema
(`readTicketTransitions(database)`) and resolves a step purely
(`resolveTransition(transitions, fromStatus, eventKey)`): the row that performs the
step, or `undefined` when no **active** row does — an inactive row resolves like a
missing one and the caller decides the error. The rows are loaded once per call, so
`transitionTicket()` of WP-M14-38c resolves them there. No create, update or delete
function (WP-M14-39), no evaluation of `condition` (WP-M14-41), and `transitionTicket()`
still reads the code map `TRANSITIONS` until that child. The new
`apps/api/src/tickets/__tests__/transition-service.integration.spec.ts` (a test, outside
the file count) proves on a migrated throwaway database that the 22 seeded rows come back
in that order, that one `cancelled` row exists per status, that `NEW`/`review_started`
resolves to `IN_REVIEW`, that `NEW`/`closed` resolves nothing and that a row set to
`active = false` resolves nothing while the rows still count 22. WP-M14-38c stays open in
numeric order.

**WP-M14-38c is implemented (out of band in phase 14, the third child of WP-M14-38).**
`transitionTicket()` in `apps/api/src/tickets/workflow.ts` loads the rows once per call with
`readTicketTransitions(database)` and resolves the step of `(current status, event)` with
`resolveTransition(transitions, fromStatus, event)`; `undefined` throws the existing
`INVALID_TRANSITION` (409 `invalid_transition` with `from` and `event` in `params`), the UPDATE
inside the transaction still re-checks `status = <from>` (the atomic acceptance rule of `PLAN.md`
§12), the workflow columns (`reviewStartedAt`, `workOrderText`, `acceptedAt`,
`acknowledgedAt`, `closedAt`) stay keyed by `event_key` and the new status comes from the
`toStatus` of the row — the map lookup and its wildcard `TRANSITIONS['*']` are gone, because the
migration seeds one `cancelled` row per status. `TRANSITIONS` and `TRANSITION_EVENT_KEYS` stay
exported only as the view of the escalation layer, which WP-M14-40 and WP-M14-41 move onto the
table. The new `apps/api/src/tickets/__tests__/transition-table.integration.spec.ts` (a test,
outside the file count) proves on a migrated throwaway database that a `NEW` ticket reaches the
status the seeded row names (`IN_REVIEW` through `review_started`), that an event without a row
answers 409 `invalid_transition` and leaves the ticket untouched, that a row the test sets to
`active = false` blocks its step and that a row whose `to_status` was edited moves the ticket to
the status the row names. The existing workflow, pause, internal-action and E2E workflow specs stay
green on the seeded rows. WP-M14-39 and WP-M14-39b stay open in numeric order.
**WP-M14-39 is implemented (out of band in phase 14, the follow-up of WP-M14-38c):**
`apps/api/src/tickets/transition-service.ts` gains `createTicketTransition`,
`updateTicketTransition` and `deleteTicketTransition` next to the read of WP-M14-38b,
`apps/api/src/tickets/transition-routes.ts` answers `GET`/`POST`/`PATCH`/`DELETE`
`/api/v1/admin/transitions` behind `settings.read`/`settings.write` and `apps/api/src/index.ts`
registers them: a malformed body is `400 invalid_request` with the field paths (both status
keys bound to the key format of `ticketStatusKeySchema`, the event key to
`^[a-z][a-z0-9_]{0,39}$`), a status key that names no row of `ticket_statuses` is `400
invalid_status_key` (the foreign keys of migration `0041` are the database backstop), a
`POST`/`PATCH` that would duplicate the unique index `(from_status, event_key)` of that
migration answers `409 transition_duplicate` with the pair and an unknown `id` is `404
transition_not_found`; the `id` of an existing row is never edited, no row is guarded by
a step count (ADR-0025 keeps the trade-off visible). The new
`apps/api/src/tickets/__tests__/transition-management.integration.spec.ts` proves the four
routes, both format rejections, the create of a new step, the `invalid_status_key` of an
unknown key, the `transition_duplicate` on `POST` and `PATCH`, the edit of the `active`
switch and the delete of the added row. WP-M14-39b stays open in numeric order.
**WP-M14-39b is implemented** (the UI of the transition administration): `apps/web/src/admin/transition-page.tsx`
(`TransitionPage`, route `/admin/transitions` behind `RequireSession`) renders the `ticket_transitions`
table of WP-M14-38a — row identity, `from_status` → `to_status`, the `event_key` and the `active`
switch — behind `settings.read`; `settings.write` adds the per-row edit and delete buttons and the
create form of `TransitionForm`, which validates both status keys against `ticketStatusKeySchema`
and the event key against `ticketTransitionEventKeySchema` before the request of WP-M14-39 is sent.
A delete confirms in a dialog and names its code (`404 transition_not_found`), a duplicated
`(from_status, event_key)` pair answers `409 transition_duplicate` and a status key that names no
status `400 invalid_status_key`; ADR-0025 keeps an empty workflow visible in
`admin.transition.emptyNotice`. The settings menu links the page as `transitions`
(`auth.links.transitions` in de and en). `apps/web/src/admin/__tests__/transition-page.test.tsx`
proves the table, the guards, both forms, the confirmation dialog, the two rejects and the
empty-workflow notice. WP-M14-40, WP-M14-41, WP-M14-54 and WP-M14-70 … WP-M14-72 stay open in
numeric order.

**WP-M14-40 is implemented (the database layer of the `status_change` escalation action).** The
planned package mixed the database, the shared contract, the engine and the UI over the four-file
limit of `PLAN.md` §17 and named the taken migration number `0036` — that number belongs to
`0036_notification_verification.sql` — so it is split in this commit into **WP-M14-40** (the
database), **WP-M14-40b** (the contract and the engine) and **WP-M14-40c** (the administration
UI); the three documents exist here and run in numeric order. Migration
`0042_escalation_action_status_change.sql` drops `escalation_actions_type_check` of `0031` and
recreates it with the fourth type `status_change`; `apps/api/src/db/schema.ts` mirrors the CHECK
and the journal reaches `0042`. The target status lives in the `config` jsonb (`{ toStatus }`) —
a foreign key is impossible in jsonb, so the service validates it against `ticket_statuses` in
WP-M14-40b with the `400 invalid_status_key` rule of WP-M14-39 — and no new column and no existing
action row is touched. `specs/07-escalation.md` §7.5 gains the `status_change` row and §7.12
replaces the boundary that the escalation never changes a ticket state: only such an action moves
the status, and only through a step of the `ticket_transitions` table of WP-M14-38a (ADR-0025).
WP-M14-40b, WP-M14-40c, WP-M14-41, WP-M14-54 and WP-M14-70 … WP-M14-72 stay open in numeric order.

**WP-M14-40b is implemented (the shared contract of the `status_change` action and the engine
that performs it).** `ESCALATION_ACTION_TYPES` gains `status_change` and the discriminated union
in `packages/shared/src/schemas/escalation-config.ts` gains the variant `{ key, type: 'status_change',
toStatus, condition }` with `toStatus` bound to `ticketStatusKeySchema`. `apps/api/src/escalation/config.ts`
maps the action onto the `config` jsonb (`{ toStatus }`) in `actionConfig` and `writeEscalationConfig`
rejects a target that names no row of `ticket_statuses` with `400 invalid_status_key` and the field
path `rules.<i>.actions.<j>.toStatus` — the service rule of WP-M14-39, now on the escalation side,
because the jsonb of WP-M14-40 can carry no foreign key. `apps/api/src/escalation/actions.ts` performs
the step: a `status_change` action whose condition matches finds the **active** row of `ticket_transitions`
that leads from the current status of the ticket to the target (`readTicketTransitions`), runs it
through `transitionTicket()` (`actorKind: 'system'`, the payload carries the rule and the stage,
never a contact), appends one `escalation_note` event `{ rule, stage, from, to }` and counts the move
in the `statusChanged` counter of `EscalationActionResult`; without such a step the action changes
nothing. The shared unit test of the new variant, the fired-rule case of
`apps/api/src/escalation/__tests__/actions.integration.spec.ts` (status moved once, the step event
and the note written, a second scan a no-op) and the `400 invalid_status_key` of
`config-routes.integration.spec.ts` prove it. WP-M14-40c, WP-M14-41, WP-M14-54 and WP-M14-70 …
WP-M14-72 stay open in numeric order.

**WP-M14-40c is implemented** (the administration offers the `status_change` action): `apps/web/src/admin/escalation-page.tsx`
reads the statuses with the existing administration route `GET /api/v1/admin/statuses` (WP-M14-36,
`settings.read`) as a TanStack query and passes the **active** status keys into `RuleForm` and on into
`EscalationActionEditor`. `apps/web/src/admin/escalation-action-editor.tsx` renders the new type with its
label and a single-select target-status field (`admin.escalation.action.statusTarget`) over those keys;
`shapeOf` and `actionOf` carry `toStatus` and the client validates the key with `ticketStatusKeySchema`
before the request, so an existing status key never enters an invalid body and an action without a target
stays unsaved. The labels `admin.escalation.action.types.status_change` ("Status change") and `admin.escalation.action.statusTarget`
("Ziel-Status"/"Target status") are added to the `settings` namespace in `de` and `en`; `apps/web/src/admin/__tests__/escalation-actions-editor.test.tsx`
proves the option, the target select over the configured statuses (the inactive status is not offered), that the saved
body carries `toStatus` and that a `status_change` action without a target stays unsaved. No API, schema or migration
change. WP-M14-41, WP-M14-54 and WP-M14-70 … WP-M14-72 stay open in numeric order.

**WP-M14-41 is implemented** (the time of the day becomes a condition of an escalation rule): `escalationConditionLeafSchema`
in `packages/shared/src/schemas/escalation-config.ts` gains the leaf `time_of_day` with the operators `in`/`notIn`
and the interval value `HH:MM-HH:MM` (`TIME_OF_DAY_INTERVAL_PATTERN`, one interval or an array of them);
`evaluateEscalationCondition()` evaluates it against the wall clock of `Europe/Berlin` — the display timezone of
`PLAN.md` §Time, which resolves the WP's open question, never the server timezone or UTC — through
`wallClockMinutes()`, the DST-safe `minutesOfDay()` (`date-fns-tz`) and `timeOfDayIntervalMatches()` in
`packages/shared/src/escalation.ts`: the start is included, the end excluded (`06:00-22:00` and `22:00-06:00`
split day and night) and an interval may cross midnight (`22:00-00:00`); an interval that names no clock time
never matches. `EscalationFacts` gained the optional `timeOfDay` fact so the evaluation stays deterministic in
the unit tests and falls back to the current wall clock when the engine does not carry one. `specs/07-escalation.md`
§7.4 carries the new row and its semantics, the settings namespace gained the label
`admin.escalation.condition.fields.time_of_day` in `de` and `en` (the condition builder reads its field list
from the shared contract, so the new field stays localized) and `packages/shared/src/__tests__/escalation.test.ts`
proves the match inside and outside an interval, the midnight transition, the array of intervals, an impossible
interval and a malformed leaf. No route, database or migration change — a rule already stores its condition as
`condition_json`. **WP-M14-54 is implemented** (out of band in phase 14, requested
by the office): the own channels page `apps/web/src/settings/notifications-page.tsx`
renders one `Link` to `/admin/channels` under the header hint with the label
`notifications.administration.link` — text only, no permission check, no extra
fetch — and the ntfy fallback branch (no QR because the instance has no target)
names the destination as a second line with the hint
`notifications.administration.hint` and the same link. `de` and `en` `common.json`
gain the two keys (`Kanal-Administration (Administration → Channels)` /
`Channel administration (Administration → Channels)`), `specs/10-notifications.md`
§11.12 records that each page links to the other exactly once (the symmetric
counterpart of the `personalLink` of WP-M14-48) and `apps/web/src/settings/__tests__/notifications-page.test.tsx`
asserts both links with `href="/admin/channels"` and the translated label. The two
pages stay apart (the administration keeps the secrets, the test send and the
minimum channels behind `notification.write`) and `apps/web/src/admin/channels-page.tsx`
is untouched. WP-M14-70 … WP-M14-72 stay open in numeric order.
**WP-M14-70 is implemented** (the setup script of the ntfy access control list and
token): `scripts/ntfy-setup.sh` runs every ntfy command inside the container of the
profile over `docker compose --profile ntfy exec --no-tty ntfy ntfy …`, so it needs
no CLI on the host. It refuses without a Docker daemon, without `.env`, while the
ntfy container is not running (`ntfy config check`) and while
`ntfy config read auth-default-access` is not `deny-all` — the script never widens
a looser server. It creates the user `stoerdesk-api` with role `user` only when
`ntfy user list` does not know it, then sets `ntfy access stoerdesk-api
"stoerdesk-*" read-write` and `ntfy access everyone "stoerdesk-*" read-only`
(idempotent: a second run changes nothing) — the anonymous read entry is what lets
a phone subscribe through the QR code with no login (ADR-0024 point 6). Only while
the `NTFY_TOKEN` line of `.env` is empty it runs `ntfy token add stoerdesk-api`,
keeps the printed `tk_…` value in a variable, writes it into `.env` with a `sed` on
that single key and never prints it; a non-empty `NTFY_TOKEN` is kept and never
shown (the token is a secret of the same class as `POSTGRES_PASSWORD`).
`package.json` gained `npm run ntfy:setup` as `sh scripts/ntfy-setup.sh` (the
pattern of `update:host`). `sh -n` and shellcheck are clean (only the `CDPATH= cd`
idiom warning `scripts/update.sh` carries too); the manual check on a running
profile (403 anonymous publish to `stoerdesk-pruef`, 200 with the token, 403
anonymous read of `anderes`) is **unverified**: this development container has no
Docker daemon. WP-M14-71 … WP-M14-72 stay open in numeric order.
**WP-M14-72 is implemented** (the random ntfy topic per user and the backup of the
ntfy volume, ADR-0024 point 6 and consequences, phase 14 closed): `accounts.ts`
exports `newNtfyTopic()` (`stoerdesk-` plus 16 random hex bytes — 128 bits) and
`storeAccount` provisions an empty ntfy `externalId` with it, so the server owns
the subscription topic; `ntfyRecipients` in `receivers.ts` answers the stored
topics only — the `stoerdesk-<userId>` fallback is removed and a user without an
ntfy account gets no ntfy message (`userTopic` stays for the internal paths of
`outbox.ts`). The `backup` service mounts `ntfydata` read-only at `/data/ntfy` and
tars it into `stoerdesk-<stamp>-ntfy.tar.gz`; the archive carries no plaintext
token (ntfy hashes it). `receivers.unit.spec.ts` proves prefix, entropy,
deduplication and the missing topic; the outbox unit spec and the phase-14 exit
spec reconnect their user B over a stored random topic. The SQL count of existing
derived-topic accounts and `docker compose config` are unverified here (no
instance database, no Docker daemon). One defect stays visible: the subscription
route of `routes.ts` still answers the derived `stoerdesk-<userId>` topic, outside
the files of the WP — so **WP-M14-72b** (the subscription QR shows the stored topic)
is drafted as the follow-up of WP-M14-72 in this commit and stays open.
WP-M14-72b stays open in numeric order.
**WP-M14-72b is implemented** (the subscription QR shows the stored topic):
`GET /api/v1/notifications/accounts/ntfy` in `apps/api/src/notifications/routes.ts`
answers the stored `external_id` of the ntfy account of the session user — the
subscription address and the `ntfy://<host>/<topic>` deep link now point at the
topic `ntfyRecipients` publishes to, so a phone that scans the QR receives the
messages of that user. A user without an ntfy account is provisioned through
`storeAccount` with a fresh random topic from `newNtfyTopic()` (ADR-0024 point 6:
visiting the QR connects the user, the server creates the topic); a repeat visit
keeps the stored topic and writes nothing. An unconfigured ntfy server still
answers the empty subscription. No migration or rotation of existing topics,
the adapters, the outbox and `receivers.ts` are untouched, no new route,
permission key or session-guard change. The extended
`apps/api/src/notifications/__tests__/routes.unit.spec.ts` proves the stored
topic, the provisioning of a `stoerdesk-`-prefixed 128-bit random topic and the
stable topic over two visits. Phase 14 has no open follow-up left.

**Phase 14 is closed (WP-M14-73 … WP-M14-75).** All 82 packages of `work-packages/m14/` are
implemented and the two exit criteria of the phase are proven by their
integration tests — WP-M14-21 (`phase14-exit.integration.spec.ts`: the selection
of the user decides the channels of a ticket, the mandatory minimum channels of a
critical ticket are queued whatever the selection says, a failed channel warns
and the chain continues, and no secret of a channel or of an account leaves the
server) and WP-M14-67 (`stage-chain-exit.integration.spec.ts`: the configurable
stage chain replaces the fixed stages of ADR-0017). The four documents
WP-M14-23 … WP-M14-26 still carried `status: planned` although their packages
landed long ago (`604e9d8`, `8e7c9cf`, `4316b58`, `6f8a93b`); the field now reads
`done`, so the documents and this backlog agree. The decisions of the phase are
settled (ADR-0019 … ADR-0025), `PLAN.md` §19 carries no open decision of the
phase and no follow-up is open. The check run of the closing commit was red in
the job `Docker smoke test` — `docker compose` interpolates every service of the
file, also the ones of a profile that is not selected, so the strict
`${CLOUDFLARE_TUNNEL_TOKEN:?…}` of WP-M14-71 stopped the config of the core
stack of every deployment without a tunnel; **WP-M14-74** reads the token as
`${CLOUDFLARE_TUNNEL_TOKEN:-}` and the setup script names the missing key; the
next check run was still red in the same job — the long syntax of `depends_on`
needs the `condition` beside the `required`, and WP-M14-71 wrote only
`required: false` — **WP-M14-75** adds `condition: service_started` and the
file passes the schema of the Compose specification. The next phase starts with
its own split.

**The work order of the office (WP-M14-76, out of band in phase 14, requested by
the office).** The office reported the generic "Die Aktion konnte nicht
ausgeführt werden." when it reached the stage "Auftrag angelegt" of the ticket
view. The view sends the free text field of WP-M14-43 (`{ text }`), but the
office route still validated the body against the schema `{ type, number }` of
WP-M2-19c — the contract WP-M14-42 replaced with the free text. Every work order
of the office therefore answered `400 invalid_request`, and the ticket view
answered the generic text, because that error code has no translation in
`detail.errors`. **WP-M14-76** deletes the local schema and uses the shared
`workOrderRequestSchema` — the same contract as the external route
(`PATCH /api/v1/tickets/:ticketNo/work-order`) and as `transitionTicket()`,
which writes `payload.text` into `tickets.work_order_text`. The row of
`specs/08-objects-api.md` §9.3 names the new body. The generic text itself is
repaired by WP-M14-77, the offered stages by WP-M14-78.

**The failed action names its reason (WP-M14-77, out of band in phase 14,
requested by the office).** The generic "Die Aktion konnte nicht ausgeführt
werden." hid every reason: `actionErrorMessage()` of the ticket view looks the
error code of the API up in `detail.errors`, and that namespace only knew the
codes of the delete — `invalid_request`, `invalid_transition`,
`ticket_not_found`, `session_invalid` and `forbidden` fell back to the generic
text. **WP-M14-77** gives the five codes a text in `de` and `en`; the message of
`invalid_transition` names the status of the ticket (the label of
`status.values.<key>`, the raw key for a status the administration added), and
an unknown code keeps the generic notice. The office sees why the action
failed — a rejected input, a step that the current status does not allow, an
expired session or a missing permission.

**The offered stages come from the transition table (WP-M14-78, out of band in
phase 14, requested by the office).** The ticket view offered a stage whose step
the engine then rejected (`409 invalid_transition`), whenever the administration
had edited the rows of `ticket_transitions`: `readReachableStages()` derived the
allowed events from the code map `TRANSITIONS`, while `transitionTicket()` read
the table — the consequence ADR-0025 announced for WP-M14-40 and WP-M14-41.
**WP-M14-78** reads the table in both views of the escalation layer: a stage is
offered while one of its `reached_by` events is an **active** row whose
`from_status` is the current status, and the stage chain names the event keys of
the table. The code map has no reader left and is removed, so a single source of
truth remains. **WP-M14-86** closes the second half of the same report: the
acknowledge panel asked its result as free text whose placeholder listed the raw
values of the API (`fixed`, `partially_fixed`, …), so a typo answered
`400 invalid_request`. The panel offers the four values as a selection now, with
a label per value (`detail.acknowledgeResult.*`) and the confirm button disabled
until one is chosen.

**The escalation offers and assigns tickets (WP-M14-79 … WP-M14-85, out of band
in phase 14, requested by the office).** The office asked for two more actions
of an escalation rule: a ticket that waits too long for a technician shall be
**offered** to a pool of technicians, and a ticket shall be **assigned** to
technicians. Until now a rule could only notify, write a webhook, write a note
or change the status (`specs/07-escalation.md` §7.5) — the actions were side
effects, and `PLAN.md` §9 and §7.12 said so in one sentence. The office answered
the two questions of the design: the target is **a readiness pool or a user
group** (both are selectable), and the assignment reaches **all** technicians of
that target. **WP-M14-79** is the spec and the decision (ADR-0026): the two new
action types `offer` and `assign` carry a `target` (`{ kind, id }`), the
assignment is recorded in the new table `ticket_assignees`, the offer of a pool
target names the on-call person in `offered_to_user_id` and sets the offer
timeout, and the broadcast reaches the technicians on their own ntfy topic. The
children follow in numeric order: **WP-M14-80** (the database — migration `0043`
widens the CHECK of the action types, `0044` adds `ticket_assignees`),
**WP-M14-81** (the shared contracts), **WP-M14-82** (the engine — the dispatcher
performs the `offered` and the `assigned` step of the transition table),
**WP-M14-83** (the configuration service — a target that names no pool and no
group answers `400 invalid_target`), **WP-M14-84** (the administration — the two
types with their kind and target select) and **WP-M14-85** (the ticket view
names the assignees). The numbers WP-M14-77 and WP-M14-78 belong to the
announced follow-ups of WP-M14-76 and are not touched by this series.

**The readiness calendar names the state and the pool of every shift (WP-M14-87,
out of band in phase 14, requested by the office).** The office reported that the
readiness calendar knows only one label: the row of a shift in a day cell named
its technician or answered `oncall.readiness.unassigned` ("nicht besetzt"), while
the state and the pool of that shift stayed invisible in the cell's `title` and in
a screen-reader span — WP-M10-41 moved them out of the visible row, against the
rule WP-M10-33 set ("every row names the pool, the technician and … shows its
state") and against the promise of `docs/REPO-MAP.md`. **WP-M14-87** puts the
state label (`oncall.admin.state.*`) and the pool name into visible text beside
the technician, keeps the coloured dot, the colour of the day and the legend and
lets the day cell grow (`min-h-20`) so the labels of a row stay readable; the
`title` names the same three things. No
i18n key is added and the API stays untouched.

**The names of the readiness belong to a role (WP-M14-131, out of band in phase
14, requested by the office).** The office asked that the names of the
technicians in the readiness calendar are visible to the admins and to nobody
else — or to a role that the administration switches on. The calendar itself is
read with `oncall.read`, so every role that reads the plan of the readiness
also saw who has it. The names are now a right of their own: the permission key
`oncall.read_names` in the catalog of `packages/shared/src/permissions.ts`, held
by the `admin` role and by every custom role the administration grants it to
over the role API. **WP-M14-131** writes the key and the rule in
`specs/01-rbac.md` §3.3 and §3.4; **WP-M14-132** puts the gate into the web
app: a role without the key reads the same calendar, but the row of a shift
answers "besetzt" instead of the name and the browser asks for no member of the
pool at all.

**The roles page edits one role at a time (WP-M14-133, out of band in phase 14,
requested by the office).** The office reported that the permission checkboxes of
the role management do not belong to the selected role: a role can be selected,
the checkboxes can be changed and the page saves — but the grants of the role
before stay and are written to the role that is open now. The API was never wrong
— `PATCH /api/v1/roles/:key` replaces the `role_permissions` of that one role
(`specs/01-rbac.md` §3.8) — the editor of the web app kept the state of the role
before, because React reuses the same component instance when the prop `role`
changes. **WP-M14-133** keeps the key of the selected role in the page, derives the
role from the answer of the query and mounts the editor with the key of the role:
a new role mounts a new editor with its own state, so the checkboxes of a role
never leak into another one. Two cases of the page test prove it — the checkboxes
of the second role show its own grants, and the saved body carries the grants of
the role that is open now.

**The priority of the object deviates from the standard (WP-M14-134, out of band
in phase 14, requested by the office).** The office asked for the priority per
object and for the standard values in the administration: „wir machen einen
parallelen tabelle in der nur die abweichungen vom standard mit der
objektnummer verknüpft wird". Today the priority is only a field of the request
and the standard priority is hard-coded as `normal` — the QR report of a clinic
starts `normal` like every other report.

**ADR-0029** decides: the standard is the setting `ticket.default_priority`
(default `normal`), the deviations live in the parallel table
`object_priority_overrides` (migration `0050`) and hold only what differs from
the standard — a value that equals the standard removes the row, and changing
the standard deletes the rows that no longer deviate. The effective priority of
an object is its deviation, else the standard; the object summary carries the
effective priority and the stored deviation. A new ticket takes the deviation:
the internal form preselects it, the QR report has no other choice, and the
explicit choice of the internal user still wins. The decision splits into
WP-M14-134a … WP-M14-134i.

**The admin sees which message arrived at which user (WP-M14-141, out of band
in phase 14, requested by the office).** The office asked for two things: „die
notifikation soll nur auf meine eigenen nachrichten reagieren" and „unter
/notifications können wir aber einen filter einbauen mit dem ein Admin sehen
kann welche nachrichten bei welchen benutzern angekommen sind — mit einer
eigenen berechtigungs ebene die einer rolle zugewiesen werden kann".

The inbox of a user stays personal: the page `/notifications` and the bell of
the shell show and count only the own messages. The second view is a right of
its own: the permission key `notification.read_all` in the catalog of
`packages/shared/src/permissions.ts` — it belongs to no default role, the
administration assigns it to a role over the role API
(`specs/01-rbac.md` §3.8), `admin` holds it through the catalog. The gate is in
the API (`specs/10-notifications.md` §11.16): without the key the answer of
`GET /api/v1/notifications/messages` holds the own messages, the addressee of a
row is `null` and a request for the messages of another user answers
`403 forbidden`. With the key the route reads the filters of the addressee, the
channel, the event, the state of the delivery and the unread messages, and the
answer names the addressee of every row. The decision splits into
WP-M14-141a (the key and the contracts), WP-M14-141b (the API) and
WP-M14-141c (the page).

**The internal comment never leaves the office (WP-M14-149, out of band in
phase 14, requested by the office).** The office asked for a second comment in
the comment function: „wir müssen in der kommentarfunktion einen zusätzlichen
internen kommentar einfügen! dieser darf niemals gedruckt oder per E-Mail an
den Kunden gehen … es soll einen eigenen berechtigungs key dafür geben sodass
man ihn an mitarbeiter vergeben kann … die kommentare sollen in einer
besonderen hintergrundfarbe ein textfeld erhalten in einem dunklen rot diese
farbe soll man aber unter darstellung konfigurieren können".

ADR-0034 decides the shape: the internal comment is its own event type of the
trail (`internal_comment`, no migration — the type column carries no check
constraint), the key `ticket.comment.internal` belongs to no default role and the
administration grants it to a role or to a colleague, the guarantee „never
printed, never sent" is a rule of the prepared send view and not a rule the
office has to remember, and the colour is a hex value of the instance under
„Darstellung“ (the default is a dark red). The decision splits into
WP-M14-149a (the key), WP-M14-149b (the API), WP-M14-149c (the send view),
WP-M14-149d (the settings), WP-M14-149e (the page of the Darstellung),
WP-M14-149f (the offline queue) and WP-M14-149g (the ticket view). Every child
is implemented, the chain of the internal comment is closed.

**The way of the escalation (WP-M17-00, phase 17, out of band at the request of
the office).** The office read the escalation administration and asked: „das ziel
ist eine person, der übertragungsweg eine andere geschichte! jeder kann selbst
bestimmen unter /settings/notifications über welchen weg eine benachrichtigung
bei welcher art von nachricht bei ihm verwendet werden soll.“ The target select
of a `notify` action carried the empty entry „Kanäle der Installation“ next to
the people, and the dispatcher delivered a targeted escalation over ntfy only —
and only to a recipient who had ticked ntfy for `ticket.escalated` in their own
settings: a technician with Telegram received nothing and a technician who never
touched the selection received nothing — silently. ADR-0037 decides the model:
the target answers the _who_, the selection of the recipient answers the _how_; a
recipient without a selection keeps their own ntfy topic, and the channels of
the installation belong to the `notify` action without a target — the
broadcast. `specs/07-escalation.md` §7.5 and `specs/10-notifications.md` §11.4
carry the rule, `PLAN.md` §9 and §12 the summary. The phase is split into
WP-M17-01 (the API — the recipients of an escalation), WP-M17-02 (the
administration separates the target from the way) and WP-M17-03 (the own page
names the rule). Every file exists in the commit of the split.

## Open follow-ups

The table is the machine-readable backlog of record (rule: `AGENTS.md`
_Open follow-ups (mandatory closure)_). The status prose above is history only.
Update a row in the commit that adds, starts or finishes the item. Open items of the
running phase are implemented in numeric order before the next phase starts.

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
| WP-M1-10g  | versioned run names for the publish chain                                   | superseded by WP-M1-10h | yes     |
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
| WP-M27-02 | the contracts of the sticker template and the route `GET|PUT /api/v1/settings/sticker-template` | done | yes |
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
| WP-M29-04 | the overview pages of the administration — Benutzer & Rechte, Meldungsablauf, Bereitschaft, Kanäle & Versand | superseded by WP-M29-10 | yes |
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
| WP-M42-01 | the switch of the customer portal — ADR-0062, the two settings, the readiness of the mailbox and the page `/admin/customers` | superseded by WP-M43-01 | yes |
| WP-M43-01 | the decision and the specification of the switch — ADR-0062 and the chapters §19.13/§19.14 | done | yes |
| WP-M43-02 | the settings of the portal and the readiness of the mailbox — `GET|PUT /api/v1/settings/customers` | done | yes |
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
| WP-M45-00 | the waiting clock as a condition — the decision ADR-0064, the slice `specs/07-escalation.md` §7.2–§7.7/§7.11, the plan §9/§16/§19 and the split into WP-M45-01 … WP-M45-04 (files exist in this commit) | done | yes |
| WP-M45-01 | the shared contract knows the timer leaf — schema, evaluator, `sinceEvent`, `escalationTimerThreshold`, rule fields optional for one package | done | yes |
| WP-M45-02 | the migration converts the rules and the seed — `0069_escalation_rule_timer.sql`, columns fall, `DEFAULT_WORKFLOW_ESCALATION_RULES` as timer conditions, db tests | done (after WP-M45-03) | yes |
| WP-M45-03 | the engine and the configuration service read the timer — `sinceEvent`, due-ness from the timers, zero delay without a timer, normalization of old rows, exit criterion green | done (before WP-M45-02) | yes |
| WP-M45-04 | the administration puts the timer in the condition — rule form without the „Zeitliche Abfolge“ frame, condition builder offers the timer leaf, rewritten help texts with the effect after the expiry, de/en + tests | done | yes |
| WP-M45-05 | the rule without a timer announces a state of the ticket — the reached gate of a stage belongs to the rule that waits for the milestone; a rule without a timer fires as soon as its condition holds, also after the milestone was reached (ADR-0075) | done | yes |
| WP-M46-01 | the escalation administration saves a draft — draft + save bar, validation before the send, sequential stage/rule save, condition field change resets operator/value, unique action keys, advisory lock of the two writers, de/en + tests | planned | yes |
| WP-M46-02 | the channel settings save what was typed — draft and one save per section for the alarm and the channel policy, the SMTP switch „Verschlüsselt“ is a checkbox, de/en + tests | planned | yes |
| WP-M46-03 | an open ticket is a ticket without a final status — `openStatusCondition`/`readFinalStatusKeys` from `is_terminal`, list, QR landing, duplicate hint, report and portal + db tests | planned | yes |
| WP-M46-04 | every reader of „open“ follows the final flag — dashboard, statistics, escalation job, pauses, detail `statusFinal`, „Rückmeldung erfolgt am“ on the public views, the shared hard-coded list leaves | planned | yes |
| WP-M46-05 | the German interface speaks German — about 40 English values of the `de` locale translated, `i18n:check` flags English or identical `de` values with an allowlist | planned | yes |
| WP-M46-06 | the public entry asks once and never ends blind — one duplicate decision after the QR scan, an invalid token without a dead-end button, the switched-off portal shows its notice alone | planned | yes |
| WP-M46-07 | the escalation configuration exports and imports as JSON — buttons on `/admin/escalation`, the import merges and never replaces, a preview, missing references block it | done | yes |
| WP-M46-08 | the normalised plan keeps its free days — `mergeOncallBlocks` merges consecutive weekdays only, a free weekday separates two blocks + property test | planned | yes |
| WP-M46-09 | the generation creates the slots of its range only — fixed cadence of the continuous plan, block slots by their start, overlap skip, range check, inactive pool refused | planned | yes |
| WP-M46-10 | a staffed shift always names its technician — publish needs a technician, unassign is `UNFILLED`, a declined shift is not republished to the decliner, the coupling ignores staffed shifts without technician, release only to a holder | planned | yes |
| WP-M46-11 | the planning asks before it deletes and keeps what was published — delete dialog, reassignment stays published, publish all drafts, week snaps to its start, stale messages reset | planned | yes |
| WP-M46-12 | the planning shows the pattern and the double booking — the shift list answers the pattern, overlap warning across pools, past-shift hint, German calendar hint | planned | yes |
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
| WP-M60-01 | every notification channel ends a request that never answers — Telegram, Matrix, Signal, WhatsApp, Microsoft 365, SMTP, BMAcloud | done | yes |
| WP-M60-02 | the real visitor address behind a reverse proxy — `WEB_TRUSTED_PROXIES`, `WEB_REAL_IP_HEADER` | done | yes |
| WP-M60-03 | `env:create` generates the key of the captcha | done | yes |
| WP-M60-04 | the help of the office pages stands behind the info symbol | done | yes |
| WP-M60-04b | the help of the ticket and object pages stands behind the info symbol | done | yes |
| WP-M60-04c | the help of the public pages stands behind the info symbol, guarded everywhere | done | yes |
| WP-M60-05 | the confirmation time of a channel account keeps its zone — migration `0094`, timestamp zone guard | done | yes |
| WP-M60-06 | a new outbox row is drained right away — trigger `outbox_notify_pending`, wake over LISTEN | done | yes |
| WP-M60-07 | the scheduled jobs share one pg-boss instance and one pool | done | yes |
| WP-M60-08 | the log capture writes in batches | done | yes |
| WP-M60-09 | the protocol reads the target of a write once | done | yes |

**Phase 41 has started (WP-M41-01, WP-M41-02, out of band).** The office
configured the SMTP connection of Office 365 in the administration and the test
message answered „Testnachricht fehlgeschlagen: The channel is not completely
configured“. The registry of the channels knew the environment alone, and the
environment of the installation carries no SMTP key — so the mailbox of the
administration was no channel of the instance, although §11.2 says that the row
of the administration wins over the environment. **WP-M41-01** makes the saved
configuration the configuration of the channel: the reader of the effective
configuration of the e-mail channel, the environment with those values for the
adapters, the test send that uses them and the outbox that announces a ticket
over the mailbox. **WP-M41-02** names the mailbox in the lists of the channels
and translates the German text of the reason `channel_not_configured`. Both are
implemented — the phase is closed.

**Phase 42 is closed (WP-M42-01, out of band).** The office saw the failing
deliveries only as a badge on the settings page and wanted the warning in the
mailbox of the administration: every delivery that ends `FAILED` writes a task
for the users with `notification.read_all`, in the mailbox only and also when a
later channel of the chain still carries the message. The badge and its query
left the settings page.

**Phase 40 is closed (WP-M40-01, out of band).** A double tap on a phone screen
zoomed the page into the touched place: the report form and the ticket list
jumped away from the finger that touched them. The page is not allowed to switch
the zoom off (§14.2, WCAG 1.4.4) — pinch zoom has to stay available for a reader
who needs a bigger type. **WP-M40-01** forbids only the double-tap zoom with
`touch-action: manipulation` on `html` and `body` in `styles.css`; the viewport
keeps its pinch zoom.

**Phase 39 is closed (WP-M39-01, out of band).** The update menu of the
administration said „Die Versionen lassen sich nicht vergleichen.“ and offered no
update at all: the panel showed the message instead of the button and the API
refused the start with `409 update_no_update_available`. The comparison is refused
by GitHub whenever the installed version is not part of the upstream history (a
tag of the `VERSION` file that was never pushed upstream). **The unknown state is
not a proof that nothing is newer** — the start now runs whenever the comparison
is unknown (`commitsBehind: null`, an unknown installed version included), and
only the proven up-to-date state (`commitsBehind: 0`) refuses it. The panel
offers the button in the unknown state, names the consequence above it and uses
its own text in the confirm step (`specs/18-self-update.md` §18.2, §18.4).

**Phase 33 is closed (WP-M33-01).** The mailbox at `/admin/email` had offered
six empty template fields — an instance had to write every text itself and had
no readable default. The mailbox now carries a **standard text** per kind of
message (ticket, readiness, test, registration, new password, report to the
reporter) and a **reset-to-standard button** above every template field, filled
in the language of the interface (`admin.email.standard.*`, `admin.email.standardReset`).
The texts are plain texts with the placeholders of §11.5a and name only the
machine values the message of that kind actually carries (§11.5, §19.8). An
empty field still falls back to the built-in text — the fallback and the send
path stay untouched (ADR-0046).

**Phase 32 is closed (WP-M32-01 … WP-M32-05).** The assignment of the office
knows no third pool any more. The pool of the office — the setting
`escalation.assignee_pool` with its own ordered list of technicians and its tab
_Pool der Office_ in the administration — is gone: the assignment names a
**target of the installation** (ADR-0057) — a readiness pool, a user group or
one technician — and the members of that target are the chain of the refusal.
The ticket carries the target of its assignment (`assignment_target_kind` and
`assignment_target_id`), the route of the assignment takes it, the action
`assign` of the escalation names it as well, and the interface offers the
pools, the groups and the technicians of the installation. The stored rules
that assigned from the pool of the office lose that action — the office sets a
target in the administration.

`WP-M1-23` … `WP-M1-27` close the last phase 1 record gaps: seven commits landed in
phase 1 without a work package and without a WP id in the commit subject —
`3e1c0f8` (centred login card, version display), `71fd066` (RBAC and administrator
bootstrap on API start), `f0e0fcc`, `1d56aad` and `d994911` (Postgres service in the
`check` job, the dead Playwright job, the publish queue), `4da1c7b`/`ad0b45b`
(configurable login rate limit) and `7e64dd1` (the end-of-session commit rule). The five
records say what each commit did and what of it is no longer true — the global
`publish-queue` and "every run moves `latest`" of `d994911` were repaired by WP-M1-18 and
WP-M1-21, and the `VITE_APP_VERSION` build argument of `3e1c0f8` was replaced by the
tracked `VERSION` file of WP-M1-16. `WP-M1-26` additionally closes the gap those commits
left: `LOGIN_RATE_LIMIT_MAX` and `LOGIN_RATE_LIMIT_WINDOW` were missing from
`.env.example` (`PLAN.md` §15 requires it to be complete). `82a9fc7` (the seed defect
WP-M1-14 repaired) and the version-file commits `c51f060` and `0ca83e4` carry no WP of
their own and are recorded in the handoff of WP-M1-14 and WP-M1-16. The commits before
the work-package rule existed (`fe417df`, `22a8bf6`, `0179bf8`, `3b1872a`, `42d4d35`,
`80124d8` and the deployment fixes of 2026-10-28/29) stay unrecorded history: their scope
is `WP-M1-01`, `WP-M1-02` and `WP-M0-01`/`WP-M0-02`.
`WP-M1-10f` is implemented — the `run-name` labels, the `Resolve version tag` run
rename and the named jobs, steps and image summaries of both workflows are in place.
`WP-M1-10g` is superseded: it assumed a run can rename itself through the REST API. It
cannot — GitHub offers no such endpoint (the call answers `404`), and its `check` run never
saw the tag either, because `git push --follow-tags` pushes tag and commit in one go.
`WP-M1-10h` hangs the quality gates on the version tag push instead, so `run-name` renders
`v0.0.NN` from the first second and the publish run inherits that title as `publish v0.0.NN`.
`WP-M1-10i` adds the second half of that label: a `workflow_run` payload can only carry the
title of the calling run, so the green `check` run now ends with `Dispatch publish run`, which
starts `build.yml` through the `workflow_dispatch` REST endpoint with the version and the
commit subject as inputs — the publish run is titled `publish v0.0.NN · <commit subject>`.
Every publish run moves `latest`, whether it was dispatched by a green `check` run or
started manually.
`WP-M1-09c` is implemented — `useMe`/`usePermission` in `apps/web/src/auth`,
`UsersPage` at `/admin/users` and the `settings` namespace fixtures.
`WP-M1-09d` is implemented — `RolesPage` at `/admin/roles` on top of the role API, the
`settings:admin.roles.*` fixtures and the `204` handling of `apiFetch`.
`WP-M1-09e` is implemented — `LoginForm` and `LogoutButton` in `apps/web/src/auth/login-form.tsx`,
`RequireSession` in `apps/web/src/auth/require-session.tsx` guarding the two `/admin/*` routes,
the session state in the shell, and the `common:auth.*` fixtures (de and en complete). The
document `09e-login-form-guard.md` had been created while WP-M1-09d was finished — an announced
follow-up without a WP file is a defect.
`WP-M1-10d` is implemented — `docs/DECISIONS.md` (format note, template, index) and
ADR-0002 are English, the ADR slugs and ADR-0001 were already English from the
work-in-progress commit `b573fb5`, and the deviation note of `docs/REPO-MAP.md` now names
only the map itself as German.
`WP-M1-11` is implemented — the legacy plan was rewritten into the small-model format and
`docs/REPO-MAP.md` is English throughout: tree down to level 3 with the phase 1 folders and
the still-empty planned folders marked, one module row per existing module (including
`apps/api/src/index.ts`, `packages/shared/src/schemas/user.ts`, `packages/shared/src/i18n/t.ts`
and `apps/web/src/routes/index.tsx`, which the old table missed), the conventions short form
and the implementation status; 168 lines.
`WP-M1-12` needs `WP-M1-09e`, otherwise the phase 1 exit criterion
"login as admin works" cannot be tested.
`WP-M1-12` is done — its smoke E2E runs in a real browser against a real database.
`WP-M1-13` is done — the app has a layout shell (`apps/web/src/components/Shell.tsx`)
with a sticky header, a left navigation for the admin routes and a centred main area;
it reuses the existing `common` keys, so no locale file changed.
`WP-M1-14` is done — it repairs the base seed, which commit 82a9fc7 had broken: the
insert uses `onConflictDoNothing` again and the status is decided by looking the user
up before the insert, so an existing administrator keeps its `password_hash`, `locale`
and `active` and the second run reports `existing`. The red `check` runs
v0.0.58 … v0.0.61 were caused by that commit; v0.0.62 is green.
The phase 1 backlog is closed: every item in the table is `done`.
`WP-M1-15` is done — it repairs a regression of `WP-M1-13`: the layout-shell rewrite had
dropped the version line that commit 3e1c0f8 added. The shell header now renders
`AppVersion` on the login screen and on every guarded page. The value is the application
version produced by the development workflow, not a frontend version.
`WP-M1-16` is done — the pre-commit hook writes the next version into the tracked
`VERSION` file and the post-commit hook tags exactly that value. Image builds read
`VERSION`, so deployment panels need no `.env` entry; the former `env:version` script and
the git-tag refresh are gone.
`WP-M1-17` is done — the shell drops the permanent sidebar for a full-width, phone-first
layout: a 44 × 44 px gear next to the version opens a dropdown with the signed-in account,
the user, role and sticker pages, and logout; the menu closes on route change, Escape and a
click outside, and the admin tables scroll horizontally on phone widths.
`WP-M2-00` is done — on top of the reviewed `specs/02-data-model.md` (the `object_no`
decision is §4.3.1: user input, unique over `lower(object_no)`, `_` allowed) it added the
four core object tables, migration `0002_core_object_tables`, the localized
`STANDARD_TEXTS` in `packages/shared/src/seed/` and the idempotent `seed-demo.ts`.
`WP-M2-01` is done — the object list CRUD API in `apps/api/src/objects/service.ts`
answers `GET`, `GET /:objectNo`, `POST`, `PATCH /:objectNo` and `DELETE /:objectNo` under
`/api/v1/objects`, guarded by `object.read`/`object.write`/`object.delete`; the list
supports search and the `active`/`city`/`systemType` filters, PATCH syncs systems by id,
and DELETE is a soft delete (`active = false`). `WP-M2-02` is done — `qr.ts` generates
22-character `base64url` tokens on create, `POST /:objectNo/regenerate-qr` (guarded by
`object.regenerate_qr`) moves the old token to `old_qr_tokens` with `expires_at = now +
30 days` (`blockOldToken: true` blocks it now), and public `GET /api/v1/public/qr/:token`
resolves current and retired active tokens for the web route `/m/:token`. The split child
`WP-M2-02b` is done too — it was split off because the parent had to stay inside the
four-source-file budget: `seed-demo.ts` now generates a `qr_token` for every inserted demo
object and backfills a `NULL` token without ever touching an existing one, and
`apps/api/src/jobs/qr-cleanup.ts` deletes expired `old_qr_tokens` rows through the pg-boss
queue `qr-token-cleanup` on the cron `0 3 * * *`, started only from the direct API start
and stopped by an `onClose` hook.
`WP-M2-04` is rewritten into the small-model format and split, because the legacy plan
mixed schema, service, route, rate limit and tests in one package (`PLAN.md` §17: max.
3–4 source files): **WP-M2-04** adds the four ticket tables behind migration
`0004_ticket_tables`, the `next_ticket_no()` counter (`ST-<year>-<counter>`) and the
append-only trigger of `ticket_events` — **implemented**, and its trigger learned one
exception from the integration test: a `BEFORE DELETE` trigger also fires for the
`ON DELETE CASCADE` of the ticket, so only a direct `DELETE` raises
`ticket_event_append_only` (`specs/02-data-model.md` §4.9);
**WP-M2-04b** (`04b-public-report-api.md`) adds
the public `POST /api/v1/public/tickets` with the `client_uuid` idempotency —
**implemented** — and **WP-M2-04c** (`04c-report-photo-upload.md`) adds the photo files
and the `ticket_photos` rows — **implemented** as the magic-byte check, the
`UPLOAD_MAX_BYTES` cap over the decoded size and the codes
`photo_limit_exceeded`/`photo_too_large`/`photo_type_unsupported`; the spec rule of §4.10
was clarified in the same commit: the file name is the UUID v4 of the upload, not the row id. The
rate limit per IP and per QR token of the legacy plan moves to the **existing WP-M2-07**
(spam protection), which also defines "suspicious" and writes `suspected_spam`
(`specs/06-report-form.md` §7.6). The spec slices it needed were placeholders and are
filled and reviewed first: `specs/06-report-form.md` (chapter 7) and
`specs/02-data-model.md` §4.8–§4.11.
`WP-M2-05` is rewritten into the small-model format and split as well: the legacy plan put
the route, six components, the client compression, the confirmation page and two Playwright
tests into one package, which is far over the four-source-file and 300-line limits.
**WP-M2-05** (`05-report-form-ui.md`) is implemented as the public form itself —
`ReportFormPage` at the
unguarded route `/m/:token` with the prefilled object header, the system select, the fault
chips over `STANDARD_TEXT_KEYS`, the free text, the contact fields, the 112 notice and the
confirmation with the ticket number and the `/s/<statusToken>` link. Its child
**WP-M2-05b** (`05b-report-photo-upload-ui.md`) is implemented as the canvas compression to
1600 px/JPEG 0.8 (`image-compress.ts`) and the six-photo uploader of §7.4
(`photo-upload.tsx`, data URLs in the submit body, the three photo error codes and the
`photoCount` on the confirmation). **WP-M2-05c** (`05c-report-form-e2e.md`) is implemented
as the report form smoke E2E: it signs in as the administrator, creates the object through
`POST /api/v1/objects`, drives `/m/<token>` on a 375×667 viewport in `de` and `en`, attaches
a real JPEG in one run (canvas compression and server magic-byte check) and asserts the
ticket number, the `/s/<status_token>` link and the photo count. **WP-M2-06** is rewritten
into the small-model format and split as well: the legacy plan mixed the public status API,
the page and its tests into one package. **WP-M2-06** (`06-status-page.md`) is implemented as
the status API — `GET /api/v1/public/tickets/:token/status` answering the ticket number, the
current
status, the deadline and only the whitelisted event types (`created`, `work_order_set`,
`accepted`, `acknowledged`, `closed`) as `{ type, at }`, never an event payload, an actor or
an internal comment. Its child **WP-M2-06b** (`06b-status-page-ui.md`) is implemented as the public `StatusPage`
at `/s/:token` — ticket number, status badge with a text label, deadline and the timeline in
`de` and `en`. The duplicate hint stays with WP-M2-08, the offline outbox with WP-M2-09.
**WP-M2-07** is rewritten into the small-model format and split before implementation: the
legacy package bundled the throttle, the honeypot, the Altcha verification, the create-path
decision and the form into one run, far over the source-file and line limits. **WP-M2-07**
(`07-spam-protection.md`) is implemented as the report throttle: migration
`0005_report_throttle` adds the append-only `report_throttle` table and
`apps/api/src/tickets/spam.ts` provides `recordReportAttempt`, `recentReportCount` (the higher
of the per-IP and the per-token count inside the window) and `isReportSuspicious` (> 3 reports
per 10 minutes per IP **or** QR token) — detection only, no route reads it yet. Its children,
all created in this same rewrite commit, are **WP-M2-07b**
(`07b-altcha-captcha-api.md`) — implemented as the `altcha-lib` challenge/verify primitives and
the `altchaVerificationSchema` — **WP-M2-07c** (`07c-spam-decision-report-path.md`) —
implemented as the honeypot, throttle and Altcha decision on the create path, storing a
suspicious or honeypot report with `tickets.suspected_spam` and answering
`400 captcha_required` for a suspicious report without a valid proof of work — and
**WP-M2-07d** (`07d-spam-form-ui.md`) — implemented as the hidden `website` honeypot of the
public form and the Altcha widget that appears only after a `400 captcha_required`: the
challenge is fetched from `POST /api/v1/public/altcha/challenge`, the solved proof of work
travels back in the `verification` field of the next attempt, and the widget itself is loaded
on demand — a reporter of a normal report never sees a captcha.
`WP-M2-08` is done — it is the duplicate hint of `specs/06-report-form.md` §7.8 and it
was implemented in **one** package, without a split into `08a`/`08b`: the open tickets of
the object come from `GET /api/v1/public/tickets/open` (the current QR token of an active
object, closed, cancelled and suspected spam tickets stay hidden), and
`POST /api/v1/public/tickets/:ticketNo/comments` appends the text of the reporter to an
open ticket of that object as one append-only `comment` event — the QR token of the object
is the capability, so the `status_token` of a foreign ticket is never handed out. The
public form shows the hint with one "Ergänzen" button per open ticket and one "Trotzdem
neu melden" button, and every new report of an object with an open ticket carries the
`parentTicketId` of the oldest open ticket in `tickets.parent_ticket_id`.
`WP-M1-18` is done — it repairs the publish chain of the GitHub Actions. All publish runs
shared the concurrency group `publish-queue`; GitHub keeps only one pending run per group and
cancels the previous pending one, so a queued publish run disappeared without publishing its
version (`v0.0.87` and `v0.0.97` have no images in GHCR). Every version now has its own
group `publish-<version>`. The build writes only the version tags of its commit; a new
promotion step reads the registry, takes the highest version tag that exists there and points
`latest` at it with `docker buildx imagetools create`, so `latest` no longer depends on which
build finished last — it pointed to `v0.0.98` while `v0.0.99` was already published. The
check run writes version, commit and subject into its job summary, because the title of a tag
push is the bare version.
`WP-M1-19` is done — GitHub creates no tag push event when more than three tags are pushed
at once, so the session of 2026-11-02 pushed seven tags in one `git push --follow-tags` and
the versions `v0.0.93`, `v0.0.94` and `v0.0.95` never got a check run at all. The new
`npm run release:push` pushes the branch and every missing tag one tag per push, so every
commit gets its own run; the hint of the post-commit hook points to it.
`WP-M1-20` is done — `AGENTS.md`, `PLAN.md` §18.3 and `CONTRIBUTING.md` name
`npm run release:push` instead of `git push --follow-tags` and carry the rule "one tag per
push" with the GitHub limitation behind it.
`WP-M1-22` is done — the check run of the release `v0.1.0` was red: the fallback of the app version read the nearest tag with `git describe --tags --abbrev=0`, and the moving pointer tag `latest` won over the version tag. The fallback now describes the version tags only (`--match 'v[0-9]*'`), so a pointer tag can neither become the version in the shell nor break the gate.
`WP-M1-21` is done — the promotion of `latest` moves into a job of its own, and the
promotions of one image are serialised by the concurrency group `latest-<image>`. Two
promotions of the same image therefore never interleave: without the group the older run
could read the registry before the newer version tag existed and write `latest` after the
newer run had already written it.
`WP-M1-20` is done — `AGENTS.md`, `PLAN.md` §18.3 and `CONTRIBUTING.md` name
`npm run release:push` instead of `git push --follow-tags` and carry the rule "one tag per
push" with the GitHub limitation behind it.

**ADR-0005** and **WP-M2-45** close the credential gap of the BMAcloud sync: the page at
`/admin/bma-sync` administered the schedule and the trigger but the bearer key could only come
from `BMA_API_KEY`, so a deployment that cannot edit `.env` saw `bma_not_configured` with no
way out. ADR-0003 stays in force for the read-only client and the permission guards; only its
credential rule is superseded. The key may now live in the `settings` row `bma.api.key` and
wins over the environment; `GET /admin/bma-sync/credentials` answers `{ configured, source }`
with `source` in `db`/`env`/`none`, `PUT` stores a trimmed 1–512 character key and `DELETE`
removes the row — the stored value is never answered, never logged and never written into a run
row. `readBmaApiKey(database, env)` is the single resolution point — of the manual trigger
(WP-M2-45) and, since **WP-M2-46**, of the pg-boss worker as well: one startup read decides
whether the queue is scheduled at all, and every run resolves the key again, so storing or
deleting it on the admin page needs no API restart. **WP-M2-47** added the write-only field on the page.
Both child WP files were created in the same commit as this parent.

**Phase 3 is complete.** Its work was implemented early under phase 2 — **WP-M2-09**
(Dexie outbox), **WP-M2-09a** (service worker and replay) and **WP-M2-09b** (offline E2E in
`de` and `en`). The closure filled `specs/09-offline.md`, which had been a placeholder, and
checked the shipped code against the exit criterion "offline report creates exactly one
ticket after reconnect". It found one defect: the Workbox background-sync route compared
`/v1/public/tickets` while the app requests `/api/v1/public/tickets`, so the queue never
matched. **WP-M3-01** fixes the predicate (`apps/web/src/lib/sw-routes.ts`), covers it with
a unit test and keeps the outbox, the online path and the API unchanged. The offline E2E
passes against a real throwaway database and a real Chromium.

**The host update in the field (WP-M3-02).** Every rebuild moves the fixed `:latest` tags
of `docker-compose.yml` to the new images, so the previous image of each built service
turns tagless. `scripts/update.sh` removed them only through `docker image prune -f` with
the `com.docker.compose.project` **image** label — a label a build from a remote build
context, the `docker-compose` v1 fallback and an aborted build never write, so every such
update left a `<none>` image on the host. The script now snapshots the image ids it owns
before the rebuild and removes by id whatever no container of the project and no current
tag needs, never prunes unscoped, rebuilds with `--remove-orphans` and clears an existing
backlog with `--cleanup` and `--gc`. **WP-M3-02b** closed the same gap in the update agent:
it snapshots the image ids of the three owned names before the rebuild, removes by id
whatever neither a current tag nor a container of the project needs, keeps the
project-labelled prune as its last best-effort command and never prunes a time window —
`--gc` stays a property of the script. That closes the last open item of phase 3.

**Deploy safety, out of band (WP-M3-17).** The API applies migrations in its container
start, so a broken migration hits the product database and an image rollback does not undo
it. `docker-compose.yml` gained the one-shot `db-backup-pre-migrate` service (no profile):
it writes and verifies `/backups/pre-migrate-<stamp>.sql.gz` into the backup volume, and
`api` depends on it with `condition: service_completed_successfully`, so a failed dump
stops the deployment before any migration runs. `BACKUP_RETENTION_DAYS` also bounds these
dumps; the periodic `backup` profile is unchanged. Phase 3 is reopened only for this safety
item and closes with it.

**Record correction (WP-M3-02b commit).** The rows of **WP-M2-75 … WP-M2-78** still said
`planned` although `e61b5fe`, `afacc9a`, `16e29a8`/`07e6490` and `ad00476` had shipped the
`ticket.delete` key, the `ticket_purges` log (migration `0012`),
`DELETE /api/v1/tickets/:ticketNo` and the "Endgültig löschen" button; their `status:` lines
and both backlog tables now say `done` (`AGENTS.md`: the table is updated in the commit that
finishes an item).

**The start command under Arcane (WP-M3-03, corrected by WP-M3-04).** The same field
report stopped at the first line of the guide on `/admin/update`: the command `cd`ed into
the `com.docker.compose.project.working_dir` label of the running web container, and that
label holds the path **inside** the container that ran compose — under Arcane
`/app/data/projects/stoerdesk`, which the host does not know. **WP-M3-03** mapped the label
through the bind mounts of the running containers; **WP-M3-04** replaced that discovery with
the contract the field actually uses: the operator runs the copied command in the project
folder, the command pins it with `--project-directory "$PWD"`, keeps the project name from
the `com.docker.compose.project` label and appends only the missing `POSTGRES_PASSWORD` /
`SESSION_SECRET` to the project `.env`, read from the running `api` container with
`docker exec … printenv` under `umask 077` — the compose file needs that file, because `api`
declares `env_file: .env`. `docs/DEPLOYMENT.md` names the Arcane host path and the rule that
the label path is container-internal; `scripts/update.sh` still requires a real checkout,
and the self-cloning agent stays a separate decision. **WP-M3-04b** adds the guard: the
command exits with `exit 1` and a clear message if the current directory has no
`docker-compose.yml`, before Compose or the `.env` are touched. **WP-M3-05**
lays the ground for the step deadline: the shared update schema and the
administration labels know the fixed error code `update_step_timeout`.
**WP-M3-06** gives every step of the run a deadline (`UPDATE_STEP_TIMEOUT_MS`,
default ten minutes): `git pull`, the compose rebuild and the image clean-up.
A step that passes its deadline fails with `update_step_timeout`, the run
reaches `finishedAt` and `lastRun` leaves `running` — `Läuft` no longer sticks
for a build that never comes back. **Record.** WP-M3-05 was first committed as one
package (b551259, check v0.1.130 green). During implementation it exceeded the four
`files-write` entries of §17, so it was split into **WP-M3-05** (shared error code,
spec and labels) and **WP-M3-06** (the deadline in the agent); the superseded single
document was removed (fb0197d). All check runs v0.1.130 … v0.1.134 are green.

**Record correction (WP-M4-01 E2E repair).** The WP-M4-01 test never ran a green CI check
run: its CI jobs v0.1.123 … v0.1.125 failed at the first UI step. Two defects: the test
clicked the workflow buttons without opening the "Actions" toggle that WP-M2-19d put in
front of them, and the detail page posted the internal **event names**
(`/review_started`, `/accepted`, …) instead of the route segments defined by WP-M2-19c
(`/review`, `/accept`, …) — sending `content-type: application/json` without a body, which
Fastify answers with 400. The repair maps every event to its segment, sends the header only
with a body, opens the panel per step in the test and drops the two `waitForResponse` calls
that waited for a browser request the API-driven steps never make. The E2E now runs against
a real throwaway database and Chromium — locally 10/10 and in the CI check run.

**The update control is replaced (WP-M3-07 … WP-M3-12, ADR-0007).** The host update agent
of ADR-0006 needed a second, privileged container next to the application — the Docker
socket of the host, `git` and the Docker CLI in the image, a state volume and a start
command whose path differs per deployment panel. The operator already runs a deployment
tool, so the application only has to know _that_ a newer commit exists and _that_ the
operator wants it. **WP-M3-07** writes the contract (`specs/18-self-update.md` §18.1–§18.7)
and the decision (ADR-0007; ADR-0006 is superseded) and adds the read-only client of the
GitHub API. **WP-M3-08** adds `GET /api/v1/admin/update/check` and
`POST /api/v1/admin/update/start` — the check answers the installed version, the newest
commit of the branch and the commits behind it (cached for a minute), the start checks
again on the server, calls the deploy webhook with the header `X-Deploy-Token` and
answers `202 { started: true }` immediately. **WP-M3-09** gives the image the build
argument `GIT_COMMIT` and the tracked `VERSION` file and the compose file the keys of
§18.5 plus `host.docker.internal:host-gateway`. **WP-M3-10** makes the version badge of
the shell header the entry point of the update menu (the page `/admin/update` is gone).
**WP-M3-11** retires the agent: the workspace `apps/agent`, the compose service
`update-agent`, the `agent` target of the `Dockerfile`, the keys `UPDATE_AGENT_*` and the
volume `update-state` are gone; `scripts/update.sh` stays the manual path of the
operator. **WP-M3-12** documents the new control.

**The update menu tells the failures apart (WP-M3-14).** The deployment replaces the API container, so
the connection of the start request can die before the answer arrives — that is the normal case of a
fast deployment. The menu names that case separately from a refused webhook and offers a reload of
the page; a webhook target must answer immediately and deploy in the background.

**The router shows a page of the application (WP-M3-13).** The retired page `/admin/update` is
a dead address, and every other unknown address ended in the developer page of React Router
("Unexpected Application Error! 404 Not Found"). **WP-M3-13** adds a not found page, an error
element for the router and a catch-all route; the retired address leads to the administration
home, so an old bookmark lands somewhere useful.

**Phase 5 is split and started (the `m5` packages).** Phase 4 closed with WP-M4-01 and left
no open follow-up, so the next roadmap step is phase 5 (offline internal actions). It had nowork packages — `specs/09-offline.md` §9.6 only named the topic — so the split required by
`PLAN.md` §16 happened first: **WP-M5-01 … WP-M5-09** in `work-packages/m5/`, implemented in
numeric order (01 outbox table → 02 receipts table → 03 idempotent helper → 04 routes →
05 queue UI → 06 conflict UI → 07 offline reads → 08 E2E exit criterion → 09 cache clear on
sign-out). **WP-M5-01 … WP-M5-09 are implemented** (Dexie v2 `internal_actions` queue,
receipts table, idempotent helper, action routes, queue UI, conflict UI, offline reads, the
E2E exit criterion and the cache clear on sign-out). Phase 5 is closed. Claiming from the
pool and confirm/decline of shifts stay out of phase 5 (online-only rule of §9.6,
on-call is phase 8).

**The klarmname columns (WP-M2-93, out-of-band phase 2).** Every user gets a sortable
name: `users.given_name` and `users.family_name` (text, `NOT NULL`, default `''`, length
≤ 64, stored trimmed) behind migration `0018_user_klarmname`, with `users_name_idx` over
`lower(family_name), lower(given_name)` and the helper `derive_user_family_name()`, which
fills the already existing rows from the e-mail local part. The bootstrap seed derives the
same family name in `seed-base.ts` and never invents a given name; `email` stays the login
key. The names are not in the shared user schemas and not in the admin user API yet — that
is the announced follow-up **WP-M2-94** (`work-packages/m2/94-user-name-fields-api.md`,
planned).

**Phase 8 is complete (the `m8` packages).** Phase 7 is complete, so the
roadmap moved to phase 8 (on-call calendar). The phase had no work packages and
`specs/04-oncall.md` was still a placeholder, so the split required by `PLAN.md` §16
happened first: **WP-M8-01** filled the slice, resolved the open swap-approval decision
with ADR-0011 (approval defaults to `true`, local wall-clock weeks, group-based pool
membership, default pool by setting, stateless iCal token) and named **WP-M8-02 …
WP-M8-16** in numeric order (tables → DST slot math → pools → planning → routes →
confirm/decline → swaps → ticket coupling → offer timeout → iCal → admin and my-shifts
UI → offline shift actions → exit criterion). Every package is implemented. The
phase-8 exit criterion "DST tests and atomic swap tests pass" is proven by
**WP-M8-16**: the exit test asserts 167/169/168-hour weeks in `Europe/Berlin` and that
exactly one of two concurrent swap acceptances wins, with the losing request answered
`409`.

**Phase 9 is split and started (the `m9` packages).** Phase 8 is complete, so the
roadmap moves to phase 9 (dashboard and statistics). The phase had no work packages and
`specs/11-dashboard.md` and `specs/12-stats.md` were placeholders, so the split
required by `PLAN.md` §16 happened first: **WP-M9-01** fills both slices, resolves the
open phase-9 decisions with ADR-0012 (SSE over a five-second polling probe, plain SQL
views instead of materialized views, a computed fault-free record, a stored rotatable TV
token, `tickets.is_test`, inline SVG charts, `stats.conspicuous_threshold`) and names
**WP-M9-02 … WP-M9-18** in numeric order (test flag → SQL views → shared contracts →
dashboard service → dashboard route → SSE → dashboard settings → TV route → statistics
services → statistics routes → CSV export → web dashboard → web statistics page → web TV
page → web dashboard settings → exit criterion). **WP-M9-02** adds the `tickets.is_test`
column, default false, and the partial counter index over `reported_at` where false; the
packages are implemented in numeric order.

**Out-of-band phase 9 — the office view of the shipped app (WP-M9-19 … WP-M9-22).** The
office asked for a leaner dashboard and a denser ticket list. This work does not wait for
the phase-9 chain, because it changes the product the users see today and not a contract
of a later package. **WP-M9-19** removes the "Brennt jetzt" list from the start page — the
wall display keeps it (`specs/11-dashboard.md` §11.5) — and makes every tile one link over
its whole area. **WP-M9-20** orders the ticket list by the deadline, the open tickets
first and the finished ones behind them, and **WP-M9-21** renders one line per ticket with
the mini timeline in the middle and the whole line as a link to the ticket. The files of
the three packages exist since the commit of WP-M9-19. **WP-M9-22** moves the milestone
markers of the ticket timeline onto the bar: the report marker is a whole dot on the
start point of the axis instead of a half dot above it, and the tooltip names the
milestone in the language of the interface.

**Out-of-band phase 9 — the title switch of the office (WP-M9-23 … WP-M9-25).** The office
asked that the menu entry "Titel bei Ticket erfassen" have a complete effect: a new ticket
carries a title only while the switch is on, and the ticket view shows a title only while
the switch is on. **WP-M9-23** gives the flag one reading point
(`apps/api/src/settings/branding-state.ts`) instead of four copies of the same rule.
**WP-M9-24** answers `title: null` in the ticket view while the switch is off and offers
`GET /api/v1/settings/title-switch` (guarded by `ticket.create`); **WP-M9-25** renders the
title field of the internal creation form only while the switch is on. All three are done.

**Out-of-band phase 9 — the record gap (WP-M9-26).** The commit `d1e34eb`
(`feat(web): object list facelift`) landed with the title switch chain without a work
package and without a WP id in its subject. **WP-M9-26** is the retroactive record of that
commit: the object list rows lost the "extern gepflegt" badge of WP-M2-39 and the `Typ`
column of WP-M2-66 (header, cells and the `externalTypeCategory` import left the DOM
together), the edit and the delete action became a flex row side by side, the keys
`list.externalBadge`, `list.externalHint` and `list.columns.type` were deleted in `de` and
`en` and the page test was rewritten for the leaner row. The data contract is untouched:
the API still answers `externalId` and `externalType`, the BMAcloud sync still writes them
and the object detail keeps the external information. The same record corrects the
off-by-one WP references in the `branding-state.ts` module comment (the internal creation
gate is WP-M9-25, the ticket view gate WP-M9-24) — that comment was the only place in the
repository that ever named WP-M9-26.

**Dashboard evaluations (WP-M10-19, out of band in phase 10).** The office asked
to enrich the dashboard with evaluations — average durations such as the
bearbeitung time — while the worst reaction time stays out: it is neither
calculated nor displayed. **WP-M10-19** adds the `evaluations` block of
`specs/11-dashboard.md` §11.4a to the shared snapshot contract and one
`AVG`-only aggregate query to `apps/api/src/dashboard/service.ts`
(`resolveDashboardEvaluations`: the three §12.2 phases and
`averageProcessingMinutes` as `closed_at - reported_at` over the last 30 days of
the counter's qualifying set; no median, no p90, no max — ADR-0015). The
statistics API and page keep their p90 columns; `specs/12-stats.md` §12.10 names
the block as the only allowed addition. Its follow-up **WP-M10-19b** renders the
block on the start page below the tiles: one labelled line per average, whole
minutes, `keine Daten` for a `null` average, the window count in the panel
header, the labels under `dashboard.evaluations.*` in `de` and `en`, and no
max/p90/median line anywhere — the worst reaction time is not part of the page.

## Validation

**The comment of the office (WP-M5-17, WP-M5-18, out of band in phase 5).** The
office asked for three things on the ticket detail page: a saved comment must be
visible at once, the save must warn that the comment can no longer be corrected,
and the comment field should have a spell check. **WP-M5-17** fixes the first
one: the detail of a ticket is served from the `internal-tickets` cache with
`StaleWhileRevalidate` (WP-M5-07), so the refetch after a write answered with
the copy from before the write and the comment stayed invisible until the next
reload. A write to a ticket now drops that copy — the service worker owns the
cache, so the invalidation belongs to the service worker
(`apps/web/src/sw.ts`, `isInternalTicketWrite`, `invalidateCachedTicket`).
**WP-M5-18** adds the warning: clicking "Kommentar speichern" opens a dialog
that names the append-only rule of `PLAN.md` §6.1, shows the text again and
offers "Speichern" and "Abbrechen"; the write runs only after the
confirmation. The spell check is the one of the browser — the field carries the
interface language and `spellCheck`, so it works offline and ships no extra
download.

```bash
npm run wp:check
```

The check enforces the limits of the profile of every work package
(`PLAN.md` §17):

| Profile    | Document  | Write files | Read files | Context | Spec excerpt | Changed lines |
| ---------- | --------- | ----------- | ---------- | ------- | ------------ | ------------- |
| `ctx-128k` | 120 lines | 4           | 6          | 30k     | 200 lines    | about 300     |
| `ctx-256k` | 200 lines | 10          | 12         | 100k    | 600 lines    | 800           |

`format: small-model` is the former name of `ctx-128k` and stays valid, so the
work packages written before keep their place without a rewrite. Legacy WPs
without a `format` are reported and skipped until they are migrated. A
`ctx-256k` package names its number of changed lines in the header
(`changed-lines:`).
