# Processors and agreements — template (Art. 28, 44 ff. GDPR)

One row per service that receives personal data from the instance. Keep the
agreement, the location and the transfer basis next to the row; the list agrees
with „Recipients and third countries“ in `docs/COMPLIANCE.md`.

| Processor                                | Service                   | Data                         | Agreement (Art. 28) | Location / transfer basis (Art. 44 ff.)          | Enabled |
| ---------------------------------------- | ------------------------- | ---------------------------- | ------------------- | ------------------------------------------------ | ------- |
| Hosting provider [name]                  | server, database, backups | all                          | [date, reference]   | [EU / basis]                                     | yes     |
| Mailbox provider [name]                  | e-mail delivery           | recipient address, mail text | [date, reference]   | [EU / basis]                                     | [ ]     |
| Microsoft 365 (Graph)                    | e-mail delivery           | recipient address, mail text | [date, reference]   | EU data boundary, [basis]                        | [ ]     |
| BMAcloud (7systems)                      | Anlage and contact sync   | contact slots                | [date, reference]   | [EU / basis]                                     | [ ]     |
| ntfy server [own server or ntfy.sh]      | push notifications        | ticket number, object, text  | [date, reference]   | own server: [location]; `ntfy.sh`: third country | [ ]     |
| Telegram                                 | notification channel      | ticket number, object, text  | [date, reference]   | third country: [basis]                           | [ ]     |
| Web Push services (Google/Apple/Mozilla) | browser push              | push payload                 | [date, reference]   | third country: [basis]                           | [ ]     |

Rules: enable a channel only after its row is complete; a third-country row
without a transfer basis blocks the channel in the privacy notice review.
