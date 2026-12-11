import { describe, expect, it } from 'vitest'

import { answerIsTheTarget } from '../recorder'

describe('answerIsTheTarget (WP-M60-09)', () => {
  it('takes an answer with exactly the keys of the snapshot', () => {
    expect(answerIsTheTarget({ key: 'a', label: 'A' }, { label: 'B', key: 'a' })).toBe(true)
  })

  it('reads again when the answer has another shape', () => {
    expect(answerIsTheTarget({ key: 'a', label: 'A' }, { id: 'a' })).toBe(false)
    expect(answerIsTheTarget({ key: 'a' }, { key: 'a', extra: 1 })).toBe(false)
    expect(answerIsTheTarget({ key: 'a' }, [{ key: 'a' }])).toBe(false)
    expect(answerIsTheTarget({ key: 'a' }, undefined)).toBe(false)
    expect(answerIsTheTarget({}, {})).toBe(false)
  })
})
