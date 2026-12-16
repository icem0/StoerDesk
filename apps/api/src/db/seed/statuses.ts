import type { Database } from '../client'
import { ticketStatuses } from '../schema'

/**
 * Bootstrap of the configurable ticket statuses (WP-M14-35).
 *
 * The nine statuses of the current workflow are inserted the first time the API
 * starts. An existing row is never overwritten: the seed only fills what is
 * missing, so an administrator keeps the statuses of the installation.
 *
 * `is_terminal` marks a status after which a ticket leaves the workflow
 * (`CLOSED`, `CANCELLED`). The colors are `#rrggbb`; every page draws the
 * status badge in that colour (WP-M66-01). The defaults are the colours the
 * badges had before they became configurable, and so are the names: the texts
 * the pages showed before (the built-in translation).
 */

export type TicketStatusSeedResult = {
  status: 'created' | 'existing'
  statuses: number
}

type Db = Database['database']

const DEFAULT_STATUSES: readonly {
  key: string
  names: Record<string, string>
  color: string
  position: number
  active: boolean
  isTerminal: boolean
}[] = [
  {
    key: 'NEW',
    names: { de: 'Neu', en: 'New' },
    color: '#cbd5e1',
    position: 1,
    active: true,
    isTerminal: false,
  },
  {
    key: 'IN_REVIEW',
    names: { de: 'In Prüfung', en: 'In review' },
    color: '#93c5fd',
    position: 2,
    active: true,
    isTerminal: false,
  },
  {
    key: 'WORK_ORDER_CREATED',
    names: { de: 'Auftrag angelegt', en: 'Work order created' },
    color: '#fcd34d',
    position: 3,
    active: true,
    isTerminal: false,
  },
  {
    key: 'OFFERED',
    names: { de: 'Angeboten', en: 'Offered' },
    color: '#d8b4fe',
    position: 4,
    active: true,
    isTerminal: false,
  },
  {
    key: 'ASSIGNED',
    names: { de: 'Zugewiesen', en: 'Assigned' },
    color: '#a5b4fc',
    position: 5,
    active: true,
    isTerminal: false,
  },
  {
    key: 'ACCEPTED',
    names: { de: 'Angenommen', en: 'Accepted' },
    color: '#6ee7b7',
    position: 6,
    active: true,
    isTerminal: false,
  },
  {
    key: 'ACKNOWLEDGED',
    names: { de: 'Rückmeldung erfolgt', en: 'Acknowledged' },
    color: '#a7f3d0',
    position: 7,
    active: true,
    isTerminal: false,
  },
  {
    key: 'CLOSED',
    names: { de: 'Abgeschlossen', en: 'Closed' },
    color: '#94a3b8',
    position: 8,
    active: true,
    isTerminal: true,
  },
  {
    key: 'CANCELLED',
    names: { de: 'Storniert', en: 'Cancelled' },
    color: '#fda4af',
    position: 9,
    active: true,
    isTerminal: true,
  },
]

export async function seedTicketStatuses(database: Db): Promise<TicketStatusSeedResult> {
  return database.transaction(async (tx) => {
    const txDb = tx as unknown as Db
    let statuses = 0

    for (const [position, status] of DEFAULT_STATUSES.entries()) {
      const inserted = await txDb
        .insert(ticketStatuses)
        .values({
          key: status.key,
          names: status.names,
          color: status.color,
          position: status.position ?? position + 1,
          active: status.active,
          isTerminal: status.isTerminal,
        })
        .onConflictDoNothing({ target: ticketStatuses.key })
        .returning({ key: ticketStatuses.key })

      statuses += inserted.length
    }

    return {
      status: statuses === 0 ? 'existing' : 'created',
      statuses,
    }
  })
}

const invokedDirectly =
  process.argv[1]?.endsWith('seed-statuses.ts') === true ||
  process.argv[1]?.endsWith('seed-statuses.js') === true

if (invokedDirectly) {
  const { createDatabase } = await import('../client')
  const { client, database } = createDatabase()

  try {
    const result = await seedTicketStatuses(database)
    process.stdout.write(`${JSON.stringify({ seed: 'statuses', status: result.status })}\n`)
  } finally {
    await client.end()
  }
}
