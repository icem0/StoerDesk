/**
 * DST-safe on-call settings and weekly slot calculation
 * (`specs/04-oncall.md` §4a.1, §4a.3.1; ADR-0011 decision 1).
 *
 * The module is pure: it resolves the on-call settings from an input record and
 * generates local wall-clock slots in `Europe/Berlin`, converting both ends to
 * UTC with `date-fns-tz`. A week that contains a DST transition is 167 or 169
 * hours long instead of a fixed 168; the web UI consumes the resulting UTC
 * instants and never performs timezone math itself.
 */

import { fromZonedTime, toZonedTime } from 'date-fns-tz'

/** Fixed on-call timezone (ADR-0011 decision 1). */
export const ONCALL_TIMEZONE = 'Europe/Berlin'

/** `0` = Sunday, `1` = Monday, …, `6` = Saturday. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6

/**
 * One duty window of the window plan (`specs/04-oncall.md` §4a.3.2, ADR-0035):
 * the duty of one weekday with its start and its end as the wall clock of
 * `Europe/Berlin`. The end is later than the start on the same day.
 */
export type OncallWindow = {
  weekday: number // 0–6, `0` = Sunday
  start: string // `HH:MM`
  end: string // `HH:MM`, later than `start`
}

/**
 * One duty block of the window plan (`specs/04-oncall.md` §4a.3.3, ADR-0040):
 * consecutive weekdays with a daily start and a daily end as the wall clock of
 * `Europe/Berlin`. The block spans from `fromWeekday` to `toWeekday` within
 * Monday to Sunday; the end is later than the start, `24:00` ends the day.
 */
export type OncallBlock = {
  fromWeekday: number // 0–6, `0` = Sunday
  toWeekday: number // 0–6, not earlier than `fromWeekday` (Monday to Sunday)
  start: string // `HH:MM`
  end: string // `HH:MM` or `24:00`, later than `start`
}

/**
 * The pattern of a duty block: the covered weekdays with the daily window.
 * A shift of a block carries it; a shift without a pattern covers its whole
 * span (the continuous plan of ADR-0011, ADR-0040 decision 6).
 */
export type OncallBlockPattern = {
  weekdays: number[] // 0–6, `0` = Sunday
  dailyStart: string // `HH:MM`
  dailyEnd: string // `HH:MM` or `24:00`
}

/** A generated block slot: the span of the shift and its pattern. */
export type OncallBlockSlot = OncallSlot & { pattern: OncallBlockPattern }

/** Resolved on-call settings (`specs/04-oncall.md` §4a.1). */
export type OncallSettings = {
  weekStartWeekday: Weekday
  startTime: string // `HH:MM`, `Europe/Berlin` wall clock
  durationDays: number // 1–28
  swapRequiresAdminApproval: boolean
  escalateToGroupAfterMin: number // 1–1440 (minutes)
  reminderUnconfirmedH: number // 1–720 (hours)
  reminderRepeatH: number // 1–72 (hours)
  unfilledWarningDays: number // 1–365 (days)
  defaultPoolId: string | undefined // UUID of an active pool
}

export const ONCALL_SETTINGS_DEFAULTS: OncallSettings = {
  weekStartWeekday: 1,
  startTime: '07:00',
  durationDays: 7,
  swapRequiresAdminApproval: true,
  escalateToGroupAfterMin: 10,
  reminderUnconfirmedH: 24,
  reminderRepeatH: 4,
  unfilledWarningDays: 14,
  defaultPoolId: undefined,
}

const START_TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/
/** The end of a block may be `24:00` — the end of the day (ADR-0040 decision 6). */
const END_TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$|^24:00$/
const UUID_RE = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/

function isInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value)
}

function isBoolean(value: unknown): value is boolean {
  return typeof value === 'boolean'
}

function isString(value: unknown): value is string {
  return typeof value === 'string'
}

/**
 * Resolves the duty windows of one pool (`specs/04-oncall.md` §4a.3.2). A value
 * that is no array resolves to the empty list (the pool uses the continuous
 * plan); a malformed entry is dropped, a second window of the same weekday is
 * ignored. The result is sorted by the weekday.
 */
export function resolveOncallWindows(value: unknown): OncallWindow[] {
  if (!Array.isArray(value)) {
    return []
  }

  const windows: OncallWindow[] = []
  const seen = new Set<number>()

  for (const entry of value) {
    if (typeof entry !== 'object' || entry === null) {
      continue
    }

    const { weekday, start, end } = entry as Record<string, unknown>

    if (!isInteger(weekday) || weekday < 0 || weekday > 6 || seen.has(weekday)) {
      continue
    }

    if (!isString(start) || !START_TIME_RE.test(start)) {
      continue
    }

    if (!isString(end) || !START_TIME_RE.test(end) || end <= start) {
      continue
    }

    seen.add(weekday)
    windows.push({ weekday: weekday as Weekday, start, end })
  }

  return windows.sort((left, right) => left.weekday - right.weekday)
}

/**
 * The position of a weekday inside the week of Monday to Sunday (ADR-0040
 * decision 1): Monday is `0`, Sunday is `6`. The order decides whether the
 * `to_weekday` of a block lies behind its `from_weekday`.
 */
export function oncallWeekdayOrder(weekday: number): number {
  return (weekday + 6) % 7
}

/** The minutes of the day of a wall clock of `Europe/Berlin`; `24:00` is 1440. */
export function oncallTimeMinutes(time: string): number {
  if (time === '24:00') {
    return 24 * 60
  }

  const hours = Number(time.slice(0, 2))
  const minutes = Number(time.slice(3, 5))

  return hours * 60 + minutes
}

/** The weekdays a block covers, in the order of the week of Monday to Sunday. */
export function oncallBlockWeekdays(block: OncallBlock): number[] {
  const weekdays: number[] = []

  for (let order = 0; order < 7; order += 1) {
    if (
      order >= oncallWeekdayOrder(block.fromWeekday) &&
      order <= oncallWeekdayOrder(block.toWeekday)
    ) {
      weekdays.push((order + 1) % 7)
    }
  }

  return weekdays
}

/**
 * Normalises the duty blocks of a plan (`specs/04-oncall.md` §4a.3.4,
 * ADR-0044): blocks with the same daily window on consecutive weekdays of the
 * week of Monday to Sunday become one block. The weekdays between two blocks
 * must be covered by no other block; a block that is separated from its
 * neighbour by a covered weekday stays as it is.
 *
 * The duty does not change: the covered weekdays and the daily window stay the
 * same, only the number of blocks changes. A plan that covers a weekday twice
 * with different daily windows is contradictory and stays as it is.
 */
export function mergeOncallBlocks(blocks: OncallBlock[]): OncallBlock[] {
  if (blocks.length < 2) {
    return [...blocks]
  }

  // The daily window of every covered weekday and the weekdays that two
  // windows share.
  const windowOf = new Map<number, string>()
  const ambiguous = new Set<number>()

  for (const block of blocks) {
    const key = `${block.start}|${block.end}`

    for (const weekday of oncallBlockWeekdays(block)) {
      const seen = windowOf.get(weekday)

      // A weekday covered twice is parallel duty (WP-M53-09) — with the same
      // window (two technicians of the same hours) or with another one: the
      // plan stays as it is.
      if (seen === undefined) {
        windowOf.set(weekday, key)
      } else {
        ambiguous.add(weekday)
      }
    }
  }

  if (ambiguous.size > 0) {
    return [...blocks]
  }

  // The weekdays of every daily window.
  const weekdaysOf = new Map<string, number[]>()

  for (const [weekday, key] of windowOf) {
    const weekdays = weekdaysOf.get(key)

    if (weekdays === undefined) {
      weekdaysOf.set(key, [weekday])
    } else {
      weekdays.push(weekday)
    }
  }

  const merged: OncallBlock[] = []

  for (const [key, weekdays] of weekdaysOf) {
    const [start, end] = key.split('|') as [string, string]
    const ordered = [...weekdays].sort(
      (left, right) => oncallWeekdayOrder(left) - oncallWeekdayOrder(right),
    )

    let from = ordered[0]!
    let to = ordered[0]!

    for (const weekday of ordered.slice(1)) {
      // The days between two weekdays of the same window: a covered day
      // belongs to another window and separates the two blocks.
      let separated = false

      for (
        let order = oncallWeekdayOrder(to) + 1;
        order < oncallWeekdayOrder(weekday);
        order += 1
      ) {
        if (windowOf.has((order + 1) % 7)) {
          separated = true
          break
        }
      }

      if (separated) {
        merged.push({ fromWeekday: from, toWeekday: to, start, end })
        from = weekday
      }

      to = weekday
    }

    merged.push({ fromWeekday: from, toWeekday: to, start, end })
  }

  return merged.sort(
    (left, right) => oncallWeekdayOrder(left.fromWeekday) - oncallWeekdayOrder(right.fromWeekday),
  )
}

/**
 * Resolves the duty blocks of one pool (`specs/04-oncall.md` §4a.3.3,
 * ADR-0040 decision 3). A stored day window of ADR-0035 (`weekday`) reads as a
 * block with `from` = `to`; a stored block is read with its `from_weekday` and
 * its `to_weekday` (the camelCase spelling is accepted as well). A malformed
 * entry and a block whose `to` lies before its `from` are dropped. The result
 * is sorted by the first day of the block.
 */
export function resolveOncallBlocks(value: unknown): OncallBlock[] {
  if (!Array.isArray(value)) {
    return []
  }

  const blocks: OncallBlock[] = []

  for (const entry of value) {
    if (typeof entry !== 'object' || entry === null) {
      continue
    }

    const record = entry as Record<string, unknown>

    const rawFrom = record.from_weekday ?? record.fromWeekday
    const rawTo = record.to_weekday ?? record.toWeekday
    const rawWeekday = record.weekday

    let from: unknown = rawFrom
    let to: unknown = rawTo

    // A stored day window of ADR-0035 is a block of one day.
    if (from === undefined && to === undefined) {
      from = rawWeekday
      to = rawWeekday
    }

    if (!isInteger(from) || from < 0 || from > 6) {
      continue
    }

    if (!isInteger(to) || to < 0 || to > 6) {
      continue
    }

    if (oncallWeekdayOrder(to) < oncallWeekdayOrder(from)) {
      continue
    }

    const { start, end } = record

    if (!isString(start) || !START_TIME_RE.test(start)) {
      continue
    }

    if (!isString(end) || !END_TIME_RE.test(end)) {
      continue
    }

    if (oncallTimeMinutes(end) <= oncallTimeMinutes(start)) {
      continue
    }

    blocks.push({ fromWeekday: from, toWeekday: to, start, end })
  }

  return blocks.sort(
    (left, right) => oncallWeekdayOrder(left.fromWeekday) - oncallWeekdayOrder(right.fromWeekday),
  )
}

/**
 * Resolves the on-call settings from an input record. An invalid or missing
 * value falls back to its default; the result always satisfies §4a.1.
 */
export function resolveOncallSettings(values: Record<string, unknown>): OncallSettings {
  const weekStartWeekday =
    isInteger(values.weekStartWeekday) &&
    values.weekStartWeekday >= 0 &&
    values.weekStartWeekday <= 6
      ? (values.weekStartWeekday as Weekday)
      : ONCALL_SETTINGS_DEFAULTS.weekStartWeekday

  const startTime =
    isString(values.startTime) && START_TIME_RE.test(values.startTime)
      ? values.startTime
      : ONCALL_SETTINGS_DEFAULTS.startTime

  const durationDays =
    isInteger(values.durationDays) && values.durationDays >= 1 && values.durationDays <= 28
      ? values.durationDays
      : ONCALL_SETTINGS_DEFAULTS.durationDays

  const swapRequiresAdminApproval = isBoolean(values.swapRequiresAdminApproval)
    ? values.swapRequiresAdminApproval
    : ONCALL_SETTINGS_DEFAULTS.swapRequiresAdminApproval

  const escalateToGroupAfterMin =
    isInteger(values.escalateToGroupAfterMin) &&
    values.escalateToGroupAfterMin >= 1 &&
    values.escalateToGroupAfterMin <= 1440
      ? values.escalateToGroupAfterMin
      : ONCALL_SETTINGS_DEFAULTS.escalateToGroupAfterMin

  const reminderUnconfirmedH =
    isInteger(values.reminderUnconfirmedH) &&
    values.reminderUnconfirmedH >= 1 &&
    values.reminderUnconfirmedH <= 720
      ? values.reminderUnconfirmedH
      : ONCALL_SETTINGS_DEFAULTS.reminderUnconfirmedH

  const reminderRepeatH =
    isInteger(values.reminderRepeatH) && values.reminderRepeatH >= 1 && values.reminderRepeatH <= 72
      ? values.reminderRepeatH
      : ONCALL_SETTINGS_DEFAULTS.reminderRepeatH

  const unfilledWarningDays =
    isInteger(values.unfilledWarningDays) &&
    values.unfilledWarningDays >= 1 &&
    values.unfilledWarningDays <= 365
      ? values.unfilledWarningDays
      : ONCALL_SETTINGS_DEFAULTS.unfilledWarningDays

  const defaultPoolId =
    isString(values.defaultPoolId) && UUID_RE.test(values.defaultPoolId)
      ? values.defaultPoolId
      : ONCALL_SETTINGS_DEFAULTS.defaultPoolId

  return {
    weekStartWeekday,
    startTime,
    durationDays,
    swapRequiresAdminApproval,
    escalateToGroupAfterMin,
    reminderUnconfirmedH,
    reminderRepeatH,
    unfilledWarningDays,
    defaultPoolId,
  }
}

/** A generated on-call slot, both ends stored as UTC. */
export type OncallSlot = {
  startsAt: Date
  endsAt: Date
}

/**
 * Generates local wall-clock on-call slots for `[from, to)` in `Europe/Berlin`.
 *
 * The first slot starts on the first local `weekStartWeekday` at `startTime` on
 * or after `from`. One slot is emitted per `durationDays` while the start is
 * before `to`; `endsAt` is the same local wall-clock time `durationDays` later.
 * Both ends are converted from `Europe/Berlin` to UTC, so DST weeks are 167 or
 * 169 hours long (`specs/04-oncall.md` §4a.3.1).
 */
export function generateOncallSlots({
  from,
  to,
  weekStartWeekday,
  startTime,
  durationDays,
}: {
  from: Date
  to: Date
  weekStartWeekday: Weekday
  startTime: string // `HH:MM`
  durationDays: number // 1–28
}): OncallSlot[] {
  const [startHour, startMinute] = startTime.split(':').map((part) => Number(part))

  // `from` expressed as a zoned date: its UTC fields read as local wall-clock.
  const fromLocal = toZonedTime(from, ONCALL_TIMEZONE)

  // Candidate slot start: target weekday on/after `from`'s local date at
  // `startTime`, expressed as local wall-clock. `fromZonedTime` reads the
  // candidate's local fields, so the whole calculation stays independent of
  // the process time zone (`TZ`).
  const candidate = new Date(
    fromLocal.getFullYear(),
    fromLocal.getMonth(),
    fromLocal.getDate(),
    startHour,
    startMinute,
    0,
    0,
  )
  candidate.setDate(candidate.getDate() + ((weekStartWeekday - candidate.getDay() + 7) % 7))

  let startsAt = fromZonedTime(candidate, ONCALL_TIMEZONE)

  // A candidate that falls before `from` moves to the next week.
  if (startsAt < from) {
    candidate.setDate(candidate.getDate() + 7)
    startsAt = fromZonedTime(candidate, ONCALL_TIMEZONE)
  }

  const slots: OncallSlot[] = []

  while (startsAt < to) {
    const endsLocal = new Date(candidate.getTime())
    endsLocal.setDate(endsLocal.getDate() + durationDays)
    const endsAt = fromZonedTime(endsLocal, ONCALL_TIMEZONE)

    slots.push({ startsAt, endsAt })

    candidate.setDate(candidate.getDate() + durationDays)
    startsAt = fromZonedTime(candidate, ONCALL_TIMEZONE)
  }

  return slots
}

/**
 * Generates the duty windows of the window plan for `[from, to)` in
 * `Europe/Berlin` (`specs/04-oncall.md` §4a.3.2, ADR-0035).
 *
 * One slot per window per week: the start is the `start` of the window on its
 * weekday, the end its `end` on the same day. Both ends are read as the local
 * wall clock and converted to UTC with `date-fns-tz`, so a window that contains
 * a DST change is one hour shorter or longer than its wall-clock length.
 *
 * Without a window the list is empty — the continuous plan of
 * `generateOncallSlots` is the plan then.
 */
export function generateOncallWindowSlots({
  from,
  to,
  weeklyWindows,
}: {
  from: Date
  to: Date
  weeklyWindows: OncallWindow[]
}): OncallSlot[] {
  const slots: OncallSlot[] = []

  if (weeklyWindows.length === 0) {
    return slots
  }

  const byWeekday = new Map<number, OncallWindow>()

  for (const window of weeklyWindows) {
    byWeekday.set(window.weekday, window)
  }

  // The local days of the range; the walk is over the local wall clock, so a
  // DST change never skips or repeats a day.
  const fromLocal = toZonedTime(from, ONCALL_TIMEZONE)
  const toLocal = toZonedTime(to, ONCALL_TIMEZONE)

  const day = new Date(fromLocal.getFullYear(), fromLocal.getMonth(), fromLocal.getDate())
  const lastDay = new Date(toLocal.getFullYear(), toLocal.getMonth(), toLocal.getDate())

  while (day <= lastDay) {
    const window = byWeekday.get(day.getDay())

    if (window !== undefined) {
      const [startHour, startMinute] = window.start.split(':').map((part) => Number(part))
      const [endHour, endMinute] = window.end.split(':').map((part) => Number(part))

      const startLocal = new Date(
        day.getFullYear(),
        day.getMonth(),
        day.getDate(),
        startHour,
        startMinute,
        0,
        0,
      )
      const endLocal = new Date(
        day.getFullYear(),
        day.getMonth(),
        day.getDate(),
        endHour,
        endMinute,
        0,
        0,
      )

      const startsAt = fromZonedTime(startLocal, ONCALL_TIMEZONE)
      const endsAt = fromZonedTime(endLocal, ONCALL_TIMEZONE)

      if (startsAt < to && endsAt > from) {
        slots.push({ startsAt, endsAt })
      }
    }

    day.setDate(day.getDate() + 1)
  }

  return slots
}

/**
 * Generates the duty blocks of the window plan for `[from, to)` in
 * `Europe/Berlin` (`specs/04-oncall.md` §4a.3.3, ADR-0040 decision 2).
 *
 * One slot per block per week: the span runs from the first day of the block
 * at its `start` to the last day of the block at its `end`, and the slot
 * carries the pattern of the block — the covered weekdays with the daily
 * window. The week of a block runs from Monday to Sunday.
 */
export function generateOncallBlockSlots({
  from,
  to,
  blocks,
}: {
  from: Date
  to: Date
  blocks: OncallBlock[]
}): OncallBlockSlot[] {
  const slots: OncallBlockSlot[] = []

  if (blocks.length === 0) {
    return slots
  }

  const fromLocal = toZonedTime(from, ONCALL_TIMEZONE)
  const toLocal = toZonedTime(to, ONCALL_TIMEZONE)

  // The local Monday of the week that holds `from`.
  const weekStart = new Date(fromLocal.getFullYear(), fromLocal.getMonth(), fromLocal.getDate())
  weekStart.setDate(weekStart.getDate() - oncallWeekdayOrder(weekStart.getDay()))

  const lastDay = new Date(toLocal.getFullYear(), toLocal.getMonth(), toLocal.getDate())

  while (weekStart <= lastDay) {
    for (const block of blocks) {
      const weekdays = oncallBlockWeekdays(block)
      const days: Date[] = []

      for (let offset = 0; offset < 7; offset += 1) {
        const day = new Date(weekStart.getTime())
        day.setDate(day.getDate() + offset)

        if (weekdays.includes(day.getDay())) {
          days.push(day)
        }
      }

      if (days.length === 0) {
        continue
      }

      const first = days[0]!
      const last = days[days.length - 1]!

      const [startHour, startMinute] = block.start.split(':').map((part) => Number(part))
      const startLocal = new Date(
        first.getFullYear(),
        first.getMonth(),
        first.getDate(),
        startHour,
        startMinute,
        0,
        0,
      )

      const endMinutes = oncallTimeMinutes(block.end)
      const endLocal = new Date(
        last.getFullYear(),
        last.getMonth(),
        last.getDate(),
        Math.floor(endMinutes / 60) % 24,
        endMinutes % 60,
        0,
        0,
      )

      if (endMinutes >= 24 * 60) {
        endLocal.setDate(endLocal.getDate() + 1)
      }

      const startsAt = fromZonedTime(startLocal, ONCALL_TIMEZONE)
      const endsAt = fromZonedTime(endLocal, ONCALL_TIMEZONE)

      if (startsAt < to && endsAt > from) {
        slots.push({
          startsAt,
          endsAt,
          pattern: {
            weekdays,
            dailyStart: block.start,
            dailyEnd: block.end,
          },
        })
      }
    }

    weekStart.setDate(weekStart.getDate() + 7)
  }

  return slots
}

/** A generated slot of the week plan: the span of the shift and every block as its pattern. */
export type OncallWeekSlot = OncallSlot & { patterns: OncallBlockPattern[] }

/**
 * Generates the week plan of a pool for `[from, to)` in `Europe/Berlin`
 * (`specs/04-oncall.md` §4a.3.3, ADR-0080).
 *
 * **One slot per week**: it runs from the start of the first duty window of the
 * week to the end of the last one — Monday 07:00 to Friday 12:00 for the office
 * plan — and carries every block of the plan as its pattern. Equal blocks are
 * one block; a plan with one block creates the slot of ADR-0040. The week runs
 * from Monday to Sunday.
 */
export function generateOncallWeekSlots({
  from,
  to,
  blocks,
}: {
  from: Date
  to: Date
  blocks: OncallBlock[]
}): OncallWeekSlot[] {
  const slots: OncallWeekSlot[] = []

  if (blocks.length === 0) {
    return slots
  }

  // The blocks of the plan without repetition, in the order of their first day.
  const patterns: OncallBlockPattern[] = []

  for (const block of [...blocks].sort(
    (left, right) =>
      oncallWeekdayOrder(left.fromWeekday) - oncallWeekdayOrder(right.fromWeekday) ||
      oncallTimeMinutes(left.start) - oncallTimeMinutes(right.start),
  )) {
    const pattern = {
      weekdays: oncallBlockWeekdays(block),
      dailyStart: block.start,
      dailyEnd: block.end,
    }

    if (
      !patterns.some(
        (known) =>
          known.dailyStart === pattern.dailyStart &&
          known.dailyEnd === pattern.dailyEnd &&
          known.weekdays.join(',') === pattern.weekdays.join(','),
      )
    ) {
      patterns.push(pattern)
    }
  }

  const fromLocal = toZonedTime(from, ONCALL_TIMEZONE)
  const toLocal = toZonedTime(to, ONCALL_TIMEZONE)

  // The local Monday of the week that holds `from`.
  const weekStart = new Date(fromLocal.getFullYear(), fromLocal.getMonth(), fromLocal.getDate())
  weekStart.setDate(weekStart.getDate() - oncallWeekdayOrder(weekStart.getDay()))

  const lastDay = new Date(toLocal.getFullYear(), toLocal.getMonth(), toLocal.getDate())

  while (weekStart <= lastDay) {
    let first: Date | undefined
    let last: Date | undefined

    for (const pattern of patterns) {
      for (let offset = 0; offset < 7; offset += 1) {
        const day = new Date(weekStart.getTime())
        day.setDate(day.getDate() + offset)

        if (!pattern.weekdays.includes(day.getDay())) {
          continue
        }

        const [startHour, startMinute] = pattern.dailyStart.split(':').map((part) => Number(part))
        const endMinutes = oncallTimeMinutes(pattern.dailyEnd)
        const startLocal = new Date(
          day.getFullYear(),
          day.getMonth(),
          day.getDate(),
          startHour,
          startMinute,
          0,
          0,
        )
        const endLocal = new Date(
          day.getFullYear(),
          day.getMonth(),
          day.getDate(),
          Math.floor(endMinutes / 60) % 24,
          endMinutes % 60,
          0,
          0,
        )

        if (endMinutes >= 24 * 60) {
          endLocal.setDate(endLocal.getDate() + 1)
        }

        // The wall clock decides, so the order survives a change of the offset.
        if (first === undefined || startLocal < first) {
          first = startLocal
        }

        if (last === undefined || endLocal > last) {
          last = endLocal
        }
      }
    }

    if (first !== undefined && last !== undefined) {
      const startsAt = fromZonedTime(first, ONCALL_TIMEZONE)
      const endsAt = fromZonedTime(last, ONCALL_TIMEZONE)

      if (startsAt < to && endsAt > from) {
        slots.push({ startsAt, endsAt, patterns })
      }
    }

    weekStart.setDate(weekStart.getDate() + 7)
  }

  return slots
}

/**
 * The pattern of a shift as it is stored (`weekdays`, `daily_start`,
 * `daily_end` — `specs/04-oncall.md` §4a.3.3).
 */
export type StoredOncallPattern = {
  weekdays: string | null
  dailyStart: string | null
  dailyEnd: string | null
  /** The pattern list of a weekly shift (`pattern_blocks`, ADR-0080). */
  patternBlocks?: unknown
}

/**
 * Reads the stored pattern of a shift. A shift without a pattern (the
 * continuous plan of ADR-0011, the rows of an older version) has none and
 * covers its whole span; a malformed pattern is read as none.
 */
export function parseOncallPattern(stored: StoredOncallPattern): OncallBlockPattern | null {
  const { weekdays, dailyStart, dailyEnd } = stored

  if (typeof weekdays !== 'string' || weekdays.trim() === '') {
    return null
  }

  if (typeof dailyStart !== 'string' || typeof dailyEnd !== 'string') {
    return null
  }

  const days = weekdays
    .split(',')
    .map((part) => Number(part.trim()))
    .filter((day) => Number.isInteger(day) && day >= 0 && day <= 6)

  if (days.length === 0) {
    return null
  }

  return { weekdays: days, dailyStart, dailyEnd }
}

/**
 * Reads the patterns of a shift (ADR-0080): the list `pattern_blocks` of a
 * weekly shift, else the single stored pattern of an older shift. A shift
 * without a pattern has none and covers its whole span; a malformed entry is
 * skipped.
 */
export function parseOncallPatterns(stored: StoredOncallPattern): OncallBlockPattern[] {
  if (Array.isArray(stored.patternBlocks)) {
    const blocks = stored.patternBlocks.flatMap((entry): OncallBlockPattern[] => {
      const item = entry as Partial<OncallBlockPattern> | null

      if (
        item === null ||
        typeof item !== 'object' ||
        !Array.isArray(item.weekdays) ||
        typeof item.dailyStart !== 'string' ||
        typeof item.dailyEnd !== 'string'
      ) {
        return []
      }

      const weekdays = item.weekdays.filter(
        (day): day is number => Number.isInteger(day) && day >= 0 && day <= 6,
      )

      return weekdays.length === 0
        ? []
        : [{ weekdays, dailyStart: item.dailyStart, dailyEnd: item.dailyEnd }]
    })

    if (blocks.length > 0) {
      return blocks
    }
  }

  const single = parseOncallPattern(stored)

  return single === null ? [] : [single]
}

/** Whether the local weekday and time of `instant` lie inside one block. */
function coveredByBlock(pattern: OncallBlockPattern, instant: Date): boolean {
  const local = toZonedTime(instant, ONCALL_TIMEZONE)

  if (!pattern.weekdays.includes(local.getDay())) {
    return false
  }

  const minutes = local.getHours() * 60 + local.getMinutes()

  return (
    minutes >= oncallTimeMinutes(pattern.dailyStart) &&
    minutes < oncallTimeMinutes(pattern.dailyEnd)
  )
}

/**
 * Answers whether the `instant` lies inside the duty of a shift
 * (`specs/04-oncall.md` §4a.3.3, ADR-0040 decision 5, ADR-0080): the instant
 * lies in the span of the shift and inside **one** block of its pattern — its
 * local weekday belongs to the block and its local time lies in the daily
 * window. A shift without a pattern covers its whole span.
 */
export function isCoveredByPattern(
  shift: {
    startsAt: Date
    endsAt: Date
    pattern?: OncallBlockPattern | readonly OncallBlockPattern[] | null
  },
  instant: Date,
): boolean {
  if (instant < shift.startsAt || instant >= shift.endsAt) {
    return false
  }

  const pattern = shift.pattern

  if (pattern === undefined || pattern === null) {
    return true
  }

  const blocks = (Array.isArray(pattern) ? pattern : [pattern]) as OncallBlockPattern[]
  const real = blocks.filter((block) => block.weekdays.length > 0)

  if (real.length === 0) {
    return true
  }

  return real.some((block) => coveredByBlock(block, instant))
}
