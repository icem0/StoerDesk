# ADR-0073: The contacts of an object and the landing page as the front door

- Status: accepted
- Date: 2026-12-02
- Stakeholders: administration, office, customer

## Context

The office asked: „auf der Seite [des QR-Codes] sollen die Infos zur Anlage
angezeigt werden, die offenen Meldungen und ein Button mit Historie, um alle
Meldungen zu sehen“; a customer shall be able to register and sign in on the
landing page and while reporting — offered, never forced; and „wenn ein Kunde
ein Ticket macht und einen Ansprechpartner mit Name und E-Mail oder Telefon
angibt, soll das für dieses Objekt gespeichert werden“ and be offered on every
new ticket, by staff or customer; the administration manages (edits, deletes)
these contacts. The contacts shall be checked for a **bidirectional** sync with
BMAcloud („Betreiber → Ansprechpartner“).

Today the contact of a report lives only on the ticket, ADR-0003 imports no
contact PII from BMAcloud and the client is read-only.

## Decision

1. **Table `object_contacts`**: object, name, e-mail, phone, role, source
   (`report`, `staff`, `bma`), `external_id` (BMAcloud), timestamps. Name plus
   e-mail **or** phone is required; duplicates are matched on object + lower
   e-mail or normalized phone and updated instead of inserted.
2. **A report stores its contact** for the object only with an explicit opt-in
   checkbox of the reporter (GDPR, PLAN §2/§6), staff may store without it.
3. **Offer, not show.** The public form offers the stored contacts of the object
   only to a signed-in user with access to the object (staff, or the customer
   assigned to it); an anonymous scan never sees stored contact data.
4. **Landing page** shows the public object data (number, name, address — no
   notes, no contacts), the open tickets, a button „Historie“ (all tickets of
   the object with number, status, dates; public fields only, ADR-0061) and
   „Anmelden“ / „Registrieren“ when the portal and the registration are on
   (ADR-0062). The 112 notice stays.
5. **Administration** `/admin/contacts`: list and search with `object.read`,
   add, edit and delete with `object.write` — the rights of the object the
   contact belongs to, no new key. Deleting an object deletes its contacts.
6. **BMAcloud** mirrors its two contact slots in both directions (below).

## BMAcloud (answered 2026-12-02)

The spec `https://www.bmacloud.de/api-spec/v2/api.yaml` was read: one
Ansprechpartner and one Auftraggeber per Anlage, both writable with
`PUT /anlagen/{id}`, no change time and no webhook. The sync is therefore
**bidirectional per slot**: the pull mirrors both slots (BMAcloud wins), the
edit of a mirrored contact in StörDesk writes it into BMAcloud first — only
with the switch `bma.contacts.push` (off by default). See
`specs/17-bmacloud-sync.md` §17.8.

## Consequences

ADR-0003 is amended: the contact fields enter the sync, and the contact slot is
the only write into BMAcloud.
