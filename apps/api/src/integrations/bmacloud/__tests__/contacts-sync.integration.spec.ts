import { eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import * as schema from '../../../db/schema'
import { objectContacts, objects } from '../../../db/schema'
import { migrationsFolder, openTestDatabase } from '../../../db/__tests__/helpers/testDatabase'
import { createBmaCloudClient } from '../client'
import { pushBmaContact, splitName } from '../contacts-sync'
import { syncBmaAnlagen } from '../sync'

/**
 * The contacts of an Anlage in both directions (ADR-0076, WP-M51-04): the pull
 * mirrors the two slots of BMAcloud, an empty slot removes its row, a report
 * contact with the same address is taken over; the push writes only the
 * contact fields back with the rest of the Anlage untouched.
 */

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped bma contacts integration: ${testDatabase.reason}\n`)
}

const anlage = (overrides: Record<string, unknown> = {}) => ({
  aid: 'aid-c1',
  nr: '10990_01',
  firma: 'Kontakt GmbH',
  status: 'active',
  ansprechpVN: 'Erika',
  ansprechpNN: 'Muster',
  mail: 'erika@example.org',
  tel: '0301',
  ansprechpAGVN: '',
  ansprechpAGNN: '',
  mailAG: '',
  telAG: '',
  ...overrides,
})

describe.skipIf(testDatabase.status === 'unavailable')('BMAcloud contacts (integration)', () => {
  const url = testDatabase.status === 'available' ? testDatabase.url : ''
  const client = postgres(url, { max: 4 })
  const database = drizzle(client, { schema })

  beforeAll(async () => {
    await migrate(database, { migrationsFolder })
  })

  afterAll(async () => {
    await client.end({ timeout: 2 })

    if (testDatabase.status === 'available') {
      await testDatabase.close()
    }
  })

  async function contactsOfObject() {
    const [object] = await database.select().from(objects).where(eq(objects.objectNo, '10990_01'))

    return database
      .select()
      .from(objectContacts)
      .where(eq(objectContacts.objectId, object?.id ?? ''))
  }

  it('mirrors the slots, takes a report contact over and removes an emptied slot', async () => {
    await syncBmaAnlagen(database, [anlage()])

    let rows = await contactsOfObject()

    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      name: 'Erika Muster',
      source: 'bma',
      externalId: 'aid-c1:ansprechp',
    })

    // A report stored the address of the Auftraggeber before BMAcloud knew it.
    const objectId = rows[0]?.objectId ?? ''
    await database
      .insert(objectContacts)
      .values({ objectId, name: 'Melder', email: 'ag@example.org', source: 'report' })

    await syncBmaAnlagen(database, [
      anlage({ ansprechpAGVN: 'Otto', ansprechpAGNN: 'Auftrag', mailAG: 'AG@example.org' }),
    ])

    rows = await contactsOfObject()

    expect(rows).toHaveLength(2)
    expect(rows.find((row) => row.externalId === 'aid-c1:auftraggeber')).toMatchObject({
      name: 'Otto Auftrag',
      source: 'bma',
    })

    await syncBmaAnlagen(database, [
      anlage({
        ansprechpVN: '',
        ansprechpNN: '',
        mail: '',
        tel: '',
        ansprechpAGVN: 'Otto',
        ansprechpAGNN: 'Auftrag',
        mailAG: 'AG@example.org',
      }),
    ])

    rows = await contactsOfObject()

    expect(rows.map((row) => row.externalId)).toEqual(['aid-c1:auftraggeber'])
  })

  it('pushes only the contact fields and keeps the rest of the Anlage', async () => {
    const stored = { aid: 7, nr: 'X', firma: 'F', status: 'active', bemerkung: 'bleibt', mail: '' }
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) =>
      init?.method === 'PUT' ? Response.json({}) : Response.json(stored),
    )
    const bma = createBmaCloudClient(
      { baseUrl: 'https://bma.test/api/v2/', apiKey: 'k' },
      fetchMock as unknown as typeof fetch,
    )

    await pushBmaContact(bma, '7', {
      slot: 'ansprechp',
      name: 'Anna Maria Neu',
      email: 'neu@example.org',
      phone: null,
    })

    const put = fetchMock.mock.calls.find((call) => call[1]?.method === 'PUT')

    expect(put?.[0]).toBe('https://bma.test/api/v2/anlagen/7')
    expect(JSON.parse(String(put?.[1]?.body))).toEqual({
      nr: 'X',
      firma: 'F',
      bemerkung: 'bleibt',
      ansprechpVN: 'Anna Maria',
      ansprechpNN: 'Neu',
      mail: 'neu@example.org',
      tel: '',
    })
    expect(splitName('Cher')).toEqual({ first: '', last: 'Cher' })
  })
})
