import { describe, expect, it } from 'vitest'

import { levelOf } from '../plugin'
import { isRecorded } from '../service'

describe('audit log levels', () => {
  it('maps a request to a level', () => {
    expect(levelOf('GET', 200)).toBe('debug')
    expect(levelOf('POST', 201)).toBe('info')
    expect(levelOf('DELETE', 204)).toBe('info')
    expect(levelOf('GET', 404)).toBe('warn')
    expect(levelOf('POST', 401)).toBe('warn')
    expect(levelOf('GET', 500)).toBe('error')
  })

  it('records an entry only at or above the threshold', () => {
    expect(isRecorded('error', 'info')).toBe(true)
    expect(isRecorded('info', 'info')).toBe(true)
    expect(isRecorded('debug', 'info')).toBe(false)
    expect(isRecorded('warn', 'error')).toBe(false)
    expect(isRecorded('debug', 'debug')).toBe(true)
  })
})
