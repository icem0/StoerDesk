import { describe, expect, it, vi } from 'vitest'

import { renewSession } from '../session'

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR

function fakeDb() {
  const where = vi.fn().mockResolvedValue(undefined)
  const set = vi.fn().mockReturnValue({ where })
  const update = vi.fn().mockReturnValue({ set })

  return { db: { update } as never, update, set }
}

describe('renewSession (sliding session)', () => {
  it('does not write while more than half of the idle lifetime is left', async () => {
    const { db, update } = fakeDb()
    const result = await renewSession(
      db,
      'token',
      { createdAt: new Date(Date.now() - DAY), expiresAt: new Date(Date.now() + 500 * HOUR) },
      720,
      365,
    )

    expect(result).toBeUndefined()
    expect(update).not.toHaveBeenCalled()
  })

  it('extends to a full idle lifetime once less than half is left', async () => {
    const { db, update } = fakeDb()
    const result = await renewSession(
      db,
      'token',
      { createdAt: new Date(Date.now() - 20 * DAY), expiresAt: new Date(Date.now() + 5 * DAY) },
      720,
      365,
    )

    expect(update).toHaveBeenCalledOnce()
    expect(result!.getTime()).toBeGreaterThan(Date.now() + 29 * DAY)
  })

  it('never extends beyond the absolute maximum age', async () => {
    const { db, update } = fakeDb()
    const createdAt = new Date(Date.now() - 360 * DAY)
    const result = await renewSession(
      db,
      'token',
      { createdAt, expiresAt: new Date(Date.now() + 2 * DAY) },
      720,
      365,
    )

    expect(update).toHaveBeenCalledOnce()
    expect(result!.getTime()).toBe(createdAt.getTime() + 365 * DAY)
  })

  it('does nothing when the cap is already the current expiry', async () => {
    const { db, update } = fakeDb()
    const createdAt = new Date(Date.now() - 364 * DAY)
    const result = await renewSession(
      db,
      'token',
      { createdAt, expiresAt: new Date(createdAt.getTime() + 365 * DAY) },
      720,
      365,
    )

    expect(result).toBeUndefined()
    expect(update).not.toHaveBeenCalled()
  })
})
