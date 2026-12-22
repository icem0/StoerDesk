import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  DEFAULT_WORKFLOW_ESCALATION_RULES,
  ESCALATION_REFERENCE_EVENTS,
  ESCALATION_SOURCES,
  ESCALATION_SYSTEM_TYPES,
  escalationConditionLeafSchema,
  escalationTimerLeaves,
  type EscalationCondition,
  type EscalationMinutes,
  type EscalationTimerValue,
} from '@stoerdesk/shared'
import { TICKET_PRIORITIES, TICKET_STATUS_VALUES } from '@stoerdesk/shared'

import { HelpPopover } from '../components/help-popover'

/**
 * The condition builder of the escalation administration
 * (`specs/07-escalation.md` §7.4, WP-M13-15).
 *
 * A condition is a typed tree over a closed field list. The fields and their
 * operators are read from the shared contract, so the form cannot offer an
 * invalid combination; the page validates the built condition with the same
 * schema before it saves it.
 *
 * The waiting clock of a rule is the leaf `timer_expired` (ADR-0064,
 * WP-M45-04): its value names the start value of the ticket and the minutes
 * per priority — or the percentage of the ticket deadline.
 */

/** The start value of the timer that measures the ticket deadline in percent. */
export const TIMER_DEADLINE = 'deadline'

/**
 * The value of a new timer leaf: the timer of the first seeded rule, so the
 * minutes cannot drift from ADR-0008.
 */
export function defaultTimerValue(): EscalationTimerValue {
  for (const rule of DEFAULT_WORKFLOW_ESCALATION_RULES) {
    const timer = escalationTimerLeaves(rule.condition).find((entry) => 'minutes' in entry.value)

    if (timer !== undefined) {
      return timer.value
    }
  }

  return { reference: 'received_at', minutes: { low: 15, normal: 15, high: 15, critical: 5 } }
}

/**
 * The typed value of a timer leaf: the start value `deadline` is the
 * percentage of the ticket deadline, every other start value an event of the
 * ticket with its minutes per priority.
 */
export function timerConditionValue(
  start: string,
  minutes: EscalationMinutes,
  percent: number,
): EscalationTimerValue {
  if (start === TIMER_DEADLINE) {
    return { percent }
  }

  const reference = ESCALATION_REFERENCE_EVENTS.find((event) => event === start) ?? 'received_at'

  return { reference, minutes }
}

/** The ids of the condition rows: unique on the page, never reused. */
let leafIdCounter = 0

function newId(): number {
  leafIdCounter += 1

  return leafIdCounter
}

/** The closed field list of §7.4 with the operators of each field. */
export function conditionFields(): { field: string; operators: string[] }[] {
  const alternatives = (escalationConditionLeafSchema as unknown as { options: unknown[] }).options

  return alternatives.map((entry) => {
    const shape = (
      entry as { shape: { field: { value: string }; operator: { options: string[] } } }
    ).shape

    return { field: shape.field.value, operators: shape.operator.options }
  })
}

/** Splits the raw text of a value input into the typed value of a leaf. */
export function conditionValue(field: string, operator: string, raw: string | string[]): unknown {
  if (operator === 'in' || operator === 'notIn') {
    const entries = Array.isArray(raw) ? raw : String(raw).split(',')

    return entries.map((entry) => entry.trim()).filter((entry) => entry !== '')
  }

  if (field === 'assigned' || field === 'paused' || field === 'assignedToMe') {
    return String(raw).trim().toLowerCase() === 'true'
  }

  if (field === 'deadlinePercent' || field === 'elapsedMinutes') {
    return Number(raw)
  }

  return String(raw).trim()
}

/** The leaves of a condition tree, in order (the tree has at most two levels). */
function leavesOf(
  condition: EscalationCondition,
): { field: string; operator: string; value: unknown }[] {
  if ('all' in condition) {
    return (condition.all as unknown[]).flatMap((child) =>
      leavesOf(child as unknown as EscalationCondition),
    )
  }

  if ('any' in condition) {
    return (condition.any as unknown[]).flatMap((child) =>
      leavesOf(child as unknown as EscalationCondition),
    )
  }

  const leaf = condition as { field?: string; operator?: string; value?: unknown }

  return [{ field: leaf.field ?? '', operator: leaf.operator ?? 'eq', value: leaf.value ?? '' }]
}

/** A condition of one group with the given leaves; no leaves means "always". */
function buildCondition(
  mode: 'all' | 'any',
  leaves: { field: string; operator: string; value: unknown }[],
): EscalationCondition {
  return { [mode]: leaves } as unknown as EscalationCondition
}

export function EscalationConditionBuilder({
  initial,
  canWrite,
  onCondition,
  stageNames,
  pools,
  numberPrefix,
}: {
  initial: EscalationCondition
  canWrite: boolean
  onCondition: (next: EscalationCondition) => void
  stageNames?: Record<string, string>
  pools?: { id: string; name: string }[]
  /**
   * The number of the owning action (WP-M52-03): its conditions read
   * „Bedingung #1#2“ — the second condition of the first action. Without a
   * prefix the conditions count on their own („Bedingung #2“).
   */
  numberPrefix?: string
}) {
  const { t } = useTranslation('settings')
  const fields = conditionFields()
  const numberOf = (index: number) =>
    numberPrefix === undefined ? `${index + 1}` : `${numberPrefix}#${index + 1}`
  const [mode, setMode] = useState<'all' | 'any'>('any' in initial ? 'any' : 'all')
  const [leaves, setLeaves] = useState<{ field: string; operator: string; value: unknown }[]>(
    leavesOf(initial),
  )
  // A stable id per row (WP-M46-01): the focus of a select survives a change
  // of its field, which an index key would remount.
  const [ids, setIds] = useState<number[]>(() => leavesOf(initial).map(() => newId()))

  function publish(next: EscalationCondition) {
    onCondition(next)
  }

  /** Removes one condition and keeps the other ones. */
  function removeLeaf(position: number) {
    const removed = leaves.filter((_, index) => index !== position)

    setIds(ids.filter((_, index) => index !== position))
    setLeaves(removed)
    publish(buildCondition(mode, removed))
  }

  /** The selectable values of a closed field, translated for the interface language. */
  function valueOptions(field: string): { key: string; label: string }[] | undefined {
    if (field === 'assigned' || field === 'paused' || field === 'assignedToMe') {
      return [
        { key: 'true', label: t('admin.escalation.condition.boolean.true') },
        { key: 'false', label: t('admin.escalation.condition.boolean.false') },
      ]
    }

    switch (field) {
      case 'priority':
        return TICKET_PRIORITIES.map((key) => ({
          key,
          label: t(`admin.escalation.condition.values.priority.${key}`),
        }))
      case 'status':
        return TICKET_STATUS_VALUES.map((key) => ({
          key,
          label: t(`admin.escalation.condition.values.status.${key}`),
        }))
      case 'source':
        return ESCALATION_SOURCES.map((key) => ({
          key,
          label: t(`admin.escalation.condition.values.source.${key}`),
        }))
      case 'systemType':
        return ESCALATION_SYSTEM_TYPES.map((key) => ({
          key,
          label: t(`admin.escalation.condition.values.systemType.${key}`),
        }))
      case 'stageReached':
        if (stageNames) {
          return Object.entries(stageNames).map(([key, label]) => ({
            key,
            label,
          }))
        }
        return undefined
      case 'shift':
        // The readiness shift of a pool (§7.4, ADR-0030): the name of the pool
        // is what the office reads.
        return (pools ?? []).map((pool) => ({ key: pool.id, label: pool.name }))
      default:
        return undefined
    }
  }

  /**
   * The value a leaf starts with after a change of its field (WP-M46-01): the
   * seeded clock of a timer, the first option of a closed field or an empty
   * value — never the value of the former field.
   */
  function initialValue(field: string, operator: string): unknown {
    if (field === 'timer_expired') {
      return defaultTimerValue()
    }

    if (operator === 'in' || operator === 'notIn') {
      return []
    }

    const first = valueOptions(field)?.[0]

    return first === undefined ? '' : conditionValue(field, operator, first.key)
  }

  /** The value of a leaf converted between a single value and a list (WP-M46-01). */
  function convertedValue(field: string, operator: string, value: unknown): unknown {
    const multi = operator === 'in' || operator === 'notIn'

    if (multi) {
      if (Array.isArray(value)) {
        return value
      }

      return value === '' || value === null || value === undefined ? [] : [String(value)]
    }

    if (Array.isArray(value)) {
      const first = value[0]

      return first === undefined
        ? initialValue(field, operator)
        : conditionValue(field, operator, String(first))
    }

    return value
  }

  /** The editor of a timer: the start value and the minutes per priority or the percentage. */
  function renderTimer(leaf: { field: string; operator: string; value: unknown }, index: number) {
    const value = (leaf.value ?? {}) as Partial<{
      reference: string
      minutes: EscalationMinutes
      percent: number
    }>
    const fallback = defaultTimerValue()
    const minutes =
      value.minutes ??
      ('minutes' in fallback ? fallback.minutes : { low: 15, normal: 15, high: 15, critical: 5 })
    const start = value.percent !== undefined ? TIMER_DEADLINE : (value.reference ?? 'received_at')
    const percent = value.percent ?? 100
    const inputClass = 'w-20 rounded bg-slate-950 p-2 text-sm text-slate-100 disabled:opacity-60'

    function save(nextStart: string, nextMinutes: EscalationMinutes, nextPercent: number) {
      const updated = leaves.map((entry, position) =>
        position === index
          ? { ...entry, value: timerConditionValue(nextStart, nextMinutes, nextPercent) }
          : entry,
      )

      setLeaves(updated)
      publish(buildCondition(mode, updated))
    }

    return (
      <fieldset
        className="flex flex-wrap items-end gap-2 rounded border border-slate-700 p-2"
        data-testid="escalation-condition-timer"
      >
        <legend className="px-1 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1 align-middle">
            {t('admin.escalation.condition.timer.legend')}
            <HelpPopover
              className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 -my-3"
              topic={t('admin.escalation.condition.timer.legend')}
              text={t('help:escalation.timerMore')}
            />
          </span>
        </legend>
        <label className="flex flex-col gap-1 text-sm text-slate-300">
          {t('admin.escalation.condition.timer.start')}
          <select
            className="w-48 rounded bg-slate-950 p-2 text-sm text-slate-100 disabled:opacity-60"
            disabled={!canWrite}
            value={start}
            onChange={(event) => save(event.target.value, minutes, percent)}
          >
            {ESCALATION_REFERENCE_EVENTS.map((event) => (
              <option key={event} value={event}>
                {t(`admin.escalation.condition.timer.events.${event}`)}
              </option>
            ))}
            <option value={TIMER_DEADLINE}>{t('admin.escalation.condition.timer.deadline')}</option>
          </select>
        </label>
        {start === TIMER_DEADLINE ? (
          <label className="flex flex-col gap-1 text-sm text-slate-300">
            {t('admin.escalation.condition.timer.percent')}
            <input
              className={inputClass}
              disabled={!canWrite}
              max={100}
              min={1}
              step={1}
              type="number"
              value={percent}
              onChange={(event) => save(start, minutes, Number(event.target.value))}
            />
          </label>
        ) : (
          TICKET_PRIORITIES.map((priority) => (
            <label key={priority} className="flex flex-col gap-1 text-sm text-slate-300">
              {t(`admin.escalation.condition.timer.minutes.${priority}`)}
              <input
                className={inputClass}
                disabled={!canWrite}
                max={10080}
                min={1}
                step={1}
                type="number"
                value={minutes[priority]}
                onChange={(event) =>
                  save(start, { ...minutes, [priority]: Number(event.target.value) }, percent)
                }
              />
            </label>
          ))
        )}
      </fieldset>
    )
  }

  function renderValue(leaf: { field: string; operator: string; value: unknown }, index: number) {
    const options = valueOptions(leaf.field)
    const multi = leaf.operator === 'in' || leaf.operator === 'notIn'
    const current = Array.isArray(leaf.value)
      ? (leaf.value as string[])
      : leaf.value == null
        ? []
        : [String(leaf.value)]

    function save(next: string[]) {
      // The value of a leaf is the typed value of the field: a single value for
      // `eq` and `ne`, a list for `in` and `notIn` (`conditionValue`).
      const value = conditionValue(leaf.field, leaf.operator, multi ? next : (next[0] ?? ''))
      const updated = leaves.map((entry, position) =>
        position === index ? { ...entry, value } : entry,
      )

      setLeaves(updated)
      publish(buildCondition(mode, updated))
    }

    if (options) {
      return (
        <select
          className="w-48 rounded bg-slate-950 p-2 text-sm text-slate-100 disabled:opacity-60"
          disabled={!canWrite}
          multiple={multi}
          value={multi ? current : (current[0] ?? '')}
          onChange={(event) => {
            const target = event.target as HTMLSelectElement

            save(
              multi
                ? Array.from(target.selectedOptions).map((option) => option.value)
                : [target.value],
            )
          }}
        >
          {options.map((entry) => (
            <option key={entry.key} value={entry.key}>
              {entry.label}
            </option>
          ))}
        </select>
      )
    }

    if (leaf.field === 'deadlinePercent' || leaf.field === 'elapsedMinutes') {
      return (
        <input
          className="w-48 rounded bg-slate-950 p-2 text-sm text-slate-100 disabled:opacity-60"
          disabled={!canWrite}
          max={leaf.field === 'deadlinePercent' ? 100 : 1000000}
          min={0}
          step={1}
          type="number"
          value={String(leaf.value ?? '')}
          onChange={(event) => save([String(event.target.value)])}
        />
      )
    }

    return (
      <input
        className="w-48 rounded bg-slate-950 p-2 text-sm text-slate-100 disabled:opacity-60"
        disabled={!canWrite}
        value={Array.isArray(leaf.value) ? leaf.value.join(', ') : String(leaf.value)}
        onChange={(event) => save([String(event.target.value)])}
      />
    )
  }

  return (
    <div className="flex flex-col gap-2">
      {leaves.length > 0 ? (
        <label className="flex flex-col gap-1 text-sm text-slate-300">
          {t('admin.escalation.condition.join')}
          <select
            className="w-32 rounded bg-slate-950 p-2 text-sm text-slate-100 disabled:opacity-60"
            disabled={!canWrite}
            value={mode}
            onChange={(event) => {
              const next = event.target.value === 'any' ? 'any' : 'all'

              setMode(next)
              publish(buildCondition(next, leaves))
            }}
          >
            <option value="all">{t('admin.escalation.condition.mode.all')}</option>
            <option value="any">{t('admin.escalation.condition.mode.any')}</option>
          </select>
        </label>
      ) : null}
      <ul className="flex flex-col gap-2" data-testid="escalation-condition-leaves">
        {leaves.map((leaf, index) => (
          <li key={ids[index] ?? `extra-${index}`} className="flex flex-wrap items-end gap-2">
            <span
              className="min-h-11 self-end whitespace-nowrap py-2 text-sm font-medium text-slate-300"
              data-testid="escalation-condition-number"
            >
              {t('admin.escalation.condition.number', { number: numberOf(index) })}
            </span>
            <label className="flex flex-col gap-1 text-sm text-slate-300">
              {t('admin.escalation.condition.field')}
              <select
                className="w-40 rounded bg-slate-950 p-2 text-sm text-slate-100 disabled:opacity-60"
                disabled={!canWrite}
                value={leaf.field}
                onChange={(event) => {
                  const next = event.target.value

                  const target = fields.find((entry) => entry.field === next)

                  if (target !== undefined) {
                    // A new field starts with its first operator and its first
                    // value (WP-M46-01): the value of the former field never
                    // stays behind a label it does not belong to.
                    const updated = leaves.map((entry, position) => {
                      if (position !== index) {
                        return entry
                      }

                      const operator = target.operators[0] ?? entry.operator

                      return { field: next, operator, value: initialValue(next, operator) }
                    })

                    setLeaves(updated)
                    publish(buildCondition(mode, updated))
                  }
                }}
              >
                {fields.map((entry) => (
                  <option key={entry.field} value={entry.field}>
                    {t(`admin.escalation.condition.fields.${entry.field}`)}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm text-slate-300">
              {t('admin.escalation.condition.operator')}
              <select
                className="w-32 rounded bg-slate-950 p-2 text-sm text-slate-100 disabled:opacity-60"
                disabled={!canWrite}
                value={leaf.operator}
                onChange={(event) => {
                  const operator = event.target.value

                  if (
                    fields.some(
                      (entry) => entry.field === leaf.field && entry.operators.includes(operator),
                    )
                  ) {
                    const updated = leaves.map((entry, position) =>
                      position === index
                        ? {
                            ...entry,
                            operator,
                            value: convertedValue(entry.field, operator, entry.value),
                          }
                        : entry,
                    )

                    setLeaves(updated)
                    publish(buildCondition(mode, updated))
                  }
                }}
              >
                {fields
                  .find((entry) => entry.field === leaf.field)
                  ?.operators.map((operator) => (
                    <option key={operator} value={operator}>
                      {t(`admin.escalation.condition.operators.${operator}`)}
                    </option>
                  ))}
              </select>
            </label>
            {leaf.field === 'timer_expired' ? (
              renderTimer(leaf, index)
            ) : (
              <label className="flex flex-col gap-1 text-sm text-slate-300">
                {t('admin.escalation.condition.value')}
                {renderValue(leaf, index)}
              </label>
            )}
            {canWrite ? (
              <button
                className="min-h-11 rounded border border-rose-500/60 px-3 py-2 text-sm text-rose-300 hover:bg-rose-950/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
                onClick={() => removeLeaf(index)}
                type="button"
              >
                {t('admin.escalation.condition.remove', { number: numberOf(index) })}
              </button>
            ) : null}
          </li>
        ))}
      </ul>

      {canWrite ? (
        <div className="flex flex-wrap gap-2">
          <button
            className="rounded bg-slate-700 px-3 py-2 text-sm text-slate-200 hover:bg-slate-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
            onClick={() => {
              const added = [...leaves, { field: 'priority', operator: 'eq', value: 'normal' }]

              setIds([...ids, newId()])
              setLeaves(added)
              publish(buildCondition(mode, added))
            }}
            type="button"
          >
            {t('admin.escalation.condition.add')}
          </button>
        </div>
      ) : null}
    </div>
  )
}
