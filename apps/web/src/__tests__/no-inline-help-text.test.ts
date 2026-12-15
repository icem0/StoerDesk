import { describe, expect, it } from 'vitest'

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

/**
 * A description of a form never stands as text inside the form (`specs/13-ui.md`
 * §14.13, ADR-0060): the explanation of a field, a section or a page opens in
 * the panel of its ⓘ (`HelpPopover`). Inline descriptions crept back into the
 * administration twice (`/admin/email`, 2026-12-01), so this guard reads the
 * sources of the whole web app (administration, settings, features, components
 * and routes since WP-M60-04) and fails on every `hint`/`help`/`description`/`intro` key that is rendered as a child of the markup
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
  // the consent banner must show its information before a choice (ADR-0084)
  'consent.intro',
  'consent.necessaryHint',
  // the web push help page is itself the explanation; its paragraphs are the content
  'help.webpush.hint',
  'help.webpush.generateHint',
  'help.webpush.envHint',
  'help.webpush.restartHint',
  // a pointer that carries a link to another page: a link cannot sit in the panel
  'sticker.lookHint',
  'report.contact.loginHint',
  // the caption of a QR code, read while scanning it
  'ntfy.appHint',
  'notifications.webpush.qrHint',
  // warnings and states of the report form and its landing page
  'report.duplicate.hint',
  'report.trainedPerson.emailNotificationsHint',
  'report.landing.openHint',
  // the captcha of the customer portal names the step before its widget (WP-M61-01)
  'auth.captcha.hint',
  // field labels whose key names the field „Beschreibung“, not a description
  'internal.create.fields.description',
  'detail.field.description',
  'pdf.fieldDescription',
  // the escalation part of the ticket detail belongs to phase 45 and stays as it is
  'detail.escalation.hint',
  // the not-found state
  'app.notFound.hint',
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
  /^\s*(?:<[a-z][a-z0-9]*\b[^>]*>)?\{\s*\w*t\(\s*['`]([\w.:-]*(?:hint|help|description|intro)[\w]*)['`]/i

describe('descriptions of the web app', () => {
  it('stand behind an info symbol, never inline in a form', () => {
    const root = webRoot()
    const offenders: string[] = []

    for (const dir of ['src/admin', 'src/settings', 'src/features', 'src/components', 'src/routes']) {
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
