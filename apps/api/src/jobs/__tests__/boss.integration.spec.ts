import { afterAll, describe, expect, it } from 'vitest'

import { openTestDatabase } from '../../db/__tests__/helpers/testDatabase'
import { jobRuntime } from '../boss'

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped the shared job runtime: ${testDatabase.reason}\n`)
}

/** One pg-boss instance and one pool for every scheduled job (WP-M60-07). */
describe.skipIf(testDatabase.status === 'unavailable')('the shared job runtime (integration)', () => {
  const url = testDatabase.status === 'available' ? testDatabase.url : ''

  afterAll(async () => {
    if (testDatabase.status === 'available') {
      await testDatabase.close()
    }
  })

  it('hands every job the same started instance and pool', async () => {
    const first = await jobRuntime(url)
    const second = await jobRuntime(url)

    expect(second.boss).toBe(first.boss)
    expect(second.database).toBe(first.database)

    await first.boss.stop({ timeout: 2000, graceful: false })
  })

  it('starts a new instance once the old one has stopped', async () => {
    const first = await jobRuntime(url)
    await first.boss.stop({ timeout: 2000, graceful: false })
    await new Promise((resolve) => setTimeout(resolve, 50))

    const second = await jobRuntime(url)

    expect(second.boss).not.toBe(first.boss)
    await expect(second.database.execute('select 1')).resolves.toBeDefined()

    await second.boss.stop({ timeout: 2000, graceful: false })
  })
})
