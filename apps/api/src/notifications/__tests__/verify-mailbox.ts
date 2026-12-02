import type { Database } from '../../db/client'
import type { Env } from '../../config/env'
import { markEmailVerified, readEmailChannelConfiguration } from '../config'

/**
 * Verifies the saved mailbox the way a successful test send does (ADR-0075):
 * the fingerprint of the settings it sends with. A test that wants a mailbox
 * that may send calls this after it wrote the row.
 */
export async function verifyMailbox(database: Database['database'], env: Env): Promise<void> {
  const mailbox = await readEmailChannelConfiguration(database, env, { requireVerified: false })

  await markEmailVerified(database, mailbox.config)
}
