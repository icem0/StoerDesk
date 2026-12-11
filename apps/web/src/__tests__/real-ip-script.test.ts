import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

/**
 * The entrypoint script of the web image that writes the realip directives of
 * nginx (WP-M60-02). It runs with the environment of the container; the test
 * runs it with `sh` and reads the file it writes.
 */
function script(): string {
  const packageRoot = existsSync(join(process.cwd(), 'apps/web'))
    ? join(process.cwd(), 'apps/web')
    : process.cwd()

  return join(packageRoot, 'docker', '15-real-ip.sh')
}

const directories: string[] = []

function run(env: Record<string, string>) {
  const directory = mkdtempSync(join(tmpdir(), 'real-ip-'))
  directories.push(directory)
  const out = join(directory, 'real-ip.conf')
  const result = spawnSync('sh', [script()], {
    env: { PATH: process.env.PATH ?? '', REAL_IP_CONF: out, ...env },
    encoding: 'utf8',
  })

  return {
    status: result.status,
    stderr: result.stderr,
    conf: existsSync(out) ? readFileSync(out, 'utf8') : undefined,
  }
}

describe('15-real-ip.sh (WP-M60-02)', () => {
  afterEach(() => {
    for (const directory of directories.splice(0)) rmSync(directory, { recursive: true, force: true })
  })

  it('writes an empty file without trusted proxies — the behaviour of before', () => {
    const result = run({})

    expect(result.status).toBe(0)
    expect(result.conf).toBe('')
  })

  it('trusts each listed network and reads the visitor from X-Forwarded-For', () => {
    const result = run({ WEB_TRUSTED_PROXIES: '172.16.0.0/12, 10.0.0.0/8' })

    expect(result.status).toBe(0)
    expect(result.conf).toBe(
      'set_real_ip_from 172.16.0.0/12;\nset_real_ip_from 10.0.0.0/8;\nreal_ip_header X-Forwarded-For;\nreal_ip_recursive on;\n',
    )
  })

  it('takes the header of a Cloudflare Tunnel', () => {
    const result = run({ WEB_TRUSTED_PROXIES: '172.18.0.5', WEB_REAL_IP_HEADER: 'CF-Connecting-IP' })

    expect(result.conf).toContain('real_ip_header CF-Connecting-IP;')
  })

  it('refuses a value that is no network, so nothing foreign enters the nginx config', () => {
    const result = run({ WEB_TRUSTED_PROXIES: '10.0.0.0/8; include /etc/passwd' })

    expect(result.status).not.toBe(0)
    expect(result.stderr).toContain('no address or network')
  })

  it('refuses a header name with foreign characters', () => {
    const result = run({ WEB_TRUSTED_PROXIES: '10.0.0.0/8', WEB_REAL_IP_HEADER: 'X-Real-IP; deny all' })

    expect(result.status).not.toBe(0)
  })

  it('warns when every address is trusted', () => {
    const result = run({ WEB_TRUSTED_PROXIES: '0.0.0.0/0' })

    expect(result.status).toBe(0)
    expect(result.stderr).toContain('trusts every address')
  })

  it('sits in the entrypoint directory of the web image', () => {
    const dockerfile = readFileSync(join(script(), '..', '..', '..', '..', 'Dockerfile'), 'utf8')

    expect(dockerfile).toContain('COPY apps/web/docker/15-real-ip.sh /docker-entrypoint.d/15-real-ip.sh')
  })
})
