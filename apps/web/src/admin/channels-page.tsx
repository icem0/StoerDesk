import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import {
  ADMIN_CHANNEL_ORDER,
  isComingSoonChannel,
  type AlarmSettings,
  type ChannelConfiguration,
  type ChannelConfigurationListResponse,
  type ChannelPolicyResponse,
  type ChannelStatusListResponse,
  type NotificationChannelState,
  type NotificationComplianceListResponse,
  type NotificationColors,
  DEFAULT_NOTIFICATION_COLORS,
} from '@stoerdesk/shared'

import { usePermission } from '../auth/usePermission'
import { HelpPopover } from '../components/help-popover'
import { helpTriggerClass } from '../components/help-trigger'
import { apiFetch } from '../lib/api'
import { errorCode, makeReasonOf } from './channel-form-parts'

/**
 * The overview of the channels (`/admin/channels`, WP-M48-04): who has set up
 * which channel, the channels of the server with a button to their own page,
 * and the rule of the administration — how many channels a user needs and
 * which are mandatory. The forms of the channels live on their own pages
 * (`/admin/channels/:kind`, the mailbox on `/admin/email`), never here.
 *
 * The channels that are not ready yet are listed as „coming soon“
 * (`COMING_SOON_CHANNEL_KINDS`): no configuration, never mandatory.
 */

const jsonHeaders = { 'content-type': 'application/json' }

const sectionClass = 'flex flex-col gap-4 rounded-xl border border-slate-700 bg-slate-900/60 p-4'

/** The page of a channel: the mailbox has its own page. */
const channelConfigPath = (kind: string): string =>
  kind === 'email' ? '/admin/email' : `/admin/channels/${kind}`

/** The state of a channel of the server, out of the effective configuration. */
type ServerState = 'active' | 'disabled' | 'missing'

function serverStateOf(channel: ChannelConfiguration | undefined): ServerState {
  if (channel === undefined) {
    return 'missing'
  }

  return channel.enabled ? 'active' : 'disabled'
}

const serverStateClass: Record<ServerState, string> = {
  active: 'bg-emerald-900/60 text-emerald-300',
  disabled: 'bg-amber-900/60 text-amber-300',
  missing: 'bg-slate-800 text-slate-400',
}

const userStateMark: Record<NotificationChannelState, { mark: string; className: string }> = {
  ready: { mark: '✓', className: 'text-emerald-400' },
  linked: { mark: '◐', className: 'text-amber-400' },
  missing: { mark: '–', className: 'text-slate-500' },
}

/** The failing channels of `GET /api/v1/notifications/status` (§11.8). */
function failingChannelsOf(status: ChannelStatusListResponse | undefined) {
  return (status?.channels ?? []).filter((channel) => channel.failed > 0)
}

function ComingSoon() {
  const { t } = useTranslation('settings')

  return (
    <span className="rounded bg-slate-800 px-2 py-0.5 text-xs font-medium uppercase tracking-wide text-slate-400">
      {t('admin.channels.comingSoon')}
    </span>
  )
}

export function ChannelsPage() {
  const { t } = useTranslation('settings')
  const reasonOf = makeReasonOf(t)
  const mayRead = usePermission('notification.read')
  const mayReadSettings = usePermission('settings.read')
  const mayWriteSettings = usePermission('settings.write')
  const queryClient = useQueryClient()

  const channelsQuery = useQuery({
    queryKey: ['channels'],
    queryFn: () => apiFetch<ChannelConfigurationListResponse>('/v1/admin/channels'),
    enabled: mayRead,
    retry: false,
  })
  /** The colours of the kinds of notification (WP-M54-06). */
  const colorsQuery = useQuery({
    queryKey: ['notification-colors'],
    queryFn: () => apiFetch<NotificationColors>('/v1/settings/notifications/colors'),
    enabled: mayReadSettings,
    retry: false,
  })

  const complianceQuery = useQuery({
    queryKey: ['notificationCompliance'],
    queryFn: () =>
      apiFetch<NotificationComplianceListResponse>('/v1/admin/notifications/compliance'),
    enabled: mayRead,
    retry: false,
  })
  const statusQuery = useQuery({
    queryKey: ['channelStatus'],
    queryFn: () => apiFetch<ChannelStatusListResponse>('/v1/notifications/status'),
    enabled: mayRead,
    retry: false,
  })
  const [policyDraft, setPolicyDraft] = useState<{
    requiredChannels: string[]
    minimumChannelCount: string
  } | null>(null)
  const [policySaved, setPolicySaved] = useState(false)
  const [alarmDraft, setAlarmDraft] = useState<{
    toneEnabled: boolean
    repeatSeconds: string
  } | null>(null)
  const [alarmSaved, setAlarmSaved] = useState(false)
  const policyQuery = useQuery({
    queryKey: ['channelPolicy'],
    queryFn: () => apiFetch<ChannelPolicyResponse>('/v1/settings/notifications/channel-policy'),
    enabled: mayReadSettings,
    retry: false,
  })
  /** The alarm of the installation (§11.17, ADR-0048). */
  const alarmQuery = useQuery({
    queryKey: ['alarmSettings'],
    queryFn: () => apiFetch<AlarmSettings>('/v1/settings/notifications/alarm'),
    enabled: mayReadSettings,
    retry: false,
  })

  const saveColors = useMutation({
    mutationFn: (body: NotificationColors) =>
      apiFetch<NotificationColors>('/v1/settings/notifications/colors', {
        method: 'PUT',
        headers: jsonHeaders,
        body: JSON.stringify(body),
      }),
    onSuccess: (data) => {
      queryClient.setQueryData(['notification-colors'], data)
    },
  })

  const savePolicy = useMutation({
    mutationFn: (body: { requiredChannels: string[]; minimumChannelCount: number }) =>
      apiFetch<ChannelPolicyResponse>('/v1/settings/notifications/channel-policy', {
        method: 'PUT',
        headers: jsonHeaders,
        body: JSON.stringify(body),
      }),
    onSuccess: (data) => {
      queryClient.setQueryData(['channelPolicy'], data)
      setPolicyDraft(null)
      setPolicySaved(true)
      void queryClient.invalidateQueries({ queryKey: ['channelPolicy'] })
      void queryClient.invalidateQueries({ queryKey: ['notificationCompliance'] })
    },
  })
  const saveAlarm = useMutation({
    mutationFn: (body: { toneEnabled: boolean; repeatSeconds: number }) =>
      apiFetch<AlarmSettings>('/v1/settings/notifications/alarm', {
        method: 'PUT',
        headers: jsonHeaders,
        body: JSON.stringify(body),
      }),
    onSuccess: (data) => {
      queryClient.setQueryData(['alarmSettings'], data)
      setAlarmDraft(null)
      setAlarmSaved(true)
      void queryClient.invalidateQueries({ queryKey: ['alarmSettings'] })
    },
  })

  const serverChannels = new Map(
    (channelsQuery.data?.channels ?? []).map((channel) => [channel.kind as string, channel]),
  )
  // The drafts of the policy and of the alarm (WP-M46-02, `specs/13-ui.md`
  // §14.14): a field changes the draft only, one „Speichern“ per section sends
  // it. A number stays the typed text until it is saved, so no keystroke
  // builds on a stale value and an empty field is never replaced by a default.
  const savedRequired = policyQuery.data?.requiredChannels ?? []
  const savedMinimum = policyQuery.data?.minimumChannelCount ?? 0
  const required = policyDraft?.requiredChannels ?? savedRequired
  const minimumText = policyDraft?.minimumChannelCount ?? String(savedMinimum)
  const minimumValid = isIntegerIn(minimumText, 0, ADMIN_CHANNEL_ORDER.length)
  const policyDirty =
    policyDraft !== null &&
    (minimumText !== String(savedMinimum) ||
      [...required].sort().join(',') !== [...savedRequired].sort().join(','))

  const savedTone = alarmQuery.data?.toneEnabled ?? true
  const savedRepeat = alarmQuery.data?.repeatSeconds ?? 60
  const toneEnabled = alarmDraft?.toneEnabled ?? savedTone
  const repeatText = alarmDraft?.repeatSeconds ?? String(savedRepeat)
  const repeatValid = isIntegerIn(repeatText, 15, 600)
  const alarmDirty =
    alarmDraft !== null && (toneEnabled !== savedTone || repeatText !== String(savedRepeat))

  function editPolicy(next: { requiredChannels?: string[]; minimumChannelCount?: string }) {
    setPolicyDraft({
      requiredChannels: next.requiredChannels ?? required,
      minimumChannelCount: next.minimumChannelCount ?? minimumText,
    })
    setPolicySaved(false)
    savePolicy.reset()
  }

  function editAlarm(next: { toneEnabled?: boolean; repeatSeconds?: string }) {
    setAlarmDraft({
      toneEnabled: next.toneEnabled ?? toneEnabled,
      repeatSeconds: next.repeatSeconds ?? repeatText,
    })
    setAlarmSaved(false)
    saveAlarm.reset()
  }
  const users = complianceQuery.data?.users ?? []
  const failing = failingChannelsOf(statusQuery.data)

  return (
    <section className="flex flex-col gap-6">
      <Link
        className="inline-flex min-h-11 items-center self-start rounded bg-slate-800 px-3 text-sm hover:bg-slate-700"
        to="/settings"
      >
        {t('admin.back')}
      </Link>
      <div className="flex items-center gap-1">
        <h1 className="text-2xl font-semibold">{t('admin.channels.title')}</h1>
        <HelpPopover
          className={helpTriggerClass}
          label={t('help:triggerFor', { name: t('admin.channels.title') })}
          text={t('admin.channels.pageHint')}
        />
      </div>

      {!mayRead ? (
        <p className="text-sm text-rose-400" role="alert">
          {t('admin.channels.errors.forbidden')}
        </p>
      ) : (
        <>
          {failing.length > 0 ? (
            <section aria-live="polite" className={`${sectionClass} border-rose-700`}>
              <h2 className="text-lg font-semibold">{t('admin.channels.failing.title')}</h2>
              <ul className="flex flex-col gap-1">
                {failing.map((channel) => (
                  <li className="flex flex-wrap items-baseline gap-2 text-sm" key={channel.name}>
                    <span className="font-medium text-slate-200">
                      {t(`admin.channels.kinds.${channel.name}`)}
                    </span>
                    <span className="text-rose-300">
                      {t('admin.channels.failing.failed', { count: channel.failed })}
                    </span>
                    {channel.lastFailedAt !== null ? (
                      <span className="text-slate-400">
                        {t('admin.channels.failing.lastFailure', {
                          time: new Date(channel.lastFailedAt).toLocaleString(),
                        })}
                      </span>
                    ) : null}
                    {channel.lastError !== null && channel.lastError !== '' ? (
                      <span className="ml-2 text-xs text-rose-300">
                        {reasonOf(channel.lastError, channel.name)}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {/* 1. Who has set up which channel. */}
          <section className={sectionClass}>
            <div className="flex items-center gap-1">
              <h2 className="text-lg font-semibold">{t('admin.channels.compliance.title')}</h2>
              <HelpPopover
                className={helpTriggerClass}
                label={t('help:triggerFor', { name: t('admin.channels.compliance.title') })}
                text={t('admin.channels.compliance.hint')}
              />
            </div>

            {users.length === 0 ? (
              <p className="text-sm text-slate-400">{t('admin.channels.compliance.empty')}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-max border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-700 text-left text-xs text-slate-400">
                      <th className="py-2 pr-3 font-medium" scope="col">
                        {t('admin.channels.compliance.user')}
                      </th>
                      {ADMIN_CHANNEL_ORDER.map((kind) => (
                        <th
                          className={`px-2 py-2 text-center font-medium ${
                            isComingSoonChannel(kind) ? 'text-slate-600' : ''
                          }`}
                          key={kind}
                          scope="col"
                        >
                          {t(`admin.channels.kinds.${kind}`)}
                          {required.includes(kind) ? (
                            <span aria-hidden="true" className="ml-1 text-amber-400">
                              *
                            </span>
                          ) : null}
                        </th>
                      ))}
                      <th className="py-2 pl-3 font-medium" scope="col">
                        {t('admin.channels.compliance.rule')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((user) => {
                      const states = new Map(
                        user.channels.map((entry) => [entry.channel as string, entry.state]),
                      )

                      return (
                        <tr className="border-b border-slate-800" key={user.userId}>
                          <th className="py-2 pr-3 text-left font-medium" scope="row">
                            {user.name}
                          </th>
                          {ADMIN_CHANNEL_ORDER.map((kind) => {
                            const state = states.get(kind) ?? 'missing'
                            const mark = userStateMark[state]

                            return (
                              <td className="px-2 py-2 text-center" key={kind}>
                                <span
                                  aria-label={t(`admin.channels.compliance.states.${state}`)}
                                  className={mark.className}
                                  role="img"
                                >
                                  {mark.mark}
                                </span>
                              </td>
                            )
                          })}
                          <td className="py-2 pl-3">
                            {user.compliant ? (
                              <span className="text-emerald-400">
                                {t('admin.channels.compliance.compliant')}
                              </span>
                            ) : (
                              <span className="text-amber-400">
                                {t('admin.channels.compliance.missing', {
                                  channels: user.missing
                                    .map((kind) => t(`admin.channels.kinds.${kind}`))
                                    .join(', '),
                                  count: user.channelCount,
                                })}
                              </span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
                <p className="mt-2 text-xs text-slate-400">
                  {t('admin.channels.compliance.legend')}
                </p>
              </div>
            )}
          </section>

          {/* 2. The channels of the server, each with its own page. */}
          <section className={sectionClass}>
            <div className="flex items-center gap-1">
              <h2 className="text-lg font-semibold">{t('admin.channels.server.title')}</h2>
              <HelpPopover
                className={helpTriggerClass}
                label={t('help:triggerFor', { name: t('admin.channels.server.title') })}
                text={t('admin.channels.server.hint')}
              />
            </div>

            <ul className="flex flex-col divide-y divide-slate-800">
              {ADMIN_CHANNEL_ORDER.map((kind) => {
                const comingSoon = isComingSoonChannel(kind)
                const state = serverStateOf(serverChannels.get(kind))

                return (
                  <li className="flex flex-wrap items-center gap-3 py-3" key={kind}>
                    <span className={`min-w-28 font-medium ${comingSoon ? 'text-slate-500' : ''}`}>
                      {t(`admin.channels.kinds.${kind}`)}
                    </span>
                    {comingSoon ? (
                      <ComingSoon />
                    ) : (
                      <>
                        <span className={`rounded px-2 py-0.5 text-xs ${serverStateClass[state]}`}>
                          {t(`admin.channels.server.states.${state}`)}
                        </span>
                        <Link
                          className="ml-auto inline-flex min-h-11 items-center rounded bg-sky-700 px-4 text-sm font-medium text-white hover:bg-sky-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                          to={channelConfigPath(kind)}
                        >
                          {t('admin.channels.server.configure', {
                            name: t(`admin.channels.kinds.${kind}`),
                          })}
                        </Link>
                      </>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        </>
      )}

      {/* 3. The rule of the administration. */}
      {mayReadSettings ? (
        <section className={sectionClass}>
          <div className="flex items-center gap-1">
            <h2 className="text-lg font-semibold">{t('admin.channels.policy.title')}</h2>
            <HelpPopover
              className={helpTriggerClass}
              label={t('help:triggerFor', { name: t('admin.channels.policy.title') })}
              text={t('admin.channels.policy.hint')}
            />
          </div>

          {!policyQuery.isLoading && !policyQuery.isError ? (
            <div className="flex flex-col gap-4">
              <label className="flex flex-col gap-1 text-sm sm:max-w-xs" htmlFor="policy-minimum">
                {t('admin.channels.policy.countLabel')}
                <input
                  aria-invalid={minimumValid ? undefined : true}
                  className={`rounded border bg-slate-950 p-2 ${minimumValid ? 'border-transparent' : 'border-rose-500'}`}
                  disabled={!mayWriteSettings}
                  id="policy-minimum"
                  min={0}
                  max={ADMIN_CHANNEL_ORDER.length}
                  onChange={(event) => editPolicy({ minimumChannelCount: event.target.value })}
                  type="number"
                  value={minimumText}
                />
              </label>

              <fieldset className="flex flex-col gap-1 text-sm">
                <legend className="mb-1">{t('admin.channels.policy.requiredLegend')}</legend>
                {ADMIN_CHANNEL_ORDER.map((kind) => {
                  const comingSoon = isComingSoonChannel(kind)
                  const selected = required.includes(kind)

                  return (
                    <label
                      className={`flex min-h-11 items-center gap-3 ${comingSoon ? 'text-slate-500' : ''}`}
                      htmlFor={`policy-required-${kind}`}
                      key={kind}
                    >
                      <input
                        checked={selected}
                        disabled={!mayWriteSettings || (comingSoon && !selected)}
                        id={`policy-required-${kind}`}
                        onChange={(event) => {
                          const next = event.target.checked
                            ? [...required, kind]
                            : required.filter((entry) => entry !== kind)

                          editPolicy({ requiredChannels: next })
                        }}
                        type="checkbox"
                      />
                      <span>{t(`admin.channels.kinds.${kind}`)}</span>
                      {comingSoon ? <ComingSoon /> : null}
                    </label>
                  )
                })}
              </fieldset>

              {mayWriteSettings ? (
                <SaveRow
                  dirty={policyDirty}
                  onSave={() => {
                    if (minimumValid) {
                      savePolicy.mutate({
                        requiredChannels: required,
                        minimumChannelCount: Number(minimumText),
                      })
                    }
                  }}
                  pending={savePolicy.isPending}
                  saved={policySaved && !policyDirty}
                  testId="policy-save"
                  valid={minimumValid}
                />
              ) : null}

              {savePolicy.isError ? (
                <p className="text-sm text-rose-400" role="alert">
                  {t(`admin.channels.errors.${errorCode(savePolicy.error)}`)}
                </p>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}

      {mayReadSettings ? (
        <section className={sectionClass}>
          <div className="flex items-center gap-1">
            <h2 className="text-lg font-semibold">{t('admin.channels.alarm.title')}</h2>
            <HelpPopover
              className={helpTriggerClass}
              label={t('help:triggerFor', { name: t('admin.channels.alarm.title') })}
              text={t('admin.channels.alarm.hint')}
            />
          </div>

          {!alarmQuery.isLoading && !alarmQuery.isError ? (
            <div className="flex flex-col gap-3">
              <label className="flex items-center gap-2 text-sm">
                <input
                  checked={toneEnabled}
                  disabled={!mayWriteSettings}
                  onChange={(event) => editAlarm({ toneEnabled: event.target.checked })}
                  type="checkbox"
                />
                {t('admin.channels.alarm.tone')}
              </label>

              <div className="flex items-end gap-1">
                <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm sm:max-w-xs">
                  {t('admin.channels.alarm.repeat')}
                  <input
                    aria-invalid={repeatValid ? undefined : true}
                    className={`rounded border bg-slate-950 p-2 ${repeatValid ? 'border-transparent' : 'border-rose-500'}`}
                    disabled={!mayWriteSettings}
                    min={15}
                    max={600}
                    onChange={(event) => editAlarm({ repeatSeconds: event.target.value })}
                    type="number"
                    value={repeatText}
                  />
                </label>
                <HelpPopover
                  className={helpTriggerClass}
                  label={t('help:triggerFor', { name: t('admin.channels.alarm.repeat') })}
                  text={t('admin.channels.alarm.repeatHint')}
                />
              </div>

              {mayWriteSettings ? (
                <SaveRow
                  dirty={alarmDirty}
                  onSave={() => {
                    if (repeatValid) {
                      saveAlarm.mutate({ toneEnabled, repeatSeconds: Number(repeatText) })
                    }
                  }}
                  pending={saveAlarm.isPending}
                  saved={alarmSaved && !alarmDirty}
                  testId="alarm-save"
                  valid={repeatValid}
                />
              ) : null}

              {saveAlarm.isError ? (
                <p className="text-sm text-rose-400" role="alert">
                  {t(`admin.channels.errors.${errorCode(saveAlarm.error)}`)}
                </p>
              ) : null}
              {/* The colours of the kinds of notification (WP-M54-06): the inbox marks
            each entry with the colour of its kind. */}
              <section className={sectionClass}>
                <div className="flex items-center gap-1">
                  <h2 className="text-lg font-semibold">{t('admin.channels.colors.title')}</h2>
                  <HelpPopover
                    className={helpTriggerClass}
                    label={t('help:triggerFor', { name: t('admin.channels.colors.title') })}
                    text={t('admin.channels.colors.hint')}
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {(['ticket', 'oncall', 'system'] as const).map((kind) => {
                    const current = colorsQuery.data ?? DEFAULT_NOTIFICATION_COLORS

                    return (
                      <label className="flex items-center gap-3 text-sm" key={kind}>
                        <input
                          type="color"
                          className="h-11 w-11 shrink-0 cursor-pointer rounded border border-slate-700 bg-transparent"
                          disabled={!mayWriteSettings || colorsQuery.isLoading}
                          value={current[kind]}
                          onChange={(event) =>
                            saveColors.mutate({ ...current, [kind]: event.target.value })
                          }
                        />
                        {t(`admin.channels.colors.${kind}`)}
                      </label>
                    )
                  })}
                </div>
                {saveColors.isError ? (
                  <p className="text-sm text-rose-400" role="alert">
                    {t(`admin.channels.errors.${errorCode(saveColors.error)}`)}
                  </p>
                ) : null}
              </section>
            </div>
          ) : null}
        </section>
      ) : null}
    </section>
  )
}

/** A whole number from `min` to `max`, typed as text (WP-M46-02). */
function isIntegerIn(text: string, min: number, max: number): boolean {
  if (!/^\d+$/.test(text.trim())) {
    return false
  }

  const value = Number(text)

  return value >= min && value <= max
}

/** The save button of one section with its pending and saved state (WP-M46-02). */
function SaveRow({
  dirty,
  valid,
  pending,
  saved,
  testId,
  onSave,
}: {
  dirty: boolean
  valid: boolean
  pending: boolean
  saved: boolean
  testId: string
  onSave: () => void
}) {
  const { t } = useTranslation('settings')

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        className="min-h-11 w-fit rounded bg-accent-600 px-4 py-2 text-sm font-medium text-white hover:bg-accent-700 disabled:opacity-50"
        data-testid={testId}
        disabled={!dirty || !valid || pending}
        onClick={onSave}
        type="button"
      >
        {t('admin.channels.draft.save')}
      </button>
      <span aria-live="polite" className="text-sm text-slate-300">
        {pending ? t('admin.channels.draft.saving') : saved ? t('admin.channels.draft.saved') : ''}
      </span>
    </div>
  )
}
