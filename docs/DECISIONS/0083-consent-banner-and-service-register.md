# ADR-0083: Consent banner and a service register the operator configures

- Status: accepted (supersedes the decision „no banner“ of ADR-0081, section _Cookies and local storage_)
- Date: 2026-12-09
- Stakeholders: operator (administration), customers, data protection

> A technical proposal, **not legal advice**. The operator is responsible for the
> texts and for the list of services; a lawyer or the data protection officer
> reviews them before productive use.

## Context

ADR-0081 found that the instance stores nothing that needs consent and decided
against a banner. The office now wants the banner anyway, **configurable**: the
operator names which systems (analytics, maps, embedded video, a chat, a tag)
the instance uses, the visitor chooses per category, and nothing non-essential
runs before the choice. Customers sign in and register, so the instance must
meet the EU rules, not a single national law:

- Art. 5(3) Directive 2002/58/EC (ePrivacy): storing or reading information on the
  device needs prior consent unless strictly necessary (national transposition,
  e.g. § 25 TDDDG in Germany, is operator data).
- Art. 4(11), 6(1)(a), 7 Regulation (EU) 2016/679 (GDPR): consent is freely given,
  specific, informed, unambiguous; the controller can **demonstrate** it
  (Art. 7(1)); withdrawing is as easy as giving (Art. 7(3)).
- EDPB Guidelines 05/2020 on consent: no pre-ticked boxes, no cookie wall, scrolling
  is not consent; „reject“ must be as easy as „accept“.

## Decision

1. **A service register in the administration** (`/admin/consent`, „Cookies &
   Einwilligung“, `settings` row `consent`, versioned, logged by the protocol).
   An entry: id, name, **category** (`functional`, `statistics`, `marketing`),
   provider, purpose and the data it processes, cookies / storage keys, retention,
   third-country flag, link to the provider's policy, text per language (de/en),
   optional `scriptUrl` (https) that the web app loads **only after consent**, and
   `enabled`. The category `necessary` is not editable: it is the inventory of
   `docs/COMPLIANCE.md`, shown read-only in the banner.
2. **Banner rules the code enforces, not the operator:** it appears when at least
   one enabled service is not necessary (or the operator forces it); „accept all“
   and „reject all“ are equal in size and prominence; „settings“ opens one switch
   per category and per service, **all off by default**; no cookie wall; a
   permanent footer link „Cookie-Einstellungen“ reopens it; the choice is
   re-asked when the register changes (version) or after `renewalMonths`
   (default 12). The banner cannot be switched off while a non-necessary
   service is enabled: its need is derived from the register, not stored.
3. **The choice is stored on the device** under `stoerdesk.consent` (version,
   choices, time) — strictly necessary, because it remembers the refusal
   itself. Without a stored choice every non-necessary service stays off.
4. **Gating in the web app:** `useConsent()` / `<ConsentGate category|service>`
   render or load a third-party thing only when its choice is `granted`;
   `scriptUrl`s are injected by one loader and removed again on withdrawal
   (a reload follows, because a loaded script cannot be unloaded). The reverse
   proxy CSP must allow the hosts of the register (`docs/DEPLOYMENT.md`).
5. **Proof (Art. 7(1)):** the instance records each choice **without IP address and
   without user id** (register version, choices, time, language) in
   `consent_events`, deleted after 3 years by the `privacy-retention` job.
6. **The privacy notice is generated from the register:** the section „Cookies and
   local storage“ lists every enabled service with provider, purpose, retention
   and third-country note, and states that a choice is withdrawable at any time.
7. **The guard stays:** a new storage API in the web source still needs an
   inventory entry (ADR-0081 §8); the register adds that a service with a
   `scriptUrl` needs a CSP note in the deployment guide.

## Alternatives

- _Keep „no banner“_: right while nothing needs consent, wrong once the operator
  adds one service — the register makes that step safe instead of forbidden.
- _A third-party consent platform_: itself a third-party script on the first
  page load and a data flow to a processor; rejected.
- _Consent stored server-side only_: needs an identifier before consent; the
  device choice plus an anonymous log is enough.

## Consequences

- Phase 58, `work-packages/m58/`: WP-M58-01 (contract, API, notice section),
  WP-M58-02 (administration page), WP-M58-03 (banner, gate, loader, footer link),
  WP-M58-04 (proof log and retention).
- `docs/COMPLIANCE.md` gains the `stoerdesk.consent` entry; ADR-0081 stays as
  history for the findings.
