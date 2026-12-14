import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'

import { databaseConnectionUrl, loadEnv } from '../config/env'
import * as schema from './schema'

export type Database = ReturnType<typeof createDatabase>

/**
 * A pool over `postgres` with the Drizzle schema. `max` is ten for the request
 * pool; the shared pool of the scheduled jobs takes fewer (WP-M60-07).
 */
export function createDatabase(
  databaseUrl: string = databaseConnectionUrl(loadEnv()),
  max: number = 10,
) {
  const client = postgres(databaseUrl, { max })
  const database = drizzle(client, { schema })

  return { client, database }
}
