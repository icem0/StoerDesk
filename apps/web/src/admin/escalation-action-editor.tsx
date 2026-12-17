import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ESCALATION_ACTION_TYPES,
  ESCALATION_NOTIFY_PRIORITIES,
  type EscalationActionConfig,
  type EscalationCondition,
  type EscalationNotifyPriority,
} from '@stoerdesk/shared'

import { EscalationConditionBuilder } from './escalation-condition-builder'
import { HelpPopover } from '../components/help-popover'

/**
 * The action editor of the escalation administration
 * (`specs/07-escalation.md` §7.5, WP-M13-16).
 *
 * An action has a type (`notify`, `webhook`, `history`), its configuration —
 * the configured channels of the installation for a `notify` action **without
 * a target**, the webhook endpoints of the administration for a `webhook`
 * action, the note text for a `history` action — and its own condition, built
 * with the condition builder of WP-M13-15. The order of the actions is the
 * order of the dispatcher and is changed by drag and drop.
 *
 * A `notify` action **with** a target names the recipient — a technician, a
 * readiness pool or the technicians of the ticket — and leaves the way of the
 * message to them: they receive it over the channels they selected themselves
 * (ADR-0037). The editor therefore shows the channels only without a target.
 */

type ActionShape = {
  key: string
  type: string
  channels?: string[]
  endpointIds?: string[]
  text?: string
  /** `true` — the note is internal (`internal_comment`), WP-M52-02. */
  internal?: boolean
  /** The target status of a `status_change` action — a status of `/admin/statuses`. */
  toStatus?: string
  targetKind?: 'user' | 'pool' | 'group' | 'assigned' | 'assigner'
  targetId?: string
  priority?: string
  /** The name of the field per language (ADR-0087) — a `capture_text` action. */
  names?: { de: string; en: string }
  /** `true` — the office has to fill the field (ADR-0087). */
  required?: boolean
  /** `true` — „Anpinnen“: the value stands at the top of the ticket view. */
  pinned?: boolean
  /**
   * The time the position is visible to the readers of the ticket (§20.2,
   * ADR-0089) — a `request_location` action.
   */
  minutes?: number
  condition: unknown
}

/**
 * The smallest free key `action_<n>` of a rule (WP-M46-01): a removed and
 * re-added action never takes a key another action of the rule still carries.
 */
export function freeActionKey(actions: readonly { key: string }[]): string {
  const taken = new Set(actions.map((action) => action.key))
  let number = 1

  while (taken.has(`action_${number}`)) {
    number += 1
  }

  return `action_${number}`
}

/** The current selection of a multi-select, with the raw value as a fallback. */
function selectionOf(event: { target: unknown }): string[] {
  const target = event.target as { selectedOptions?: Iterable<unknown>; value?: unknown }
  const selected = Array.from(target.selectedOptions ?? []).map(
    (option) => (option as { value: string }).value,
  )

  if (selected.length > 0) {
    return selected
  }

  return typeof target.value === 'string'
    ? target.value
        .split(',')
        .map((entry) => entry.trim())
        .filter((entry) => entry !== '')
    : []
}

function shapeOf(action: EscalationActionConfig): ActionShape {
  return {
    key: 'key' in action && typeof action.key === 'string' ? action.key : '',
    type: action.type,
    channels: 'channels' in action ? action.channels : [],
    endpointIds: 'endpointIds' in action ? action.endpointIds : [],
    text: 'text' in action ? action.text : '',
    internal: 'internal' in action ? action.internal === true : false,
    toStatus: 'toStatus' in action ? (action.toStatus ?? '') : '',
    targetKind:
      'target' in action && action.target !== undefined
        ? action.target.kind
        : action.type === 'notify'
          ? 'user'
          : action.type === 'request_location'
            ? 'assigned'
            : 'pool',
    targetId:
      'target' in action && action.target !== undefined && 'id' in action.target
        ? action.target.id
        : '',
    priority: 'priority' in action ? action.priority : '',
    names:
      'names' in action && action.names !== undefined
        ? { de: action.names.de, en: action.names.en }
        : { de: '', en: '' },
    required: 'required' in action ? action.required !== false : true,
    pinned: 'pinned' in action ? action.pinned === true : false,
    // The visibility of the position (ADR-0089): 30 minutes by default.
    minutes: 'minutes' in action && action.minutes !== undefined ? action.minutes : 30,
    condition: action.condition,
  }
}

function actionOf(shape: ActionShape): EscalationActionConfig {
  const condition = shape.condition as unknown as Record<string, unknown>

  if (shape.type === 'webhook') {
    return {
      key: shape.key,
      type: 'webhook',
      endpointIds: shape.endpointIds ?? [],
      condition,
    } as unknown as EscalationActionConfig
  }

  if (shape.type === 'history') {
    return {
      ...(shape.key === '' ? {} : { key: shape.key }),
      type: 'history',
      text: shape.text ?? '',
      ...(shape.internal === true ? { internal: true } : {}),
      condition,
    } as unknown as EscalationActionConfig
  }

  if (shape.type === 'capture_text') {
    // „Text erfassen“ (ADR-0087): the action names the field per language and
    // says whether the office has to fill it. The value never lives in the
    // configuration — the office sends it with the press of the stage.
    return {
      key: shape.key,
      type: 'capture_text',
      names: {
        de: (shape.names?.de ?? '').trim(),
        en: (shape.names?.en ?? '').trim(),
      },
      required: shape.required !== false,
      ...(shape.internal === true ? { internal: true } : {}),
      ...(shape.pinned === true ? { pinned: true } : {}),
      condition,
    } as unknown as EscalationActionConfig
  }

  if (shape.type === 'status_change') {
    return {
      key: shape.key,
      type: 'status_change',
      // The target is a status of the status administration (WP-M68-01).
      ...((shape.toStatus ?? '') !== '' ? { toStatus: shape.toStatus } : {}),
      condition,
    } as unknown as EscalationActionConfig
  }

  if (shape.type === 'notify_reporter' || shape.type === 'readiness_note') {
    // §19.8 (ADR-0056): the report of the reporter. The action carries no
    // configuration — the recipient is the address of the reporter and his
    // opt-in decides whether the mail goes out. The readiness note (ADR-0079)
    // carries none either: the dispatcher writes the readiness of the moment.
    return {
      key: shape.key,
      type: shape.type,
      condition,
    } as unknown as EscalationActionConfig
  }

  if (shape.type === 'assign') {
    // The assignment names a target of the installation (§7.14, ADR-0057): a
    // readiness pool, a user group or one technician. Every technician of the
    // target is asked; the first who accepts gets the ticket (WP-M52-05).
    return {
      key: shape.key,
      type: shape.type,
      target: { kind: shape.targetKind ?? 'pool', id: shape.targetId ?? '' },
      condition,
    } as unknown as EscalationActionConfig
  }

  if (shape.type === 'request_location') {
    // „Standort teilen“ (ADR-0089, §20.2): the action names the colleague who
    // is asked for his position and the time his position is visible to the
    // readers of the ticket. The target `assigned` names the technician of the
    // ticket and carries no id — the dispatcher reads it when the rule fires.
    const kind = shape.targetKind ?? 'assigned'

    return {
      key: shape.key,
      type: shape.type,
      target: kind === 'assigned' ? { kind } : { kind, id: shape.targetId ?? '' },
      minutes: shape.minutes ?? 30,
      condition,
    } as unknown as EscalationActionConfig
  }

  // A `notify` action with a target carries no channels (ADR-0037): the way of
  // the message belongs to the recipient. The targets `assigned` and `assigner`
  // name the ticket and carry no id (`specs/07-escalation.md` §7.14, ADR-0033,
  // ADR-0039) — they are targets like every other one.
  const targeted =
    shape.targetKind === 'assigned' ||
    shape.targetKind === 'assigner' ||
    (shape.targetId ?? '') !== ''

  return {
    key: shape.key,
    type: 'notify',
    // A `notify` action with a target carries no channels: the way of the
    // message belongs to the recipient (ADR-0037). Without a target the
    // channels of the installation are the way of the broadcast.
    ...(targeted ? {} : { channels: shape.channels ?? [] }),
    // The target `assigned` names the technicians of the ticket and carries
    // no id (`specs/07-escalation.md` §7.14, ADR-0033).
    ...(shape.targetKind === 'assigned' || shape.targetKind === 'assigner'
      ? { target: { kind: shape.targetKind } }
      : targeted
        ? { target: { kind: shape.targetKind ?? 'user', id: shape.targetId } }
        : {}),
    ...(shape.priority === undefined || shape.priority === ''
      ? {}
      : { priority: shape.priority as EscalationNotifyPriority }),
    condition,
  } as unknown as EscalationActionConfig
}

export function EscalationActionEditor({
  initial,
  channels,
  endpointIds,
  statuses,
  pools,
  groups,
  users,
  canWrite,
  onActions,
}: {
  initial: EscalationActionConfig[]
  channels: string[]
  endpointIds: string[]
  /** The statuses a `status_change` action can name: key and display name (WP-M68-01). */
  statuses: { key: string; name: string }[]
  pools: { id: string; name: string }[]
  groups: { id: string; name: string }[]
  users: { id: string; name: string }[]
  canWrite: boolean
  onActions: (next: EscalationActionConfig[]) => void
}) {
  const { t } = useTranslation('settings')
  const [actions, setActions] = useState<ActionShape[]>(initial.map(shapeOf))
  const [dragIndex, setDragIndex] = useState<number | null>(null)

  function publish(next: ActionShape[]) {
    setActions(next)
    onActions(next.map(actionOf))
  }

  function targetsOf(action: ActionShape): { id: string; name: string }[] {
    if (action.type === 'notify') {
      return action.targetKind === 'pool' ? pools : users
    }

    if (action.targetKind === 'group') {
      return groups
    }

    return action.targetKind === 'user' ? users : pools
  }

  return (
    <div className="flex flex-col gap-3">
      <ol className="flex flex-col gap-3" data-testid="escalation-action-list">
        {actions.map((action, index) => (
          <li
            key={`${action.key}-${index}`}
            draggable={canWrite}
            onDragStart={() => setDragIndex(index)}
            onDragOver={(event) => {
              if (canWrite) {
                event.preventDefault()
              }
            }}
            onDrop={(event) => {
              event.preventDefault()

              if (canWrite && dragIndex !== null && dragIndex !== index) {
                const next = [...actions]
                const [moved] = next.splice(dragIndex, 1)

                if (moved !== undefined) {
                  next.splice(index, 0, moved)
                }

                publish(next)
              }

              setDragIndex(null)
            }}
            className="rounded border p-3 border-slate-700 bg-slate-900"
          >
            <div className="flex flex-wrap items-end gap-2">
              <span className="self-center text-sm font-medium text-slate-200">
                {t('admin.escalation.action.number', { number: index + 1 })}
              </span>

              <label className="text-xs text-slate-400">
                {t('admin.escalation.action.type')}
                <select
                  className="w-40 rounded bg-slate-950 p-2 text-sm text-slate-100 disabled:opacity-60"
                  disabled={!canWrite}
                  value={action.type}
                  onChange={(event) => {
                    const type = event.target.value

                    if ((ESCALATION_ACTION_TYPES as readonly string[]).includes(type)) {
                      publish(
                        actions.map((entry, position) =>
                          position === index
                            ? {
                                ...entry,
                                type,
                                key:
                                  type === 'history'
                                    ? ''
                                    : entry.key === ''
                                      ? freeActionKey(actions)
                                      : entry.key,
                                targetKind:
                                  type === 'notify'
                                    ? 'user'
                                    : type === 'request_location'
                                      ? 'assigned'
                                      : 'pool',
                                targetId: '',
                              }
                            : entry,
                        ),
                      )
                    }
                  }}
                >
                  {(ESCALATION_ACTION_TYPES as readonly string[]).map((type) => (
                    <option key={type} value={type}>
                      {t(`admin.escalation.action.types.${type}`)}
                    </option>
                  ))}
                </select>
              </label>

              {action.type === 'notify' ? (
                <>
                  <label className="text-xs text-slate-400">
                    {t('admin.escalation.action.targetKind')}
                    <select
                      data-testid="escalation-notify-target-kind"
                      className="w-40 rounded bg-slate-950 p-2 text-sm text-slate-100 disabled:opacity-60"
                      disabled={!canWrite}
                      value={action.targetKind ?? 'user'}
                      onChange={(event) => {
                        const kind =
                          event.target.value === 'pool'
                            ? 'pool'
                            : event.target.value === 'assigned'
                              ? 'assigned'
                              : event.target.value === 'assigner'
                                ? 'assigner'
                                : 'user'

                        publish(
                          actions.map((entry, position) =>
                            position === index
                              ? { ...entry, targetKind: kind, targetId: '' }
                              : entry,
                          ),
                        )
                      }}
                    >
                      <option value="user">{t('admin.escalation.action.targetKinds.user')}</option>
                      <option value="pool">{t('admin.escalation.action.targetKinds.pool')}</option>
                      <option value="assigned">
                        {t('admin.escalation.action.targetKinds.assigned')}
                      </option>
                      <option value="assigner">
                        {t('admin.escalation.action.targetKinds.assigner')}
                      </option>
                    </select>
                  </label>

                  {action.targetKind === 'assigned' || action.targetKind === 'assigner' ? (
                    <p className="text-xs text-slate-500">
                      {t('admin.escalation.action.targetAssigned')}
                    </p>
                  ) : (
                    <label className="text-xs text-slate-400">
                      {t('admin.escalation.action.target')}
                      <select
                        data-testid="escalation-notify-target"
                        className="w-56 rounded bg-slate-950 p-2 text-sm text-slate-100 disabled:opacity-60"
                        disabled={!canWrite}
                        value={action.targetId ?? ''}
                        onChange={(event) =>
                          publish(
                            actions.map((entry, position) =>
                              position === index
                                ? { ...entry, targetId: event.target.value }
                                : entry,
                            ),
                          )
                        }
                      >
                        <option value="">{t('admin.escalation.action.targetChannels')}</option>
                        {targetsOf(action).map((target) => (
                          <option key={target.id} value={target.id}>
                            {target.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}

                  <label className="text-xs text-slate-400">
                    {t('admin.escalation.action.priority')}
                    <select
                      data-testid="escalation-notify-priority"
                      className="w-32 rounded bg-slate-950 p-2 text-sm text-slate-100 disabled:opacity-60"
                      disabled={!canWrite}
                      value={action.priority ?? ''}
                      onChange={(event) =>
                        publish(
                          actions.map((entry, position) =>
                            position === index ? { ...entry, priority: event.target.value } : entry,
                          ),
                        )
                      }
                    >
                      <option value="">{t('admin.escalation.action.ticketPriority')}</option>
                      {ESCALATION_NOTIFY_PRIORITIES.map((priority) => (
                        <option key={priority} value={priority}>
                          {t(`admin.escalation.action.priorities.${priority}`)}
                        </option>
                      ))}
                    </select>
                  </label>

                  {(action.targetKind ?? 'user') === 'assigned' ||
                  (action.targetKind ?? 'user') === 'assigner' ||
                  (action.targetId ?? '') !== '' ? (
                    <HelpPopover
                      className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
                      topic={t('admin.escalation.action.target')}
                      text={t('help:escalation.notifyMore')}
                    />
                  ) : (
                    <label className="text-xs text-slate-400">
                      {t('admin.escalation.action.channels')}
                      <select
                        multiple
                        size={Math.max(2, channels.length)}
                        className="w-56 rounded bg-slate-950 p-2 text-sm text-slate-100 disabled:opacity-60"
                        disabled={!canWrite}
                        value={action.channels ?? []}
                        onChange={(event) =>
                          publish(
                            actions.map((entry, position) =>
                              position === index
                                ? {
                                    ...entry,
                                    channels: selectionOf(event),
                                  }
                                : entry,
                            ),
                          )
                        }
                      >
                        {channels.map((channel) => (
                          <option key={channel} value={channel}>
                            {t(`admin.escalation.action.channelLabels.${channel}`, {
                              defaultValue: channel,
                            })}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </>
              ) : null}

              {action.type === 'webhook' ? (
                <label className="text-xs text-slate-400">
                  {t('admin.escalation.action.endpoints')}
                  <select
                    multiple
                    size={Math.max(2, endpointIds.length)}
                    className="w-56 rounded bg-slate-950 p-2 text-sm text-slate-100 disabled:opacity-60"
                    disabled={!canWrite}
                    value={action.endpointIds ?? []}
                    onChange={(event) =>
                      publish(
                        actions.map((entry, position) =>
                          position === index
                            ? {
                                ...entry,
                                endpointIds: selectionOf(event),
                              }
                            : entry,
                        ),
                      )
                    }
                  >
                    {endpointIds.map((id) => (
                      <option key={id} value={id}>
                        {id}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}

              {action.type === 'readiness_note' ? (
                // „Bereitschaftslage notieren“ (ADR-0079): no configuration, the ⓘ
                // says what the internal comment contains.
                <HelpPopover
                  className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
                  topic={t('admin.escalation.action.types.readiness_note')}
                  text={t('help:escalation.readinessNoteMore')}
                />
              ) : null}

              {action.type === 'history' ? (
                <>
                  <label className="text-xs text-slate-400">
                    {t('admin.escalation.action.text')}
                    <input
                      className="w-56 rounded bg-slate-950 p-2 text-sm text-slate-100 disabled:opacity-60"
                      disabled={!canWrite}
                      value={action.text ?? ''}
                      onChange={(event) =>
                        publish(
                          actions.map((entry, position) =>
                            position === index ? { ...entry, text: event.target.value } : entry,
                          ),
                        )
                      }
                    />
                  </label>
                  <label className="text-xs text-slate-400">
                    {t('admin.escalation.action.visibility')}
                    <select
                      data-testid="escalation-action-note-visibility"
                      className="w-40 rounded bg-slate-950 p-2 text-sm text-slate-100 disabled:opacity-60"
                      disabled={!canWrite}
                      value={action.internal === true ? 'internal' : 'normal'}
                      onChange={(event) =>
                        publish(
                          actions.map((entry, position) =>
                            position === index
                              ? { ...entry, internal: event.target.value === 'internal' }
                              : entry,
                          ),
                        )
                      }
                    >
                      <option value="normal">
                        {t('admin.escalation.action.visibilityNormal')}
                      </option>
                      <option value="internal">
                        {t('admin.escalation.action.visibilityInternal')}
                      </option>
                    </select>
                  </label>
                </>
              ) : null}

              {action.type === 'capture_text' ? (
                <>
                  {/* „Text erfassen“ (ADR-0087): the name of the field per
                      language — the office sees it as the label of the input,
                      the history carries it with the value. */}
                  <label className="text-xs text-slate-400">
                    {t('admin.escalation.action.fieldNameDe')}
                    <input
                      className="w-48 rounded bg-slate-950 p-2 text-sm text-slate-100 disabled:opacity-60"
                      disabled={!canWrite}
                      required
                      value={action.names?.de ?? ''}
                      onChange={(event) =>
                        publish(
                          actions.map((entry, position) =>
                            position === index
                              ? {
                                  ...entry,
                                  names: { de: event.target.value, en: entry.names?.en ?? '' },
                                }
                              : entry,
                          ),
                        )
                      }
                    />
                  </label>
                  <label className="text-xs text-slate-400">
                    {t('admin.escalation.action.fieldNameEn')}
                    <input
                      className="w-48 rounded bg-slate-950 p-2 text-sm text-slate-100 disabled:opacity-60"
                      disabled={!canWrite}
                      required
                      value={action.names?.en ?? ''}
                      onChange={(event) =>
                        publish(
                          actions.map((entry, position) =>
                            position === index
                              ? {
                                  ...entry,
                                  names: { de: entry.names?.de ?? '', en: event.target.value },
                                }
                              : entry,
                          ),
                        )
                      }
                    />
                  </label>
                  <label className="flex items-center gap-2 text-xs text-slate-400 min-h-11">
                    <input
                      type="checkbox"
                      className="h-4 w-4"
                      disabled={!canWrite}
                      checked={action.required !== false}
                      onChange={(event) =>
                        publish(
                          actions.map((entry, position) =>
                            position === index
                              ? { ...entry, required: event.target.checked }
                              : entry,
                          ),
                        )
                      }
                    />
                    {t('admin.escalation.action.fieldRequired')}
                  </label>
                  <label className="flex items-center gap-2 text-xs text-slate-400 min-h-11">
                    <input
                      type="checkbox"
                      data-testid="escalation-action-field-pinned"
                      className="h-4 w-4"
                      disabled={!canWrite}
                      checked={action.pinned === true}
                      onChange={(event) =>
                        publish(
                          actions.map((entry, position) =>
                            position === index
                              ? { ...entry, pinned: event.target.checked }
                              : entry,
                          ),
                        )
                      }
                    />
                    {t('admin.escalation.action.fieldPinned')}
                  </label>
                  <HelpPopover
                    className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
                    topic={t('admin.escalation.action.fieldPinned')}
                    text={t('help:escalation.pinnedField')}
                  />
                  <label className="text-xs text-slate-400">
                    {t('admin.escalation.action.visibility')}
                    <select
                      data-testid="escalation-action-field-visibility"
                      className="w-40 rounded bg-slate-950 p-2 text-sm text-slate-100 disabled:opacity-60"
                      disabled={!canWrite}
                      value={action.internal === true ? 'internal' : 'normal'}
                      onChange={(event) =>
                        publish(
                          actions.map((entry, position) =>
                            position === index
                              ? { ...entry, internal: event.target.value === 'internal' }
                              : entry,
                          ),
                        )
                      }
                    >
                      <option value="normal">{t('admin.escalation.action.visibilityNormal')}</option>
                      <option value="internal">
                        {t('admin.escalation.action.visibilityInternal')}
                      </option>
                    </select>
                  </label>
                </>
              ) : null}

              {action.type === 'status_change' ? (
                <label className="text-xs text-slate-400">
                  {t('admin.escalation.action.statusTarget')}
                  <select
                    data-testid="escalation-action-status-target"
                    className="w-40 rounded bg-slate-950 p-2 text-sm text-slate-100 disabled:opacity-60"
                    disabled={!canWrite}
                    value={action.toStatus ?? ''}
                    onChange={(event) => {
                      const toStatus = event.target.value

                      if (statuses.some((status) => status.key === toStatus)) {
                        publish(
                          actions.map((entry, position) =>
                            position === index ? { ...entry, toStatus } : entry,
                          ),
                        )
                      }
                    }}
                  >
                    <option disabled value="">
                      {t('admin.escalation.action.statusTargetNone')}
                    </option>
                    {statuses.map((status) => (
                      <option key={status.key} value={status.key}>
                        {status.name}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}

              {action.type === 'assign' ? (
                <>
                  <label className="text-xs text-slate-400">
                    {t('admin.escalation.action.targetKind')}
                    <select
                      data-testid="escalation-assign-target-kind"
                      className="w-40 rounded bg-slate-950 p-2 text-sm text-slate-100 disabled:opacity-60"
                      disabled={!canWrite}
                      value={action.targetKind ?? 'pool'}
                      onChange={(event) => {
                        const kind =
                          event.target.value === 'group'
                            ? 'group'
                            : event.target.value === 'user'
                              ? 'user'
                              : 'pool'

                        publish(
                          actions.map((entry, position) =>
                            position === index
                              ? { ...entry, targetKind: kind, targetId: '' }
                              : entry,
                          ),
                        )
                      }}
                    >
                      <option value="pool">{t('admin.escalation.action.targetKinds.pool')}</option>
                      <option value="group">
                        {t('admin.escalation.action.targetKinds.group')}
                      </option>
                      <option value="user">{t('admin.escalation.action.targetKinds.user')}</option>
                    </select>
                  </label>

                  <label className="text-xs text-slate-400">
                    {t('admin.escalation.action.target')}
                    <select
                      data-testid="escalation-assign-target"
                      className="w-56 rounded bg-slate-950 p-2 text-sm text-slate-100 disabled:opacity-60"
                      disabled={!canWrite}
                      value={action.targetId ?? ''}
                      onChange={(event) => {
                        const targetId = event.target.value

                        publish(
                          actions.map((entry, position) =>
                            position === index ? { ...entry, targetId } : entry,
                          ),
                        )
                      }}
                    >
                      <option value="">{t('admin.escalation.action.targetEmpty')}</option>
                      {targetsOf(action).map((target) => (
                        <option key={target.id} value={target.id}>
                          {target.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </>
              ) : null}

              {action.type === 'request_location' ? (
                <>
                  {/* „Standort teilen“ (ADR-0089, §20.2): the action asks the
                      colleagues of its target for their position — the
                      colleague alone decides. The visibility is the time his
                      position is shown to the readers of the ticket. */}
                  <label className="text-xs text-slate-400">
                    {t('admin.escalation.action.targetKind')}
                    <select
                      data-testid="escalation-location-target-kind"
                      className="w-40 rounded bg-slate-950 p-2 text-sm text-slate-100 disabled:opacity-60"
                      disabled={!canWrite}
                      value={action.targetKind ?? 'assigned'}
                      onChange={(event) => {
                        const kind =
                          event.target.value === 'group'
                            ? 'group'
                            : event.target.value === 'user'
                              ? 'user'
                              : event.target.value === 'assigned'
                                ? 'assigned'
                                : 'pool'

                        publish(
                          actions.map((entry, position) =>
                            position === index
                              ? { ...entry, targetKind: kind, targetId: '' }
                              : entry,
                          ),
                        )
                      }}
                    >
                      <option value="assigned">
                        {t('admin.escalation.action.targetKinds.assigned')}
                      </option>
                      <option value="user">{t('admin.escalation.action.targetKinds.user')}</option>
                      <option value="pool">{t('admin.escalation.action.targetKinds.pool')}</option>
                      <option value="group">
                        {t('admin.escalation.action.targetKinds.group')}
                      </option>
                    </select>
                  </label>

                  {action.targetKind === 'assigned' ? (
                    <p className="text-xs text-slate-500">
                      {t('admin.escalation.action.targetAssigned')}
                    </p>
                  ) : (
                    <label className="text-xs text-slate-400">
                      {t('admin.escalation.action.target')}
                      <select
                        data-testid="escalation-location-target"
                        className="w-56 rounded bg-slate-950 p-2 text-sm text-slate-100 disabled:opacity-60"
                        disabled={!canWrite}
                        value={action.targetId ?? ''}
                        onChange={(event) => {
                          const targetId = event.target.value

                          publish(
                            actions.map((entry, position) =>
                              position === index ? { ...entry, targetId } : entry,
                            ),
                          )
                        }}
                      >
                        <option value="">{t('admin.escalation.action.targetEmpty')}</option>
                        {targetsOf(action).map((target) => (
                          <option key={target.id} value={target.id}>
                            {target.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}

                  <label className="text-xs text-slate-400">
                    {t('admin.escalation.action.locationMinutes')}
                    <input
                      className="w-28 rounded bg-slate-950 p-2 text-sm text-slate-100 disabled:opacity-60"
                      data-testid="escalation-location-minutes"
                      disabled={!canWrite}
                      max={1440}
                      min={1}
                      step={1}
                      type="number"
                      value={action.minutes ?? 30}
                      onChange={(event) =>
                        publish(
                          actions.map((entry, position) =>
                            position === index
                              ? { ...entry, minutes: Number(event.target.value) }
                              : entry,
                          ),
                        )
                      }
                    />
                  </label>

                  <HelpPopover
                    className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
                    topic={t('admin.escalation.action.types.request_location')}
                    text={t('help:escalation.locationRequest')}
                  />
                </>
              ) : null}

              {canWrite ? (
                <button
                  className="min-h-11 rounded border border-rose-500/60 px-3 py-2 text-sm text-rose-300 hover:bg-rose-950/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
                  onClick={() => publish(actions.filter((_, position) => position !== index))}
                  type="button"
                >
                  {t('admin.escalation.action.remove', { number: index + 1 })}
                </button>
              ) : null}
            </div>

            {/* A light dashed line parts the action from its conditions (WP-M52-03) —
                lighter than the frame between two actions or two stages. */}
            <div
              className="mt-3 border-t border-dashed border-slate-700/70 pt-3"
              data-testid="escalation-action-conditions"
            >
              <EscalationConditionBuilder
                initial={action.condition as unknown as EscalationCondition}
                canWrite={canWrite}
                pools={pools}
                numberPrefix={String(index + 1)}
                onCondition={(next) =>
                  publish(
                    actions.map((entry, position) =>
                      position === index ? { ...entry, condition: next ?? { all: [] } } : entry,
                    ),
                  )
                }
              />
            </div>
          </li>
        ))}
      </ol>

      {canWrite ? (
        <div className="flex flex-wrap gap-2">
          <button
            className="rounded bg-slate-700 px-3 py-2 text-sm text-slate-200 hover:bg-slate-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
            onClick={() =>
              publish([
                ...actions,
                {
                  key: freeActionKey(actions),
                  type: 'notify',
                  channels: [],
                  targetKind: 'user',
                  targetId: '',
                  priority: '',
                  condition: { all: [] },
                },
              ])
            }
            type="button"
          >
            {t('admin.escalation.action.add')}
          </button>
        </div>
      ) : null}
    </div>
  )
}
