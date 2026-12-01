import { randomUUID } from 'node:crypto'

import type { Database } from '../../../db/client'
import { notificationAccounts, users } from '../../../db/schema'
import { recordEmailVerification } from '../../config'

type Db = Database['database']

/**
 * The mailbox of a test counts as a channel only with the proof of a test mail
 * and one confirmed mail address (ADR-0070): this records both for the
 * configuration of the mailbox.
 */
export async function proveMailbox(db: Db, config: Record<string, string>): Promise<void> {
  await recordEmailVerification(db, config)

  const [user] = await db
    .insert(users)
    .values({
      email: `proof-${randomUUID().slice(0, 8)}@example.invalid`,
      passwordHash: 'not-a-real-hash',
    })
    .returning({ id: users.id })

  await db.insert(notificationAccounts).values({
    userId: user?.id ?? '',
    channel: 'email',
    externalId: `proof-${randomUUID().slice(0, 8)}@example.invalid`,
    verifiedAt: new Date(),
  })
}
