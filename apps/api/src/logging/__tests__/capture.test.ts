import { describe, expect, it, vi } from 'vitest'

import { entryOfPinoLine, levelOfPino } from '../capture'

describe('log capture', () => {
  it('maps the Pino levels to the four levels of the log', () => {
    expect(levelOfPino(10)).toBe('debug')
    expect(levelOfPino(30)).toBe('info')
    expect(levelOfPino(40)).toBe('warn')
    expect(levelOfPino(60)).toBe('error')
  })

  it('turns a job line into an entry and drops the noise keys', () => {
    const entry = entryOfPinoLine({
      level: 50,
      time: 1,
      pid: 1,
      hostname: 'h',
      msg: 'outbox drain failed',
      code: 'channel_failed',
      reqId: 'req-1',
      channel: 'ntfy',
    })

    expect(entry).toMatchObject({
      level: 'error',
      source: 'app',
      action: 'outbox drain failed',
      code: 'channel_failed',
      requestId: 'req-1',
      details: { channel: 'ntfy' },
    })
  })

  it('leaves the request lifecycle to the recorder', () => {
    expect(entryOfPinoLine({ level: 30, msg: 'incoming request' })).toBeUndefined()
    expect(entryOfPinoLine({ level: 30, msg: 'request completed' })).toBeUndefined()
  })

  it('keeps the error of a line without sending the whole object', () => {
    const entry = entryOfPinoLine({
      level: 50,
      msg: 'request failed',
      err: { type: 'Error', message: 'boom', stack: 'x'.repeat(5000) },
    })

    expect((entry?.details?.error as { stack: string }).stack).toHaveLength(1500)
  })

  it('truncates huge details', () => {
    expect(entryOfPinoLine({ level: 30, msg: 'big', blob: 'x'.repeat(5000) })?.details).toEqual({
      truncated: true,
    })
    void vi
  })
})
