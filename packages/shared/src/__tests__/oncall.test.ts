import { describe, expect, it } from 'vitest'

import {
  generateOncallBlockSlots,
  generateOncallSlots,
  generateOncallWeekSlots,
  generateOncallWindowSlots,
  isCoveredByPattern,
  mergeOncallBlocks,
  oncallBlockWeekdays,
  parseOncallPatterns,
  ONCALL_SETTINGS_DEFAULTS,
  resolveOncallBlocks,
  resolveOncallSettings,
  resolveOncallWindows,
  type OncallBlock,
  type OncallBlockPattern,
  type OncallSettings,
  type OncallWindow,
} from '../oncall'

const HOUR = 60 * 60 * 1000

describe('resolveOncallSettings', () => {
  it('returns the defaults for an empty record', () => {
    expect(resolveOncallSettings({})).toEqual(ONCALL_SETTINGS_DEFAULTS)
  })

  it('passes valid values through', () => {
    const settings = resolveOncallSettings({
      weekStartWeekday: 3,
      startTime: '09:30',
      durationDays: 14,
      swapRequiresAdminApproval: false,
      escalateToGroupAfterMin: 60,
      reminderUnconfirmedH: 48,
      unfilledWarningDays: 30,
      defaultPoolId: '550e8400-e29b-41d4-a716-446655440000',
    })

    expect(settings).toMatchObject({
      weekStartWeekday: 3,
      startTime: '09:30',
      durationDays: 14,
      swapRequiresAdminApproval: false,
      escalateToGroupAfterMin: 60,
      reminderUnconfirmedH: 48,
      unfilledWarningDays: 30,
      defaultPoolId: '550e8400-e29b-41d4-a716-446655440000',
    } as Partial<OncallSettings>)
  })

  it.each([
    ['weekStartWeekday', -1],
    ['weekStartWeekday', 7],
    ['weekStartWeekday', '1'],
    ['weekStartWeekday', 1.5],
  ])('falls back to the default weekday for %s = %j', (key, value) => {
    const settings = resolveOncallSettings({ [key]: value } as Record<string, unknown>)
    expect(settings.weekStartWeekday).toBe(ONCALL_SETTINGS_DEFAULTS.weekStartWeekday)
  })

  it.each([
    ['startTime', '25:00'],
    ['startTime', '7:00'],
    ['startTime', '07:60'],
    ['startTime', ''],
    ['startTime', 7],
  ])('falls back to the default start time for %s = %j', (key, value) => {
    const settings = resolveOncallSettings({ [key]: value } as Record<string, unknown>)
    expect(settings.startTime).toBe(ONCALL_SETTINGS_DEFAULTS.startTime)
  })

  it.each([
    ['durationDays', 0],
    ['durationDays', 29],
    ['durationDays', '7'],
    ['durationDays', 7.5],
  ])('falls back to the default duration for %s = %j', (key, value) => {
    const settings = resolveOncallSettings({ [key]: value } as Record<string, unknown>)
    expect(settings.durationDays).toBe(ONCALL_SETTINGS_DEFAULTS.durationDays)
  })

  it.each([
    ['swapRequiresAdminApproval', 'true'],
    ['swapRequiresAdminApproval', 1],
  ])('falls back to the default approval flag for %s = %j', (key, value) => {
    const settings = resolveOncallSettings({ [key]: value } as Record<string, unknown>)
    expect(settings.swapRequiresAdminApproval).toBe(
      ONCALL_SETTINGS_DEFAULTS.swapRequiresAdminApproval,
    )
  })

  it.each([
    ['escalateToGroupAfterMin', 0],
    ['escalateToGroupAfterMin', 1441],
    ['escalateToGroupAfterMin', '10'],
  ])('falls back to the default escalation minutes for %s = %j', (key, value) => {
    const settings = resolveOncallSettings({ [key]: value } as Record<string, unknown>)
    expect(settings.escalateToGroupAfterMin).toBe(ONCALL_SETTINGS_DEFAULTS.escalateToGroupAfterMin)
  })

  it.each([
    ['reminderUnconfirmedH', 0],
    ['reminderUnconfirmedH', 721],
  ])('falls back to the default reminder hours for %s = %j', (key, value) => {
    const settings = resolveOncallSettings({ [key]: value } as Record<string, unknown>)
    expect(settings.reminderUnconfirmedH).toBe(ONCALL_SETTINGS_DEFAULTS.reminderUnconfirmedH)
  })

  it.each([
    ['reminderRepeatH', 0],
    ['reminderRepeatH', 73],
  ])('falls back to the default reminder interval for %s = %j', (key, value) => {
    const settings = resolveOncallSettings({ [key]: value } as Record<string, unknown>)
    expect(settings.reminderRepeatH).toBe(ONCALL_SETTINGS_DEFAULTS.reminderRepeatH)
  })

  it.each([
    ['unfilledWarningDays', 0],
    ['unfilledWarningDays', 366],
  ])('falls back to the default warning days for %s = %j', (key, value) => {
    const settings = resolveOncallSettings({ [key]: value } as Record<string, unknown>)
    expect(settings.unfilledWarningDays).toBe(ONCALL_SETTINGS_DEFAULTS.unfilledWarningDays)
  })

  it.each([
    ['defaultPoolId', 'not-a-uuid'],
    ['defaultPoolId', 123],
  ])('falls back to undefined for %s = %j', (key, value) => {
    const settings = resolveOncallSettings({ [key]: value } as Record<string, unknown>)
    expect(settings.defaultPoolId).toBeUndefined()
  })
})

describe('resolveOncallWindows', () => {
  it('resolves the duty windows and sorts them by the weekday', () => {
    expect(
      resolveOncallWindows([
        { weekday: 5, start: '07:00', end: '12:00' },
        { weekday: 1, start: '07:30', end: '17:00' },
      ]),
    ).toEqual([
      { weekday: 1, start: '07:30', end: '17:00' },
      { weekday: 5, start: '07:00', end: '12:00' },
    ])
  })

  it('falls back to the continuous plan when the windows are no array', () => {
    expect(resolveOncallWindows('07:30-17:00')).toEqual([])
  })

  it('drops a malformed window and keeps the valid ones', () => {
    expect(
      resolveOncallWindows([
        { weekday: 1, start: '07:30', end: '17:00' },
        { weekday: 7, start: '07:30', end: '17:00' },
        { weekday: 2, start: '7:30', end: '17:00' },
        { weekday: 3, start: '17:00', end: '07:30' },
        { weekday: 4, start: '07:30', end: '17:00', extra: true },
        'not-a-window',
      ]),
    ).toEqual([
      { weekday: 1, start: '07:30', end: '17:00' },
      { weekday: 4, start: '07:30', end: '17:00' },
    ])
  })

  it('keeps the first window of a weekday', () => {
    expect(
      resolveOncallWindows([
        { weekday: 1, start: '07:30', end: '17:00' },
        { weekday: 1, start: '09:00', end: '12:00' },
      ]),
    ).toEqual([{ weekday: 1, start: '07:30', end: '17:00' }])
  })
})

describe('generateOncallSlots', () => {
  const monday07 = { weekStartWeekday: 1 as const, startTime: '07:00', durationDays: 7 }

  it('emits one 168-hour slot for a normal November week', () => {
    const slots = generateOncallSlots({
      from: new Date('2026-11-02T00:00:00.000Z'),
      to: new Date('2026-11-09T06:00:00.000Z'),
      ...monday07,
    })

    expect(slots).toHaveLength(1)
    expect(slots[0]!.startsAt.getTime()).toBe(new Date('2026-11-02T06:00:00.000Z').getTime())
    expect(slots[0]!.endsAt.getTime()).toBe(new Date('2026-11-09T06:00:00.000Z').getTime())
    expect(slots[0]!.endsAt.getTime() - slots[0]!.startsAt.getTime()).toBe(7 * 24 * HOUR)
  })

  it('emits a 167-hour slot for the spring DST week of 2026-03-23', () => {
    const slots = generateOncallSlots({
      from: new Date('2026-03-23T00:00:00.000Z'),
      to: new Date('2026-03-30T05:00:00.000Z'),
      ...monday07,
    })

    expect(slots).toHaveLength(1)
    expect(slots[0]!.startsAt.getTime()).toBe(new Date('2026-03-23T06:00:00.000Z').getTime())
    expect(slots[0]!.endsAt.getTime()).toBe(new Date('2026-03-30T05:00:00.000Z').getTime())
    expect(slots[0]!.endsAt.getTime() - slots[0]!.startsAt.getTime()).toBe(167 * HOUR)
  })

  it('emits a 169-hour slot for the autumn DST week of 2026-10-19', () => {
    const slots = generateOncallSlots({
      from: new Date('2026-10-19T00:00:00.000Z'),
      to: new Date('2026-10-26T06:00:00.000Z'),
      ...monday07,
    })

    expect(slots).toHaveLength(1)
    expect(slots[0]!.startsAt.getTime()).toBe(new Date('2026-10-19T05:00:00.000Z').getTime())
    expect(slots[0]!.endsAt.getTime()).toBe(new Date('2026-10-26T06:00:00.000Z').getTime())
    expect(slots[0]!.endsAt.getTime() - slots[0]!.startsAt.getTime()).toBe(169 * HOUR)
  })

  it('starts on a non-Monday weekday', () => {
    const slots = generateOncallSlots({
      from: new Date('2026-11-02T00:00:00.000Z'),
      to: new Date('2026-11-12T06:00:00.000Z'),
      weekStartWeekday: 4,
      startTime: '07:00',
      durationDays: 7,
    })

    expect(slots).toHaveLength(1)
    expect(slots[0]!.startsAt.getTime()).toBe(new Date('2026-11-05T06:00:00.000Z').getTime())
    expect(slots[0]!.endsAt.getTime()).toBe(new Date('2026-11-12T06:00:00.000Z').getTime())
  })

  it('honours a non-07:00 start time', () => {
    const slots = generateOncallSlots({
      from: new Date('2026-11-02T00:00:00.000Z'),
      to: new Date('2026-11-09T08:30:00.000Z'),
      weekStartWeekday: 1,
      startTime: '09:30',
      durationDays: 7,
    })

    expect(slots).toHaveLength(1)
    expect(slots[0]!.startsAt.getTime()).toBe(new Date('2026-11-02T08:30:00.000Z').getTime())
    expect(slots[0]!.endsAt.getTime()).toBe(new Date('2026-11-09T08:30:00.000Z').getTime())
  })

  it('emits multiple slots for a duration other than 7 days', () => {
    const slots = generateOncallSlots({
      from: new Date('2026-11-02T00:00:00.000Z'),
      to: new Date('2026-11-10T00:00:00.000Z'),
      weekStartWeekday: 1,
      startTime: '07:00',
      durationDays: 3,
    })

    // The fixed cadence of WP-M46-09: every third day from Monday 2024-01-01,
    // so the slots of this range start on Wednesday 04.11. and Saturday 07.11.
    expect(slots.map((slot) => slot.startsAt.toISOString())).toEqual([
      '2026-11-04T06:00:00.000Z',
      '2026-11-07T06:00:00.000Z',
    ])
    for (const slot of slots) {
      expect(slot.endsAt.getTime() - slot.startsAt.getTime()).toBe(3 * 24 * HOUR)
    }
  })

  it.each([3, 14])(
    'keeps the slots of two consecutive weeks contiguous with %i days (WP-M46-09)',
    (durationDays) => {
      const generate = (from: string, to: string) =>
        generateOncallSlots({
          from: new Date(from),
          to: new Date(to),
          weekStartWeekday: 1,
          startTime: '07:00',
          durationDays,
        })

      const slots = [
        ...generate('2026-11-30T00:00:00.000Z', '2026-12-07T00:00:00.000Z'),
        ...generate('2026-12-07T00:00:00.000Z', '2026-12-14T00:00:00.000Z'),
        ...generate('2026-12-14T00:00:00.000Z', '2026-12-21T00:00:00.000Z'),
      ]

      expect(slots.length).toBeGreaterThan(0)
      for (let index = 1; index < slots.length; index += 1) {
        expect(slots[index]!.startsAt.getTime()).toBe(slots[index - 1]!.endsAt.getTime())
      }
    },
  )

  it('emits no slot when the range ends before the first start', () => {
    const slots = generateOncallSlots({
      from: new Date('2026-11-01T00:00:00.000Z'),
      to: new Date('2026-11-02T05:00:00.000Z'),
      ...monday07,
    })

    expect(slots).toHaveLength(0)
  })

  it('includes a slot whose start is exactly `from`', () => {
    const from = new Date('2026-11-02T06:00:00.000Z')
    const slots = generateOncallSlots({
      from,
      to: new Date('2026-11-09T06:00:00.000Z'),
      ...monday07,
    })

    expect(slots).toHaveLength(1)
    expect(slots[0]!.startsAt.getTime()).toBe(from.getTime())
  })
})

describe('generateOncallWindowSlots', () => {
  const officeWindows: OncallWindow[] = [
    { weekday: 1, start: '07:30', end: '17:00' },
    { weekday: 2, start: '07:30', end: '17:00' },
    { weekday: 3, start: '07:30', end: '17:00' },
    { weekday: 4, start: '07:30', end: '17:00' },
    { weekday: 5, start: '07:00', end: '12:00' },
  ]

  it('emits one slot per window of the week', () => {
    const slots = generateOncallWindowSlots({
      from: new Date('2026-11-02T00:00:00.000Z'),
      to: new Date('2026-11-09T00:00:00.000Z'),
      weeklyWindows: officeWindows,
    })

    expect(slots).toHaveLength(5)
    expect(slots[0]!.startsAt.getTime()).toBe(new Date('2026-11-02T06:30:00.000Z').getTime())
    expect(slots[0]!.endsAt.getTime()).toBe(new Date('2026-11-02T16:00:00.000Z').getTime())
    expect(slots[3]!.endsAt.getTime()).toBe(new Date('2026-11-05T16:00:00.000Z').getTime())
    expect(slots[4]!.startsAt.getTime()).toBe(new Date('2026-11-06T06:00:00.000Z').getTime())
    expect(slots[4]!.endsAt.getTime()).toBe(new Date('2026-11-06T11:00:00.000Z').getTime())
  })

  it('emits no slot for a weekday without a window', () => {
    const slots = generateOncallWindowSlots({
      from: new Date('2026-11-06T00:00:00.000Z'),
      to: new Date('2026-11-09T00:00:00.000Z'),
      weeklyWindows: officeWindows,
    })

    expect(slots).toHaveLength(1)
    expect(slots[0]!.startsAt.getTime()).toBe(new Date('2026-11-06T06:00:00.000Z').getTime())
  })

  it('emits the windows of every week of the range', () => {
    const slots = generateOncallWindowSlots({
      from: new Date('2026-11-02T00:00:00.000Z'),
      to: new Date('2026-11-16T00:00:00.000Z'),
      weeklyWindows: officeWindows,
    })

    expect(slots).toHaveLength(10)
    expect(slots[5]!.startsAt.getTime()).toBe(new Date('2026-11-09T06:30:00.000Z').getTime())
  })

  it('emits nothing without a window - the continuous plan is the plan then', () => {
    const slots = generateOncallWindowSlots({
      from: new Date('2026-11-02T00:00:00.000Z'),
      to: new Date('2026-11-09T00:00:00.000Z'),
      weeklyWindows: [],
    })

    expect(slots).toHaveLength(0)
  })

  it('emits a window over a DST change one hour shorter', () => {
    const slots = generateOncallWindowSlots({
      from: new Date('2026-03-29T00:00:00.000Z'),
      to: new Date('2026-03-30T00:00:00.000Z'),
      weeklyWindows: [{ weekday: 0, start: '00:30', end: '03:30' }],
    })

    expect(slots).toHaveLength(1)
    expect(slots[0]!.startsAt.getTime()).toBe(new Date('2026-03-28T23:30:00.000Z').getTime())
    expect(slots[0]!.endsAt.getTime()).toBe(new Date('2026-03-29T01:30:00.000Z').getTime())
    expect(slots[0]!.endsAt.getTime() - slots[0]!.startsAt.getTime()).toBe(2 * HOUR)
  })

  it('leaves a window out that lies outside the range', () => {
    const slots = generateOncallWindowSlots({
      from: new Date('2026-11-02T07:00:00.000Z'),
      to: new Date('2026-11-02T12:00:00.000Z'),
      weeklyWindows: officeWindows,
    })

    expect(slots).toHaveLength(1)
    expect(slots[0]!.startsAt.getTime()).toBe(new Date('2026-11-02T06:30:00.000Z').getTime())
    expect(slots[0]!.endsAt.getTime()).toBe(new Date('2026-11-02T16:00:00.000Z').getTime())
  })
})

describe('resolveOncallBlocks', () => {
  it('reads a stored day window as a block of one day', () => {
    expect(resolveOncallBlocks([{ weekday: 3, start: '07:00', end: '12:00' }])).toEqual([
      { fromWeekday: 3, toWeekday: 3, start: '07:00', end: '12:00' },
    ])
  })

  it('reads a stored block with its weekdays', () => {
    expect(
      resolveOncallBlocks([
        { from_weekday: 1, to_weekday: 4, start: '07:00', end: '17:00' },
        { from_weekday: 5, to_weekday: 5, start: '07:00', end: '12:00' },
      ]),
    ).toEqual([
      { fromWeekday: 1, toWeekday: 4, start: '07:00', end: '17:00' },
      { fromWeekday: 5, toWeekday: 5, start: '07:00', end: '12:00' },
    ])
  })

  it('sorts the blocks by the first day of the week of Monday to Sunday', () => {
    expect(
      resolveOncallBlocks([
        { from_weekday: 0, to_weekday: 0, start: '07:00', end: '12:00' },
        { from_weekday: 1, to_weekday: 1, start: '07:00', end: '12:00' },
        { from_weekday: 6, to_weekday: 6, start: '07:00', end: '12:00' },
      ]).map((block) => block.fromWeekday),
    ).toEqual([1, 6, 0])
  })

  it('drops a block whose last weekday lies before its first weekday', () => {
    expect(
      resolveOncallBlocks([
        { from_weekday: 5, to_weekday: 2, start: '07:00', end: '17:00' },
        { from_weekday: 1, to_weekday: 1, start: '07:00', end: '17:00' },
      ]),
    ).toEqual([{ fromWeekday: 1, toWeekday: 1, start: '07:00', end: '17:00' }])
  })

  it('drops a malformed block and keeps the valid ones', () => {
    expect(
      resolveOncallBlocks([
        { from_weekday: 1, to_weekday: 4, start: '7:00', end: '17:00' },
        { from_weekday: 1, to_weekday: 4, start: '07:00', end: '17:00' },
        { from_weekday: 7, to_weekday: 7, start: '07:00', end: '17:00' },
        { from_weekday: 1, to_weekday: 4, start: '17:00', end: '07:00' },
        'not-a-block',
      ]),
    ).toEqual([{ fromWeekday: 1, toWeekday: 4, start: '07:00', end: '17:00' }])
  })

  it('falls back to the continuous plan when the blocks are no array', () => {
    expect(resolveOncallBlocks('07:00-17:00')).toEqual([])
  })
})

describe('mergeOncallBlocks', () => {
  function coverageOf(blocks: OncallBlock[]): Map<number, string> {
    const coverage = new Map<number, string>()

    for (const block of blocks) {
      for (const weekday of oncallBlockWeekdays(block)) {
        coverage.set(weekday, `${block.start}|${block.end}`)
      }
    }

    return coverage
  }

  it('merges the day windows of Monday to Thursday into one block', () => {
    const blocks = resolveOncallBlocks([
      { weekday: 1, start: '07:30', end: '17:00' },
      { weekday: 2, start: '07:30', end: '17:00' },
      { weekday: 3, start: '07:30', end: '17:00' },
      { weekday: 4, start: '07:30', end: '17:00' },
      { weekday: 5, start: '07:00', end: '12:00' },
    ])

    expect(mergeOncallBlocks(blocks)).toEqual([
      { fromWeekday: 1, toWeekday: 4, start: '07:30', end: '17:00' },
      { fromWeekday: 5, toWeekday: 5, start: '07:00', end: '12:00' },
    ])
  })

  it('keeps Monday and Wednesday apart when Tuesday is free', () => {
    const blocks = resolveOncallBlocks([
      { weekday: 1, start: '08:00', end: '16:00' },
      { weekday: 3, start: '08:00', end: '16:00' },
    ])

    expect(mergeOncallBlocks(blocks)).toEqual([
      { fromWeekday: 1, toWeekday: 1, start: '08:00', end: '16:00' },
      { fromWeekday: 3, toWeekday: 3, start: '08:00', end: '16:00' },
    ])
  })

  it('merges the day windows of Monday to Wednesday into one block', () => {
    const blocks = resolveOncallBlocks([
      { weekday: 1, start: '08:00', end: '16:00' },
      { weekday: 2, start: '08:00', end: '16:00' },
      { weekday: 3, start: '08:00', end: '16:00' },
    ])

    expect(mergeOncallBlocks(blocks)).toEqual([
      { fromWeekday: 1, toWeekday: 3, start: '08:00', end: '16:00' },
    ])
  })

  it('merges seven days around the clock into one block', () => {
    const blocks = resolveOncallBlocks([
      { weekday: 0, start: '00:00', end: '23:59' },
      { weekday: 1, start: '00:00', end: '23:59' },
      { weekday: 2, start: '00:00', end: '23:59' },
      { weekday: 3, start: '00:00', end: '23:59' },
      { weekday: 4, start: '00:00', end: '23:59' },
      { weekday: 5, start: '00:00', end: '23:59' },
      { weekday: 6, start: '00:00', end: '23:59' },
    ])

    expect(mergeOncallBlocks(blocks)).toEqual([
      { fromWeekday: 1, toWeekday: 0, start: '00:00', end: '23:59' },
    ])
  })

  it('keeps two blocks with different daily windows apart', () => {
    const blocks = resolveOncallBlocks([
      { from_weekday: 1, to_weekday: 4, start: '07:00', end: '17:00' },
      { from_weekday: 5, to_weekday: 5, start: '07:00', end: '12:00' },
    ])

    expect(mergeOncallBlocks(blocks)).toEqual(blocks)
  })

  it('keeps a block apart that a covered weekday separates', () => {
    const blocks = resolveOncallBlocks([
      { weekday: 1, start: '08:00', end: '16:00' },
      { weekday: 2, start: '10:00', end: '12:00' },
      { weekday: 3, start: '08:00', end: '16:00' },
    ])

    expect(mergeOncallBlocks(blocks)).toEqual(blocks)
  })

  it('keeps a contradictory plan as it is', () => {
    const blocks = resolveOncallBlocks([
      { from_weekday: 1, to_weekday: 2, start: '08:00', end: '16:00' },
      { weekday: 2, start: '10:00', end: '12:00' },
    ])

    expect(mergeOncallBlocks(blocks)).toEqual(blocks)
  })

  it('keeps the covered weekdays and their window for random plans', () => {
    let seed = 0x4d46_0808

    const random = () => {
      seed = (seed * 1_664_525 + 1_013_904_223) >>> 0
      return seed / 0x1_0000_0000
    }

    const windows = [
      { start: '08:00', end: '16:00' },
      { start: '09:00', end: '17:00' },
      { start: '10:00', end: '18:00' },
    ]

    for (let run = 0; run < 500; run += 1) {
      const blocks: OncallBlock[] = []
      let block: OncallBlock | undefined

      // The weekdays run from Monday to Sunday. Equal windows on consecutive
      // weekdays form one input block; a free weekday or another window ends it.
      for (let order = 0; order < 7; order += 1) {
        const weekday = (order + 1) % 7

        if (random() < 0.3) {
          if (block !== undefined) {
            blocks.push(block)
            block = undefined
          }

          continue
        }

        const dutyWindow = windows[Math.floor(random() * windows.length)]!

        if (
          block !== undefined &&
          block.start === dutyWindow.start &&
          block.end === dutyWindow.end
        ) {
          block.toWeekday = weekday
          continue
        }

        if (block !== undefined) {
          blocks.push(block)
        }

        block = {
          fromWeekday: weekday,
          toWeekday: weekday,
          ...dutyWindow,
        }
      }

      if (block !== undefined) {
        blocks.push(block)
      }

      const before = coverageOf(blocks)
      const after = coverageOf(mergeOncallBlocks(blocks))

      expect(after).toEqual(before)
    }
  })

  it('returns an empty plan unchanged', () => {
    expect(mergeOncallBlocks([])).toEqual([])
  })

  it('keeps a free weekday between two blocks of the same window (WP-M46-08)', () => {
    const blocks = resolveOncallBlocks([
      { weekday: 1, start: '08:00', end: '16:00' },
      { weekday: 3, start: '08:00', end: '16:00' },
    ])

    expect(mergeOncallBlocks(blocks)).toEqual([
      { fromWeekday: 1, toWeekday: 1, start: '08:00', end: '16:00' },
      { fromWeekday: 3, toWeekday: 3, start: '08:00', end: '16:00' },
    ])
  })

  it('never changes the covered weekdays or their window (WP-M46-08)', () => {
    // A small deterministic generator: the same random plans on every run.
    let seed = 46_08
    const next = () => {
      seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648
      return seed / 2_147_483_648
    }
    const windows = [
      ['08:00', '16:00'],
      ['07:00', '12:00'],
    ] as const
    const coverage = (plan: OncallBlock[]) =>
      plan
        .flatMap((block) =>
          oncallBlockWeekdays(block).map((weekday) => `${weekday}|${block.start}|${block.end}`),
        )
        .sort()

    for (let run = 0; run < 300; run += 1) {
      const plan = [1, 2, 3, 4, 5, 6, 0].flatMap((weekday) => {
        if (next() < 0.4) {
          return []
        }
        const [start, end] = windows[next() < 0.5 ? 0 : 1]

        return [{ weekday, start, end }]
      })
      const blocks = resolveOncallBlocks(plan)

      expect(coverage(mergeOncallBlocks(blocks))).toEqual(coverage(blocks))
    }
  })
})

describe('the generation from the middle of a week (WP-M46-09)', () => {
  const blocks: OncallBlock[] = [
    { fromWeekday: 1, toWeekday: 4, start: '07:00', end: '17:00' },
    { fromWeekday: 5, toWeekday: 5, start: '07:00', end: '12:00' },
  ]
  // Wednesday 04.11.2026, 00:00 local.
  const from = new Date('2026-11-03T23:00:00.000Z')
  const to = new Date('2026-11-16T23:00:00.000Z')

  it('emits no block slot that starts before the chosen day', () => {
    const slots = generateOncallBlockSlots({ from, to, blocks })

    expect(slots.length).toBeGreaterThan(0)
    expect(slots.every((slot) => slot.startsAt >= from)).toBe(true)
  })

  it('emits no week slot that starts before the chosen day', () => {
    const slots = generateOncallWeekSlots({ from, to, blocks })

    expect(slots.map((slot) => slot.startsAt.toISOString())).toEqual([
      '2026-11-09T06:00:00.000Z',
      '2026-11-16T06:00:00.000Z',
    ])
  })
})

describe('generateOncallBlockSlots', () => {
  const officeBlocks: OncallBlock[] = [
    { fromWeekday: 1, toWeekday: 4, start: '07:00', end: '17:00' },
    { fromWeekday: 5, toWeekday: 5, start: '07:00', end: '12:00' },
  ]

  it('emits one slot per block of the week with its pattern', () => {
    const slots = generateOncallBlockSlots({
      from: new Date('2026-11-02T00:00:00.000Z'),
      to: new Date('2026-11-09T00:00:00.000Z'),
      blocks: officeBlocks,
    })

    expect(slots).toHaveLength(2)
    expect(slots[0]!.startsAt.getTime()).toBe(new Date('2026-11-02T06:00:00.000Z').getTime())
    expect(slots[0]!.endsAt.getTime()).toBe(new Date('2026-11-05T16:00:00.000Z').getTime())
    expect(slots[0]!.pattern).toEqual({
      weekdays: [1, 2, 3, 4],
      dailyStart: '07:00',
      dailyEnd: '17:00',
    })
    expect(slots[1]!.startsAt.getTime()).toBe(new Date('2026-11-06T06:00:00.000Z').getTime())
    expect(slots[1]!.endsAt.getTime()).toBe(new Date('2026-11-06T11:00:00.000Z').getTime())
    expect(slots[1]!.pattern).toEqual({
      weekdays: [5],
      dailyStart: '07:00',
      dailyEnd: '12:00',
    })
  })

  it('emits the blocks of every week of the range', () => {
    const slots = generateOncallBlockSlots({
      from: new Date('2026-11-02T00:00:00.000Z'),
      to: new Date('2026-11-16T00:00:00.000Z'),
      blocks: officeBlocks,
    })

    expect(slots).toHaveLength(4)
    expect(slots[2]!.startsAt.getTime()).toBe(new Date('2026-11-09T06:00:00.000Z').getTime())
  })

  it('emits one slot for a block around the clock', () => {
    const slots = generateOncallBlockSlots({
      from: new Date('2026-11-01T23:00:00.000Z'),
      to: new Date('2026-11-08T23:00:00.000Z'),
      blocks: [{ fromWeekday: 1, toWeekday: 0, start: '00:00', end: '24:00' }],
    })

    expect(slots).toHaveLength(1)
    expect(slots[0]!.startsAt.getTime()).toBe(new Date('2026-11-01T23:00:00.000Z').getTime())
    expect(slots[0]!.endsAt.getTime()).toBe(new Date('2026-11-08T23:00:00.000Z').getTime())
    expect(slots[0]!.pattern.weekdays).toEqual([1, 2, 3, 4, 5, 6, 0])
  })

  it('emits a block around the clock over a DST change one hour shorter', () => {
    const slots = generateOncallBlockSlots({
      from: new Date('2026-03-22T23:00:00.000Z'),
      to: new Date('2026-03-29T22:00:00.000Z'),
      blocks: [{ fromWeekday: 1, toWeekday: 0, start: '00:00', end: '24:00' }],
    })

    expect(slots).toHaveLength(1)
    expect(slots[0]!.startsAt.getTime()).toBe(new Date('2026-03-22T23:00:00.000Z').getTime())
    expect(slots[0]!.endsAt.getTime()).toBe(new Date('2026-03-29T22:00:00.000Z').getTime())
    expect(slots[0]!.endsAt.getTime() - slots[0]!.startsAt.getTime()).toBe(167 * HOUR)
  })

  it('emits a block of one day like a day window', () => {
    const slots = generateOncallBlockSlots({
      from: new Date('2026-11-04T00:00:00.000Z'),
      to: new Date('2026-11-05T00:00:00.000Z'),
      blocks: [{ fromWeekday: 3, toWeekday: 3, start: '07:00', end: '12:00' }],
    })

    expect(slots).toHaveLength(1)
    expect(slots[0]!.startsAt.getTime()).toBe(new Date('2026-11-04T06:00:00.000Z').getTime())
    expect(slots[0]!.endsAt.getTime()).toBe(new Date('2026-11-04T11:00:00.000Z').getTime())
    expect(slots[0]!.pattern.weekdays).toEqual([3])
  })

  it('leaves a block out that lies outside the range', () => {
    const slots = generateOncallBlockSlots({
      from: new Date('2026-11-07T00:00:00.000Z'),
      to: new Date('2026-11-09T00:00:00.000Z'),
      blocks: officeBlocks,
    })

    expect(slots).toHaveLength(0)
  })

  it('emits nothing without a block - the continuous plan is the plan then', () => {
    const slots = generateOncallBlockSlots({
      from: new Date('2026-11-02T00:00:00.000Z'),
      to: new Date('2026-11-09T00:00:00.000Z'),
      blocks: [],
    })

    expect(slots).toHaveLength(0)
  })
})

describe('isCoveredByPattern', () => {
  const pattern: OncallBlockPattern = {
    weekdays: [1, 2, 3, 4],
    dailyStart: '07:00',
    dailyEnd: '17:00',
  }

  const shift = {
    startsAt: new Date('2026-11-02T06:00:00.000Z'),
    endsAt: new Date('2026-11-05T16:00:00.000Z'),
    pattern,
  }

  it('covers a time of a covered weekday inside the daily window', () => {
    expect(isCoveredByPattern(shift, new Date('2026-11-02T07:00:00.000Z'))).toBe(true)
  })

  it('does not cover a time outside the daily window', () => {
    expect(isCoveredByPattern(shift, new Date('2026-11-02T05:00:00.000Z'))).toBe(false)
    expect(isCoveredByPattern(shift, new Date('2026-11-02T16:00:00.000Z'))).toBe(false)
  })

  it('does not cover a time of a weekday outside the pattern', () => {
    expect(isCoveredByPattern(shift, new Date('2026-11-06T08:00:00.000Z'))).toBe(false)
  })

  it('does not cover a time outside the span', () => {
    expect(isCoveredByPattern(shift, new Date('2026-11-01T08:00:00.000Z'))).toBe(false)
  })

  it('covers the whole span of a shift without a pattern', () => {
    expect(
      isCoveredByPattern(
        {
          startsAt: new Date('2026-11-02T06:00:00.000Z'),
          endsAt: new Date('2026-11-03T06:00:00.000Z'),
        },
        new Date('2026-11-02T23:00:00.000Z'),
      ),
    ).toBe(true)
  })
})

describe('generateOncallWeekSlots (ADR-0080)', () => {
  const office: OncallBlock[] = [
    { fromWeekday: 1, toWeekday: 4, start: '07:00', end: '17:00' },
    { fromWeekday: 5, toWeekday: 5, start: '07:00', end: '12:00' },
  ]
  // Monday 2026-11-02 00:00 Berlin to Monday 2026-11-09 00:00 Berlin.
  const from = new Date('2026-11-01T23:00:00.000Z')
  const to = new Date('2026-11-08T23:00:00.000Z')

  it('makes the whole plan of a week one slot from the first start to the last end', () => {
    const slots = generateOncallWeekSlots({ from, to, blocks: office })

    expect(slots).toHaveLength(1)
    expect(slots[0]?.startsAt.toISOString()).toBe('2026-11-02T06:00:00.000Z')
    expect(slots[0]?.endsAt.toISOString()).toBe('2026-11-06T11:00:00.000Z')
    expect(slots[0]?.patterns).toEqual([
      { weekdays: [1, 2, 3, 4], dailyStart: '07:00', dailyEnd: '17:00' },
      { weekdays: [5], dailyStart: '07:00', dailyEnd: '12:00' },
    ])
  })

  it('creates one slot per week for a range of three weeks', () => {
    const slots = generateOncallWeekSlots({
      from,
      to: new Date('2026-11-22T23:00:00.000Z'),
      blocks: office,
    })

    expect(slots.map((slot) => slot.startsAt.toISOString())).toEqual([
      '2026-11-02T06:00:00.000Z',
      '2026-11-09T06:00:00.000Z',
      '2026-11-16T06:00:00.000Z',
    ])
  })

  it('makes a plan of one block the slot it was before', () => {
    const [slot] = generateOncallWeekSlots({ from, to, blocks: [office[0]!] })

    expect(slot?.startsAt.toISOString()).toBe('2026-11-02T06:00:00.000Z')
    expect(slot?.endsAt.toISOString()).toBe('2026-11-05T16:00:00.000Z')
    expect(slot?.patterns).toHaveLength(1)
  })

  it('counts equal blocks once', () => {
    const slots = generateOncallWeekSlots({ from, to, blocks: [office[0]!, office[0]!] })

    expect(slots).toHaveLength(1)
    expect(slots[0]?.patterns).toHaveLength(1)
  })

  it('runs around the clock over the weekend into the next week start', () => {
    const slots = generateOncallWeekSlots({
      from,
      to,
      blocks: [{ fromWeekday: 1, toWeekday: 0, start: '00:00', end: '24:00' }],
    })

    expect(slots).toHaveLength(1)
    expect(slots[0]?.startsAt.toISOString()).toBe('2026-11-01T23:00:00.000Z')
    expect(slots[0]?.endsAt.toISOString()).toBe('2026-11-08T23:00:00.000Z')
  })

  it('creates nothing for a plan without a block', () => {
    expect(generateOncallWeekSlots({ from, to, blocks: [] })).toEqual([])
  })
})

describe('the pattern list of a shift (ADR-0080)', () => {
  const patterns: OncallBlockPattern[] = [
    { weekdays: [1, 2, 3, 4], dailyStart: '07:00', dailyEnd: '17:00' },
    { weekdays: [5], dailyStart: '07:00', dailyEnd: '12:00' },
  ]
  const shift = {
    startsAt: new Date('2026-11-02T06:00:00.000Z'),
    endsAt: new Date('2026-11-06T11:00:00.000Z'),
    pattern: patterns,
  }

  it('covers an instant that lies inside one block', () => {
    // Monday 10:00 Berlin, Friday 10:00 Berlin.
    expect(isCoveredByPattern(shift, new Date('2026-11-02T09:00:00.000Z'))).toBe(true)
    expect(isCoveredByPattern(shift, new Date('2026-11-06T09:00:00.000Z'))).toBe(true)
  })

  it('does not cover the night, the afternoon of Friday or the time after the shift', () => {
    expect(isCoveredByPattern(shift, new Date('2026-11-02T20:00:00.000Z'))).toBe(false)
    expect(isCoveredByPattern(shift, new Date('2026-11-06T11:30:00.000Z'))).toBe(false)
    expect(isCoveredByPattern(shift, new Date('2026-11-07T09:00:00.000Z'))).toBe(false)
  })

  it('still reads a single pattern and an empty list as the whole span', () => {
    expect(
      isCoveredByPattern({ ...shift, pattern: patterns[0] }, new Date('2026-11-06T09:00:00.000Z')),
    ).toBe(false)
    expect(
      isCoveredByPattern({ ...shift, pattern: [] }, new Date('2026-11-04T20:00:00.000Z')),
    ).toBe(true)
    expect(
      isCoveredByPattern({ ...shift, pattern: null }, new Date('2026-11-04T20:00:00.000Z')),
    ).toBe(true)
  })

  it('reads the stored list before the single pattern and skips malformed entries', () => {
    expect(
      parseOncallPatterns({
        weekdays: '1',
        dailyStart: '08:00',
        dailyEnd: '09:00',
        patternBlocks: patterns,
      }),
    ).toEqual(patterns)
    expect(
      parseOncallPatterns({
        weekdays: '1,2',
        dailyStart: '08:00',
        dailyEnd: '09:00',
        patternBlocks: [{ nonsense: true }, null],
      }),
    ).toEqual([{ weekdays: [1, 2], dailyStart: '08:00', dailyEnd: '09:00' }])
    expect(parseOncallPatterns({ weekdays: null, dailyStart: null, dailyEnd: null })).toEqual([])
  })
})
