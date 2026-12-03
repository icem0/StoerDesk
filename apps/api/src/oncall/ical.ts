import { createHmac, timingSafeEqual } from 'node:crypto'

import { t } from '@stoerdesk/shared'
import { toZonedTime } from 'date-fns-tz'
import { z } from 'zod'

/** One shift as the feed needs it: UTC range plus the pool name for the text. */
export type IcalShift = {
  id: string
  startsAt: Date
  endsAt: Date
  poolName: string
  /** Stable `DTSTAMP`; falls back to the start so the output stays deterministic. */
  updatedAt?: Date
  /**
   * The pattern of a duty block (`specs/04-oncall.md` §4a.3.3, ADR-0040): the
   * covered weekdays with the daily window. A shift with a pattern becomes one
   * recurring entry; a shift without one keeps its plain entry.
   */
  pattern?: { weekdays: number[]; dailyStart: string; dailyEnd: string } | null
  /**
   * Every block of a weekly shift (ADR-0080): one recurring entry per block.
   * Wins over `pattern` when it is not empty.
   */
  patterns?: { weekdays: number[]; dailyStart: string; dailyEnd: string }[]
}

type IcalPattern = { weekdays: number[]; dailyStart: string; dailyEnd: string }

/** The patterns of a shift as the feed reads them: the list, else the single pattern. */
function patternsOf(shift: IcalShift): IcalPattern[] {
  const list = (shift.patterns ?? []).filter((entry) => entry.weekdays.length > 0)

  if (list.length > 0) {
    return list
  }

  return shift.pattern !== undefined && shift.pattern !== null && shift.pattern.weekdays.length > 0
    ? [shift.pattern]
    : []
}

const tokenPattern = /^[A-Za-z0-9_-]+$/

// SEC-005/SEC-011: a rolling 1-year bucket feeds the HMAC. A token from the previous
// bucket still validates (one grace window, max ~2 years); older tokens fail, so an
// abandoned feed URL has a natural expiry without a per-token DB row and without
// rotating `SESSION_SECRET`. Rotation still revokes everything at once (ADR-0011).
const IcalTokenBucketMs = 365 * 24 * 60 * 60 * 1000

function bucketFor(now: number): number {
  return Math.floor(now / IcalTokenBucketMs)
}

function signatureFor(userId: string, secret: string, bucket: number): Buffer {
  return createHmac('sha256', secret).update(`${userId}.${bucket}`).digest()
}

/** `<userId>.<base64url(HMAC-SHA256(userId + "." + bucket, SESSION_SECRET))>` (ADR-0011). */
export function icalTokenFor(userId: string, secret: string, now = Date.now()): string {
  return `${userId}.${signatureFor(userId, secret, bucketFor(now)).toString('base64url')}`
}

/** Returns the user id for a valid token and `null` for any malformed or forged one. */
export function verifyIcalToken(token: string, secret: string, now = Date.now()): string | null {
  const separator = token.indexOf('.')

  if (separator <= 0 || separator !== token.lastIndexOf('.')) {
    return null
  }

  const userId = token.slice(0, separator)
  const encoded = token.slice(separator + 1)

  if (!z.uuid().safeParse(userId).success || !tokenPattern.test(encoded)) {
    return null
  }

  const provided = Buffer.from(encoded, 'base64url')
  const currentBucket = bucketFor(now)

  for (const bucket of [currentBucket, currentBucket - 1]) {
    const expected = signatureFor(userId, secret, bucket)

    if (provided.length === expected.length && timingSafeEqual(provided, expected)) {
      return userId
    }
  }

  return null
}

function formatUtc(date: Date): string {
  return date
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z')
}

/** RFC 5545 text escaping: backslash, semicolon, comma and line breaks. */
export function escapeIcalText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n')
}

/** Folds a content line at 75 octets without splitting a UTF-8 character. */
function foldLine(line: string): string {
  const chunks: string[] = []
  let current = ''
  let bytes = 0

  for (const char of line) {
    const charBytes = Buffer.byteLength(char, 'utf8')
    const limit = chunks.length === 0 ? 75 : 74

    if (bytes + charBytes > limit && current.length > 0) {
      chunks.push(chunks.length === 0 ? current : ` ${current}`)
      current = ''
      bytes = 0
    }

    current += char
    bytes += charBytes
  }

  chunks.push(chunks.length === 0 ? current : ` ${current}`)

  return chunks.join('\r\n')
}

/** The weekday codes of an `RRULE` (`0` = Sunday). */
const WEEKDAY_CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'] as const

/** The zone of the duty times (`specs/04-oncall.md` §4a.1). */
const ICAL_TIMEZONE = 'Europe/Berlin'

/**
 * The zone of the duty times for the clients that need it (RFC 5545): the
 * rules of the European Union — the last Sunday of March to the last Sunday
 * of October.
 */
const VTIMEZONE_LINES = [
  'BEGIN:VTIMEZONE',
  `TZID:${ICAL_TIMEZONE}`,
  'BEGIN:DAYLIGHT',
  'TZOFFSETFROM:+0100',
  'TZOFFSETTO:+0200',
  'TZNAME:CEST',
  'DTSTART:19700329T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU',
  'END:DAYLIGHT',
  'BEGIN:STANDARD',
  'TZOFFSETFROM:+0200',
  'TZOFFSETTO:+0100',
  'TZNAME:CET',
  'DTSTART:19701025T030000',
  'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU',
  'END:STANDARD',
  'END:VTIMEZONE',
]

function pad(value: number): string {
  return value.toString().padStart(2, '0')
}

/**
 * The end of the daily window in the local wall clock: the start of the
 * occurrence (already a wall clock of `Europe/Berlin`) plus the length of the daily window. The arithmetic runs on the
 * wall clock, so a change of the offset does not move the end of the day.
 */
function formatLocalEnd(local: Date, minutes: number): string {
  const total = local.getHours() * 60 + local.getMinutes() + minutes
  const days = Math.floor(total / (24 * 60))
  const rest = total % (24 * 60)
  const end = new Date(
    local.getFullYear(),
    local.getMonth(),
    local.getDate() + days,
    Math.floor(rest / 60),
    rest % 60,
    0,
    0,
  )

  return `${end.getFullYear()}${pad(end.getMonth() + 1)}${pad(end.getDate())}T${pad(
    end.getHours(),
  )}${pad(end.getMinutes())}00`
}

function minutesOf(time: string): number {
  if (time === '24:00') {
    return 24 * 60
  }

  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5))
}

/**
 * The first occurrence of a block inside a weekly shift: the first day from the
 * start of the shift whose weekday belongs to the block, at the daily start.
 */
function firstOccurrence(startsAt: Date, pattern: IcalPattern): Date {
  const local = toZonedTime(startsAt, ICAL_TIMEZONE)
  const startMinutes = minutesOf(pattern.dailyStart)

  for (let offset = 0; offset < 7; offset += 1) {
    const day = new Date(local.getFullYear(), local.getMonth(), local.getDate() + offset)

    if (pattern.weekdays.includes(day.getDay())) {
      day.setHours(Math.floor(startMinutes / 60), startMinutes % 60, 0, 0)

      return day
    }
  }

  return local
}

function wallClock(date: Date): string {
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}T${pad(
    date.getHours(),
  )}${pad(date.getMinutes())}00`
}

function eventLines(shift: IcalShift, locale: string): string[] {
  const pool = shift.poolName
  const summary = t(locale, 'oncall.ical.summary', { pool })
  const description = t(locale, 'oncall.ical.description', { pool })
  const stamp = shift.updatedAt ?? shift.startsAt
  const patterns = patternsOf(shift)

  if (patterns.length > 0) {
    // Every block of the shift is one recurring entry: the daily window with
    // the weekdays of the block (`specs/04-oncall.md` §4a.3.3, ADR-0040
    // decision 5, ADR-0080). The first block keeps the UID of the shift.
    return patterns.flatMap((pattern, index) => {
      const days = pattern.weekdays
        .map((day) => WEEKDAY_CODES[day])
        .filter((code) => code !== undefined)
        .join(',')
      const length = minutesOf(pattern.dailyEnd) - minutesOf(pattern.dailyStart)
      // A shift with a single pattern (an older version) starts its entry at
      // the start of the shift; a weekly shift starts each block on its own
      // first day (ADR-0080).
      const start =
        (shift.patterns ?? []).length === 0
          ? toZonedTime(shift.startsAt, ICAL_TIMEZONE)
          : firstOccurrence(shift.startsAt, pattern)

      return [
        'BEGIN:VEVENT',
        `UID:${shift.id}${index === 0 ? '' : `-${index}`}@stoerdesk`,
        `DTSTAMP:${formatUtc(stamp)}`,
        `DTSTART;TZID=${ICAL_TIMEZONE}:${wallClock(start)}`,
        `DTEND;TZID=${ICAL_TIMEZONE}:${formatLocalEnd(start, length)}`,
        `RRULE:FREQ=WEEKLY;BYDAY=${days}`,
        `SUMMARY:${escapeIcalText(summary)}`,
        `DESCRIPTION:${escapeIcalText(description)}`,
        'END:VEVENT',
      ]
    })
  }

  return [
    'BEGIN:VEVENT',
    `UID:${shift.id}@stoerdesk`,
    `DTSTAMP:${formatUtc(stamp)}`,
    `DTSTART:${formatUtc(shift.startsAt)}`,
    `DTEND:${formatUtc(shift.endsAt)}`,
    `SUMMARY:${escapeIcalText(summary)}`,
    `DESCRIPTION:${escapeIcalText(description)}`,
    'END:VEVENT',
  ]
}

/** Serializes the shifts of one user as a read-only RFC 5545 calendar. */
export function serializeIcal(shifts: IcalShift[], locale: string): string {
  const recurring = shifts.some((shift) => patternsOf(shift).length > 0)
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//StoerDesk//On-call//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    ...(recurring ? VTIMEZONE_LINES : []),
    ...shifts.flatMap((shift) => eventLines(shift, locale)),
    'END:VCALENDAR',
  ]

  return `${lines.map(foldLine).join('\r\n')}\r\n`
}
