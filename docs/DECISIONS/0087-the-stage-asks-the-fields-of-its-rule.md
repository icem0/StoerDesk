# ADR-0087: The stage asks the fields of its rule — the action „Text erfassen“

- Status: accepted
- Date: 2026-12-15
- Stakeholders: office, administration
- Amends: ADR-0073 (decision 1)

## Context

What the office has to fill when it enters a workflow stage was hardcoded. The
press of the stage „Auftrag anlegen“ opened a fixed input field for the text of
the work order (`ticket-detail-page.tsx`, the case `work_order_set` of the
confirm panel); the value went into the column `tickets.work_order_text` and
never into the history. The other stages asked what their workflow event means
— the target of the assignment, the result of the acknowledgement — and those
questions are hardcoded too.

The owner asked for the opposite: the new action shall be selectable **everywhere**,
the name of the workflow stage shall be irrelevant for what is defined in it,
and every hardcoded preset shall go — everything is to be configured under
„Workflow“, per workflow stage.

## Decision

1. **The rule of a stage carries what its button does.** ADR-0073 made the
   press of the stage button the trigger of the actions of its rule. The new
   action `capture_text` („Text erfassen“) is one of them: it names the field
   per language (`de`/`en`), says whether the field is required and whether the
   entry stays internal. The administration offers it in the rule of **every**
   stage — the office adds it where it is needed and removes it where it is
   not. The action is offered by the editor of the actions, so it is
   selectable in every stage of every installation.
2. **The name of a stage is the label of its button** (§7.10) and nothing else.
   What the office fills and what the stage does come from the rule of the
   stage, never from its name or its key. The stage of the work order is
   therefore named „Auftrag anlegen“ — the action, not the state (WP-M63-01).
3. **The value of a field travels with the press and lands in the history.** The
   press of a stage sends the values of the fields of its rule; the dispatcher
   writes one entry per field into the history: the name of the field, a colon
   and the value („Auftragsnummer: 0815“). The name is the one of the language
   of the person who pressed the button (`users.locale`), and the entry is
   **theirs** — the author of the entry is the office member, not the system.
   A field that is not required and stays empty writes nothing.
4. **The hardcoded input of the work order is gone.** The office writes its
   values into the history, not into a column of the ticket. The external API
   keeps its free text of the work order — the column `tickets.work_order_text`
   stays for the API clients (§7.9); the office route of the workflow takes
   the fields of the stage instead.

## Consequences

- A stage without the action asks nothing: the button of the stage performs its
  transition and nothing else.
- The office can ask for a text in **every** stage — „Auftragsnummer“ in the
  stage „Auftrag anlegen“, a note in the stage „Prüfung“ — and remove it
  again.
- The action needs no column of its own: the name of the field lives in the
  `config` jsonb of the action, the value in the payload of the press.
- The value of a field is only as good as the rule: a rule that fires from the
  minute scan has no press and therefore no value — such a firing writes
  nothing.
