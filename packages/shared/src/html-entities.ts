/**
 * Decoding of HTML entities in text that arrives from outside.
 *
 * StörDesk stores plain text and escapes it exactly once where it enters HTML
 * (React does it for the PWA, `escapeHtml` for the mail). Some sources hand us
 * text that was already escaped for HTML — a BMAcloud `firma` of
 * `Müller &amp; Söhne`, a CSV exported from a web tool. Stored as it came, such
 * a value is escaped a second time on its way out and the sticker, the QR
 * landing page and the mail show `&amp;` instead of `&`. Every external text
 * therefore passes `decodeHtmlEntities` before it is stored.
 */

const NAMED_ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  auml: 'ä',
  ouml: 'ö',
  uuml: 'ü',
  Auml: 'Ä',
  Ouml: 'Ö',
  Uuml: 'Ü',
  szlig: 'ß',
  euro: '€',
  ndash: '–',
  mdash: '—',
  bdquo: '„',
  ldquo: '“',
  rdquo: '”',
  sbquo: '‚',
  lsquo: '‘',
  rsquo: '’',
  shy: '­',
  deg: '°',
  sect: '§',
  copy: '©',
  reg: '®',
}

const ENTITY = /&(#[0-9]{1,7}|#[xX][0-9a-fA-F]{1,6}|[a-zA-Z][a-zA-Z0-9]{1,31});/g

/** A value is decoded at most this often — enough for `&amp;amp;amp;`. */
const MAX_PASSES = 3

function decodeOnce(value: string): string {
  return value.replace(ENTITY, (match, body: string) => {
    if (body.startsWith('#')) {
      const hex = body[1] === 'x' || body[1] === 'X'
      const codePoint = Number.parseInt(body.slice(hex ? 2 : 1), hex ? 16 : 10)

      // A control character, a surrogate or a code point beyond Unicode stays as written.
      if (
        !Number.isFinite(codePoint) ||
        codePoint > 0x10ffff ||
        (codePoint >= 0xd800 && codePoint <= 0xdfff) ||
        (codePoint < 0x20 && codePoint !== 0x09 && codePoint !== 0x0a && codePoint !== 0x0d)
      ) {
        return match
      }

      return String.fromCodePoint(codePoint)
    }

    return NAMED_ENTITIES[body] ?? match
  })
}

/**
 * Turns HTML entities back into the characters they stand for: `&amp;` → `&`,
 * `&#228;` → `ä`. A value escaped more than once (`&amp;amp;`) is decoded until
 * it is plain. An unknown entity and a lone `&` stay as they are.
 */
export function decodeHtmlEntities(value: string): string {
  let current = value

  for (let pass = 0; pass < MAX_PASSES && current.includes('&'); pass += 1) {
    const next = decodeOnce(current)

    if (next === current) {
      break
    }

    current = next
  }

  return current
}
