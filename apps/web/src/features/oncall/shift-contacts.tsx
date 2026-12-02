import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toZonedTime } from 'date-fns-tz'
import { ONCALL_TIMEZONE } from '@stoerdesk/shared'

import { apiFetch } from '../../lib/api'

/**
 * The contacts of one shift (`specs/04-oncall.md` §4a.11.2, ADR-0072,
 * WP-M50-04): who has the shift and which mobile number he has, and who has
 * the overlapping shifts — the administration, the security technology and the
 * electrical emergency service of the same hours work together and need each
 * other's numbers. A number is a `tel:` link, so a phone dials it at once.
 *
 * The route answers only to a role with `oncall.read_names`; the dialog
 * renders the block only for such a role.
 */

type Contact = {
  id: string
  givenName: string
  familyName: string
  email: string
  mobilePhone: string | null
}

type ContactsResponse = {
  technician: Contact | null
  overlapping: {
    id: string
    poolName: string
    state: string
    startsAt: string
    endsAt: string
    technician: Contact
  }[]
}

function nameOf(contact: Contact): string {
  const name = `${contact.givenName} ${contact.familyName}`.trim()

  return name === '' ? contact.email : name
}

function formatLocal(value: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: ONCALL_TIMEZONE,
  }).format(toZonedTime(new Date(value), ONCALL_TIMEZONE))
}

function PhoneOf(props: { contact: Contact }) {
  const { t } = useTranslation('oncall')

  if (props.contact.mobilePhone === null) {
    return <span className="text-slate-500">{t('contacts.noPhone')}</span>
  }

  return (
    <a
      className="text-accent-300 underline hover:text-accent-200"
      href={`tel:${props.contact.mobilePhone.replace(/[^0-9+]/g, '')}`}
    >
      {props.contact.mobilePhone}
    </a>
  )
}

export function ShiftContacts(props: { shiftId: string }) {
  const { t, i18n } = useTranslation('oncall')
  const contacts = useQuery({
    queryKey: ['oncall', 'shift-contacts', props.shiftId],
    // An answer of another shape (an older server) reads as no contact.
    queryFn: async (): Promise<ContactsResponse> => {
      const answer = await apiFetch<Partial<ContactsResponse>>(
        `/v1/oncall/shifts/${props.shiftId}/contacts`,
      )

      return {
        technician: answer.technician ?? null,
        overlapping: Array.isArray(answer.overlapping) ? answer.overlapping : [],
      }
    },
    retry: false,
  })

  return (
    <section className="mt-4 rounded border border-slate-700 bg-slate-950/40 p-3 text-sm">
      <h3 className="font-semibold text-slate-200">{t('contacts.title')}</h3>
      {contacts.isPending ? <p className="mt-1 text-slate-400">{t('admin.loading')}</p> : null}
      {contacts.isError ? (
        <p className="mt-1 text-rose-400" role="alert">
          {t('contacts.error')}
        </p>
      ) : null}
      {contacts.data ? (
        <>
          <p className="mt-1">
            <span className="text-slate-400">{t('contacts.technician')}: </span>
            {contacts.data.technician === null ? (
              <span>{t('readiness.unassigned')}</span>
            ) : (
              <>
                <span className="text-slate-100">{nameOf(contacts.data.technician)}</span>
                {' · '}
                <PhoneOf contact={contacts.data.technician} />
              </>
            )}
          </p>
          <h4 className="mt-3 text-xs font-semibold uppercase tracking-wide text-slate-400">
            {t('contacts.overlapping')}
          </h4>
          {contacts.data.overlapping.length === 0 ? (
            <p className="mt-1 text-slate-400">{t('contacts.noOverlap')}</p>
          ) : (
            <ul className="mt-1 flex flex-col gap-1">
              {contacts.data.overlapping.map((entry) => (
                <li className="rounded border border-slate-800 p-2" key={entry.id}>
                  <span className="font-medium text-slate-100">{entry.poolName}</span>
                  <span className="ml-2 text-xs text-slate-400">
                    {formatLocal(entry.startsAt, i18n.language)} –{' '}
                    {formatLocal(entry.endsAt, i18n.language)} ·{' '}
                    {t(`admin.state.${entry.state}`)}
                  </span>
                  <div>
                    {nameOf(entry.technician)} · <PhoneOf contact={entry.technician} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : null}
    </section>
  )
}
