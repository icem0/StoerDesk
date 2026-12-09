# Compliance

> Placeholder from `work-packages/m1/10-ci-workflow.md` (WP-M1-10), translated into
> English by WP-M1-10c.

## Data protection (GDPR)

- Personal data (reporter contact details, photos) is processed for the purpose of
  the malfunction report only.
- No PII is logged in plain text (see the conventions in `docs/REPO-MAP.md`).
- Access requests and erasure requests follow the reporting path described in
  `SECURITY.md`.

## Retention

| Data                        | Retention                     | Responsible       |
| --------------------------- | ----------------------------- | ----------------- |
| Tickets and ticket timeline | per `specs/14-nfr.md`         | instance operator |
| Photos of a report          | per `specs/14-nfr.md`         | instance operator |
| Sessions                    | per `specs/00-conventions.md` | instance operator |
| Logs                        | per `specs/14-nfr.md`         | instance operator |

## Consent

Consent for processing photos and contact details is collected in the report form
(`specs/06-report-form.md`).

## Storage inventory (ADR-0081)

Everything the web app stores on a device. The test `apps/web/src/__tests__/storage-inventory.test.ts` fails when the source uses a storage API that is not listed here. A new entry needs this table and, if
it is not strictly necessary for a service the user asked for, a consent work
package first (§ 25 TDDDG).

| Item                         | Kind                             | Purpose                                                                                                | Consent        |
| ---------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------ | -------------- |
| `session`                    | cookie, httpOnly, set at sign-in | sign-in                                                                                                | not needed     |
| `i18nextLng`                 | `localStorage`                   | language chosen by the user                                                                            | not needed     |
| `stoerdesk.consent`          | `localStorage`                   | the visitor's choice in the consent banner (version, time, per service) — remembers the refusal itself | not needed     |
| `stoerdesk.alarm-tone`       | `localStorage`                   | switch the user turned on                                                                              | not needed     |
| `outbox` (offline reports)   | IndexedDB                        | reports typed offline, sent once the device is online                                                  | not needed     |
| service worker and PWA cache | Cache Storage                    | offline use, installation                                                                              | not needed     |
| Web Push subscription        | Push API                         | notifications the user allowed in the browser prompt                                                   | browser opt-in |

No analytics, no external fonts, no CDN, no third-party embeds **unless the operator adds a service in `/admin/consent` (ADR-0084)**: such a service runs only after the visitor's consent, and a new storage API of the app itself still needs a row here.

## Recipients and third countries (ADR-0081)

| Recipient                                  | Data                         | When                         | Note                                           |
| ------------------------------------------ | ---------------------------- | ---------------------------- | ---------------------------------------------- |
| Microsoft 365 (Graph)                      | recipient address, mail text | mailbox type `m365`          | processing agreement; EU data boundary         |
| BMAcloud (7systems)                        | contact slots of an Anlage   | sync and `bma.contacts.push` | own tenant, processing agreement               |
| ntfy server                                | ticket number, object, text  | channel ntfy                 | `ntfy.sh` is a US service — use the own server |
| Telegram                                   | ticket number, object, text  | channel Telegram             | third country                                  |
| Web Push services (Google, Apple, Mozilla) | push payload                 | Web Push                     | third country                                  |

## Open points

- Finalize the retention periods (depends on `specs/14-nfr.md`).
- Name the responsible party in the legal notice of the deployment (ADR-0081, WP-M56-01 … WP-M56-03).
