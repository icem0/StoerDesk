import { PgBoss } from 'pg-boss'

import { createDatabase, type Database } from '../db/client'

/**
 * One pg-boss instance and one database pool for the scheduled jobs (WP-M60-07).
 *
 * Every job started its own pg-boss (with the ten connections of its default
 * pool) and opened a fresh pool of ten for each run. Six instances plus the runs
 * plus the request pool came close to the 100 connections Postgres allows by
 * default. The jobs now share one instance with a small pool and one small pool
 * for their work; both close when the instance stops.
 *
 * The instance is kept per connection string and created on first use; once it
 * has stopped, the next call starts a new one (the integration tests start and
 * stop jobs one after the other).
 */

/** Connections of the shared pg-boss instance (its own bookkeeping). */
export const JOB_BOSS_POOL_MAX = 4

/** Connections of the pool the jobs do their work over. */
export const JOB_DATABASE_POOL_MAX = 4

type Runtime = { boss: PgBoss; database: Database['database'] }

const runtimes = new Map<string, Promise<Runtime>>()

async function startRuntime(connectionString: string): Promise<Runtime> {
  const boss = new PgBoss({ connectionString, max: JOB_BOSS_POOL_MAX })
  const pool = createDatabase(connectionString, JOB_DATABASE_POOL_MAX)

  boss.on('stopped', () => {
    runtimes.delete(connectionString)
    void pool.client.end({ timeout: 5 })
  })

  try {
    await boss.start()
  } catch (error) {
    runtimes.delete(connectionString)
    await pool.client.end({ timeout: 5 })
    throw error
  }

  return { boss, database: pool.database }
}

/** The shared, started pg-boss instance and the pool of the jobs. */
export function jobRuntime(connectionString: string): Promise<Runtime> {
  let runtime = runtimes.get(connectionString)

  if (runtime === undefined) {
    runtime = startRuntime(connectionString)
    runtimes.set(connectionString, runtime)
  }

  return runtime
}
