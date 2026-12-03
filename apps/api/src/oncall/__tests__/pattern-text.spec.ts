import { describe, expect, it } from 'vitest'

import { patternsText } from '../pattern-text'

describe('patternsText (ADR-0080)', () => {
  it('names the blocks of the office week with grouped weekdays', () => {
    expect(
      patternsText(
        [
          { weekdays: [1, 2, 3, 4], dailyStart: '07:00', dailyEnd: '17:00' },
          { weekdays: [5], dailyStart: '07:00', dailyEnd: '12:00' },
        ],
        'de-DE',
      ),
    ).toBe('Mo–Do 07:00–17:00, Fr 07:00–12:00')
  })

  it('reads the week from Monday to Sunday and keeps two days apart', () => {
    expect(
      patternsText([{ weekdays: [0, 1, 2, 3, 4, 5, 6], dailyStart: '00:00', dailyEnd: '24:00' }], 'de-DE'),
    ).toBe('Mo–So 00:00–24:00')
    expect(
      patternsText([{ weekdays: [1, 2], dailyStart: '08:00', dailyEnd: '09:00' }], 'de-DE'),
    ).toBe('Mo, Di 08:00–09:00')
  })

  it('answers English weekday names and an empty text for no pattern', () => {
    expect(
      patternsText([{ weekdays: [1, 2, 3], dailyStart: '07:00', dailyEnd: '17:00' }], 'en-GB'),
    ).toBe('Mon–Wed 07:00–17:00')
    expect(patternsText([], 'de-DE')).toBe('')
  })
})
