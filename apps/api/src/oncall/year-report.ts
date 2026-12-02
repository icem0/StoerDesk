import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { and, asc, eq, gte, inArray, lt } from 'drizzle-orm'
import { fromZonedTime } from 'date-fns-tz'
import PDFDocument from 'pdfkit'
import { ONCALL_TIMEZONE, parseOncallPattern, t } from '@stoerdesk/shared'

import type { Env } from '../config/env'
import type { Database } from '../db/client'
import { oncallPools, oncallShifts, users } from '../db/schema'
import { listComments } from './comments'
import { readShiftHistory, type ShiftHistoryEntry } from './events'

type Db = Database['database']

/**
 * The year of the readiness as a PDF for the audit (`specs/04-oncall.md`
 * §4a.11.5, ADR-0072, WP-M50-07).
 *
 * Every shift that starts in the year (`Europe/Berlin`) in the order of its
 * start: pool, period, pattern, state, technician with his mobile number, the
 * confirmation, the offer to the pool, the append-only history of §4a.10 and
 * the comments of §4a.11.3. Every page names the date of the print, the
 * version of the tool and its number, so a single page proves where it comes
 * from. The server renders the document: the browser cannot change it.
 */

type Person = { givenName: string; familyName: string; email: string }

const MARGIN = 40
const HEAD_HEIGHT = 34
const FOOT_HEIGHT = 24

function nameOf(person: Person | null | undefined): string {
  if (person === null || person === undefined) {
    return ''
  }

  const name = `${person.givenName} ${person.familyName}`.trim()

  return name === '' ? person.email : name
}

/**
 * The version of the tool: the tracked `VERSION` of the image (`PLAN.md`
 * §18.3), in development the file of the repository, and the commit of the
 * build when the image names it.
 */
export function toolVersion(env: Pick<Env, 'GIT_COMMIT' | 'VERSION_FILE'>): string | null {
  const candidates = [env.VERSION_FILE, resolve(process.cwd(), 'VERSION'), resolve(process.cwd(), '../../VERSION')]
  let version: string | null = null

  for (const path of candidates) {
    try {
      const content = readFileSync(path, 'utf8').trim()

      if (content !== '') {
        version = content
        break
      }
    } catch {
      // The next candidate: the file is optional.
    }
  }

  const commit = env.GIT_COMMIT.trim()
  const withCommit = commit !== '' && commit !== 'unknown' ? commit.slice(0, 12) : null

  if (version === null) {
    return withCommit
  }

  return withCommit === null ? version : `${version} (${withCommit})`
}

export type YearReportInput = {
  year: number
  locale: string
  printedBy: string
  version: string | null
  now?: Date
}

/** Renders the year report and answers the bytes of the PDF. */
export async function renderYearReport(database: Db, input: YearReportInput): Promise<Buffer> {
  const { year, locale } = input
  const lang = locale === 'en' ? 'en' : 'de'
  const tr = (key: string, params?: Record<string, string | number>) =>
    t(lang, `oncall.report.${key}`, params)
  const intlLocale = lang === 'en' ? 'en-GB' : 'de-DE'
  const dateTime = new Intl.DateTimeFormat(intlLocale, {
    timeZone: ONCALL_TIMEZONE,
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
  const stamp = new Intl.DateTimeFormat(intlLocale, {
    timeZone: ONCALL_TIMEZONE,
    dateStyle: 'medium',
    timeStyle: 'short',
  })
  const weekdayName = (day: number) =>
    new Intl.DateTimeFormat(intlLocale, { weekday: 'short', timeZone: 'UTC' }).format(
      // 2023-01-01 was a Sunday: day 0 of the pattern.
      new Date(Date.UTC(2023, 0, 1 + day)),
    )

  const from = fromZonedTime(`${year}-01-01T00:00:00`, ONCALL_TIMEZONE)
  const to = fromZonedTime(`${year + 1}-01-01T00:00:00`, ONCALL_TIMEZONE)

  const shifts = await database
    .select({
      id: oncallShifts.id,
      poolName: oncallPools.name,
      userId: oncallShifts.userId,
      state: oncallShifts.state,
      startsAt: oncallShifts.startsAt,
      endsAt: oncallShifts.endsAt,
      weekdays: oncallShifts.weekdays,
      dailyStart: oncallShifts.dailyStart,
      dailyEnd: oncallShifts.dailyEnd,
      confirmedAt: oncallShifts.confirmedAt,
      offeredAt: oncallShifts.offeredAt,
    })
    .from(oncallShifts)
    .innerJoin(oncallPools, eq(oncallPools.id, oncallShifts.poolId))
    .where(and(gte(oncallShifts.startsAt, from), lt(oncallShifts.startsAt, to)))
    .orderBy(asc(oncallShifts.startsAt), asc(oncallPools.name))

  const technicianIds = [...new Set(shifts.flatMap((shift) => (shift.userId === null ? [] : [shift.userId])))]
  const technicians = new Map(
    (technicianIds.length === 0
      ? []
      : await database
          .select({
            id: users.id,
            givenName: users.givenName,
            familyName: users.familyName,
            email: users.email,
            mobilePhone: users.mobilePhone,
          })
          .from(users)
          .where(inArray(users.id, technicianIds))
    ).map((row) => [row.id, row]),
  )

  const details = []

  for (const shift of shifts) {
    details.push({
      shift,
      history: await readShiftHistory(database, shift.id),
      comments: await listComments(database, shift.id),
    })
  }

  const printedAt = stamp.format(input.now ?? new Date())
  const version = input.version ?? tr('unknownVersion')

  const document = new PDFDocument({
    size: 'A4',
    bufferPages: true,
    margins: { top: MARGIN + HEAD_HEIGHT, bottom: MARGIN + FOOT_HEIGHT, left: MARGIN, right: MARGIN },
    info: {
      Title: tr('title', { year }),
      Author: input.printedBy,
      Creator: `StörDesk ${version}`,
      CreationDate: input.now ?? new Date(),
    },
  })
  const chunks: Buffer[] = []

  document.on('data', (chunk: Buffer) => chunks.push(chunk))

  const done = new Promise<Buffer>((resolveDone, reject) => {
    document.on('end', () => resolveDone(Buffer.concat(chunks)))
    document.on('error', reject)
  })

  const width = document.page.width - MARGIN * 2

  document.font('Helvetica-Bold').fontSize(16).text(tr('title', { year }))
  document.moveDown(0.3)
  document.font('Helvetica').fontSize(9).fillColor('#333333').text(tr('purpose'))
  document.text(`${tr('printed', { date: printedAt })} · ${tr('version', { version })}`)
  document.text(tr('printedBy', { name: input.printedBy }))
  document.moveDown(0.5)
  document
    .font('Helvetica-Bold')
    .fillColor('#000000')
    .text(shifts.length === 0 ? tr('none', { year }) : tr('summary', { count: shifts.length, year }))
  document.moveDown(0.8)

  const stepOf = (entry: ShiftHistoryEntry) => {
    const key = `steps.${entry.type}`
    const label = tr(key)

    return label === `oncall.report.${key}` ? tr('steps.unknown') : label
  }

  details.forEach(({ shift, history, comments }, index) => {
    // A shift block starts on a new page when the head of it would not fit.
    if (document.y > document.page.height - MARGIN - FOOT_HEIGHT - 90) {
      document.addPage()
    }

    const technician = shift.userId === null ? undefined : technicians.get(shift.userId)
    const pattern = parseOncallPattern(shift)

    document
      .moveTo(MARGIN, document.y)
      .lineTo(MARGIN + width, document.y)
      .strokeColor('#999999')
      .lineWidth(0.5)
      .stroke()
    document.moveDown(0.3)
    document
      .font('Helvetica-Bold')
      .fontSize(10)
      .fillColor('#000000')
      .text(
        `${index + 1}. ${shift.poolName} — ${dateTime.format(shift.startsAt)} – ${dateTime.format(shift.endsAt)}`,
      )
    document.font('Helvetica').fontSize(9)

    const line = (label: string, value: string) => {
      document.font('Helvetica-Bold').text(`${label}: `, { continued: true })
      document.font('Helvetica').text(value)
    }

    line(tr('state'), tr(`states.${shift.state}`))

    if (pattern !== null) {
      line(
        tr('pattern'),
        `${pattern.weekdays.map(weekdayName).join(', ')} · ${pattern.dailyStart}–${pattern.dailyEnd}`,
      )
    }

    line(
      tr('technician'),
      technician === undefined
        ? tr('unassigned')
        : `${nameOf(technician)} · ${tr('phone')}: ${technician.mobilePhone ?? tr('noPhone')}`,
    )

    if (shift.confirmedAt !== null) {
      line(tr('confirmedAt'), stamp.format(shift.confirmedAt))
    }

    if (shift.offeredAt !== null) {
      line(tr('offeredAt'), stamp.format(shift.offeredAt))
    }

    document.font('Helvetica-Bold').text(`${tr('history')}:`)
    document.font('Helvetica').fontSize(8)

    for (const entry of history) {
      const parts = [stamp.format(entry.createdAt), stepOf(entry)]

      if (entry.actor !== null) parts.push(tr('by', { name: nameOf(entry.actor) }))
      if (entry.person !== null) parts.push(tr('for', { name: nameOf(entry.person) }))
      if (entry.fromState !== null || entry.toState !== null) {
        parts.push(
          `${entry.fromState === null ? '—' : tr(`states.${entry.fromState}`)} → ${
            entry.toState === null ? '—' : tr(`states.${entry.toState}`)
          }`,
        )
      }
      if (entry.reason !== null) parts.push(tr('reason', { reason: entry.reason }))

      document.text(`• ${parts.join(' · ')}`, { indent: 8 })
    }

    document.fontSize(9).font('Helvetica-Bold').text(`${tr('comments')}:`, { continued: comments.length === 0 })

    if (comments.length === 0) {
      document.font('Helvetica').text(` ${tr('noComments')}`)
    } else {
      document.font('Helvetica').fontSize(8)

      for (const comment of comments) {
        document.text(
          `• ${stamp.format(comment.createdAt)} · ${nameOf(comment.author) || '—'}: ${comment.body}`,
          { indent: 8 },
        )
      }
    }

    document.fontSize(9).moveDown(0.6)
  })

  // The head and the foot of every page: the date of the print, the version
  // of the tool and the page number.
  const range = document.bufferedPageRange()

  for (let page = range.start; page < range.start + range.count; page += 1) {
    document.switchToPage(page)

    const bottom = document.page.margins.bottom

    document.page.margins.bottom = 0
    document
      .font('Helvetica')
      .fontSize(8)
      .fillColor('#555555')
      .text(tr('title', { year }), MARGIN, MARGIN, { width, align: 'left', lineBreak: false })
      .text(`${tr('printed', { date: printedAt })} · ${tr('version', { version })}`, MARGIN, MARGIN, {
        width,
        align: 'right',
        lineBreak: false,
      })
      .text(
        tr('page', { page: page - range.start + 1, pages: range.count }),
        MARGIN,
        document.page.height - MARGIN - 10,
        { width, align: 'center', lineBreak: false },
      )
    document.page.margins.bottom = bottom
  }

  document.end()

  return done
}
