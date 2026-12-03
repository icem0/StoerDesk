import type { OncallBlockPattern } from '@stoerdesk/shared'

/**
 * The blocks of a weekly shift as text (ADR-0080, WP-M53-13b): the covered
 * weekdays with the daily window per block — „Mo–Do 07:00–17:00, Fr
 * 07:00–12:00“. Consecutive weekdays are grouped; the week reads from Monday to
 * Sunday. A shift without a pattern has no text.
 */
export function patternsText(
  patterns: readonly OncallBlockPattern[],
  intlLocale: string,
): string {
  const weekdayName = (day: number) =>
    new Intl.DateTimeFormat(intlLocale, { weekday: 'short', timeZone: 'UTC' })
      .format(
        // 2023-01-01 was a Sunday: day 0 of the pattern.
        new Date(Date.UTC(2023, 0, 1 + day)),
      )
      .replace(/\.$/, '')

  return patterns
    .map((pattern) => {
      // Monday to Sunday: Sunday (0) sorts last.
      const days = [...new Set(pattern.weekdays)].sort((a, b) => (a || 7) - (b || 7))
      const groups: number[][] = []

      for (const day of days) {
        const last = groups[groups.length - 1]

        if (last !== undefined && (last[last.length - 1]! || 7) + 1 === (day || 7)) {
          last.push(day)
        } else {
          groups.push([day])
        }
      }

      const names = groups
        .map((group) =>
          group.length > 2
            ? `${weekdayName(group[0]!)}–${weekdayName(group[group.length - 1]!)}`
            : group.map(weekdayName).join(', '),
        )
        .join(', ')

      return `${names} ${pattern.dailyStart}–${pattern.dailyEnd}`
    })
    .join(', ')
}
