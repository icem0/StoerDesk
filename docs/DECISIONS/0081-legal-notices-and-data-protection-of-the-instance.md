# ADR-0081: Legal notices and data protection of the instance

- Status: accepted
- Date: 2026-12-04
- Stakeholders: operator (administration), customers, data protection

> This ADR is a technical proposal, **not legal advice**. StörDesk is open
> source and every operator runs its own instance, so the texts and the legal
> data are the operator's responsibility. Before the first productive use, a
> lawyer or the data protection officer of the operator reviews the generated
> texts.

## Context

Customers now reach the instance: they scan a QR code, report without an
account, register, sign in to the portal and (WP-M51) their contact people are
stored per object. The office asked for the legal basics — imprint, privacy
notice, cookie banner — and for an administration page where the operator
enters the values (company name, commercial register, …).

## Findings (state of the code on 2026-12-04)

| Topic                            | State                                                                                                         | Gap                                                                                                                  |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Imprint (Art. 5 Directive 2000/31/EC; national implementation)                | none; `docs/COMPLIANCE.md` lists „name the responsible party“ as open                                         | **missing** — a public page reachable from every page                                                                |
| Privacy notice (Art. 13/14 GDPR) | one sentence under the report form (`report.contact.privacy`); retention, export and erasure exist (ADR-0014) | **missing** — no full notice, no link from the login, the portal, the registration, the QR landing page              |
| Cookie banner (Art. 5(3) Directive 2002/58/EC)       | none                                                                                                          | **not needed today**, see below                                                                                      |
| Record of processing (Art. 30)   | `PLAN.md` promises a template in `docs/`; only a placeholder exists                                           | **missing**                                                                                                          |
| Processors and third countries   | Microsoft 365 mailbox (ADR-0069/0072), BMAcloud (7systems), optional ntfy, Telegram, Web Push                 | not listed anywhere for the operator or the user; public `ntfy.sh` is a US service                                   |
| IP addresses                     | `app_logs` (ADR-0075, 90 days), `audit_events` (365 days), `report_throttle` (30 days)                        | must appear in the notice; legal basis Art. 6(1)(f) security                                                         |
| Contacts of an object (ADR-0076) | stored until the office deletes them or the object is deleted                                                 | **no retention window** (Art. 5(1)(e)); the named person did not give the data themself (**Art. 14** duty to inform) |
| Mails of the instance            | no legal footer                                                                                               | company mails need the business-letter data (national company law of the operator, entered as data)                                                 |

### Cookies and local storage — why no banner

Art. 5(3) of Directive 2002/58/EC (ePrivacy) needs consent only for storing or reading information on the device
that is **not strictly necessary** for a service the user asked for. The
instance stores:

| Item                                             | Purpose                                                | Consent                                               |
| ------------------------------------------------ | ------------------------------------------------------ | ----------------------------------------------------- |
| `session` cookie (httpOnly, set at sign-in only) | sign-in                                                | not needed (strictly necessary)                       |
| `localStorage` language key                      | the language the user picked                           | not needed (explicit user choice)                     |
| `localStorage` alarm-tone switch                 | the user switched it on                                | not needed (explicit user choice)                     |
| Service worker and PWA cache                     | offline capability, installation                       | not needed (strictly necessary)                       |
| Web Push subscription                            | notifications the user asked for in the browser prompt | own opt-in by the browser prompt; named in the notice |
| Altcha proof of work                             | spam check, no cookie, no third party                  | not needed                                            |

No analytics, no external fonts, no CDN, no embedded third-party content was
found. A banner without a consent-relevant item would only train users to click
it away. **Decision: no banner; an honest „Cookies und lokale Speicherung“
section in the privacy notice instead.** A guard test keeps it true (below).

## Decision (proposal)

1. **One legal data set in the administration** (`/admin/legal`, „Rechtliches“),
   stored in `settings` under `legal.*` and logged by the protocol:
   - _Provider (imprint)_: company name, legal form, street, postal code, city,
     country, represented by, phone, e-mail, optional contact form link,
     register court, register number, VAT ID, supervisory authority (optional),
     share capital (optional).
   - _Controller (privacy)_: defaults to the provider; data protection officer
     (name, e-mail) or „not appointed“; competent supervisory authority.
   - _Free text per language_ (de/en, markdown) for additions; the generated
     parts cannot be removed, only extended.
2. **Generated texts.** `/impressum` and `/datenschutz` are rendered from the
   data set and from the **live configuration**: the recipients part lists only
   the channels that are switched on (Microsoft 365, ntfy host, Telegram, Web
   Push), the retention part reads `privacy.*_retention_months`, the storage
   part is the table above. Both pages are public, outside the shell, German
   and English, with a „Stand“ date.
3. **Links everywhere.** A footer „Impressum · Datenschutz“ on every page: the
   QR landing page, the report form and its confirmation, the history, the
   status page, login, registration, the portal, the shell and the TV page.
   The mails of the instance carry the business-letter footer from the data set.
4. **Completeness, not a gate on safety.** An incomplete data set raises the
   setup-warning band for the administration. While it is incomplete the
   **customer registration and the saving of contacts stay locked** (like the
   mailbox lock of ADR-0062). The **fault report is never blocked**: it is a
   safety path and the 112 notice stays (`PLAN.md` §2).
5. **Information at the point of collection.** The registration shows the
   privacy link and stores the accepted notice version and time (proof, not
   consent as legal basis). The „save contact“ choice (ADR-0076) gets the
   Art. 14 confirmation: _„Ich bin befugt, diese Person anzugeben, und habe sie
   informiert.“_ The report form warns not to photograph people.
6. **Retention of contacts.** `object_contacts` gets `last_used_at`; the
   `privacy-retention` job removes contacts of source `report` that were not
   used for `privacy.contact_retention_months`. Contacts mirrored from
   BMAcloud follow BMAcloud.
7. **Third countries and processors.** The administration shows a warning when
   the ntfy host is `ntfy.sh` (US) and recommends the bundled own server; the
   notice names Web Push providers (Google, Apple, Mozilla). A template for the
   record of processing and a list of processor agreements the operator needs
   (Microsoft 365, BMAcloud, hosting, backup) goes to `docs/privacy/`.
8. **A guard against silent drift.** A test fails when a new `localStorage`,
   `sessionStorage` or `document.cookie` key appears that is not in the
   inventory of `docs/COMPLIANCE.md`, and when an external host is added to
   `index.html` or the CSP. A new non-essential storage then needs its own
   consent work package first.

## Open questions for the operator

1. **Who is the controller?** One company runs the instance for its own
   customers (the assumption above), or one operator hosts several tenant
   companies (then the operator is a **processor** and a processing agreement
   with each tenant is needed — a different, larger design)?
2. **Data protection officer:** is one appointed (mandatory from 20 people who
   regularly process personal data, § 38 BDSG)?
3. **Hosting:** where does the instance run (Germany/EU as in `PLAN.md`)? Which
   backup provider?
4. **Customers are companies (B2B)?** Then consumer rules (withdrawal, dispute
   resolution § 36 VSBG, accessibility act BFSG) most likely do not apply; a
   lawyer confirms.
5. **Terms of use** for the customer portal: wanted or not?

## Consequences

- New settings keys `legal.*`, two public routes, one admin page, a footer
  component, a mail footer, two columns (`object_contacts.last_used_at`,
  `users.privacy_accepted_*`), a guard test, `docs/privacy/` templates.
- `docs/COMPLIANCE.md` becomes the inventory (done with this ADR).
- Work packages: phase 56, `work-packages/m56/` (WP-M56-01 … WP-M56-05).


## Update: configurable and EU-level

No legal value is built into the code. Every value, extra imprint rows and a full text override per page and language are entered in the administration; the generated texts rest on EU law (Directive 2000/31/EC Art. 5, Regulation (EU) 2016/679 Art. 13/14, Directive 2002/58/EC Art. 5(3)) and the national specifics of the operator are data. Assumptions: operator = controller, own customers, B2B. Settings row `legal` (`{data, version, updatedAt}`), WP-M56-01.
