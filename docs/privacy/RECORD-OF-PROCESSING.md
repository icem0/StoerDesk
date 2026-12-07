# Record of processing activities — template (Art. 30 GDPR)

A template for the operator of a StörDesk instance. The operator is the
controller; fill in the bracketed values and keep the record up to date. This is
a working template, not legal advice. The legal values of the instance
(provider, authority) live in the administration under „Rechtliches“.

## Controller

| Field                   | Value                                             |
| ----------------------- | ------------------------------------------------- |
| Name and address        | [operator, see „Rechtliches“]                     |
| Contact                 | [e-mail, phone]                                   |
| Data protection officer | [name and contact, or „not required“ with reason] |

## Processing activities

| Activity                    | Purpose                              | Data subjects        | Categories of data                                  | Legal basis (Art. 6)           | Retention                                                                                | Recipients                       | Third countries            |
| --------------------------- | ------------------------------------ | -------------------- | --------------------------------------------------- | ------------------------------ | ---------------------------------------------------------------------------------------- | -------------------------------- | -------------------------- |
| Fault reports (QR code)     | clear faults, answer queries         | reporters            | name, e-mail, phone, text, photos                   | 1(f) legitimate interest, 1(b) | contact data per retention setting (default 24 months after closing), photos per setting | notified staff, mailbox provider | [none / see PROCESSORS.md] |
| Customer accounts           | access to own reports                | registered customers | name, e-mail, password hash, privacy notice version | 1(b) contract / 1(a) consent   | until the account is deleted                                                             | mailbox provider                 | [none]                     |
| Contacts of an Anlage       | offer the contact on the next report | contact persons      | name, e-mail, phone                                 | 1(f), 1(a) for saved contacts  | reports: deleted after the contact window without use; BMAcloud: as in BMAcloud          | staff, BMAcloud                  | [none]                     |
| On-call and notifications   | reach the person on duty             | staff                | name, channel addresses                             | 1(b) employment, 1(f)          | while employed                                                                           | channel providers                | see PROCESSORS.md          |
| Operation and security logs | security, error analysis             | staff, reporters     | pseudonymous ids, timestamps                        | 1(f)                           | per `specs/14-nfr.md`                                                                    | operator only                    | none                       |

## Technical and organisational measures (Art. 32)

See `docs/SECURITY-PLAN.md` (access control, transport encryption, backups, audit trail).

## Review

| Date | Reviewer | Change |
| ---- | -------- | ------ |
|      |          |        |
