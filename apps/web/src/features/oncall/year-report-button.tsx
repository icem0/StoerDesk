import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { apiBaseUrl } from '../../lib/api'

/**
 * The download of the year of the readiness as a PDF for the audit
 * (`specs/04-oncall.md` §4a.11.5, ADR-0076, WP-M51-07).
 *
 * The admin of the readiness chooses the year; the API renders the document
 * with the date of the print, the version of the tool and every shift of the
 * year with its history and comments. The link carries the session cookie of
 * the page, so the download needs no token in the address.
 */

/** The years the choice offers: the next one, this one and five back. */
function yearsAround(current: number): number[] {
  return Array.from({ length: 7 }, (_, index) => current + 1 - index)
}

export function YearReportButton() {
  const { t } = useTranslation('oncall')
  const [current] = useState(() => new Date().getFullYear())
  const [year, setYear] = useState(current)

  return (
    <div className="flex items-center gap-2 text-sm">
      <label className="flex items-center gap-1">
        <span className="sr-only">{t('yearReport.year')}</span>
        <select
          aria-label={t('yearReport.year')}
          className="rounded bg-slate-800 p-2 text-slate-100"
          onChange={(event) => setYear(Number(event.target.value))}
          value={year}
        >
          {yearsAround(current).map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </label>
      <a
        className="rounded bg-slate-800 px-3 py-2 text-slate-200 hover:bg-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
        download={`bereitschaft-${year}.pdf`}
        href={`${apiBaseUrl}/v1/oncall/report/${year}.pdf`}
        title={t('yearReport.hint')}
      >
        {t('yearReport.download')}
      </a>
    </div>
  )
}
