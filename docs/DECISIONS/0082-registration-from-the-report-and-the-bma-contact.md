# ADR-0082: Registration from the report and the BMAcloud contact

- Status: accepted
- Date: 2026-12-07
- Stakeholders: office, customers, BMAcloud tenant

## Context

A customer scans the QR code of an object, reports a fault and wants faster
access to his reports later. Today the report form has a box „Registrieren“
that creates an account with the object link, but the button „Registrieren“
of the landing page (`/portal/auth?tab=register`) has no object context, so no
link to the object is created. The contact of a report is one free name, while
BMAcloud keeps the Ansprechpartner of an Anlage as first name (`ansprechpVN`),
last name (`ansprechpNN`), `mail` and `tel` — a reporter can neither be matched
against it nor become the new Ansprechpartner.

## Decision

1. **Registration after the report.** The report form keeps one box „Konto
   anlegen, um künftig schneller auf meine Meldungen zuzugreifen“. After the
   report is sent, the confirmation shows a short form, prefilled from the
   report: first name, last name, e-mail, phone, password, the privacy notice.
   The account is created with the password; it becomes usable once the link of
   the confirmation mail is opened (the address is proven).
2. **The object link is automatic.** Every registration or sign-in that starts
   at a QR code carries the QR token; the server links the customer to that
   object (`object_assignments`). This holds for the form after the report, for
   „Registrieren“ and for „Anmelden“ of the landing page.
3. **Contacts in the shape of BMAcloud.** A contact has a first name and a last
   name (plus e-mail and phone). The report form asks for both; the full name is
   derived.
4. **Matching.** A registration is matched against the Ansprechpartner slot of
   the object in this order: e-mail, phone, first + last name (normalised).
   - match → the customer is that contact, nothing changes;
   - an other person is stored → the customer is asked „Für dieses Objekt ist
     ein anderer Ansprechpartner eingetragen. Sind Sie der neue
     Ansprechpartner?“ The public answer never names the stored person
     (ADR-0076 §3: an anonymous scan sees no stored contact).
5. **Approval by the office.** „Ja“ creates a change request, never a write.
   The office approves or rejects it; an approval writes the slot into
   BMAcloud (the approval is the explicit decision, independent of the push
   switch), then pulls the Anlage again and keeps what BMAcloud answers.
6. **BMAcloud wins.** On every pull the slot of BMAcloud overwrites the local
   row; an open request whose data BMAcloud already holds is closed as done, a
   request is never applied locally without BMAcloud.

## Consequences

- Migration: `object_contacts.given_name`, `family_name`; table
  `contact_change_requests` with the `app_log_row_change` trigger (ADR-0075).
- A public page can only *propose* a contact change; abuse ends at the office.
- Work packages: WP-M57-01 … WP-M57-03.
