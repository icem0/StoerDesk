import { describe, expect, it } from 'vitest'

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

/**
 * A description of a form never stands as text inside the form (`specs/13-ui.md`
 * §14.13, ADR-0060): the explanation of a field, a section or a page opens in
 * the panel of its ⓘ (`HelpPopover`). Inline descriptions crept back into the
 * administration twice (`/admin/email`, 2026-12-01), so this guard reads the
 * sources of the administration and of the settings and fails on every
 * `hint`/`help`/`description` key that is rendered as a child of the markup
 * instead of being handed to `HelpPopover` as `text`.
 *
 * The allow list holds the texts that must stay visible (§14.13 item 4): the
 * text of a confirmation, the one-time secret panels, a warning, the reason
 * beside a blocked action and the state of a running check. A new entry needs
 * the same kind of reason.
 */

const allowed: ReadonlyArray<string> = [
  // confirmation dialogs and one-time secret panels: the text is the content
  'admin.users.resetPassword.hint',
  'admin.escalation.stage.removeHint',
  'admin.status.removeHint',
  'webhooks.secretHint',
  'apiKeys.tokenHint',
  // warning, reason beside a blocked action, not-found state
  'admin.channels.ntfyTokenHint',
  'admin.swaps.approveHint',
  'admin.channels.channelNotFoundHint',
  // the update panel of the header is a dropdown, not a form; its text is the state
  'admin.update.hint',
  'admin.update.notComparableHint',
  // the validity of a one-time code shown right beside the code
  'notifications.telegram.expiresHint',
]

/** The sources of the web live beside the package, whether the package or the
 *  repository root runs the test. */
function webRoot(): string {
  return existsSync(join(process.cwd(), 'apps/web')) ? join(process.cwd(), 'apps/web') : process.cwd()
}

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) {
      return entry.name === '__tests__' ? [] : sources(path)
    }
    return entry.name.endsWith('.tsx') ? [path] : []
  })
}

/** A line whose markup child is a translated description: a `<p>` that renders a hint key
 *  or a bare translated hint line between tags. */
const inlineDescription =
  /^\s*(?:<[a-z][a-z0-9]*\b[^>]*>)?\{\s*\w*t\(\s*['`]([\w.:-]*(?:hint|help|description)[\w]*)['`]/i

describe('descriptions of the administration', () => {
  it('stand behind an info symbol, never inline in a form', () => {
    const root = webRoot()
    const offenders: string[] = []

    for (const dir of ['src/admin', 'src/settings']) {
      for (const file of sources(join(root, dir))) {
        readFileSync(file, 'utf8')
          .split('\n')
          .forEach((line, index) => {
            const key = inlineDescription.exec(line)?.[1]
            if (key !== undefined && !allowed.includes(key)) {
              offenders.push(`${relative(root, file)}:${index + 1} ${key}`)
            }
          })
      }
    }

    expect(offenders).toEqual([])
  })
})
