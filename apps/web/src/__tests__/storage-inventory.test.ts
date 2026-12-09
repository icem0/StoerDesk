import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Guard for the storage inventory of `docs/COMPLIANCE.md` (ADR-0081 §7).
 *
 * Every source file that touches `localStorage`, `sessionStorage`,
 * `document.cookie` or IndexedDB must be listed below with the inventory token
 * it is documented under, and that token must stand in the inventory. A new
 * storage use without an entry fails here; so does an external host in
 * `index.html` (no CDN, no external fonts).
 */
const root = join(__dirname, '..', '..')
const src = join(root, 'src')

/** File (relative to `apps/web/src`) → the token of its entry in the inventory. */
const KNOWN: Record<string, string> = {
  'lib/alarm-tone.ts': 'stoerdesk.alarm-tone',
  'i18n/index.ts': 'i18nextLng',
  'lib/outbox.ts': 'outbox',
  'features/consent/consent-store.ts': 'stoerdesk.consent',
}

const STORAGE_API = /\b(localStorage|sessionStorage|indexedDB)\b|document\.cookie/

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)

    if (statSync(path).isDirectory()) {
      return name === '__tests__' || name === 'node_modules' ? [] : sources(path)
    }

    return /\.(ts|tsx)$/.test(name) && !/\.test\./.test(name) ? [path] : []
  })
}

describe('storage inventory (ADR-0081)', () => {
  const inventory = readFileSync(join(root, '..', '..', 'docs', 'COMPLIANCE.md'), 'utf8')

  it('lists every file that uses a storage API', () => {
    const users = sources(src)
      .filter((file) => STORAGE_API.test(readFileSync(file, 'utf8')))
      .map((file) => relative(src, file).split('\\').join('/'))
      .sort()

    expect(users).toEqual(Object.keys(KNOWN).sort())
  })

  it('has an inventory entry for every known storage use', () => {
    for (const token of Object.values(KNOWN)) {
      expect(inventory, `docs/COMPLIANCE.md misses ${token}`).toContain(`\`${token}\``)
    }
  })

  it('loads nothing from an external host in index.html', () => {
    const html = readFileSync(join(root, 'index.html'), 'utf8')
    const external = [...html.matchAll(/(?:src|href)=["'](?:https?:)?\/\/[^"']+/g)].map((m) => m[0])

    expect(external).toEqual([])
  })
})
