import { describe, expect, it } from 'vitest'

import { decodeHtmlEntities } from '../html-entities.js'
import { bmaAnlageSchema, bmaAnlagentypSchema } from '../schemas/bmacloud.js'

describe('decodeHtmlEntities', () => {
  it('turns an escaped ampersand back into one', () => {
    expect(decodeHtmlEntities('Müller &amp; Söhne')).toBe('Müller & Söhne')
  })

  it('decodes a value that was escaped more than once', () => {
    expect(decodeHtmlEntities('Müller &amp;amp; Söhne')).toBe('Müller & Söhne')
  })

  it('decodes the named, decimal and hexadecimal entities', () => {
    expect(
      decodeHtmlEntities('&quot;Haus&quot; &lt;A&gt; &#39;B&#39; Stra&szlig;e K&#246;ln &#x2013;'),
    ).toBe('"Haus" <A> \'B\' Straße Köln –')
  })

  it('leaves a lone ampersand, an unknown entity and plain text untouched', () => {
    expect(decodeHtmlEntities('A & B')).toBe('A & B')
    expect(decodeHtmlEntities('A &foo; B')).toBe('A &foo; B')
    expect(decodeHtmlEntities('Rathaus')).toBe('Rathaus')
  })

  it('never decodes a control character or a surrogate', () => {
    expect(decodeHtmlEntities('a&#0;b&#xD800;c')).toBe('a&#0;b&#xD800;c')
  })
})

describe('BMAcloud texts', () => {
  it('stores the plain text of an HTML-escaped Anlage', () => {
    const parsed = bmaAnlageSchema.parse({
      aid: 1,
      nr: '10372_01',
      firma: 'Müller &amp; Söhne',
      anlagenort: 'Halle &quot;Nord&quot;',
      str: 'Gro&szlig;e Stra&szlig;e 1',
      plz: '10115',
      ort: 'K&ouml;ln',
    })

    expect(parsed.firma).toBe('Müller & Söhne')
    expect(parsed.anlagenort).toBe('Halle "Nord"')
    expect(parsed.str).toBe('Große Straße 1')
    expect(parsed.ort).toBe('Köln')
  })

  it('keeps the defaults of the missing texts', () => {
    const parsed = bmaAnlageSchema.parse({ aid: 1, nr: 'X' })

    expect(parsed.firma).toBe('')
    expect(parsed.anlagenort).toBeUndefined()
  })

  it('decodes the type name of the reference list', () => {
    expect(bmaAnlagentypSchema.parse({ typid: 1, descr: 'BMA &amp; RWA' }).descr).toBe('BMA & RWA')
  })
})
