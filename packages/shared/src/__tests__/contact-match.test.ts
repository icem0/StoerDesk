import { describe, expect, it } from 'vitest'

import { contactNames, matchContact, objectContactInputSchema, splitFullName } from '../schemas/contact'

describe('contacts in the shape of BMAcloud (ADR-0082 §3, §4)', () => {
  it('splits a full name at the last space', () => {
    expect(splitFullName('Erika Maria  Muster')).toEqual({ givenName: 'Erika Maria', familyName: 'Muster' })
    expect(splitFullName('Cher')).toEqual({ givenName: '', familyName: 'Cher' })
  })

  it('derives the display name from first and last name, which win over name', () => {
    expect(contactNames({ givenName: 'Max', familyName: 'Muster', name: 'egal' })).toEqual({
      name: 'Max Muster',
      givenName: 'Max',
      familyName: 'Muster',
    })
    expect(contactNames({ name: 'Max Muster' })).toEqual({ name: 'Max Muster', givenName: 'Max', familyName: 'Muster' })
  })

  it('accepts first and last name or a bare name, never neither', () => {
    expect(objectContactInputSchema.safeParse({ givenName: 'Max', familyName: 'Muster', phone: '1' }).success).toBe(true)
    expect(objectContactInputSchema.safeParse({ name: 'Max Muster', phone: '1' }).success).toBe(true)
    expect(objectContactInputSchema.safeParse({ phone: '1' }).success).toBe(false)
  })

  it('matches by e-mail, then phone, then name', () => {
    expect(matchContact({ email: 'A@Example.org' }, { email: 'a@example.org' })).toBe('email')
    expect(matchContact({ phone: '+49 171 1234567' }, { phone: '0171/1234567' })).toBe('phone')
    expect(matchContact({ phone: '0049 171 1234567' }, { phone: '0171 1234567' })).toBe('phone')
    expect(matchContact({ givenName: 'Jörg', familyName: 'Müller' }, { name: 'Jorg Muller' })).toBe('name')
    expect(matchContact({ name: 'Max Muster', phone: '0171 1' }, { name: 'Erika Muster', phone: '0171 2' })).toBeNull()
    expect(matchContact({ phone: '123' }, { phone: '0123' })).toBeNull()
  })
})
