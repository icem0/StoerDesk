import { afterEach, describe, expect, it, vi } from 'vitest'

import { reportClientEvent } from '../client-log'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('reportClientEvent', () => {
  it('posts the event to the log and caps the reports per minute', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2030-01-01T00:00:00Z'))
    const fetchMock = vi.fn(async () => new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)

    for (let i = 0; i < 40; i += 1) reportClientEvent('error', 'script_error', 'x'.repeat(900), '/a')

    expect(fetchMock).toHaveBeenCalledTimes(30)
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toContain('/v1/client-logs')
    expect(JSON.parse(String(init.body))).toMatchObject({ level: 'error', action: 'script_error', path: '/a' })
    expect(JSON.parse(String(init.body)).message).toHaveLength(500)
  })
})
