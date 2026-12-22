import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { publicReportContactSchema, qrTokenSchema } from '@stoerdesk/shared'
import type {
  AltchaVerification,
  ObjectContact,
  PublicOpenTicket,
  PublicReport,
  PublicReportContact,
  PublicReportRequest,
  PublicTicketComment,
} from '@stoerdesk/shared'

import { ApiError, apiFetch } from '../../lib/api'
import { enqueueReport, outboxAvailable, queuedReports, replayOutbox } from '../../lib/outbox'
import { ContactPicker } from './contact-picker'
import { PhotoUpload } from './photo-upload'
import { usePublicFaultCatalog } from './use-fault-catalog'
import { LegalFooter } from '../legal/legal-footer'
import { ReportRegistration } from './report-registration'
import {
  errorMessage,
  jsonHeaders,
  localeOf,
  useAltchaChallenge,
  useLegalComplete,
  useOpenTickets,
  usePublicQr,
  useRegistrationAvailable,
} from './report-form-helpers'
import {
  AltchaCaptcha,
  CommentConfirmation,
  Confirmation,
  ContactFields,
  DuplicateHint,
  FaultChips,
  FreeText,
  ObjectHeader,
  TitleField,
} from './report-form-parts'

/**
 * Public report form at `/m/:token` (`specs/06-report-form.md` §7.1–§7.3, WP-M2-05).
 *
 * A reporter arrives from a QR code with no session, so this page is **not** a child of
 * the `Shell` — it must never show the login form. The token is resolved through
 * `GET /api/v1/public/qr/:token` first, so the submit body always carries the current
 * token of a retired one (§7.3), and one `client_uuid` per opened form makes a retry
 * idempotent (§7.3.3). Photos are compressed client-side by WP-M2-05b, the status page
 * `/s/:token` is WP-M2-06.
 *
 * The spam protection of §7.6 is WP-M2-07d: the body always carries the hidden
 * honeypot `website`, and the Altcha widget only appears after the server answered
 * `400 captcha_required` — a normal report never sees a captcha. WP-M9-37 threads
 * the same fields through the public comment path and shows the API's `403
 * comment_status_token_mismatch` notice.
 */

export function ReportFormPage() {
  const { t, i18n } = useTranslation('ticket')
  const { token: pathToken } = useParams<{ token: string }>()
  const pathTokenValue = pathToken ?? ''
  const tokenIsValid = qrTokenSchema.safeParse(pathTokenValue).success
  const qr = usePublicQr(pathTokenValue)
  const locale = localeOf(i18n.language)
  const catalog = usePublicFaultCatalog(locale)
  const [photos, setPhotos] = useState<string[]>([])
  const [contact, setContact] = useState<PublicReportContact>({
    name: undefined,
    givenName: '',
    familyName: '',
    phone: '',
    email: '',
  })
  /** ADR-0076 §2: keep the contact for the object — only with the opt-in. */
  const [saveContact, setSaveContact] = useState(false)
  /** ADR-0076 §3: the stored contacts, only for a signed-in user of the object. */
  const storedContacts = useQuery({
    queryKey: ['object-contacts-by-qr', pathTokenValue],
    queryFn: () =>
      apiFetch<{ contacts: ObjectContact[] }>(`/v1/object-contacts/by-qr/${pathTokenValue}`),
    enabled: tokenIsValid,
    retry: false,
  })
  /** The honeypot of §7.6: it stays empty for a human, a filled one flags the report. */
  const [website, setWebsite] = useState('')
  /** The solved proof of work — it is only asked for a suspicious report (§7.6). */
  const [verification, setVerification] = useState<AltchaVerification | undefined>(undefined)
  /** One idempotency key per opened form (§7.3.3): a retry never doubles the ticket. */
  const [clientUuid] = useState(() => globalThis.crypto.randomUUID())
  const [problems, setProblems] = useState<string[]>([])
  const [serverNotice, setServerNotice] = useState<string | undefined>(undefined)
  const [report, setReport] = useState<PublicReport | null>(null)
  /** The answer of the "add to existing" path (§7.8.2) — no new ticket. */
  const [comment, setComment] = useState<PublicTicketComment | null>(null)
  const [pending, setPending] = useState(false)
  /** A report was stored in the outbox while the device was offline. */
  const [offlineSaved, setOfflineSaved] = useState(false)
  /** How many reports wait in the outbox. */
  const [queuedCount, setQueuedCount] = useState(0)

  const refreshQueued = useCallback(async () => {
    if (!outboxAvailable()) {
      setQueuedCount(0)
      return
    }

    const count = (await queuedReports()).length
    setQueuedCount(count)
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      void refreshQueued()
    }, 0)

    return () => clearTimeout(timer)
  }, [refreshQueued])

  const { challenge, request: requestChallenge } = useAltchaChallenge()

  const [faultKeys, setFaultKeys] = useState<string[]>([])
  const [text, setText] = useState('')
  /** §19.6: the confirmation of the reporter that he is the trained person. */
  const [trainedPersonConfirmed, setTrainedPersonConfirmed] = useState(false)
  /** §19.6: the registration of the reporter in the same step. */
  const [register, setRegister] = useState(false)
  /** §19.6: the opt-in of the reporter for the messages about his ticket. */
  const [emailNotifications, setEmailNotifications] = useState(false)
  /** The registration exists only with a mailbox of the instance (§19.3). */
  const registrationAvailable = useRegistrationAvailable()
  const legalComplete = useLegalComplete()
  /** The optional short title of WP-M2-90c — only rendered when `titleEnabled`. */
  const [title, setTitle] = useState('')

  const object = qr.data?.object
  /** WP-M2-90/90b: the object decides whether the form offers the title field. */
  const titleEnabled = qr.data?.titleEnabled === true
  const openTickets = useOpenTickets(qr.data?.token)
  const openTicketList = openTickets.data?.tickets ?? []
  /** The oldest open ticket carries the running fault, so it is the parent (§7.8.3). */
  const duplicateParentId = openTicketList[0]?.ticketId
  /**
   * The landing page already asked about the open ticket and the reporter
   * chose a new report (`?neu=1`, WP-M46-06): the form does not ask again. A
   * direct visit of `/m/:token/neu` still shows the duplicate hint once.
   */
  const [searchParams] = useSearchParams()
  const duplicateDecided = searchParams.get('neu') === '1'

  function toggleFault(key: string) {
    setFaultKeys((current) =>
      current.includes(key) ? current.filter((entry) => entry !== key) : [...current, key],
    )
  }

  /**
   * The client mirror of the server rules of §7.3.2 and §7.8.2. The contact is
   * mandatory for a report and optional for a comment — the office can ask the
   * reporter of the open ticket instead.
   */
  function validate(contactRequired: boolean): string[] {
    const found: string[] = []

    if (text.trim() === '' && faultKeys.length === 0) {
      found.push('report.validation.faultOrText')
    }

    // §19.6: the confirmation of the trained person is always mandatory.
    if (!trainedPersonConfirmed) {
      found.push('report.validation.trainedPersonRequired')
    }

    const hasContact = (contact.phone ?? '').trim() !== '' || (contact.email ?? '').trim() !== ''

    if (contactRequired && !hasContact) {
      found.push('report.validation.contactRequired')
    } else if (hasContact && !publicReportContactSchema.safeParse(contact).success) {
      found.push('report.validation.email')
    }

    return found
  }

  /**
   * Sends the report. `proof` carries the solved captcha of §7.6 — it is only set
   * after the server asked for one, so a normal report never solves a puzzle.
   */
  const sendReport = useCallback(
    async (proof?: AltchaVerification) => {
      const trimmedText = text.trim()
      const body: PublicReportRequest = {
        // The resolved current token, never the scanned one of a retired sticker (§7.3).
        qrToken: qr.data?.token ?? pathTokenValue,
        clientUuid,
        // WP-M2-90c: the trimmed title only when the object enables it and it is filled.
        title: titleEnabled && title.trim() !== '' ? title.trim() : undefined,
        text: trimmedText === '' ? undefined : trimmedText,
        faultTemplateKeys: faultKeys,
        contact,
        reportedAt: new Date().toISOString(),
        locale,
        photos,
        // §7.6: the honeypot travels with every report, empty for a human.
        website,
        verification: proof,
        // §7.8.3: a new report of an object with an open ticket points at it.
        parentTicketId: duplicateParentId,
        // §19.6: the confirmation of the trained person, the opt-in for the
        // messages and the registration in the same step.
        trainedPersonConfirmed,
        emailNotifications: emailNotifications && (contact.email ?? '').trim() !== '',
        saveContact,
        // ADR-0082 §1: the box only marks the wish — the form after the report
        // creates the account with the object link (WP-M57-01).
        register: undefined,
      }

      setProblems([])
      setServerNotice(undefined)
      setPending(true)

      try {
        if (!navigator.onLine) {
          // Offline: persist the report in the outbox and deliver it once the
          // connection returns (WP-M2-09). The `client_uuid` makes a retry
          // idempotent on the server.
          await enqueueReport(body)
          await refreshQueued()
          setOfflineSaved(true)
          return
        }

        setReport(
          await apiFetch<PublicReport>('/v1/public/tickets', {
            method: 'POST',
            headers: jsonHeaders,
            body: JSON.stringify(body),
          }),
        )
      } catch (error) {
        // A network failure (not an `ApiError`) means the report could not
        // reach the server — persist it and retry later.
        if (!(error instanceof ApiError)) {
          await enqueueReport(body)
          await refreshQueued()
          setOfflineSaved(true)
          setPending(false)
          return
        }

        setServerNotice(errorMessage(error))

        if (error.code === 'captcha_required') {
          // §7.6: only a suspicious report gets a captcha — the challenge is fetched
          // here and never before.
          try {
            await requestChallenge()
          } catch {
            setServerNotice('report.errors.unknown')
          }
        }
      } finally {
        setPending(false)
      }
    },
    [
      clientUuid,
      contact,
      duplicateParentId,
      faultKeys,
      locale,
      pathTokenValue,
      photos,
      qr.data?.token,
      qr.data?.titleEnabled,
      refreshQueued,
      requestChallenge,
      text,
      title,
      website,
      trainedPersonConfirmed,
      emailNotifications,
      saveContact,
    ],
  )

  /** The solved captcha is sent right away — the reporter does not press twice. */
  const handleVerified = useCallback(
    (proof: AltchaVerification) => {
      setVerification(proof)
      void sendReport(proof)
    },
    [sendReport],
  )

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    // Client mirror of the server `422`s of §7.3.2, so the reporter sees the rule before
    // the round trip; the server still decides over the same schema.
    const found = validate(true)

    if (found.length > 0) {
      setProblems(found)
      setServerNotice(undefined)

      return
    }

    await sendReport(verification)
  }

  /**
   * "Trotzdem neu" (§7.8.3): the report is created anyway and points at the open
   * ticket of the object, so the office sees that it is a duplicate.
   */
  async function createAnyway() {
    const found = validate(true)

    if (found.length > 0) {
      setProblems(found)
      setServerNotice(undefined)

      return
    }

    await sendReport(verification)
  }

  /**
   * "Ergänzen" (§7.8.2): the text of the reporter is appended to the open ticket
   * as a comment event — no new ticket is created. The contact is optional here;
   * the office can ask the reporter of the open ticket instead.
   */
  async function addToExisting(ticket: PublicOpenTicket) {
    const qrToken = qr.data?.token

    if (qrToken === undefined) {
      return
    }

    const found = validate(false)

    if (found.length > 0) {
      setProblems(found)
      setServerNotice(undefined)

      return
    }

    const trimmedText = text.trim()

    setProblems([])
    setServerNotice(undefined)
    setPending(true)

    try {
      const answer = await apiFetch<PublicTicketComment>(
        `/v1/public/tickets/${encodeURIComponent(ticket.ticketNo)}/comments`,
        {
          method: 'POST',
          headers: jsonHeaders,
          body: JSON.stringify({
            qrToken,
            clientUuid,
            // SEC-004: the API needs the ticket's own status token — the reporter
            // only has it for the ticket they created from this form. For any
            // other open ticket the API answers 403 comment_status_token_mismatch
            // and this form shows the notice.
            statusToken: report?.statusToken ?? qrToken,
            // §7.6: honeypot + captcha ride the same session as the report.
            website,
            verification,
            text: trimmedText === '' ? undefined : trimmedText,
            faultTemplateKeys: faultKeys,
            contact,
            locale,
          }),
        },
      )

      setComment(answer)
    } catch (error) {
      setServerNotice(errorMessage(error))
    } finally {
      setPending(false)
    }
  }

  if (report !== null) {
    return (
      <main className="min-h-dvh bg-slate-950 p-4 text-slate-100">
        <div className="mx-auto flex max-w-xl flex-col gap-4">
          <Confirmation locale={locale} report={report} />
          {register ? (
            <ReportRegistration
              qrToken={qr.data?.token ?? pathTokenValue}
              prefill={{
                name: `${contact.givenName ?? ''} ${contact.familyName ?? ''}`.trim(),
                email: (contact.email ?? '').trim(),
                phone: (contact.phone ?? '').trim(),
              }}
            />
          ) : null}
          <LegalFooter />
        </div>
      </main>
    )
  }

  if (comment !== null) {
    return (
      <main className="min-h-dvh bg-slate-950 p-4 text-slate-100">
        <div className="mx-auto flex max-w-xl flex-col gap-4">
          <CommentConfirmation comment={comment} locale={locale} />
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-dvh bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/80 px-4 py-3">
        <span className="font-semibold tracking-tight">{t('common:app.title')}</span>
      </header>
      <div className="mx-auto flex max-w-xl flex-col gap-4 p-4">
        <h2 className="text-lg font-semibold">{t('report.title')}</h2>

        {!tokenIsValid ? (
          <p className="text-sm text-rose-400" role="alert">
            {t('report.errors.qrTokenInvalid')}
          </p>
        ) : null}

        {tokenIsValid && qr.isPending ? (
          <p className="text-sm text-slate-400">{t('report.loading')}</p>
        ) : null}

        {tokenIsValid && qr.isError ? (
          <p className="text-sm text-rose-400" role="alert">
            {t('report.errors.qr_token_not_found')}
          </p>
        ) : null}

        {object ? (
          <>
            <ObjectHeader object={object} />

            {/* §7.8: the duplicate hint — a notice with the two answers of the plan. */}
            {openTicketList.length > 0 && !duplicateDecided ? (
              <DuplicateHint
                locale={locale}
                onAdd={(ticket) => void addToExisting(ticket)}
                onCreateAnyway={() => void createAnyway()}
                pending={pending}
                tickets={openTicketList}
              />
            ) : null}

            <form className="flex flex-col gap-5 panel p-4" onSubmit={(event) => void submit(event)}>
              <FaultChips entries={catalog} onToggle={toggleFault} selected={faultKeys} />
              {titleEnabled ? <TitleField onChange={setTitle} value={title} /> : null}
              <FreeText onChange={setText} value={text} />
              <PhotoUpload
                photos={photos}
                onAdd={(photo) => setPhotos((current) => [...current, photo])}
                onRemove={(index) =>
                  setPhotos((current) => current.filter((_, position) => position !== index))
                }
              />
              <ContactPicker
                contacts={storedContacts.data?.contacts ?? []}
                id="report-contact-stored"
                onPick={(picked) =>
                  setContact({
                    name: undefined,
                    givenName: picked.givenName,
                    familyName: picked.familyName,
                    phone: picked.phone ?? '',
                    email: picked.email ?? '',
                  })
                }
              />
              <ContactFields contact={contact} onChange={setContact} />
              {legalComplete ? (
                <label className="flex items-start gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={saveContact}
                    data-testid="report-save-contact"
                    onChange={(event) => setSaveContact(event.target.checked)}
                  />
                  <span>{t('report.contact.save')}</span>
                </label>
              ) : null}

              {/* §19.6: the three answers of the reporter — the confirmation of
                  the trained person is always mandatory, the registration needs
                  the address and the opt-in for the messages is greyed out
                  while the address is empty. */}
              <label className="flex items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={trainedPersonConfirmed}
                  onChange={(event) => setTrainedPersonConfirmed(event.target.checked)}
                />
                <span>{t('report.trainedPerson.confirmation')}</span>
              </label>

              {registrationAvailable && legalComplete ? (
                <label className="flex items-start gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={register}
                    onChange={(event) => setRegister(event.target.checked)}
                  />
                  <span>{t('report.trainedPerson.register')}</span>
                </label>
              ) : null}

              {storedContacts.error instanceof ApiError && storedContacts.error.status === 401 ? (
                <p className="text-sm text-slate-400">
                  {t('report.contact.loginHint')}{' '}
                  <Link className="text-sky-300 underline" to="/portal/auth">
                    {t('report.landing.login')}
                  </Link>
                </p>
              ) : null}

              <label className="flex items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={emailNotifications}
                  disabled={(contact.email ?? '').trim() === ''}
                  onChange={(event) => setEmailNotifications(event.target.checked)}
                />
                <span>{t('report.trainedPerson.emailNotifications')}</span>
              </label>

              {(contact.email ?? '').trim() === '' ? (
                <p className="text-xs text-slate-500">
                  {t('report.trainedPerson.emailNotificationsHint')}
                </p>
              ) : null}

              {/* §7.6: the honeypot is invisible for a human — no label, no tab stop. */}
              <input
                aria-hidden="true"
                autoComplete="off"
                className="sr-only"
                name="website"
                tabIndex={-1}
                value={website}
                onChange={(event) => setWebsite(event.target.value)}
              />

              {problems.length > 0 ? (
                <ul className="flex flex-col gap-1 text-sm text-amber-300" role="alert">
                  {problems.map((problem) => (
                    <li key={problem}>{t(problem)}</li>
                  ))}
                </ul>
              ) : null}

              {serverNotice !== undefined ? (
                <p className="text-sm text-rose-400" role="alert">
                  {t(serverNotice)}
                </p>
              ) : null}

              {/* §7.6: the captcha appears only when the server asked for one. */}
              {challenge !== null ? (
                <AltchaCaptcha challenge={challenge} onVerified={handleVerified} />
              ) : null}

              {/* Offline: the report was persisted and waits for delivery. */}
              {offlineSaved ? (
                <p className="text-sm text-sky-300" role="status">
                  {t('report.offline.saved')}
                </p>
              ) : null}

              {/* §7.1 and PLAN §2: the notice sits directly above the send button. */}
              <p className="rounded-lg border border-red-800 bg-red-950/50 p-3 text-sm text-red-200">
                {t('report.emergencyNotice')}
              </p>

              {/* How many reports wait in the outbox (offline path of WP-M2-09). */}
              {queuedCount > 0 ? (
                <p className="text-xs text-sky-300">
                  {t('report.offline.badge', { count: queuedCount })}
                </p>
              ) : null}

              <button
                className="min-h-12 rounded-lg bg-accent-600 px-4 py-3 text-base font-semibold text-white disabled:opacity-50"
                disabled={pending}
                type="submit"
              >
                {pending ? t('report.submitting') : t('report.submit')}
              </button>

              {/* Send everything that is waiting in the outbox right now. */}
              {queuedCount > 0 && navigator.onLine && !pending ? (
                <button
                  className="min-h-12 rounded-lg border border-sky-500 px-4 py-3 text-base font-semibold text-sky-300 disabled:opacity-50"
                  disabled={pending}
                  type="button"
                  onClick={async () => {
                    setPending(true)
                    await replayOutbox()
                    await refreshQueued()
                    setOfflineSaved(false)
                    setPending(false)
                  }}
                >
                  {t('report.offline.sendNow')}
                </button>
              ) : null}
            </form>
          </>
        ) : null}
      </div>
      <LegalFooter />
    </main>
  )
}
