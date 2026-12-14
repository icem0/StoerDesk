import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { resolveInstalledVersion } from '../installed-version.js'

describe('resolveInstalledVersion', () => {
  it('prefers the commit of the build', () => {
    expect(
      resolveInstalledVersion({ GIT_COMMIT: 'abc1234', VERSION_FILE: '/nonexistent/VERSION' }),
    ).toBe('abc1234')
  })

  it('ignores the unknown placeholder of the build', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'stoerdesk-version-'))
    const file = join(directory, 'VERSION')

    await writeFile(file, 'v0.0.42\n', 'utf8')

    expect(resolveInstalledVersion({ GIT_COMMIT: 'unknown', VERSION_FILE: file })).toBe('v0.0.42')
    expect(resolveInstalledVersion({ GIT_COMMIT: '', VERSION_FILE: file })).toBe('v0.0.42')

    await rm(directory, { recursive: true, force: true })
  })

  it('answers no version without a build argument and without a file', () => {
    expect(
      resolveInstalledVersion({ GIT_COMMIT: '', VERSION_FILE: '/nonexistent/VERSION' }),
    ).toBeNull()
  })
})

describe('compareVersionTags', () => {
  it('orders version tags by number, not by text', async () => {
    const { compareVersionTags } = await import('../installed-version')

    expect(compareVersionTags('v1.2.347', 'v1.2.353')).toBe(-1)
    expect(compareVersionTags('v1.2.99', 'v1.2.100')).toBe(-1)
    expect(compareVersionTags('v1.2.353', 'v1.2.353')).toBe(0)
    expect(compareVersionTags('v1.3.0', 'v1.2.999')).toBe(1)
    expect(compareVersionTags('abc1234', 'v1.2.353')).toBeNull()
  })
})
