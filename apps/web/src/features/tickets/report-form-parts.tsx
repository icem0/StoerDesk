import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import type {
  AltchaVerification,
  PublicOpenTicket,
  PublicQrObject,
  PublicReport,
  PublicReportContact,
  PublicTicketComment,
  StandardTextLocale,
} from '@stoerdesk/shared'
import { StatusBadge } from '../../components/status-badge'
// The JSX types of the Altcha web component (`<altcha-widget>`).
import type {} from 'altcha/types/react'

import type { FaultCatalogEntry } from './use-fault-catalog'
import { HelpPopover } from '../../components/help-popover'
import { helpTriggerClass } from '../../components/help-trigger'
import {
  addressLine,
  TEXT_MAX_LENGTH,
  verificationOf,
  type AltchaChallenge,
} from './report-form-helpers'

/**
 * The presentational parts of the public report form, split out of
 * `report-form-page.tsx` (WP-M60-13): the object header, the fault chips, the
 * title, the free text, the contact fields, the Altcha widget, the confirmation,
 * the duplicate hint and the confirmation of a comment. Each part takes its
 * state through props; the state itself stays in `ReportFormPage`.
 */

export function ObjectHeader({ object }: { object: PublicQrObject }) {
  const address = addressLine(object)

  return (
    <section className="flex flex-col gap-1 panel p-4">
      <p className="text-xs uppercase tracking-wide text-slate-400">{object.objectNo}</p>
      <h1 className="text-xl font-semibold">{object.name}</h1>
      {address !== '' ? <p className="text-sm text-slate-400">{address}</p> : null}
    </section>
  )
}

export function FaultChips({
  entries,
  selected,
  onToggle,
}: {
  entries: FaultCatalogEntry[]
  selected: string[]
  onToggle: (key: string) => void
}) {
  const { t } = useTranslation('ticket')

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-medium">
        <span className="inline-flex items-center gap-1">
          {t('report.faults.label')}
          <HelpPopover
            className={helpTriggerClass}
            topic={t('report.faults.label')}
            text={t('report.faults.hint')}
          />
        </span>
      </legend>
      <div className="flex flex-wrap gap-2">
        {entries.map((entry) => {
          const active = selected.includes(entry.key)

          return (
            <button
              aria-pressed={active}
              className={`min-h-11 rounded-full border px-4 text-sm ${
                active
                  ? 'border-sky-400 bg-sky-600/20 text-sky-100'
                  : 'border-slate-700 bg-slate-900 text-slate-300'
              }`}
              key={entry.key}
              type="button"
              onClick={() => onToggle(entry.key)}
            >
              {entry.text}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

/** Optional short title of the report (WP-M2-90c) — only when `titleEnabled`. */
export function TitleField({
  value,
  onChange,
}: {
  value: string
  onChange: (value: string) => void
}) {
  const { t } = useTranslation('ticket')

  return (
    <div className="flex flex-col gap-1 text-sm">
      <label htmlFor="report-title">{t('report.titleField.label')}</label>
      <input
        className="min-h-11 rounded bg-slate-900 p-2 text-slate-100"
        id="report-title"
        maxLength={200}
        name="title"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  )
}

export function FreeText({
  value,
  onChange,
}: {
  value: string
  onChange: (value: string) => void
}) {
  const { t } = useTranslation('ticket')

  return (
    <div className="flex flex-col gap-1 text-sm">
      <label htmlFor="report-text">{t('report.text.label')}</label>
      <textarea
        className="min-h-28 rounded bg-slate-900 p-2 text-slate-100"
        id="report-text"
        maxLength={TEXT_MAX_LENGTH}
        name="text"
        rows={5}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      <span className="text-xs text-slate-400">
        {t('report.text.counter', { used: value.length, max: TEXT_MAX_LENGTH })}
      </span>
    </div>
  )
}

export function ContactFields({
  contact,
  onChange,
}: {
  contact: PublicReportContact
  onChange: (contact: PublicReportContact) => void
}) {
  const { t } = useTranslation('ticket')

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-1">
        <span className="text-sm font-medium">{t('report.contact.title')}</span>
        <HelpPopover
          className={helpTriggerClass}
          topic={t('report.contact.title')}
          text={t('report.contact.hint')}
        />
      </div>
      {/* ADR-0082 §3: first and last name, the shape of the Ansprechpartner of BMAcloud. */}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          {t('report.contact.givenName')}
          <input
            className="min-h-11 rounded bg-slate-900 p-2 text-slate-100"
            name="contactGivenName"
            autoComplete="given-name"
            value={contact.givenName ?? ''}
            onChange={(event) =>
              onChange({ ...contact, givenName: event.target.value, name: undefined })
            }
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          {t('report.contact.familyName')}
          <input
            className="min-h-11 rounded bg-slate-900 p-2 text-slate-100"
            name="contactFamilyName"
            autoComplete="family-name"
            value={contact.familyName ?? ''}
            onChange={(event) =>
              onChange({ ...contact, familyName: event.target.value, name: undefined })
            }
          />
        </label>
      </div>
      <label className="flex flex-col gap-1 text-sm">
        {t('report.contact.phone')}
        <input
          className="min-h-11 rounded bg-slate-900 p-2 text-slate-100"
          name="contactPhone"
          type="tel"
          autoComplete="tel"
          value={contact.phone ?? ''}
          onChange={(event) => onChange({ ...contact, phone: event.target.value })}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        {t('report.contact.email')}
        <input
          className="min-h-11 rounded bg-slate-900 p-2 text-slate-100"
          name="contactEmail"
          type="email"
          autoComplete="email"
          value={contact.email ?? ''}
          onChange={(event) => onChange({ ...contact, email: event.target.value })}
        />
      </label>
      <p className="text-xs text-slate-500">{t('report.contact.privacy')}</p>
    </div>
  )
}

/**
 * The Altcha widget of the public form (`specs/06-report-form.md` §7.6, WP-M2-07d).
 *
 * The widget is a third-party web component: the `altcha` package registers
 * `<altcha-widget>` and it is loaded **only** when the server asked for a captcha.
 * The challenge of the API is handed over as its `challenge` attribute, and the
 * solved proof of work arrives as the `verified` event with a base64 payload.
 */
export function AltchaCaptcha({
  challenge,
  onVerified,
}: {
  challenge: AltchaChallenge
  onVerified: (verification: AltchaVerification) => void
}) {
  const { t, i18n } = useTranslation('ticket')
  const widgetRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const widget = widgetRef.current

    if (widget === null) {
      return undefined
    }

    // The widget and its translations are loaded on demand: a reporter of a normal
    // report never downloads them.
    const language = i18n.language === 'en' ? 'en' : 'de'

    void import('altcha').catch(() => undefined)

    if (language === 'en') {
      void import('altcha/i18n/en').catch(() => undefined)
    } else {
      void import('altcha/i18n/de').catch(() => undefined)
    }

    widget.setAttribute('challenge', JSON.stringify(challenge))
    widget.setAttribute('language', language)

    const handleVerified = (event: Event) => {
      const detail = (event as CustomEvent<{ payload?: string }>).detail
      const verification =
        typeof detail?.payload === 'string' ? verificationOf(detail.payload) : undefined

      if (verification !== undefined) {
        onVerified(verification)
      }
    }

    widget.addEventListener('verified', handleVerified)

    return () => {
      widget.removeEventListener('verified', handleVerified)
    }
  }, [challenge, i18n.language, onVerified])

  return (
    <div className="flex flex-col gap-1">
      <p className="text-sm">{t('report.spam.captcha')}</p>
      <div className="min-h-11">
        <altcha-widget ref={widgetRef} />
      </div>
    </div>
  )
}

export function Confirmation({
  report,
  locale,
}: {
  report: PublicReport
  locale: StandardTextLocale
}) {
  const { t } = useTranslation('ticket')
  const deadline = new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(report.deadlineAt))
  const statusHref = `/s/${report.statusToken}`

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-emerald-800 bg-emerald-950/40 p-4">
      <h1 className="text-xl font-semibold">{t('report.done.title')}</h1>
      <p className="text-sm text-slate-300">{t('report.done.lead')}</p>
      <p className="text-lg font-medium" data-testid="report-ticket-no">
        {t('report.done.ticketNo', { ticketNo: report.ticketNo })}
      </p>
      <p className="text-sm text-slate-400">{t('report.done.deadline', { deadline })}</p>
      {report.photoCount > 0 ? (
        <p className="text-sm text-slate-400">
          {t('report.done.photoCount', { count: report.photoCount })}
        </p>
      ) : null}
      {report.clockSkewed ? (
        <p className="text-sm text-amber-300">{t('report.done.clockSkewed')}</p>
      ) : null}
      <Link
        className="min-h-11 inline-flex items-center justify-center rounded bg-sky-700 px-4 font-medium text-white"
        data-testid="report-status-link"
        to={statusHref}
      >
        {t('report.done.statusLink')}
      </Link>
    </section>
  )
}

/**
 * The duplicate hint of the public form (`specs/06-report-form.md` §7.8, WP-M2-08).
 *
 * The plan asks for the two answers of §10: "report anyway" creates a new
 * ticket, "add to existing" appends the text of the reporter to the open ticket
 * as a comment event. The hint is a notice, not a blocker: the send button of
 * the form stays the way to report a malfunction.
 */
export function DuplicateHint({
  tickets,
  locale,
  onAdd,
  onCreateAnyway,
  pending,
}: {
  tickets: PublicOpenTicket[]
  locale: StandardTextLocale
  onAdd: (ticket: PublicOpenTicket) => void
  onCreateAnyway: () => void
  pending: boolean
}) {
  const { t } = useTranslation('ticket')
  const format = (value: string) =>
    new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(
      new Date(value),
    )

  return (
    <section
      className="flex flex-col gap-3 rounded-lg border border-amber-700 bg-amber-950/30 p-4"
      data-testid="duplicate-hint"
    >
      <p className="text-sm font-semibold text-amber-200">{t('report.duplicate.title')}</p>
      <p className="text-sm text-amber-100/80">{t('report.duplicate.hint')}</p>

      <ul className="flex flex-col gap-2">
        {tickets.map((ticket) => (
          <li
            className="flex flex-wrap items-center justify-between gap-2 text-sm"
            key={ticket.ticketId}
          >
            <span className="flex flex-col">
              <span>
                {t('report.duplicate.ticket', {
                  ticketNo: ticket.ticketNo,
                  reportedAt: format(ticket.reportedAt),
                })}
              </span>
              <span className="text-xs text-amber-100/70">
                <StatusBadge size="sm" status={ticket.status} />
              </span>
            </span>
            <button
              className="min-h-11 rounded border border-amber-500 px-3 text-amber-100 disabled:opacity-50"
              disabled={pending}
              type="button"
              onClick={() => onAdd(ticket)}
            >
              {t('report.duplicate.add')}
            </button>
          </li>
        ))}
      </ul>

      <button
        className="min-h-11 rounded bg-slate-700 px-3 text-slate-100 disabled:opacity-50"
        disabled={pending}
        type="button"
        onClick={onCreateAnyway}
      >
        {t('report.duplicate.createAnyway')}
      </button>
    </section>
  )
}

/** The confirmation of the "add to existing" path — no new ticket was created. */
export function CommentConfirmation({
  comment,
  locale,
}: {
  comment: PublicTicketComment
  locale: StandardTextLocale
}) {
  const { t } = useTranslation('ticket')
  const at = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(comment.at),
  )

  return (
    <section
      className="flex flex-col gap-3 rounded-lg border border-emerald-800 bg-emerald-950/40 p-4"
      data-testid="duplicate-comment-done"
    >
      <h1 className="text-xl font-semibold">{t('report.duplicate.addedTitle')}</h1>
      <p className="text-sm text-slate-300">{t('report.duplicate.addedLead')}</p>
      <p className="text-lg font-medium">
        {t('report.duplicate.added', { ticketNo: comment.ticketNo })}
      </p>
      <p className="text-sm text-slate-400">{t('report.duplicate.addedAt', { at })}</p>
    </section>
  )
}
