import { renderLegalFooterLines, type LegalLanguage } from '@stoerdesk/shared'

import type { Database } from '../db/client'
import { readLegal } from './legal'

/**
 * The business-letter footer of the mails of the instance (ADR-0081 §3,
 * WP-M56-03): the lines of the stored legal data, empty when nothing is entered.
 */
export async function readLegalMailFooter(
  database: Database['database'],
  lang: LegalLanguage = 'de',
): Promise<string> {
  const stored = await readLegal(database)
  return renderLegalFooterLines(stored.data, lang).join('\n')
}
