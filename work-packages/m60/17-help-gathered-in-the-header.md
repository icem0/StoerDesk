# WP-M60-17: the help of the header gathers every explanation of the page

format: ctx-256k
status: done
depends-on: WP-M60-15
phase: 60
milestone: m60
context-budget: 60k tokens
spec: specs/13-ui.md
spec-lines: 60
changed-lines: 420

files-read:

- specs/13-ui.md §14.13
- docs/DECISIONS/0060-an-explanation-of-a-place-is-a-help-popover.md
- apps/web/src/components/help-popover.tsx
- apps/web/src/components/page-help.tsx
- apps/web/src/components/page-help-map.ts
- apps/web/src/components/Shell.tsx

files-write:

- apps/web/src/components/help-registry.tsx
- apps/web/src/components/help-popover.tsx
- apps/web/src/components/page-help.tsx
- apps/web/src/components/Shell.tsx
- apps/web/src/i18n/locales/de/help.json
- apps/web/src/i18n/locales/en/help.json
- apps/web/src/components/__tests__/help-popover.test.tsx
- apps/web/src/components/__tests__/page-help.test.tsx

interfaces:

- `HelpRegistryProvider({ enabled })`, `useHelpRegistry()`, `useHelpEntries()`, `orderHelpEntries(entries)`
- `HelpPopover({ text, topic?, label?, className? })`
- `HelpDropdown({ children, label?, buttonLabel?, heading?, showChevron?, className?, width?, onCloseRef? })`

## Task

The owner (2026-12-15): the ⓘ beside the fields are visible since WP-M60-15,
but badly placed; the explanations belong „kontextabhängig oben in die Hilfe“.

1. A registry in the shell gathers every `HelpPopover` the page renders with
   its topic, its text and an invisible anchor at its place.
2. Inside the shell `HelpPopover` renders no symbol, only the anchor; outside
   it (public report form, portal before the login, a test) it keeps its own
   ⓘ with the panel beside the place.
3. The „Hilfe“ button of the header shows the explanation of the page and
   below it „Felder und Bereiche“: every gathered explanation under the name
   of its place, in the order of the page, a repeated one once. A name
   scrolls to its place, focuses its field and closes the panel.
4. A long panel opens downwards and scrolls inside the room it has, so it
   never leaves the screen on a phone.
5. A page that explains itself shows the button only when a field on it
   carries an explanation.

The call sites hand over `topic` in WP-M60-17b … WP-M60-17g; until then the
older `label` stays accepted for the inline fallback.

## Non-goals

- No help text changes, no new i18n keys besides the heading of the list.
- The rule that no description stands inline in a form is unchanged.

## Acceptance

```bash
npm run check
```

Expected result: all green; the component tests prove the gathered list, the
order, the de-duplication and the missing inline symbol inside the shell.

## Handoff

- The surfaces outside the shell keep the inline ⓘ by design.
