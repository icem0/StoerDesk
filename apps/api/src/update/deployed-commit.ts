import { eq } from 'drizzle-orm'

import type { Database } from '../db/client'
import { settings } from '../db/schema'

type Db = Database['database']

/** The settings key of the commit the last update of the menu ordered. */
export const DEPLOYED_COMMIT_SETTING_KEY = 'update.deployedCommit'

/** The time this API process started; a container of a later deployment starts later. */
const PROCESS_STARTED_AT = Date.now()

type Recorded = { sha: string; requestedAt: string }

function isRecorded(value: unknown): value is Recorded {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as Recorded).sha === 'string' &&
    /^[0-9a-f]{40}$/.test((value as Recorded).sha) &&
    typeof (value as Recorded).requestedAt === 'string'
  )
}

/**
 * The commit this process runs, as far as the update menu ordered it: the
 * start of an update records the newest commit of the branch, and a process
 * that started **after** that order is the deployed one. A failed deployment
 * leaves the old container running, which started before the order, so the
 * record is not trusted then. `null` when nothing applies.
 */
export async function readDeployedCommit(
  database: Db,
  startedAt: number = PROCESS_STARTED_AT,
): Promise<string | null> {
  const [row] = await database
    .select({ value: settings.value })
    .from(settings)
    .where(eq(settings.key, DEPLOYED_COMMIT_SETTING_KEY))
    .limit(1)

  if (row === undefined || !isRecorded(row.value)) {
    return null
  }

  const requestedAt = Date.parse(row.value.requestedAt)

  return Number.isFinite(requestedAt) && startedAt > requestedAt ? row.value.sha : null
}

/** Records the commit an update was started for. */
export async function writeDeployedCommit(database: Db, sha: string, at: Date): Promise<void> {
  const value: Recorded = { sha, requestedAt: at.toISOString() }

  await database
    .insert(settings)
    .values({ key: DEPLOYED_COMMIT_SETTING_KEY, value })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } })
}
