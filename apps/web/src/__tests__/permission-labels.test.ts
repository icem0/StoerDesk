import { describe, expect, it } from 'vitest'

import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { PERMISSION_KEYS, PERMISSIONS } from '@stoerdesk/shared'

import { permissionLabelKey } from '../admin/role-form-parts'

/**
 * Permissions are shown by their translated name, never by their key
 * (`specs/01-rbac.md` §3.11): every key of the catalog and every group has a
 * German and an English name, and no text of the interface names a raw key.
 * `i18n:check` cannot see these keys because the web builds them at runtime.
 */

const localesDir = join(__dirname, '..', 'i18n', 'locales')

function load(locale: string, namespace: string): Record<string, unknown> {
  return JSON.parse(readFileSync(join(localesDir, locale, `${namespace}.json`), 'utf8'))
}

function strings(value: unknown, path: string[] = []): { path: string; text: string }[] {
  if (typeof value === 'string') {
    return [{ path: path.join('.'), text: value }]
  }

  if (typeof value === 'object' && value !== null) {
    return Object.entries(value).flatMap(([key, child]) => strings(child, [...path, key]))
  }

  return []
}

describe.each(['de', 'en'])('permission names (%s)', (locale) => {
  const admin = load(locale, 'settings')['admin'] as {
    permissions: Record<string, string>
    permissionGroups: Record<string, string>
  }

  it('names every permission of the catalog', () => {
    for (const key of PERMISSION_KEYS) {
      expect(admin.permissions[permissionLabelKey(key)], key).toBeTruthy()
    }
  })

  it('names every group of the catalog and nothing else', () => {
    expect(Object.keys(admin.permissionGroups).sort()).toEqual(Object.keys(PERMISSIONS).sort())
    expect(Object.keys(admin.permissions).sort()).toEqual(
      PERMISSION_KEYS.map(permissionLabelKey).sort(),
    )
  })

  it('never names a raw permission key in a text', () => {
    const files = readdirSync(join(localesDir, locale)).filter((name) => name.endsWith('.json'))
    const offenders: string[] = []

    for (const file of files) {
      for (const { path, text } of strings(load(locale, file.replace('.json', '')))) {
        for (const key of PERMISSION_KEYS) {
          if (new RegExp(`(^|[^\\w.])${key.replace(/\./g, '\\.')}([^\\w]|\\.?$)`).test(text)) {
            offenders.push(`${locale}/${file} ${path}: ${key}`)
          }
        }
      }
    }

    expect(offenders).toEqual([])
  })
})
