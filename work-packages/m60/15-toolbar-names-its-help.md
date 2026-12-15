# WP-M60-15: the toolbar names its help and the settings symbol is a cog

format: ctx-256k
status: done
depends-on: WP-M60-04c
phase: 60
milestone: m60
context-budget: 40k tokens
spec: specs/13-ui.md
spec-lines: 40
changed-lines: 140

files-read:

- specs/13-ui.md §14.13
- docs/DECISIONS/0060-an-explanation-of-a-place-is-a-help-popover.md
- apps/web/src/components/help-popover.tsx
- apps/web/src/components/page-help.tsx
- apps/web/src/components/Shell.tsx
- apps/web/src/settings/settings-menu.tsx

files-write:

- apps/web/src/components/icon.tsx
- apps/web/src/components/help-popover.tsx
- apps/web/src/components/help-trigger.ts
- apps/web/src/components/page-help.tsx
- apps/web/src/components/Shell.tsx
- apps/web/src/settings/settings-menu.tsx
- apps/web/src/i18n/locales/de/help.json
- apps/web/src/i18n/locales/en/help.json
- apps/web/src/components/__tests__/help-popover.test.tsx
- apps/web/src/components/__tests__/page-help.test.tsx

interfaces:

- `HelpPopover({ text, label?, buttonLabel?, heading?, showChevron?, className? })`
- `helpTriggerClass`

## Task

The office gave two beauty corrections: the settings gear read as a sun at
20 px, and the small ⓘ circles were neither found nor placed with thought.
The page help of §14.13 already changed with the page, but it was a bare glyph
beside the version.

1. The settings access of the shell wears a six-tooth cog instead of the
   feather gear and names itself „Einstellungen“ from the width of a tablet on.
2. The page-level help becomes a button with the visible label „Hilfe“ and a
   chevron; its dropdown carries the explanation of the active page under a
   small heading. A page that explains itself still carries none.
3. Every inline ⓘ wears the shared visible circle: a border, the background of
   the surface, a 24 px symbol in a 44 px touch target. The settings menu uses
   the same class instead of its own.
4. The panel aligns its edge with the edge of the screen the trigger stands on
   and grows to 360 px, so the explanation of the page opens away from the
   window edge instead of being clamped over the trigger.
5. The German and English texts carry the new label, the heading and the name
   of an open trigger; the tests prove the labeled button, the heading and the
   close name.

## Non-goals

- The mechanism of ADR-0060 (openable panel, never a hover) does not change.
- No page gains or loses its page help; the map stays as it is.
- No new route, no data model, no instance setting.

## Acceptance

```bash
npm run check
```

Expected result: all green; the two component tests prove the labeled trigger
and the heading.

## Handoff

- Files changed: the shell, the help components, the settings menu, the help
  locales of both languages and their tests.
- Interfaces added: `buttonLabel`, `heading` and `showChevron` on
  `HelpPopover`.
- Verified: `npm run check`, `npm run build` and `npm run i18n:check`.
- Follow-up WP: none.
- Open question: none.
