import { z } from 'zod'

import { TICKET_PRIORITIES } from '../timeline.js'

/**
 * Statistics filter and response contracts (`specs/12-stats.md` §12.1–§12.5,
 * WP-M9-04).
 *
 * Every statistics read takes the same filter object. The four JSON routes of
 * `GET /api/v1/stats/*` share this schema: a malformed filter answers
 * `422 invalid_request` with field errors, an impossible range answers
 * `422 stats_range_invalid`.
 */

export const statsRangeInvalidCode = 'stats_range_invalid'

export const calendarDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(
    (value) => {
      const parts = value.split('-')
      const year = Number(parts[0])
      const month = Number(parts[1])
      const day = Number(parts[2])
      const date = new Date(Date.UTC(year, month - 1, day))
      return (
        date.getUTCFullYear() === year &&
        date.getUTCMonth() + 1 === month &&
        date.getUTCDate() === day
      )
    },
    { message: 'not a valid calendar date' },
  )

export const statsFilterSchema = z
  .object({
    from: calendarDateSchema.optional(),
    to: calendarDateSchema.optional(),
    objectNo: z.string().trim().min(1).optional(),
    systemType: z.string().trim().min(1).optional(),
    priority: z.enum(TICKET_PRIORITIES).optional(),
    technician: z.string().uuid().optional(),
    includeTest: z.boolean().optional(),
    includeSpam: z.boolean().optional(),
    bucket: z.enum(['day', 'week', 'month']).optional(),
    /** `true` keeps only tickets without an object, `false` only tickets with
     * an object, `undefined` keeps both (WP-M18-07, ADR-0042). */
    withoutObject: z.boolean().optional(),
  })
  .refine((data) => data.from === undefined || data.to === undefined || data.from <= data.to, {
    message: 'from must not be after to',
    path: ['from'],
  })
  .refine(
    (data) => {
      if (data.from === undefined || data.to === undefined) {
        return true
      }

      const from = new Date(`${data.from}T00:00:00Z`)
      const to = new Date(`${data.to}T00:00:00Z`)
      return (to.getTime() - from.getTime()) / 86400000 <= 366
    },
    { message: 'the range may not exceed 366 days', path: ['to'] },
  )

export type StatsFilter = z.infer<typeof statsFilterSchema>

const reactionTimePhaseSchema = z.object({
  count: z.number().int().nonnegative(),
  medianMinutes: z.number().nonnegative(),
  averageMinutes: z.number().nonnegative(),
  p90Minutes: z.number().nonnegative(),
})

export const reactionTimesResponseSchema = z.object({
  review: reactionTimePhaseSchema,
  acknowledge: reactionTimePhaseSchema,
  pausedTickets: z.number().int().nonnegative(),
  pauseMinutes: z.number().nonnegative(),
})

export type ReactionTimesResponse = z.infer<typeof reactionTimesResponseSchema>

const frequencySeriesPointSchema = z.object({
  bucketStart: z.iso.datetime(),
  total: z.number().int().nonnegative(),
})

/**
 * One row of a grouping (`specs/12-stats.md` §12.3, ADR-0049 decision 2).
 *
 * The key stays the machine key of the row — the drilldown and the export use
 * it. The labels carry the readable text of the row in both languages of the
 * installation; a group without a catalog entry (a free-text system type, an
 * unknown key) answers no label, and the web falls back to the key.
 */
const frequencyGroupSchema = z.object({
  key: z.string(),
  labelDe: z.string().optional(),
  labelEn: z.string().optional(),
  count: z.number().int().nonnegative(),
})

export const frequencyResponseSchema = z.object({
  series: z.array(frequencySeriesPointSchema),
  bySystemType: z.array(frequencyGroupSchema),
  byFaultTemplate: z.array(frequencyGroupSchema),
  bySource: z.array(frequencyGroupSchema),
  byDetectedError: z.array(frequencyGroupSchema),
})

export type FrequencyResponse = z.infer<typeof frequencyResponseSchema>

/**
 * One point of the trend (`specs/12-stats.md` §12.11, ADR-0049 decision 3).
 *
 * The averages are the average of the tickets that were reported in the
 * bucket; a bucket without a sample answers `null` and the line has a gap
 * there. The bucket of a ticket is the bucket of its report.
 */
const trendPointSchema = z.object({
  bucketStart: z.iso.datetime(),
  tickets: z.number().int().nonnegative(),
  reviewMinutes: z.number().nonnegative().nullable(),
  acknowledgeMinutes: z.number().nonnegative().nullable(),
  processingMinutes: z.number().nonnegative().nullable(),
  closed: z.number().int().nonnegative(),
})

export const trendsResponseSchema = z.object({
  points: z.array(trendPointSchema),
})

export type TrendsResponse = z.infer<typeof trendsResponseSchema>

export const topObjectSchema = z.object({
  objectNo: z.string(),
  objectName: z.string(),
  count: z.number().int().nonnegative(),
  conspicuous: z.boolean(),
})

export const topObjectsResponseSchema = z.object({
  topObjects: z.array(topObjectSchema),
})

export type TopObjectsResponse = z.infer<typeof topObjectsResponseSchema>

export const complianceResponseSchema = z.object({
  acknowledged: z.number().int().nonnegative(),
  onTime: z.number().int().nonnegative(),
  late: z.number().int().nonnegative(),
  openOverdue: z.number().int().nonnegative(),
  onTimeRate: z.number().min(0).max(1).nullable(),
})

export type ComplianceResponse = z.infer<typeof complianceResponseSchema>

const declineReasonSchema = z.object({
  reason: z.string(),
  count: z.number().int().nonnegative(),
})

export const declinesResponseSchema = z.object({
  declineRate: z.number().min(0).max(1).nullable(),
  topReasons: z.array(declineReasonSchema),
})

export type DeclinesResponse = z.infer<typeof declinesResponseSchema>
