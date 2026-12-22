import { describe, expect, it } from 'vitest'

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

/**
 * One build for every page of the interface (`specs/13-ui.md` §14.15,
 * WP-M79-01). `/admin/contacts` stood without tiles, with a bare link back and
 * with fields nobody could see, because it did not use the hull the other pages
 * use. This guard reads the sources and fails when a page leaves that build.
 */

const root = existsSync('apps/web/src') ? 'apps/web/src' : 'src'

function sources(directory: string): string[] {
  return readdirSync(join(root, directory), { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name)

    if (entry.isDirectory()) {
      return entry.name === '__tests__' ? [] : sources(path)
    }

    return entry.name.endsWith('.tsx') ? [path] : []
  })
}

const read = (file: string) => readFileSync(join(root, file), 'utf8')
const name = (file: string) => relative('.', file).replaceAll('\\', '/')

/** The pages of the administration and of the settings: they carry a title. */
const pages = [...sources('admin'), ...sources('settings'), ...sources('features/objects')].filter(
  (file) => read(file).includes('<h1'),
)

/** The overview the back links lead to. */
const withoutBackLink = ['settings/settings-page.tsx']

describe('the build of a page', () => {
  it('finds the pages', () => {
    expect(pages.length).toBeGreaterThan(30)
  })

  it('stands in the column of tiles', () => {
    const offenders = pages.filter(
      (file) => !/<AdminLayout|className="page-stack"/.test(read(file)),
    )

    expect(offenders.map(name)).toEqual([])
  })

  it('leads back with the link above its title', () => {
    const offenders = pages.filter((file) => {
      const text = read(file)
      const link = text.search(/className="back-link/)

      return !withoutBackLink.includes(name(file)) && (link === -1 || link > text.indexOf('<h1'))
    })

    expect(offenders.map(name)).toEqual([])
  })

  it('puts its content into tiles', () => {
    const offenders = pages.filter((file) => {
      const text = read(file)

      return /<(input|select|textarea|table)\b/.test(text) && !/\bpanel\b/.test(text)
    })

    expect(offenders.map(name)).toEqual([])
  })
})
