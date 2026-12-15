import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { copyText } from '../lib/clipboard'

/** The copy button of a log entry: the whole entry as JSON, top right of the entry. */
export function CopyEntryButton(props: { entry: unknown }) {
  const { t } = useTranslation('settings')
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')

  async function copy() {
    try {
      await copyText(JSON.stringify(props.entry, null, 2))
      setState('copied')
    } catch {
      setState('failed')
    }

    window.setTimeout(() => setState('idle'), 2000)
  }

  return (
    <button
      aria-label={t('logs.copyLabel')}
      className="min-h-11 rounded border border-slate-500 bg-slate-800 px-3 text-xs font-medium text-slate-100 hover:bg-slate-700"
      onClick={() => void copy()}
      type="button"
    >
      {state === 'copied'
        ? t('logs.copied')
        : state === 'failed'
          ? t('logs.copyFailed')
          : t('logs.copy')}
    </button>
  )
}
