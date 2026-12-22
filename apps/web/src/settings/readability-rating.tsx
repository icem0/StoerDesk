import { useTranslation } from 'react-i18next'

import { HelpPopover } from '../components/help-popover'
import { helpTriggerClass } from '../components/help-trigger'
import {
  overallGrade,
  rateReadability,
  type ReadabilityColors,
  type ReadabilityGrade,
} from '../lib/readability'

/** The letters of the sample, the same in every language. */
const SAMPLE = 'Aa'

/** The grade is always written out; the colour only supports the word. */
const gradeClass: Record<ReadabilityGrade, string> = {
  veryGood: 'border-emerald-500/50 text-emerald-300',
  good: 'border-emerald-500/50 text-emerald-300',
  limited: 'border-amber-500/50 text-amber-300',
  poor: 'border-rose-500/50 text-rose-300',
}

function GradeBadge({ grade }: { grade: ReadabilityGrade }) {
  const { t } = useTranslation('common')

  return (
    <span
      className={`shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium ${gradeClass[grade]}`}
    >
      {t(`branding.readability.grade.${grade}`)}
    </span>
  )
}

/**
 * The rating of the readability under „Darstellung“ (WP-M78-01): for the dark
 * and the light theme every pair of text and surface the colours of the page
 * decide, with its contrast and its grade. It follows the fields while they
 * change, before anything is saved, and it never blocks the save.
 */
export function ReadabilityRating({ colors }: { colors: ReadabilityColors }) {
  const { t, i18n } = useTranslation('common')
  const number = new Intl.NumberFormat(i18n.language, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
  const themes = (['dark', 'light'] as const).map((theme) => ({
    theme,
    checks: rateReadability(theme, colors),
  }))

  return (
    <div className="flex flex-col gap-3" data-testid="branding-readability">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span>{t('branding.readability.overall')}</span>
        <span role="status">
          <GradeBadge grade={overallGrade(themes.flatMap(({ checks }) => checks))} />
        </span>
        <HelpPopover
          className={helpTriggerClass}
          topic={t('branding.section.readability')}
          text={t('branding.hintReadability')}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {themes.map(({ theme, checks }) => (
          <section key={theme} className="panel-inset p-3" aria-labelledby={`readability-${theme}`}>
            <h3 id={`readability-${theme}`} className="text-sm font-semibold">
              {t(`branding.previewTheme.${theme}`)}
            </h3>
            <ul className="mt-1 divide-y divide-slate-800">
              {checks.map((check) => (
                <li
                  key={check.key}
                  className="flex min-h-11 items-center gap-2 py-1.5 text-sm"
                  data-testid={`readability-${theme}-${check.key}`}
                >
                  <span
                    aria-hidden="true"
                    className="flex h-8 w-9 shrink-0 items-center justify-center rounded border border-slate-700 text-sm font-medium"
                    style={{ color: check.text, backgroundColor: check.surface }}
                  >
                    {SAMPLE}
                  </span>
                  <span className="min-w-0 flex-1 leading-tight">
                    {t(`branding.readability.check.${check.key}`)}
                  </span>
                  {/* Cut off, not rounded: 4.46 must not read as the 4.5 it misses. */}
                  <span className="shrink-0 tabular-nums text-slate-400">
                    {`${number.format(Math.floor(check.ratio * 10) / 10)}:1`}
                  </span>
                  <GradeBadge grade={check.grade} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}
