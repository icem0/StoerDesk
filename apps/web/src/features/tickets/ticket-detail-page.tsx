import { useCallback, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { DEFAULT_HISTORY_SORT_DIRECTION } from '@stoerdesk/shared'
import type { CommentLocation, DisplaySettingsResponse } from '@stoerdesk/shared'
import type { StandardTextLocale } from '@stoerdesk/shared'
import { isInternalTicketEvent } from '@stoerdesk/shared'
import type { MeResponse } from '@stoerdesk/shared'

import { apiBaseUrl, apiFetch, ApiError } from '../../lib/api'
import { inkOnColor } from '../../lib/readability'
import { useMe, usePermission } from '../../auth/usePermission'
import { useFaultCatalog } from './use-fault-catalog'
import { useInternalActions } from './use-internal-actions'
import { OfflineActionBanner } from './offline-action-banner'
import {
  CommentLocationAttachment,
  LocationRequestStatus,
  LocationSharePanel,
  LocationTrackRunner,
} from './location-share-panel'
import { LocationMap } from './location-map'
import { TicketTimeline } from './ticket-timeline'
import { MentionTextarea, renderMentions, type MentionPerson } from './mention-textarea'
import {
  CommentAttachmentList,
  CommentAttachmentPicker,
  type PendingAttachment,
} from './comment-attachments'
import { HelpPopover } from '../../components/help-popover'
import { helpTriggerClass } from '../../components/help-trigger'
import {
  useTicket,
  formatEventDateTime,
  ACTION_SEGMENTS,
  ACKNOWLEDGE_RESULTS,
  parseAssignTarget,
  formatObjectAddress,
  isHistoryReasonKey,
  mapHref,
  DEFAULT_INTERNAL_COMMENT_COLOR,
  capturePressId,
  type AssignTargetsResponse,
} from './ticket-detail-helpers'

/** The press of a stage that no workflow event reaches (`stages/:key/enter`). */
const STAGE_ENTERED = 'stage_entered'
import { DetailField, DetailTile } from '../../components/detail-tile'
import { StageIcon } from '../../components/stage-icons/stage-icon'
import { StatusBadge, useStatusDisplay } from '../../components/status-badge'

/**
 * Ticket detail page (`PLAN.md` §14, WP-M2-18b / WP-M2-19d / WP-M4-07 / WP-M12-06).
 *
 * Layout per user request:
 * - Header: ticket number + object on the left, status + priority badges on the top
 *   right, next to them the send view as a paper-plane icon button (WP-M14-22) and the cancel
 *   button (WP-M12-09).
 * - Timeline bar directly under the header: "Gemeldet am" left, "Reaktionszeit bis" right,
 *   6 h scale markings below the bar, milestone dots on the bar.
 * - Object row: object name + object number side by side, labels above.
 * - Three fields side by side: Erfasser, Meldender, Quelle with labels above.
 * - Description, photos, history follow below.
 * - Every part of the view stands in the same tile (WP-M72-01): the frame with
 *   the name of its content in the header row and the content below it — the
 *   title, the description, the reported faults, the photos and the history
 *   carry the tile as well, so the page reads as one row of tiles.
 * - The escalation section carries the stages the ticket can still reach as
 *   buttons next to each other (WP-M14-153): the selection was a pulldown, which
 *   a touch screen cannot use well. A click runs the workflow transition of that
 *   milestone with its own form, which opens below the buttons (WP-M13-09). The
 *   refusal is such a stage (WP-M65-01). The actions that are no milestone
 *   (close, reopen, cancel, delete) stay buttons;
 *   the comment goes to the comment route.
 * - A history entry that stays in the house — an internal comment, the firing of
 *   a rule, an escalation note or the delivery of a message — carries a frame in
 *   the colour of the internal entries under „Darstellung", so the office sees at
 *   a glance which rows never left to the customer (WP-M18-01, ADR-0034, ADR-0038).
 * - The top-right hamburger menu is gone (WP-M12-06).
 * - The way back to the list is gone for good (WP-M12-09).
 */

export function TicketDetailPage() {
  const { t, i18n } = useTranslation('ticket')
  const statusDisplay = useStatusDisplay()
  const navigate = useNavigate()
  const { ticketNo } = useParams()
  const [fields, setFields] = useState<Record<string, string>>({})
  /** The flag _Annahme erforderlich_ of the assignment (§7.14, ADR-0039). */
  const [assignAcceptance, setAssignAcceptance] = useState(true)
  const [lastError, setLastError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [selectedAction, setSelectedAction] = useState<string | null>(null)
  /**
   * The stage the office enters (ADR-0087): the key of the stage and the
   * values of its fields. The button of the stage asks the fields of the rule
   * of the stage and the press carries the values.
   */
  const [selectedStageKey, setSelectedStageKey] = useState<string | null>(null)
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({})
  /**
   * The targets the presser chose for the choosable assignments of the stage
   * (key of the action to `kind:id`); an assignment without a choice keeps
   * the target the workflow names.
   */
  const [stageTargets, setStageTargets] = useState<Record<string, string>>({})
  /** The assignment the presser chose when several hold (key of the action). */
  const [stageAssignment, setStageAssignment] = useState<string | null>(null)
  const [lightbox, setLightbox] = useState<{ id: string; url: string; alt?: string } | null>(
    null,
  )
  /** The photos and files of the comment being written (WP-M73-01). */
  const [commentFiles, setCommentFiles] = useState<PendingAttachment[]>([])
  const [stornoOpen, setStornoOpen] = useState(false)
  const [stornoReason, setStornoReason] = useState('')
  const [stornoMode, setStornoMode] = useState<'cancel' | 'uncancel'>('cancel')
  const [commentConfirmOpen, setCommentConfirmOpen] = useState(false)
  const [internalComment, setInternalComment] = useState(false)
  /**
   * The position of the colleague the comment carries (`specs/20-location-sharing.md`
   * §20.8, ADR-0089, WP-M71-07): `null` — the comment carries no position.
   */
  const [commentLocation, setCommentLocation] = useState<CommentLocation | null>(null)
  const [showInternalOverride, setShowInternalOverride] = useState<boolean | null>(null)
  // The colleagues the comment text mentions with `@` (ADR-0085).
  const [mentionIds, setMentionIds] = useState<string[]>([])
  const changeMentions = useCallback((ids: string[]) => setMentionIds(ids), [])
  const [detectedErrorKeysSelected, setDetectedErrorKeysSelected] = useState<string[]>([])
  const [detectedErrorsOptions, setDetectedErrorsOptions] = useState<{
    key: string
    labelDe: string
    labelEn: string
  }[]>([])

  useEffect(() => {
    if (notice === null) {
      return
    }
    const timeout = window.setTimeout(() => setNotice(null), 4000)
    return () => window.clearTimeout(timeout)
  }, [notice])

  useEffect(() => {
    if (selectedAction !== 'closed') return

    void (async () => {
      try {
        const data = await apiFetch<{ detectedErrors: { key: string; labelDe: string; labelEn: string; archivedAt: string | null; createdAt: string; updatedAt: string }[] }>(
          '/v1/detected-errors',
        )
        setDetectedErrorsOptions(
          data.detectedErrors
            .filter((e) => e.archivedAt === null)
            .map((e) => ({ key: e.key, labelDe: e.labelDe, labelEn: e.labelEn })),
        )
      } catch {
        setDetectedErrorsOptions([])
      }
    })()
  }, [selectedAction])

  const ticketQuery = useTicket(ticketNo)
  const me = useMe()
  const queryClient = useQueryClient()
  const saveShowInternal = useMutation({
    mutationFn: (value: boolean) =>
      apiFetch<unknown>('/v1/users/me', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ historyShowInternal: value }),
      }),
    onSuccess: (_answer, value) => {
      queryClient.setQueryData<MeResponse>(['me'], (current) =>
        current === undefined
          ? current
          : { ...current, user: { ...current.user, historyShowInternal: value } },
      )
    },
  })
  const toggleShowInternal = (value: boolean) => {
    setShowInternalOverride(value)
    saveShowInternal.mutate(value)
  }
  const mayDelete = usePermission('ticket.delete')
  const mayWriteInternal = usePermission('ticket.comment.internal')
  const { queueAction, deliverNow, discard, pendingCount, rows } = useInternalActions(ticketNo ?? '')

  // The colour of the internal comment (ADR-0034): a presentation value of the
  // instance, every colleague who may read a ticket may read it.
  const display = useQuery({
    queryKey: ['settings', 'display'],
    queryFn: () => apiFetch<DisplaySettingsResponse>('/v1/settings/display'),
    retry: false,
  })

  // The list after `@` in the comment field (ADR-0085).
  const mentionable = useQuery({
    queryKey: ['tickets', 'mentionable'],
    queryFn: async () => {
      const answer = await apiFetch<{ users?: MentionPerson[] }>('/v1/tickets/mentionable')

      return Array.isArray(answer.users) ? answer.users : []
    },
    retry: false,
    staleTime: 5 * 60 * 1000,
  })

  /**
   * The whole stage chain of the installation (`GET /api/v1/escalation-stages`,
   * §7.9): the ticket history names the stage of a firing with the display name
   * the administration maintains and spares the firing of the first stage — the
   * arrival of the ticket (§7.11, WP-M14-152c).
   */
  const stageChain = useQuery({
    queryKey: ['escalation', 'stages'],
    queryFn: () =>
      apiFetch<{
        stages: { key: string; names: Record<string, string>; predecessor: string | null }[]
      }>('/v1/escalation-stages'),
    retry: false,
  })

  /**
   * The targets the assignment can name (`GET /api/v1/ticket-assign-targets`,
   * §7.14): the readiness pools, the user groups and the technicians — loaded
   * only while the assignment panel is open.
   */
    /**
   * The selected stage lets the presser choose the target of an assignment:
   * the select needs the targets of the installation.
   */
  const stageChoosesTarget =
    selectedStageKey !== null &&
    (ticketQuery.data?.availableStages ?? []).some(
      (stage) =>
        stage.key === selectedStageKey &&
        (stage.assignments ?? []).some((assignment) => assignment.choosable),
    )

const assignTargets = useQuery({
    queryKey: ['tickets', 'assign-targets'],
    queryFn: () => apiFetch<AssignTargetsResponse>('/v1/ticket-assign-targets'),
    // The manual assignment and a stage whose assignment lets the presser
    // choose the target need the targets of the installation.
    enabled: selectedAction === 'assigned' || stageChoosesTarget,
    retry: false,
  })

  const internalCommentColor = display.data?.internalCommentColor ?? DEFAULT_INTERNAL_COMMENT_COLOR

  const locale = (i18n.language === 'en' ? 'en' : 'de') as StandardTextLocale
  const catalog = useFaultCatalog(locale)
  const labels = Object.fromEntries(catalog.map((entry) => [entry.key, entry.text]))

  /**
   * The assigned technician answers the assignment (§7.14, ADR-0039,
   * ADR-0057): the acceptance or the refusal — a refusal passes the ticket to
   * the next member of the target of the assignment.
   */
  async function handleAssignmentAnswer(answer: 'accepted' | 'declined'): Promise<boolean> {
    if (ticketNo === undefined) return false

    try {
      await apiFetch<never>(`/v1/tickets/${ticketNo}/assignment-answer`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ answer }),
      })
      void ticketQuery.refetch()
      setLastError(null)
      return true
    } catch (error) {
      if (error instanceof ApiError) {
        setLastError(actionErrorMessage(error.code, error.params))
        return false
      }

      throw error
    }
  }

  async function handleAction(event: string, body?: Record<string, unknown>): Promise<boolean> {
    if (ticketNo === undefined) return false

    // A stage no workflow event reaches is entered through its own route.
    const segment =
      event === STAGE_ENTERED && selectedStageKey !== null
        ? `stages/${encodeURIComponent(selectedStageKey)}/enter`
        : ACTION_SEGMENTS[event]

    if (segment === undefined) return false

    // The fields of the stage (ADR-0087): the office fills them and the press
    // carries the values. A required field that is empty refuses the press —
    // the server checks it again.
    if (missingField) {
      setLastError(t('detail.errors.field_required'))
      return false
    }

    const values = stageFields.map((field) => ({
      key: field.key,
      value: (fieldValues[field.key] ?? '').trim(),
    }))
    // Several assignments hold: the presser chooses one, and only that one
    // runs (owner 2026-12-18).
    const severalAssignments = stageAssignmentList.length > 1

    if (severalAssignments && stageAssignment === null) {
      setLastError(t('detail.errors.assignment_required'))
      return false
    }

    // The targets the presser chose for the choosable assignments of the stage.
    const targets = stageAssignmentList.flatMap((assignment) => {
      if (severalAssignments && assignment.key !== stageAssignment) {
        return []
      }

      const chosen = assignment.choosable ? stageTargets[assignment.key] : undefined
      const target = chosen === undefined ? null : parseAssignTarget(chosen)

      return target === null ? [] : [{ key: assignment.key, target }]
    })

    // The comment route requires an idempotency key; the outbox replay sends the
    // same shape (`outbox.ts`), so both paths share one receipt per write.
    const payload = {
      ...(body ?? {}),
      ...(values.length === 0 ? {} : { fields: values }),
      ...(targets.length === 0 ? {} : { targets }),
      ...(severalAssignments && stageAssignment !== null ? { assignment: stageAssignment } : {}),
      ...(segment === 'comments' || segment === 'comments/internal'
        ? { clientUuid: crypto.randomUUID() }
        : {}),
    }

    try {
      await apiFetch<never>(`/v1/tickets/${ticketNo}/${segment}`, {
        method: 'POST',
        ...(payload === undefined
          ? {}
          : {
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify(payload),
            }),
      })
      void ticketQuery.refetch()
      setLastError(null)
      setFields({})
      setFieldValues({})
      setStageTargets({})
      setStageAssignment(null)
      setSelectedStageKey(null)
      setSelectedAction(null)
      return true
    } catch (error) {
      if (error instanceof ApiError) {
        setLastError(actionErrorMessage(error.code, error.params))
        return false
      }
      // A comment with a position needs the network (ADR-0089 decision 10): a
      // position that is minutes old is of no use, so it is never queued
      // offline — the colleague reads it again when the network is back.
      if (body?.location !== undefined) {
        setLastError(t('detail.comment.locationNeedsNetwork'))
        return false
      }
      // The press of a stage without a workflow event needs the network.
      if (event === STAGE_ENTERED) {
        setLastError(t('detail.escalation.needsNetwork'))
        return false
      }
      // Network error (no ApiError): queue the write offline and show the
      // queued notice instead of an error (WP-M5-05). The internal comment
      // keeps its own kind — a queued normal comment would be printed with the
      // prepared send view (ADR-0034).
      const actionKind = (
        segment === 'comments'
          ? 'comment'
          : segment === 'comments/internal'
            ? 'internal_comment'
            : segment
      ) as 'acknowledge' | 'comment' | 'internal_comment' | 'decline'
      await queueAction(actionKind, {
        ...(body ?? {}),
        ...(values.length === 0 ? {} : { fields: values }),
      })
      return false
    }
  }

  async function handleDelete(confirmed: string) {
    if (ticketNo === undefined) return

    if (confirmed !== ticketNo) {
      setLastError(t('detail.errors.deleteConfirmMismatch'))
      return
    }

    try {
      await apiFetch<never>(`/v1/tickets/${ticketNo}`, { method: 'DELETE' })
      navigate('/tickets')
    } catch (error) {
      const err = error as { status?: number; code?: string; params?: Record<string, string | number> }
      setLastError(ticketDeleteErrorMessage(err.code, err.params))
    }
  }

  // Workflow action errors never fall back to the delete text (WP-M5-10), and
  // they name their reason (WP-M14-77): the error code of the API becomes a
  // sentence, so the office sees why the action failed instead of the generic
  // notice. A code without a text keeps the generic notice.
  function actionErrorMessage(
    code: string | undefined,
    params: Record<string, string | number> | undefined,
  ): string {
    if (!code) return t('detail.errors.actionFailed')

    if (code === 'invalid_transition') {
      const from = params?.from

      return t('detail.errors.invalid_transition', {
        status:
          typeof from === 'string'
            ? statusDisplay.label(from)
            : t('detail.field.unknown'),
      })
    }

    return t(`detail.errors.${code}`, {
      ...(params ?? {}),
      defaultValue: t('detail.errors.actionFailed'),
    })
  }

  // Translate an API error code into a user-visible message instead of showing
  // a raw code such as `internal_error` (WP-M2-77).
  function ticketDeleteErrorMessage(
    code: string | undefined,
    params: Record<string, string | number> | undefined,
  ): string {
    if (!code) return t('detail.errors.deleteFailed')
    return t(`detail.errors.${code}`, {
      ...(params ?? {}),
      defaultValue: t('detail.errors.deleteFailed'),
    })
  }

  /**
   * Opens the panel of an action. The press of a stage button names the stage
   * (ADR-0087): the panel asks the fields of the rule of the stage above the
   * fields of the workflow event.
   */
  async function handleOption(value: string, stageKey: string | null = null) {
    if (ticketNo === undefined) {
      return
    }
    setLastError(null)

    if (value === 'send') {
      navigate(`/tickets/${ticketNo}/send`)
      return
    }

    if (value === 'cancel' || value === 'uncancel') {
      setStornoMode(value)
      setStornoReason('')
      setStornoOpen(true)
      return
    }

    // Workflow actions render their inline confirmation panel below the buttons
    // (review, assign, accept, close …).
    setSelectedStageKey(stageKey)
    setFieldValues({})
    setStageTargets({})
    setStageAssignment(null)
    setSelectedAction(value === '' ? null : value)
  }

  async function handleStornoConfirm() {
    if (ticketNo === undefined) {
      return
    }
    const reason = stornoReason.trim()
    if (reason.length < 5) {
      setLastError(t('detail.storno.error'))
      return
    }
    setStornoOpen(false)
    setLastError(null)
    void handleAction(stornoMode === 'cancel' ? 'cancelled' : 'uncancelled', {
      reason,
    })
  }

  if (ticketQuery.isPending) {
    return <p className="text-slate-400">{t('detail.loading')}</p>
  }

  if (ticketQuery.isError) {
    return <p className="text-rose-400 text-sm" role="alert">{t('detail.errors.notFound')}</p>
  }

  const ticket = ticketQuery.data?.ticket
  const pinnedFields = ticketQuery.data?.pinnedFields ?? []
  const events = ticketQuery.data?.events ?? []
  const photos = ticketQuery.data?.photos ?? []

  /**
   * The position of a colleague (`specs/20-location-sharing.md` §20.5–§20.7,
   * ADR-0089): the ticket carries the request of the position with its state
   * and — while the visibility lasts — the position of the colleague. The
   * colleague the request names alone sees the panel with his answer; every
   * other reader sees the state of the request.
   */
  const location = ticketQuery.data?.location ?? null
  const myLocationRequest =
    location?.requests.find(
      (request) => request.userId === me.data?.user?.id && request.status === 'pending',
    ) ?? null
  /**
   * The running course of the signed-in colleague (§20.2, WP-M71-08): his
   * device sends the further points while this view stays open.
   */
  const myRunningTrack =
    location?.position !== null &&
    location?.position !== undefined &&
    location.position.mode === 'track' &&
    location.position.userId === me.data?.user?.id
      ? location.position
      : null

  /** The files of the comments, grouped by the comment that carried them (WP-M73-01). */
  const attachmentsByEvent = new Map<string, NonNullable<typeof ticketQuery.data>['attachments']>()
  for (const attachment of ticketQuery.data?.attachments ?? []) {
    const list = attachmentsByEvent.get(attachment.eventId) ?? []
    list.push(attachment)
    attachmentsByEvent.set(attachment.eventId, list)
  }
  const timelineData = ticketQuery.data!.timeline
  const createdEvent = events.find((event) => event.type === 'created')
  const reportedMs = Date.parse(ticket.reportedAt)
  const createdMs =
    createdEvent === undefined ? Number.NaN : Date.parse(createdEvent.createdAt)
  /** A backdated report gets its own marker at the start of the bar (WP-M2-98d). */
  const backdatedReport =
    Number.isFinite(reportedMs) &&
    Number.isFinite(createdMs) &&
    Math.abs(createdMs - reportedMs) > 60_000
  const timelineMarkers = backdatedReport
    ? [{ type: 'reported', at: ticket.reportedAt }, ...timelineData.markers]
    : timelineData.markers

  /**
   * The address of the object as one line and the way into the map app of the
   * device (WP-M62-01). An empty address gets no link — a map of nothing helps
   * nobody.
   */
  const objectAddress = formatObjectAddress({
    street: ticket.objectStreet,
    houseNumber: ticket.objectHouseNumber,
    postalCode: ticket.objectPostalCode,
    city: ticket.objectCity,
  })

  const payloadString = (key: string) => {
    const value = createdEvent?.payload[key]

    return typeof value === 'string' ? value : null
  }
  const reporterChannel = payloadString('reporterChannel')
  const reporterKind = payloadString('reporterKind')
  const channelLabel =
    reporterChannel === null
      ? t('detail.field.unknown')
      : t(`detail.channel.${reporterChannel}`, { defaultValue: reporterChannel })
  const reporterKindLabel =
    reporterKind === null
      ? t('detail.field.unknown')
      : t(`detail.reporterKind.${reporterKind}`, { defaultValue: reporterKind })

  const sourceLabels: Record<string, string> = {
    QR: t('detail.source.qr'),
    INTERNAL: t('detail.source.internal'),
    API: t('detail.source.api'),
  }
  /** Erfasser: name of the user who recorded the ticket, "System" for QR / e-mail reports. */
  const erfasser =
    ticket.recordedBy ??
    (ticket.source === 'QR' ? t('detail.field.system') : t('detail.field.unknown'))
  const quelle = sourceLabels[ticket.source] ?? t('detail.field.unknown')

  /** The stages the ticket can still reach; the server owns the transition map. */
  const availableStages = ticketQuery.data?.availableStages ?? []
  const stageName = (stage: { names: Record<string, string> }): string =>
    stage.names[locale] ?? stage.names.en ?? stage.names.de ?? ''

  const chain = stageChain.isSuccess ? (stageChain.data.stages ?? []) : []
  const chainName = (key: string): string => {
    const stage = chain.find((entry) => entry.key === key)

    return stage === undefined
      ? t('detail.field.unknown')
      : stage.names[locale] ?? stage.names.en ?? stage.names.de ?? t('detail.field.unknown')
  }
  const firstStageKey = chain.find((entry) => entry.predecessor === null)?.key ?? null

  /** The stage key an event payload names, `null` when it carries no stage. */
  const eventStageKey = (payload: Record<string, unknown>): string | null =>
    typeof payload.stageKey === 'string'
      ? payload.stageKey
      : typeof payload.stage === 'string'
        ? payload.stage
        : null

  /**
   * What the escalation configured for a notification row (§11.8, WP-M14-152a,
   * WP-M14-152b): the channel, the addressee of a personal message and the
   * target of the action. The names are display data of the installation — no
   * topic, no token and no address ever arrives in the payload.
   */
  const notificationDetails = (payload: Record<string, unknown>): string | null => {
    const parts: string[] = []

    if (typeof payload.channel === 'string') {
      parts.push(t(`detail.notification.channels.${payload.channel}`, {
        defaultValue: payload.channel,
      }))
    }

    if (typeof payload.recipient === 'string') {
      parts.push(t('detail.notification.recipient', { name: payload.recipient }))
    }

    if (typeof payload.target === 'string') {
      parts.push(t('detail.notification.target', { name: payload.target }))
    }

    return parts.length === 0 ? null : parts.join(' · ')
  }

  /**
   * The firing of the first stage is the arrival of the ticket (§7.11): the audit
   * row and the actions of the rule stay in the database, the history shows no
   * row for it — the report entry already says that the ticket arrived
   * (WP-M14-152c).
   */
  const visibleEvents = events.filter(
    (event) =>
      !(
        event.type === 'escalated' &&
        firstStageKey !== null &&
        eventStageKey(event.payload) === firstStageKey
      ),
  )

  /**
   * The switch „Intern“ above the history (WP-M64-01): the user hides or shows
   * the internal entries. The choice is stored in the own profile, so it follows
   * the account from device to device; until the server answered, the switch
   * shows the value just clicked.
   */
  const hasInternalEvents = visibleEvents.some((event) => isInternalTicketEvent(event.type))
  const showInternal = showInternalOverride ?? me.data?.user?.historyShowInternal ?? true
  const shownEvents = showInternal
    ? visibleEvents
    : visibleEvents.filter((event) => !isInternalTicketEvent(event.type))

  /**
   * The text a stage captured („Text erfassen“) stands inside the entry of the
   * stage that was pressed, not as a comment of its own (WP-M77-02): the entry
   * of the capture names the event of the press. A capture whose press is not
   * in the list (an older entry without the reference) stays a row of its own.
   */
  const shownIds = new Set(shownEvents.map((event) => event.id))
  const capturesByPress = new Map<string, (typeof shownEvents)[number][]>()
  for (const event of shownEvents) {
    const pressId = capturePressId(event.payload)
    if (pressId !== null && pressId !== event.id && shownIds.has(pressId)) {
      capturesByPress.set(pressId, [...(capturesByPress.get(pressId) ?? []), event])
    }
  }
  const historyEvents = shownEvents.filter((event) => {
    const pressId = capturePressId(event.payload)
    return pressId === null || pressId === event.id || !shownIds.has(pressId)
  })

  /**
   * The report row of a backdated ticket is a history row like every other: it
   * sorts by its own time (`reportedAt`) and follows the same direction as the
   * events of the ticket. Pinning it above the list showed an entry of a past
   * day on top of newer ones (WP-M2-98e).
   */
  const historyRows: Array<
    | { kind: 'event'; at: string; event: (typeof historyEvents)[number] }
    | { kind: 'reported'; at: string }
  > = [
    ...historyEvents.map((event) => ({ kind: 'event' as const, at: event.createdAt, event })),
    ...(backdatedReport ? [{ kind: 'reported' as const, at: ticket.reportedAt }] : []),
  ].sort((a, b) => {
    const aTime = Date.parse(a.at)
    const bTime = Date.parse(b.at)
    // The direction of the history under „Darstellung“ applies to the events of
    // the history: 'desc' puts the newest event on top, 'asc' the oldest one.
    const direction = display.data?.historySortDirection ?? DEFAULT_HISTORY_SORT_DIRECTION
    return direction === 'desc' ? bTime - aTime : aTime - bTime
  })

  /**
   * The assignment of the ticket (§7.14, ADR-0039): the technician and the
   * state of the assignment. The assigned technician answers it.
   */
  const assignee = ticket.assignee ?? null
  const assignmentStatus = ticket.assignmentStatus ?? null
  const mayAnswer =
    assignee !== null &&
    assignmentStatus === 'offered' &&
    me.data?.user?.id === assignee.id

  /**
   * Builds the list of workflow entries for the current status. The entries are
   * visible buttons in the escalation/action section; the menu was removed. The
   * send view and the cancel button live in the header (WP-M12-09, WP-M14-22).
   */
  const status = ticket.status

  /**
   * The milestones the ticket can still reach, one button each (WP-M14-153):
   * a selection is hard to use on a touch screen, so the reachable steps stand
   * next to each other. The wording is the wording of the former selection: the
   * name of the milestone, or the name of the step when one milestone is
   * reached by several steps.
   */
  const stageButtons = availableStages.map((stage) => ({
    key: stage.key,
    event: stage.event,
    label: stageName(stage),
    // The symbol of the stage leads the button (owner 2026-12-16).
    icon: stage.icon ?? null,
    // The fields the stage asks when it is entered (ADR-0087): the actions
    // `capture_text` of the rule of the stage.
    fields: stage.fields ?? [],
    // The assignments the press makes: the ticket view names their targets
    // before the press, a choosable one lets the presser choose another.
    assignments: stage.assignments ?? [],
  }))

  /**
   * The fields of the stage the office enters (ADR-0087) and the one that is
   * still empty: a required field has to be filled before the stage is
   * entered.
   */
  const stageFields =
    stageButtons.find((button) => button.key === selectedStageKey)?.fields ?? []
  const stageAssignmentList =
    stageButtons.find((button) => button.key === selectedStageKey)?.assignments ?? []
  const missingField = stageFields.some(
    (field) => field.required && (fieldValues[field.key] ?? '').trim() === '',
  )
  const req = (name: string) => (fields[name] ?? '').trim()

  /**
   * The press of a stage (ADR-0087): a required field of the stage that is
   * empty refuses the press — the panel stays open and the office sees why.
   */
  function guardFields(): boolean {
    // Several assignments hold: the press waits for the choice of one.
    if (stageAssignmentList.length > 1 && stageAssignment === null) {
      setLastError(t('detail.errors.assignment_required'))

      return false
    }

    if (!missingField) {
      return true
    }

    setLastError(t('detail.errors.field_required'))

    return false
  }

  async function submitComment() {
    const text = req('commentText')
    // A comment carries text, a file or a position — one of them or all of
    // them (§20.8, WP-M73-01): a comment with a position and without a text is
    // a valid comment.
    if (text === '' && commentFiles.length === 0 && commentLocation === null) {
      setLastError(t('detail.errors.fieldRequired'))
      return
    }
    setLastError(null)
    // A comment is append-only: it can neither be changed nor be deleted after
    // it was saved (PLAN.md §6.1). The dialog names that before the write.
    setCommentConfirmOpen(true)
  }

  async function saveComment() {
    const text = req('commentText')
    setCommentConfirmOpen(false)
    // The internal comment goes to its own route (ADR-0034): the note of the
    // colleagues never reaches the customer.
    const event = internalComment ? 'internal_commented' : 'commented'

    // The files follow the switch: with „Interner Kommentar“ they are as
    // internal as the text (WP-M73-01).
    const attachments = commentFiles.map((file) => ({ name: file.name, dataUrl: file.dataUrl }))

    const body = {
      text,
      ...(mentionIds.length > 0 ? { mentions: mentionIds } : {}),
      // The position of the colleague rides with the comment (§20.8).
      ...(commentLocation === null ? {} : { location: commentLocation }),
      ...(attachments.length > 0 ? { attachments } : {}),
    }

    if (await handleAction(event, body)) {
      setNotice(t(internalComment ? 'detail.comment.internalSaved' : 'detail.comment.saved'))
      setInternalComment(false)
      // The position belongs to the comment that was written (§20.8).
      setCommentLocation(null)
      setCommentFiles([])
    }
  }

  const menuEntries: { value: string; labelKey: string }[] = []

  // The milestones of the workflow are reached through the stage selection
  // below; the entries here are the actions that are no milestone. The refusal
  // is a stage of the workflow (WP-M65-01): its button stands only where the
  // workflow defines it, never as a hard-coded button.
  if (status === 'ACKNOWLEDGED') {
    menuEntries.push({ value: 'closed', labelKey: 'detail.action.close' })
  } else if (status === 'CLOSED') {
    menuEntries.push({ value: 'reopened', labelKey: 'detail.action.reopen' })
  }

  if (status === 'CANCELLED' && mayDelete) {
    menuEntries.push({ value: 'delete', labelKey: 'detail.menu.delete' })
  }

  /**
   * The fields of the stage the office enters (ADR-0087): the label of the
   * field is the name the administration gave it, the input takes the value.
   * A required field is marked with a star.
   */
  function renderStageFields(): ReactNode {
    if (stageFields.length === 0) {
      return null
    }

    return (
      <div className="mb-3 flex flex-col gap-2">
        {stageFields.map((field) => (
          <label
            key={field.key}
            className="flex w-full flex-col gap-1 text-xs text-slate-400 sm:w-80"
          >
            <span>
              {locale === 'en' ? field.names.en : field.names.de}
              {field.required ? <span aria-hidden="true"> *</span> : null}
            </span>
            <input
              className="rounded border border-slate-600 bg-slate-800/90 px-2 py-1.5 text-sm text-slate-200 focus:border-blue-500 focus:outline-none min-h-11"
              name={`stageField-${field.key}`}
              value={fieldValues[field.key] ?? ''}
              onChange={(event) =>
                setFieldValues({ ...fieldValues, [field.key]: event.target.value })
              }
            />
          </label>
        ))}
      </div>
    )
  }

  /**
   * The panel of the press: the fields of the stage above the fields of the
   * workflow event (ADR-0087). The hardcoded input of the work order is gone —
   * the stage asks what its rule defines.
   */
  function renderConfirmPanel(): ReactNode {
    const assignments = renderStageAssignments()
    const fields = renderStageFields()
    const panel = renderEventPanel()

    if (fields === null && assignments === null) {
      return panel
    }

    return (
      <div>
        {assignments}
        {fields}
        {panel}
      </div>
    )
  }

  /**
   * The assignments of the stage (§7.14): the press names its target before
   * it is confirmed — a pool or a group is offered to its members, a
   * technician gets the ticket assigned. The workflow decides the target (its
   * conditions, e.g. whether a shift is staffed); a choosable assignment lets
   * the presser choose another pool, group or technician.
   */
  function renderStageAssignments(): ReactNode {
    if (stageAssignmentList.length === 0) {
      return null
    }

    // One assignment holds: it is the target of the press. Several hold (two
    // shifts overlap, two conditions match): the presser chooses one of them
    // and only that one runs (owner 2026-12-18).
    if (stageAssignmentList.length === 1) {
      const [only] = stageAssignmentList

      return only === undefined ? null : (
        <div className="mb-3 flex flex-col gap-2" data-testid="ticket-stage-assignments">
          {renderAssignment(only, true)}
        </div>
      )
    }

    return (
      <fieldset className="mb-3 flex flex-col gap-2" data-testid="ticket-stage-assignments">
        <legend className="mb-1 text-xs text-slate-400">
          {t('detail.assignTarget.choose')}
        </legend>
        {stageAssignmentList.map((assignment) => {
          const selected = stageAssignment === assignment.key

          return (
            <div
              key={assignment.key}
              className={`tile-inner-radius flex flex-col gap-2 border px-3 py-2 ${selected ? 'border-accent-400 bg-slate-800' : 'border-slate-600'}`}
            >
              <label className="flex min-h-11 items-center gap-2 text-sm text-slate-200">
                <input
                  type="radio"
                  name="stageAssignment"
                  className="h-4 w-4"
                  data-testid={`ticket-stage-assignment-choice-${assignment.key}`}
                  checked={selected}
                  onChange={() => setStageAssignment(assignment.key)}
                />
                {renderAssignmentLabel(assignment)}
              </label>
              {assignment.choosable && selected ? renderAssignment(assignment, false) : null}
            </div>
          )
        })}
      </fieldset>
    )
  }

  type StageAssignmentView = (typeof stageAssignmentList)[number]

  /** The chosen or the configured target of an assignment as `kind:id`. */
  function assignmentValue(assignment: StageAssignmentView): string {
    return (
      stageTargets[assignment.key] ?? `${assignment.target.kind}:${assignment.target.id}`
    )
  }

  /**
   * The line of an assignment: „Anbieten an“ for a pool or a group,
   * „Zuweisen an“ for a technician, the name of the target and the shift of
   * the configured pool.
   */
  function renderAssignmentLabel(assignment: StageAssignmentView): ReactNode {
    const configured = `${assignment.target.kind}:${assignment.target.id}`
    const value = assignmentValue(assignment)
    const target = parseAssignTarget(value)
    const kind = target?.kind ?? assignment.target.kind
    const verb = t(kind === 'user' ? 'detail.assignTarget.assignTo' : 'detail.assignTarget.offerTo')
    // The shift of the configured pool: a chosen other target has none to show.
    const shift =
      value !== configured || assignment.target.kind !== 'pool'
        ? null
        : assignment.onCallName === null
          ? t('detail.assignTarget.noShift')
          : t('detail.assignTarget.onCall', { name: assignment.onCallName })
    const list = assignTargets.data
    const chosenName =
      value === configured
        ? assignment.target.name
        : ([...(list?.pools ?? []), ...(list?.groups ?? []), ...(list?.users ?? [])].find(
            (entry) => entry.id === target?.id,
          )?.name ?? '')
    const name = chosenName === '' ? t('detail.assignTarget.gone') : chosenName

    return (
      <span>
        <span className="text-slate-400">{verb}: </span>
        {t(`detail.assignTarget.kinds.${kind}`)} „{name}“
        {shift === null ? null : <span className="text-slate-400"> · {shift}</span>}
      </span>
    )
  }

  /**
   * An assignment: its line, and for a choosable one the select of the
   * targets of the installation, preselected with the target of the workflow.
   */
  function renderAssignment(assignment: StageAssignmentView, withLabel: boolean): ReactNode {
    if (!assignment.choosable) {
      return (
        <p
          key={assignment.key}
          className="text-sm text-slate-200"
          data-testid={`ticket-stage-assignment-${assignment.key}`}
        >
          {renderAssignmentLabel(assignment)}
        </p>
      )
    }

    const configured = `${assignment.target.kind}:${assignment.target.id}`
    const value = assignmentValue(assignment)
    const targets = assignTargets.data
    const pools = targets?.pools ?? []
    const groups = targets?.groups ?? []
    const users = targets?.users ?? []
    const name =
      assignment.target.name === '' ? t('detail.assignTarget.gone') : assignment.target.name

    return (
      <label key={assignment.key} className="flex w-full flex-col gap-1 text-xs text-slate-400 sm:w-96">
        {withLabel ? renderAssignmentLabel(assignment) : null}
        <select
          data-testid={`ticket-stage-assignment-${assignment.key}`}
          aria-label={t('detail.assignTarget.label')}
          className="rounded border border-slate-600 bg-slate-800/90 px-2 py-1.5 text-sm text-slate-200 focus:border-blue-500 focus:outline-none min-h-11"
          value={value}
          onChange={(event) =>
            setStageTargets({ ...stageTargets, [assignment.key]: event.target.value })
          }
        >
          {/* The target of the workflow stays selectable while the list of the
              installation loads. */}
          {[...pools, ...groups, ...users].some((entry) => entry.id === assignment.target.id) ? null : (
            <option value={configured}>{name}</option>
          )}
          {pools.length > 0 ? (
            <optgroup label={t('detail.assignTarget.pools')}>
              {pools.map((entry) => (
                <option key={entry.id} value={`pool:${entry.id}`}>
                  {entry.name}
                </option>
              ))}
            </optgroup>
          ) : null}
          {groups.length > 0 ? (
            <optgroup label={t('detail.assignTarget.groups')}>
              {groups.map((entry) => (
                <option key={entry.id} value={`group:${entry.id}`}>
                  {entry.name}
                </option>
              ))}
            </optgroup>
          ) : null}
          {users.length > 0 ? (
            <optgroup label={t('detail.assignTarget.users')}>
              {users.map((entry) => (
                <option key={entry.id} value={`user:${entry.id}`}>
                  {entry.name}
                </option>
              ))}
            </optgroup>
          ) : null}
        </select>
      </label>
    )
  }


  function renderEventPanel(): ReactNode {
    switch (selectedAction) {
      case 'declined': {
        const reason = req('declineReason')
        const missing = reason === ''
        return (
          <div className="flex flex-wrap gap-2 items-end">
            <input
              className="w-full rounded border border-slate-600 bg-slate-800/90 px-2 py-1.5 text-sm text-slate-200 focus:border-blue-500 focus:outline-none min-h-11"
              name="declineReason"
              placeholder={t('detail.prompt.declineReason')}
              value={fields.declineReason ?? ''}
              onChange={(event) => setFields({ ...fields, declineReason: event.target.value })}
            />
            <button
              className={`min-h-11 rounded px-4 py-2 text-sm font-medium text-slate-200 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 ${missing ? 'disabled' : ''}`}
              type="button"
              disabled={missing}
              onClick={() => {
                if (missing) {
                  setLastError(t('detail.errors.fieldRequired'))
                  return
                }

                if (!guardFields()) {
                  return
                }

                void handleAction('declined', { reason: req('declineReason') })
              }}
            >
              {t('detail.action.confirm')}
            </button>
            <button
              className="min-h-11 rounded px-4 py-2 text-sm font-medium text-slate-200 bg-slate-600 hover:bg-slate-500"
              type="button"
              onClick={() => {
                setSelectedAction(null)
                setFields({})
                setLastError(null)
              }}
            >
              {t('detail.action.abort')}
            </button>
          </div>
        )
      }
      case 'acknowledged': {
        const result = req('acknowledgeResult')
        const missing = result === ''
        return (
          <div className="flex flex-wrap gap-2 items-end">
            <select
              className="rounded border border-slate-600 bg-slate-800/90 px-2 py-1.5 text-sm text-slate-200 focus:border-blue-500 focus:outline-none min-h-11"
              name="acknowledgeResult"
              aria-label={t('detail.prompt.acknowledgeResult')}
              value={fields.acknowledgeResult ?? ''}
              onChange={(event) => setFields({ ...fields, acknowledgeResult: event.target.value })}
            >
              <option value="">{t('detail.prompt.acknowledgeResult')}</option>
              {ACKNOWLEDGE_RESULTS.map((value) => (
                <option key={value} value={value}>
                  {t(`detail.acknowledgeResult.${value}`)}
                </option>
              ))}
            </select>
            <input
              className="rounded border border-slate-600 bg-slate-800/90 px-2 py-1.5 text-sm text-slate-200 focus:border-blue-500 focus:outline-none min-h-11"
              name="acknowledgeNote"
              placeholder={t('detail.prompt.acknowledgeNote')}
              value={fields.acknowledgeNote ?? ''}
              onChange={(event) => setFields({ ...fields, acknowledgeNote: event.target.value })}
            />
            <button
              className={`min-h-11 rounded px-4 py-2 text-sm font-medium text-slate-200 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 ${missing ? 'disabled' : ''}`}
              type="button"
              disabled={missing}
              onClick={() => {
                if (missing) {
                  setLastError(t('detail.errors.fieldRequired'))
                  return
                }

                if (!guardFields()) {
                  return
                }

                setSelectedAction(null)
                void handleAction('acknowledged', {
                  result: req('acknowledgeResult'),
                  note: req('acknowledgeNote'),
                })
              }}
            >
              {t('detail.action.confirm')}
            </button>
            <button
              className="min-h-11 rounded px-4 py-2 text-sm font-medium text-slate-200 bg-slate-600 hover:bg-slate-500"
              type="button"
              onClick={() => {
                setSelectedAction(null)
                setFields({})
                setLastError(null)
              }}
            >
              {t('detail.action.abort')}
            </button>
          </div>
        )
      }
      case 'reopened': {
        const reason = req('reopenReason')
        const missing = reason === ''
        return (
          <div className="flex flex-wrap gap-2 items-end">
            <input
              className="w-full rounded border border-slate-600 bg-slate-800/90 px-2 py-1.5 text-sm text-slate-200 focus:border-blue-500 focus:outline-none min-h-11"
              name="reopenReason"
              placeholder={t('detail.prompt.reopenReason')}
              value={fields.reopenReason ?? ''}
              onChange={(event) => setFields({ ...fields, reopenReason: event.target.value })}
            />
            <button
              className={`min-h-11 rounded px-4 py-2 text-sm font-medium text-slate-200 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 ${missing ? 'disabled' : ''}`}
              type="button"
              disabled={missing}
              onClick={() => {
                if (missing) {
                  setLastError(t('detail.errors.fieldRequired'))
                  return
                }
                setSelectedAction(null)
                void handleAction('reopened', { reason: req('reopenReason') })
              }}
            >
              {t('detail.action.confirm')}
            </button>
            <button
              className="min-h-11 rounded px-4 py-2 text-sm font-medium text-slate-200 bg-slate-600 hover:bg-slate-500"
              type="button"
              onClick={() => {
                setSelectedAction(null)
                setFields({})
                setLastError(null)
              }}
            >
              {t('detail.action.abort')}
            </button>
          </div>
        )
      }
      case 'cancel': {
        const reason = req('cancelReason')
        const missing = reason === ''
        return (
          <div className="flex flex-wrap gap-2 items-end">
            <input
              className="w-full rounded border border-slate-600 bg-slate-800/90 px-2 py-1.5 text-sm text-slate-200 focus:border-blue-500 focus:outline-none min-h-11"
              name="cancelReason"
              placeholder={t('detail.prompt.cancelReason')}
              value={fields.cancelReason ?? ''}
              onChange={(event) => setFields({ ...fields, cancelReason: event.target.value })}
            />
            <button
              className={`min-h-11 rounded px-4 py-2 text-sm font-medium text-slate-200 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 ${missing ? 'disabled' : ''}`}
              type="button"
              disabled={missing}
              onClick={() => {
                if (missing) {
                  setLastError(t('detail.errors.fieldRequired'))
                  return
                }
                setSelectedAction(null)
                void handleAction('cancelled', { reason: req('cancelReason') })
              }}
            >
              {t('detail.action.confirm')}
            </button>
            <button
              className="min-h-11 rounded px-4 py-2 text-sm font-medium text-slate-200 bg-slate-600 hover:bg-slate-500"
              type="button"
              onClick={() => {
                setSelectedAction(null)
                setFields({})
                setLastError(null)
              }}
            >
              {t('detail.action.abort')}
            </button>
          </div>
        )
      }
      case 'uncancel': {
        const reason = req('uncancelReason')
        const missing = reason === ''
        return (
          <div className="flex flex-wrap gap-2 items-end">
            <input
              className="w-full rounded border border-slate-600 bg-slate-800/90 px-2 py-1.5 text-sm text-slate-200 focus:border-blue-500 focus:outline-none min-h-11"
              placeholder={t('detail.prompt.uncancelReason')}
              value={fields.uncancelReason ?? ''}
              onChange={(event) => setFields({ ...fields, uncancelReason: event.target.value })}
            />
            <button
              className={`min-h-11 rounded px-4 py-2 text-sm font-medium text-slate-200 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 ${missing ? 'disabled' : ''}`}
              type="button"
              disabled={missing}
              onClick={() => {
                if (missing) {
                  setLastError(t('detail.errors.fieldRequired'))
                  return
                }
                setSelectedAction(null)
                void handleAction('uncancelled', { reason: req('uncancelReason') })
              }}
            >
              {t('detail.action.confirm')}
            </button>
            <button
              className="min-h-11 rounded px-4 py-2 text-sm font-medium text-slate-200 bg-slate-600 hover:bg-slate-500"
              type="button"
              onClick={() => {
                setSelectedAction(null)
                setFields({})
                setLastError(null)
              }}
            >
              {t('detail.action.abort')}
            </button>
          </div>
        )
      }
      case 'delete': {
        return (
          <div className="flex flex-wrap gap-2 items-end">
            <span className="text-xs text-rose-300">{t('detail.prompt.deleteConfirm')}</span>
            <input
              className="rounded border border-slate-600 bg-slate-800/90 px-2 py-1.5 text-sm text-slate-200 focus:border-blue-500 focus:outline-none min-h-11"
              placeholder={t('detail.prompt.deleteConfirmNumber')}
              value={fields.deleteConfirm ?? ''}
              onChange={(event) => setFields({ ...fields, deleteConfirm: event.target.value })}
            />
            <button
              className="min-h-11 rounded px-4 py-2 text-sm font-medium text-slate-200 bg-rose-600 hover:bg-rose-500"
              type="button"
              onClick={() => void handleDelete(req('deleteConfirm'))}
            >
              {t('detail.action.confirm')}
            </button>
            <button
              className="min-h-11 rounded px-4 py-2 text-sm font-medium text-slate-200 bg-slate-600 hover:bg-slate-500"
              type="button"
              onClick={() => {
                setSelectedAction(null)
                setFields({})
                setLastError(null)
              }}
            >
              {t('detail.action.abort')}
            </button>
          </div>
        )
      }
      case 'closed': {
        const comment = fields.closeComment ?? ''
        const selected = detectedErrorKeysSelected
        return (
          <div className="flex flex-wrap gap-2 items-end">
            <textarea
              className="rounded border border-slate-600 bg-slate-800/90 px-2 py-1.5 text-sm text-slate-200 focus:border-blue-500 focus:outline-none min-h-11"
              name="closeComment"
              placeholder={t('detail.prompt.closeComment')}
              value={comment}
              onChange={(event) => setFields({ ...fields, closeComment: event.target.value })}
            />
            <div className="flex items-end gap-2">
              <label className="text-xs text-slate-400">{t('detail.prompt.detectedErrors')}</label>
              <select
                className="rounded border border-slate-600 bg-slate-800/90 px-2 py-1.5 text-sm text-slate-200 focus:border-blue-500 focus:outline-none min-h-11"
                multiple
                size={3}
                value={selected}
                onChange={(event) => {
                  const values = Array.from(event.target.selectedOptions).map(
                    (option) => option.value,
                  )
                  setDetectedErrorKeysSelected(values)
                }}
              >
                {detectedErrorsOptions.map((option) => (
                  <option key={option.key} value={option.key}>
                    {option.labelDe} / {option.labelEn}
                  </option>
                ))}
              </select>
            </div>
            <button
              className="min-h-11 rounded px-4 py-2 text-sm font-medium text-slate-200 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50"
              type="button"
              onClick={() => {
                setSelectedAction(null)
                void handleAction('closed', {
                  comment: comment === '' ? undefined : comment,
                  detectedErrorKeys:
                    detectedErrorKeysSelected.length > 0
                      ? detectedErrorKeysSelected
                      : undefined,
                })
                setFields({})
                setDetectedErrorKeysSelected([])
              }}
            >
              {t('detail.action.confirm')}
            </button>
            <button
              className="min-h-11 rounded px-4 py-2 text-sm font-medium text-slate-200 bg-slate-600 hover:bg-slate-500"
              type="button"
              onClick={() => {
                setSelectedAction(null)
                setFields({})
                setDetectedErrorKeysSelected([])
                setLastError(null)
              }}
            >
              {t('detail.action.abort')}
            </button>
          </div>
        )
      }
      case 'assigned': {
        const value = req('assignTarget')
        const missing = value === ''
        const targets = assignTargets.data
        // The targets of the installation (§7.14, ADR-0057): the readiness
        // pools, the user groups and the technicians. The first member of a
        // pool or of a group gets the ticket.
        const pools = targets?.pools ?? []
        const groups = targets?.groups ?? []
        const users = targets?.users ?? []
        const noTargets = targets !== undefined && pools.length + groups.length + users.length === 0
        const target = parseAssignTarget(value)
        return (
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap gap-2 items-end">
              <label className="flex flex-col gap-1 text-xs text-slate-400 w-full sm:w-96">
                {t('detail.assignTarget.label')}
                <select
                  data-testid="ticket-assign-target"
                  className="rounded border border-slate-600 bg-slate-800/90 px-2 py-1.5 text-sm text-slate-200 focus:border-blue-500 focus:outline-none min-h-11"
                  name="assignTarget"
                  value={fields.assignTarget ?? ''}
                  disabled={assignTargets.isPending || noTargets}
                  onChange={(event) => setFields({ ...fields, assignTarget: event.target.value })}
                >
                  <option value="">{t('detail.assignTarget.placeholder')}</option>
                  {pools.length > 0 ? (
                    <optgroup label={t('detail.assignTarget.pools')}>
                      {pools.map((entry) => (
                        <option key={entry.id} value={`pool:${entry.id}`}>
                          {entry.name}
                        </option>
                      ))}
                    </optgroup>
                  ) : null}
                  {groups.length > 0 ? (
                    <optgroup label={t('detail.assignTarget.groups')}>
                      {groups.map((entry) => (
                        <option key={entry.id} value={`group:${entry.id}`}>
                          {entry.name}
                        </option>
                      ))}
                    </optgroup>
                  ) : null}
                  {users.length > 0 ? (
                    <optgroup label={t('detail.assignTarget.users')}>
                      {users.map((entry) => (
                        <option key={entry.id} value={`user:${entry.id}`}>
                          {entry.name}
                        </option>
                      ))}
                    </optgroup>
                  ) : null}
                </select>
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-400 min-h-11">
                <input
                  data-testid="ticket-assign-acceptance"
                  type="checkbox"
                  className="h-4 w-4 rounded border-slate-600 bg-slate-800"
                  checked={assignAcceptance}
                  onChange={(event) => setAssignAcceptance(event.target.checked)}
                />
                {t('detail.assignTarget.acceptance')}
              </label>
              <button
                className={`min-h-11 rounded px-4 py-2 text-sm font-medium text-slate-200 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 ${missing ? 'disabled' : ''}`}
                type="button"
                disabled={missing}
                onClick={() => {
                  if (missing) {
                    setLastError(t('detail.errors.fieldRequired'))
                    return
                  }

                  if (!guardFields()) {
                    return
                  }

                  void handleAction('assigned', {
                    target: target ?? { kind: 'user', id: value },
                    acceptance: assignAcceptance,
                  })
                }}
              >
                {t('detail.action.confirm')}
              </button>
              <button
                className="min-h-11 rounded px-4 py-2 text-sm font-medium text-slate-200 bg-slate-600 hover:bg-slate-500"
                type="button"
                onClick={() => {
                  setSelectedAction(null)
                  setFields({})
                  setLastError(null)
                }}
              >
                {t('detail.action.abort')}
              </button>
            </div>
            {noTargets && (
              <p className="text-xs text-slate-400">{t('detail.assignTarget.empty')}</p>
            )}
          </div>
        )
      }
      default: {
        const segment =
          selectedAction === null
            ? undefined
            : selectedAction === STAGE_ENTERED
              ? 'stage'
              : ACTION_SEGMENTS[selectedAction]

        if (segment === undefined) {
          return null
        }

        return (
          <div className="flex flex-wrap gap-2 items-end">
            <button
              className="min-h-11 rounded px-4 py-2 text-sm font-medium text-slate-200 bg-emerald-600 hover:bg-emerald-500"
              type="button"
              onClick={() => {
                const action = selectedAction as string

                if (!guardFields()) {
                  return
                }

                setSelectedAction(null)
                setFields({})
                void handleAction(action)
              }}
            >
              {t('detail.action.confirm')}
            </button>
            <button
              className="min-h-11 rounded px-4 py-2 text-sm font-medium text-slate-200 bg-slate-600 hover:bg-slate-500"
              type="button"
              onClick={() => {
                setSelectedAction(null)
                setFields({})
                setLastError(null)
              }}
            >
              {t('detail.action.abort')}
            </button>
          </div>
        )
      }
    }
  }

  function renderStornoDialog(): ReactNode {
    const isCancel = stornoMode === 'cancel'
    const missing = stornoReason.trim().length < 5
    const titleId = 'storno-dialog-title'
    const hintId = 'storno-dialog-hint'
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm"
        // Only a click on the backdrop itself closes the dialog; clicks inside
        // the panel (e.g. into the text field) must not reach this handler.
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            setStornoOpen(false)
          }
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.stopPropagation()
            setStornoOpen(false)
          }
        }}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={hintId}
      >
        <button
          onClick={() => setStornoOpen(false)}
          className="absolute top-4 right-4 z-10 p-2 rounded bg-white/10 text-white hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          aria-label={t('detail.photos.close')}
          type="button"
        >
          <svg aria-hidden="true" className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
        <form
          className="w-full max-w-md p-6 tile-radius border border-slate-700 bg-slate-900 shadow-2xl"
          onSubmit={(event) => {
            event.preventDefault()
            if (!missing) {
              void handleStornoConfirm()
            }
          }}
        >
          <h2 id={titleId} className="text-lg font-semibold text-slate-100 mb-3">
            {isCancel ? t('detail.storno.title') : t('detail.storno.uncancelTitle')}
          </h2>
          <label className="flex flex-col gap-1 text-sm text-slate-300 mb-1">
            {t('detail.storno.reasonLabel')}
            <input
              autoFocus
              autoComplete="off"
              className="rounded border border-slate-600 bg-slate-800/90 px-3 py-2 text-sm text-slate-200 focus:border-blue-500 focus:outline-none"
              value={stornoReason}
              onChange={(event) => setStornoReason(event.target.value)}
            />
          </label>
          <p id={hintId} className={`text-xs mb-3 min-h-4 ${missing && stornoReason.length > 0 ? 'text-rose-400' : 'text-slate-500'}`}>
            {missing && stornoReason.length > 0 ? t('detail.storno.error') : ''}
          </p>
          <div className="flex gap-2">
            <button
              disabled={missing}
              className="min-w-[90px] rounded px-4 py-2 text-sm font-medium text-white bg-rose-600 hover:bg-rose-500 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
              type="submit"
            >
              {isCancel ? t('detail.storno.confirm') : t('detail.storno.uncancelConfirm')}
            </button>
            <button
              className="min-w-[90px] rounded px-4 py-2 text-sm font-medium text-slate-200 bg-slate-600 hover:bg-slate-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500"
              onClick={() => setStornoOpen(false)}
              type="button"
            >
              {t('detail.storno.abort')}
            </button>
          </div>
        </form>
      </div>
    )
  }

  /**
   * The warning before a comment is written: the comment is an append-only
   * event of the ticket and can neither be changed nor be deleted afterwards
   * (PLAN.md §6.1). The text is shown again in the dialog, so the last check
   * happens before the write.
   */
  function renderCommentConfirmDialog(): ReactNode {
    const titleId = 'comment-confirm-title'
    const hintId = 'comment-confirm-hint'
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm"
        // Only a click on the backdrop itself closes the dialog; clicks inside
        // the panel must not reach this handler.
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            setCommentConfirmOpen(false)
          }
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.stopPropagation()
            setCommentConfirmOpen(false)
          }
        }}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={hintId}
      >
        <div className="w-full max-w-md p-6 tile-radius border border-slate-700 bg-slate-900 shadow-2xl">
          <h2 id={titleId} className="text-lg font-semibold text-slate-100 mb-3">
            {t(internalComment ? 'detail.comment.internalConfirmTitle' : 'detail.comment.confirmTitle')}
          </h2>
          <p id={hintId} className="text-sm text-slate-300 mb-3">
            {t(internalComment ? 'detail.comment.internalConfirmText' : 'detail.comment.confirmText')}
          </p>
          <p
            className="mb-4 max-h-40 overflow-y-auto whitespace-pre-wrap rounded-lg border-l-2 px-3 py-2 text-sm"
            style={
              internalComment
                ? {
                    backgroundColor: internalCommentColor,
                    color: inkOnColor(internalCommentColor),
                    borderLeftColor: internalCommentColor,
                  }
                : undefined
            }
          >
            <span className={internalComment ? undefined : 'text-slate-200'}>
              {fields.commentText ?? ''}
            </span>
          </p>
          {commentFiles.length > 0 ? (
            <p className="mb-4 text-sm text-slate-300" data-testid="comment-confirm-files">
              {t('detail.attachments.confirmFiles', { count: commentFiles.length })}
            </p>
          ) : null}
          <div className="flex gap-2">
            <button
              className="min-w-[90px] rounded px-4 py-2 text-sm font-medium text-white bg-accent-600 hover:bg-accent-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
              onClick={() => void saveComment()}
              type="button"
            >
              {t('detail.comment.confirmSubmit')}
            </button>
            <button
              className="min-w-[90px] rounded px-4 py-2 text-sm font-medium text-slate-200 bg-slate-600 hover:bg-slate-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500"
              onClick={() => setCommentConfirmOpen(false)}
              type="button"
            >
              {t('detail.comment.confirmAbort')}
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <section className="tile-stack">
      {/* Header: title left, status + priority right */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold">
            {t('detail.title', { ticketNo: ticket.ticketNo })}
          </h1>
          <p className="text-sm text-slate-400">{t('detail.subtitle', { object: ticket.objectName })}</p>
        </div>
        {/* Status, priority and the header actions share one row, on a phone
            too (WP-M75-01): the badges keep their own width. */}
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={ticket.status} testId="ticket-status-badge" />
          <span className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium bg-slate-900/30 text-slate-300">
            {t(`priority.${ticket.priority}`) ?? ticket.priority}
          </span>
          {/* The header actions: the send view as a paper-plane icon (WP-M14-22)
              and the cancel button next to it (WP-M12-09). */}
          <div
            data-testid="ticket-header-actions"
            className="ml-auto flex items-center gap-2 sm:ml-1"
          >
            <button
              aria-label={t('detail.menu.send')}
              title={t('detail.menu.send')}
              data-testid="ticket-send-button"
              className="tile-inner-radius inline-flex h-11 w-11 items-center justify-center border border-slate-600 bg-slate-800 text-slate-200 transition-colors hover:border-slate-500 hover:bg-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
              onClick={() => void handleOption('send')}
              type="button"
            >
              <svg aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="m22 2-7 20-4-9-9-4z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="m22 2-11 11" />
              </svg>
            </button>
            <button
              data-testid="ticket-cancel-button"
              className="tile-inner-radius min-h-11 border border-slate-600 bg-slate-800 px-3 py-2 text-sm text-slate-200 transition-colors hover:border-slate-500 hover:bg-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
              onClick={() => void handleOption(status === 'CANCELLED' ? 'uncancel' : 'cancel')}
              type="button"
            >
              {status === 'CANCELLED' ? t('detail.menu.uncancel') : t('detail.menu.cancel')}
            </button>
          </div>
        </div>
      </div>
      {/* The pinned fields („Anpinnen“): the last value of each pinned field
          „Text erfassen“ of the workflow, only when the ticket captured it. */}
      {pinnedFields.length > 0 ? (
        <dl
          data-testid="ticket-pinned-fields"
          className="flex flex-wrap gap-x-6 gap-y-1 tile-radius border border-accent-500/40 bg-slate-900/60 px-3 py-2 text-sm"
        >
          {pinnedFields.map((field) => (
            <div key={field.key} className="flex gap-1.5" data-testid="ticket-pinned-field">
              <dt className="text-slate-400">{locale === 'en' ? field.names.en : field.names.de}:</dt>
              <dd className="font-medium text-slate-100 break-all">{field.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {assignee !== null || assignmentStatus !== null ? (
        <div
          data-testid="ticket-assignment"
          className="flex flex-wrap items-center gap-3 text-sm text-slate-300"
        >
          <span className="text-xs uppercase-tracking text-slate-400">
            {t('detail.assignment.title')}
          </span>
          <span className="rounded px-2 py-0.5 bg-slate-900/40 text-slate-200">
            {assignee?.name ?? t('detail.assignment.empty')}
          </span>
          {assignmentStatus !== null ? (
            <span
              data-testid="ticket-assignment-status"
              className="rounded px-2 py-0.5 bg-slate-900/40 text-slate-200"
            >
              {t(`detail.assignment.status.${assignmentStatus}`)}
            </span>
          ) : null}
          {mayAnswer ? (
            <>
              <button
                data-testid="ticket-assignment-accept"
                className="min-h-11 rounded px-3 py-2 text-sm font-medium text-slate-200 bg-emerald-600 hover:bg-emerald-500"
                type="button"
                onClick={() => void handleAssignmentAnswer('accepted')}
              >
                {t('detail.assignment.accept')}
              </button>
              <button
                data-testid="ticket-assignment-decline"
                className="min-h-11 rounded px-3 py-2 text-sm font-medium text-slate-200 bg-slate-600 hover:bg-slate-500"
                type="button"
                onClick={() => void handleAssignmentAnswer('declined')}
              >
                {t('detail.assignment.decline')}
              </button>
            </>
          ) : null}
        </div>
      ) : null}

      {/*
        The position of a colleague (§20.5–§20.7, ADR-0089): the colleague the
        request names sees the panel with his answer — the confirmation and the
        reading of the position; every other reader sees the state of the
        request. The map of the instance stands under the state — while the
        visibility lasts; after it the view says „Standort geteilt (nicht mehr
        sichtbar)“ and the map is gone (§20.7, §20.9, WP-M71-04).
      */}
      {location !== null && location.requests.length > 0 ? (
        <DetailTile label={t('detail.location.title')} testId="ticket-location">
          {myLocationRequest !== null ? (
            <LocationSharePanel
              request={myLocationRequest}
              ticketNo={ticket.ticketNo}
              onAnswered={() => void ticketQuery.refetch()}
            />
          ) : myRunningTrack !== null ? (
            <LocationTrackRunner
              position={myRunningTrack}
              ticketNo={ticket.ticketNo}
              onChanged={() => void ticketQuery.refetch()}
            />
          ) : (
            <LocationRequestStatus location={location} />
          )}
          <LocationMap position={location.position} trail={location.trail} />
        </DetailTile>
      ) : null}

      {stornoOpen && renderStornoDialog()}
      {commentConfirmOpen && renderCommentConfirmDialog()}
      {lastError !== null && (
        <div
          className="flex items-start gap-3 tile-radius border border-rose-500/40 bg-rose-900/20 px-3 py-2.5 text-sm text-rose-200"
          role="alert"
        >
          <svg aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v4m0 4h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
          </svg>
          <p className="flex-1">{lastError}</p>
          <button
            className="rounded p-0.5 text-rose-300 hover:bg-rose-500/20 hover:text-rose-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
            type="button"
            aria-label={t('detail.errors.dismiss')}
            onClick={() => setLastError(null)}
          >
            <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18 18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}

      {notice !== null && (
        <div
          className="flex items-center gap-2 tile-radius border border-emerald-500/40 bg-emerald-900/20 px-3 py-2.5 text-sm text-emerald-200"
          role="status"
        >
          <svg aria-hidden="true" className="h-4 w-4 shrink-0 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="m5 13 4 4L19 7" />
          </svg>
          {notice}
        </div>
      )}

      {pendingCount > 0 && (
        <div className="col-span-full tile-radius bg-amber-900/20 border border-amber-500/30 p-3 text-sm">
          {t('detail.offlineQueued', { count: pendingCount })}
        </div>
      )}

      {/* Timeline on top */}
      <TicketTimeline
        reportedAt={timelineData.reportedAt}
        receivedAt={ticket.receivedAt}
        deadlineAt={timelineData.deadlineAt}
        stoppedAt={timelineData.stoppedAt}
        markers={timelineMarkers}
        deadlineHours={Math.max(1, Math.round(timelineData.totalMs / 3_600_000))}
        scaleSuffix={t('timeline.scaleSuffix')}
      />

      {/* Objekt (WP-M75-01): a tile with label/value pairs instead of a table, so
          the values stack on a phone and stand side by side on a wide screen. */}
      <DetailTile label={t('detail.field.object')} testId="ticket-object">
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
          <DetailField label={t('detail.field.objectName')}>{ticket.objectName}</DetailField>
          <DetailField label={t('detail.field.objectNo')}>
            <span className="font-mono text-slate-300">{ticket.objectNo}</span>
          </DetailField>
          {/* The address of the object and the way into the map app of the device (WP-M62-01). */}
          <DetailField label={t('detail.field.address')} className="sm:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-x-3">
              <span className="break-words">
                {objectAddress === '' ? t('detail.field.unknown') : objectAddress}
              </span>
              {objectAddress === '' ? null : (
                <a
                  className="inline-flex min-h-11 items-center gap-1 rounded px-1 text-sm text-accent-300 underline hover:text-accent-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
                  href={mapHref(objectAddress)}
                  rel="noreferrer"
                  target="_blank"
                >
                  {t('detail.openMap')}
                  <span aria-hidden="true">↗</span>
                </a>
              )}
            </div>
          </DetailField>
        </dl>
      </DetailTile>

      {/* Angaben zum Objekt einer Meldung ohne Objekt (ADR-0042) */}
      {ticket.objectInfoText ? (
        <DetailTile label={t('detail.field.objectInfo')}>
          <p className="text-sm text-slate-200">{ticket.objectInfoText}</p>
        </DetailTile>
      ) : null}

      {/* Erfasser / Meldender / Quelle / Kanal / Meldeart: two columns on a phone,
          one row on a wide screen — no table that runs out of the screen. */}
      <DetailTile label={t('detail.field.origin')} testId="ticket-origin">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 lg:grid-cols-5">
          <DetailField label={t('detail.field.erfasser')}>{erfasser}</DetailField>
          <DetailField label={t('detail.field.meldender')} className="col-span-2 sm:col-span-1">
            <div className="flex flex-col gap-1">
              <span>{ticket.reporterName ?? t('detail.field.unknown')}</span>
              {/* The contact of the reporter, so a reply is one tap from a phone (WP-M62-01). */}
              {ticket.reporterPhone ? (
                <span className="break-all">
                  <span className="text-slate-400">{t('detail.field.reporterPhone')}: </span>
                  <a
                    className="text-accent-300 underline hover:text-accent-200"
                    href={`tel:${ticket.reporterPhone.replace(/[^0-9+]/g, '')}`}
                  >
                    {ticket.reporterPhone}
                  </a>
                </span>
              ) : null}
              {ticket.reporterEmail ? (
                <span className="break-all">
                  <span className="text-slate-400">{t('detail.field.reporterEmail')}: </span>
                  <a
                    className="text-accent-300 underline hover:text-accent-200"
                    href={`mailto:${ticket.reporterEmail}`}
                  >
                    {ticket.reporterEmail}
                  </a>
                </span>
              ) : null}
            </div>
          </DetailField>
          <DetailField label={t('detail.field.source')}>{quelle}</DetailField>
          <DetailField label={t('detail.field.channel')}>{channelLabel}</DetailField>
          <DetailField label={t('detail.field.reporterKind')}>{reporterKindLabel}</DetailField>
        </dl>
      </DetailTile>

      {/* Title */}
      {ticket.title !== null && (
        <DetailTile label={t('detail.field.title')}>
          <p className="text-sm text-slate-200 whitespace-pre-wrap">{ticket.title}</p>
        </DetailTile>
      )}

      {/* Description */}
      {ticket.description !== null && (
        <DetailTile label={t('detail.field.description')}>
          <p className="text-sm text-slate-200 whitespace-pre-wrap">{ticket.description}</p>
        </DetailTile>
      )}

      {/* Faults */}
      {ticket.faultTemplateKeys.length > 0 && (
        <DetailTile label={t('detail.field.faults')}>
          <div className="flex flex-wrap gap-2">
            {ticket.faultTemplateKeys.map((key) => (
              <span key={key} className="rounded bg-slate-700 px-2 py-1 text-xs text-slate-200">
                {labels[key] ?? key}
              </span>
            ))}
          </div>
        </DetailTile>
      )}

      {/* Photos: image gallery with click-to-enlarge overlay */}
      {photos.length > 0 && (
        <DetailTile label={t('detail.photos.title')}>
          <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {photos.map((photo, index) => {
              const url = `${apiBaseUrl}/v1/tickets/${ticketNo}/photos/${photo.id}`
              return (
                <div
                  key={photo.id}
                  // `relative` is the containing block of the size bar below: without
                  // it the bar leaves the tile and lies over the whole page.
                  className="relative rounded overflow-hidden border border-slate-700 bg-slate-800 aspect-[4/3] group cursor-pointer"
                  data-testid="photo-tile"
                  onClick={() => setLightbox({ id: photo.id, url })}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      setLightbox({ id: photo.id, url })
                    }
                  }}
                >
                  <img
                    src={url}
                    alt={t('detail.photos.alt', { index: index + 1 })}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                    loading="lazy"
                  />
                  <div
                    className="absolute bottom-0 left-0 right-0 p-1 bg-black/60 text-[10px] text-slate-200 text-center"
                    data-testid="photo-size"
                  >
                    {t('detail.photos.sizeKB', { size: (photo.sizeBytes / 1024).toFixed(1) })}
                  </div>
                </div>
              )
            })}
          </div>
        </DetailTile>
      )}

      {/* Lightbox: enlarged photo with download link (JS overlay, no new route) */}
      {lightbox !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm"
          onClick={() => setLightbox(null)}
          role="dialog"
          aria-modal="true"
          aria-label={t('detail.photos.lightbox')}
        >
          <button
            onClick={(event) => {
              event.stopPropagation()
              setLightbox(null)
            }}
            className="absolute top-4 right-4 z-10 p-2 rounded bg-white/10 text-white hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            aria-label={t('detail.photos.close')}
            type="button"
          >
            <svg aria-hidden="true" className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
          <div className="relative max-w-2xl max-h-[75vh] flex flex-col items-center p-2">
            <img
              src={lightbox.url}
              alt={
                lightbox.alt ??
                t('detail.photos.alt', { index: photos.findIndex((p) => p.id === lightbox.id) + 1 })
              }
              className="max-w-full max-h-[60vh] object-contain rounded border border-slate-600 shadow-2xl"
            />
            <a
              href={lightbox.url}
              download
              className="mt-3 inline-flex items-center gap-1.5 rounded bg-accent-600 px-3 py-1.5 text-xs text-white hover:bg-accent-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
            >
              {t('detail.photos.download')}
              <svg aria-hidden="true" className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
              </svg>
            </a>
          </div>
        </div>
      )}

      {/* „Eskalation & Aktionen“ and „Kommentar erfassen“ are two tiles of their
          own (WP-M75-01): the stages of the workflow are one decision, the comment
          is another, and on a phone the two do not read as one long block. The
          send view and the cancel button live in the header (WP-M12-09, WP-M14-22). */}
      <DetailTile label={t('detail.escalation.title')} testId="ticket-action-section">
        <div className="flex flex-col gap-3">
          {!ticket.statusFinal && stageButtons.length > 0 && (
            <div>
              <p className="mb-2 block text-xs font-medium uppercase tracking-wide text-slate-500">
                {t('detail.escalation.stageLabel')}
              </p>
              <div
                className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 sm:flex sm:flex-wrap"
                data-testid="ticket-escalation-stages"
              >
                {stageButtons.map((button) => (
                  <button
                    key={button.key}
                    data-testid={`ticket-stage-${button.event ?? button.key}`}
                    className="tile-inner-radius inline-flex min-h-11 items-center gap-2 border border-slate-600 bg-slate-800 px-3 py-2 text-left text-sm text-slate-200 transition-colors hover:border-slate-500 hover:bg-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
                    onClick={() => void handleOption(button.event ?? STAGE_ENTERED, button.key)}
                    type="button"
                  >
                    <StageIcon name={button.icon} />
                    {button.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {menuEntries.length > 0 ? (
            <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 sm:flex sm:flex-wrap">
              {menuEntries.map((entry) => (
                <button
                  key={entry.value}
                  className="tile-inner-radius min-h-11 border border-slate-600 bg-slate-800 px-3 py-2 text-left text-sm text-slate-200 transition-colors hover:border-slate-500 hover:bg-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
                  onClick={() => void handleOption(entry.value)}
                  type="button"
                >
                  {t(entry.labelKey)}
                </button>
              ))}
            </div>
          ) : null}

          {(ticket.statusFinal || stageButtons.length === 0) && menuEntries.length === 0 ? (
            <p className="text-sm text-slate-400">{t('detail.escalation.none')}</p>
          ) : null}

          {selectedAction !== null && (
            <div className="tile-inner-radius border border-slate-700 bg-slate-950/40 p-3">
              {renderConfirmPanel()}
            </div>
          )}
        </div>
      </DetailTile>

      {!ticket.statusFinal && (
        <DetailTile
          label={t('detail.comment.title')}
          testId="ticket-comment-section"
          actions={
            mayWriteInternal ? (
              <div className="flex items-center gap-1">
                <label className="flex min-h-11 items-center gap-2 text-sm text-slate-300">
                  <input
                    type="checkbox"
                    name="internalComment"
                    checked={internalComment}
                    onChange={(event) => setInternalComment(event.target.checked)}
                    className="h-5 w-5"
                  />
                  <span>{t('detail.comment.internalLabel')}</span>
                </label>
                <HelpPopover
                  className={helpTriggerClass}
                  topic={t('detail.comment.internalLabel')}
                  text={t('detail.comment.internalHint')}
                />
              </div>
            ) : null
          }
        >
          <div className="flex items-center gap-1">
            <label
              htmlFor="ticket-comment"
              className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500"
            >
              {t('detail.escalation.textLabel')}
            </label>
            <HelpPopover
              className={helpTriggerClass}
              topic={t('detail.escalation.textLabel')}
              text={`${t('detail.comment.mentionHint')}\n${t('detail.comment.spellcheck')}`}
            />
          </div>
          <MentionTextarea
            id="ticket-comment"
            people={mentionable.data ?? []}
            onMentionsChange={changeMentions}
            className="tile-inner-radius min-h-24 w-full resize-y border border-slate-600 bg-slate-950/40 px-3.5 py-3 text-base leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-accent-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-500/40 sm:text-sm"
            style={
              internalComment
                ? { backgroundColor: internalCommentColor, color: inkOnColor(internalCommentColor), borderColor: internalCommentColor }
                : undefined
            }
            rows={3}
            maxLength={2000}
            name="commentText"
            lang={locale}
            placeholder={t('detail.escalation.placeholder')}
            value={fields.commentText ?? ''}
            onChange={(value) => setFields({ ...fields, commentText: value })}
            onSubmitShortcut={() => void saveComment()}
          />
          {/* The attachments of a comment: photos, files and the position
              „Standort“ (§20.8) — the comment carries text, a photo or a
              position, one of them or all three. */}
          <div className="mt-3 flex flex-wrap items-start gap-2">
            <CommentAttachmentPicker files={commentFiles} onChange={setCommentFiles} />
            <CommentLocationAttachment
              internal={internalComment}
              attached={commentLocation !== null}
              onChange={setCommentLocation}
            />
          </div>
          <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span className="hidden text-xs text-slate-500 sm:inline">
              {req('commentText').length > 0
                ? t('detail.comment.counter', {
                    count: (fields.commentText ?? '').length,
                    max: 2000,
                  })
                : t('detail.comment.shortcut')}
            </span>
            <button
              data-testid="ticket-escalation-submit"
              className="tile-inner-radius inline-flex min-h-11 w-full items-center justify-center gap-2 bg-accent-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-accent-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500 disabled:shadow-none sm:w-auto"
              type="button"
              disabled={
                req('commentText') === '' &&
                commentFiles.length === 0 &&
                commentLocation === null
              }
              onClick={() => void submitComment()}
            >
              <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 19V5m0 0-6 6m6-6 6 6" />
              </svg>
              {t(internalComment ? 'detail.comment.internalSubmit' : 'detail.comment.submit')}
            </button>
          </div>
        </DetailTile>
      )}

      {/* History / Verlauf */}
      <DetailTile
        label={t('detail.history')}
        bodyClassName="p-0"
        actions={
          hasInternalEvents ? (
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-2 text-xs text-slate-400">
                <input
                  type="checkbox"
                  role="switch"
                  data-testid="history-internal-toggle"
                  checked={showInternal}
                  onChange={(event) => toggleShowInternal(event.target.checked)}
                />
                <span>{t('detail.historyInternalToggle')}</span>
              </label>
              <HelpPopover
                className={helpTriggerClass}
                topic={t('detail.historyInternalToggle')}
                text={t('detail.historyInternalHint')}
              />
            </div>
          ) : null
        }
      >
        <div data-testid="ticket-history" className="divide-y divide-slate-700">
          {historyRows.length === 0 ? (
            <p className="p-3 text-slate-400">{t('detail.historyEmpty')}</p>
          ) : (
            <>
              {historyRows.map((row) => {
                if (row.kind === 'reported') {
                  return (
                    <div
                      key="history-reported"
                      className="p-3 flex gap-3"
                      data-testid="history-reported"
                    >
                      <div className="w-36 shrink-0 whitespace-nowrap">
                        <span className="text-xs font-mono text-slate-500">
                          {formatEventDateTime(ticket.reportedAt)}
                        </span>
                      </div>
                      <div className="flex-1">
                        <div className="text-sm font-medium text-slate-200">
                          {t('status.events.reported')}
                        </div>
                        <div className="text-xs text-slate-400">
                          {ticket.reporterName ?? t('detail.field.unknown')}
                        </div>
                      </div>
                    </div>
                  )
                }

                const event = row.event

                return (
              <div
                key={event.id}
                data-testid={
                  isInternalTicketEvent(event.type) ? 'history-internal' : undefined
                }
                className={
                  isInternalTicketEvent(event.type)
                    ? 'p-3 flex gap-3 rounded-lg border-2 bg-slate-800/40'
                    : 'p-3 flex gap-3'
                }
                style={
                  isInternalTicketEvent(event.type)
                    ? { borderColor: internalCommentColor }
                    : undefined
                }
              >
                <div className="w-36 shrink-0 whitespace-nowrap">
                  <span className="text-xs font-mono text-slate-500">
                    {formatEventDateTime(event.createdAt)}
                  </span>
                </div>
                <div className="flex-1">
                  <div className="text-sm font-medium text-slate-200">
                    {t(`status.events.${event.type}`, { defaultValue: event.type })}
                  </div>
                  <div className="text-xs text-slate-400">
                    {event.actorKind === 'user'
                      ? (event.actorName ?? t('detail.field.unknown'))
                      : event.actorKind === 'public'
                        ? t('detail.actor.external', {
                            name: event.actorName ?? t('detail.field.unknown'),
                          })
                        : t(`actorKind.${event.actorKind}`)}
                  </div>
                  {(() => {
                    const stageKey = eventStageKey(event.payload)
                    const stage =
                      stageKey === null
                        ? null
                        : typeof event.payload.stageName === 'string'
                          ? event.payload.stageName
                          : chainName(stageKey)
                    const rawText =
                      typeof event.payload.text === 'string'
                        ? event.payload.text
                        : typeof event.payload.reason === 'string'
                          ? event.payload.reason
                          : null
                    /**
                     * A machine key of the workflow gets the text of the interface
                     * (WP-M72-01) — the offer of the readiness that ran out is
                     * written as `oncall_timeout`. The free text of a colleague
                     * stays as it was written.
                     */
                    const text =
                      rawText === null
                        ? null
                        : isHistoryReasonKey(rawText)
                          ? t(`detail.reasons.${rawText}`)
                          : rawText
                    const details =
                      event.type === 'notification_sent' ||
                      event.type === 'notification_failed'
                        ? notificationDetails(event.payload)
                        : null
                    const hasText = text !== null && text.trim() !== ''
                    /**
                     * The position the comment carries (`specs/20-location-sharing.md`
                     * §20.8, ADR-0089, WP-M71-07): the attachment rides with the
                     * comment — the office sees it next to the comment.
                     */
                    const position = event.location ?? null

                    if (!hasText && stage === null && details === null && position === null) {
                      return null
                    }

                    return (
                      <>
                        {stage !== null && (
                          <p className="mt-1 flex items-center gap-1 text-xs text-accent-300">
                            {t('detail.escalation.historyStage', { stage })}
                          </p>
                        )}
                        {details !== null && (
                          <p className="mt-1 text-xs text-slate-400">{details}</p>
                        )}
                        {hasText && (
                          <p
                            className={
                              event.type === 'internal_comment'
                                ? 'mt-2 whitespace-pre-wrap rounded-lg border-l-2 px-3 py-2 text-sm'
                                : event.type === 'comment' || event.type === 'escalation_set'
                                  ? 'mt-2 whitespace-pre-wrap rounded-lg border-l-2 border-accent-500/60 bg-slate-800/60 px-3 py-2 text-sm text-slate-200'
                                  : 'mt-1 text-xs text-slate-400'
                            }
                            style={
                              event.type === 'internal_comment'
                                ? {
                                    backgroundColor: internalCommentColor,
                                    color: inkOnColor(internalCommentColor),
                                    borderLeftColor: internalCommentColor,
                                  }
                                : undefined
                            }
                          >
                            {renderMentions(
                              text,
                              Array.isArray(event.payload.mentions)
                                ? (event.payload.mentions as { name?: unknown }[]).flatMap((m) =>
                                    typeof m.name === 'string' ? [m.name] : [],
                                  )
                                : [],
                            )}
                          </p>
                        )}
                        {position !== null ? (
                          <p className="mt-1 text-xs text-slate-400" data-testid="history-comment-location">
                            <a
                              className="underline decoration-dotted underline-offset-2"
                              href={mapHref(`${position.latitude}, ${position.longitude}`)}
                              target="_blank"
                              rel="noreferrer"
                            >
                              {t('detail.comment.locationInHistory', {
                                coordinates: `${position.latitude.toFixed(5)}, ${position.longitude.toFixed(5)}`,
                              })}
                            </a>
                          </p>
                        ) : null}
                      </>
                    )
                  })()}
                  {(capturesByPress.get(event.id) ?? []).map((capture) => {
                    const captured =
                      typeof capture.payload.text === 'string' ? capture.payload.text : ''
                    const internal = isInternalTicketEvent(capture.type)
                    return captured.trim() === '' ? null : (
                      <p
                        key={capture.id}
                        data-testid="history-captured-text"
                        className={
                          internal
                            ? 'mt-2 whitespace-pre-wrap rounded-lg border-l-2 px-3 py-2 text-sm'
                            : 'mt-2 whitespace-pre-wrap rounded-lg border-l-2 border-accent-500/60 bg-slate-800/60 px-3 py-2 text-sm text-slate-200'
                        }
                        style={
                          internal
                            ? { backgroundColor: internalCommentColor, color: inkOnColor(internalCommentColor), borderLeftColor: internalCommentColor }
                            : undefined
                        }
                      >
                        {captured}
                      </p>
                    )
                  })}
                  {ticketNo !== undefined ? (
                    <CommentAttachmentList
                      ticketNo={ticketNo}
                      attachments={attachmentsByEvent.get(event.id) ?? []}
                      onOpenPhoto={setLightbox}
                    />
                  ) : null}
                </div>
              </div>
                )
              })}
            </>
          )}
        </div>
      </DetailTile>

      <OfflineActionBanner
        rows={rows}
        onRetry={async (row) => {
          await deliverNow(row)
          // The replayed comment is an event of the ticket: read the ticket
          // again, so it shows up in the history at once (WP-M5-17).
          void ticketQuery.refetch()
        }}
        onDiscard={discard}
      />
    </section>
  )
}
