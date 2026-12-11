import { createHash } from 'node:crypto'
import { sendNtfyNotification, type NtfyConfig } from '../channels/ntfy'
import { describe, expect, it, vi } from 'vitest'

/**
 * The topic of a subscription is its only access secret (WP-M14-72, ADR-0024
 * point 6), so a reader of the logs must not be able to copy a subscription out
 * of a log line and publish to a device. The adapter answers with the SHA-256
 * hex of the topic in every `info` and `warn` line; the request body still
 * carries the topic itself.
 */

const topic = 'stoerdesk-7f3a9c1e6b8d2f4a5c7e8a9b0c1d2e3f'

describe('the ntfy adapter keeps the topic out of its log lines', () => {
  it('logs the hash of the topic, never the topic', async () => {
    const lines: string[] = []

    const collect = {
      info: (msg: string, obj?: Record<string, unknown>) => {
        lines.push(`${msg} ${JSON.stringify(obj ?? {})}`)
      },
      warn: (msg: string, obj?: Record<string, unknown>) => {
        lines.push(`${msg} ${JSON.stringify(obj ?? {})}`)
      },
    }

    const fetchImpl = vi.fn(() => new Response('{}', { status: 200 })) as unknown as typeof fetch

    const config: NtfyConfig = { url: 'https://ntfy.mock', topic, locale: 'de' }

    await sendNtfyNotification(config, { title: 'StörDesk', body: 'Melder im Treppenhaus piept' }, '', fetchImpl, collect)

    const text = lines.join('\n')
    const digest = createHash('sha256').update(topic, 'utf8').digest('hex')

    expect(text).not.toContain(topic)
    expect(text).toContain(digest)
    expect(text).toContain('ntfy: notification sent')
  })

  it('keeps the topic of the user out of the failure line as well', async () => {
    const lines: string[] = []

    const collect = {
      warn: (msg: string, obj?: Record<string, unknown>) => {
        lines.push(`${msg} ${JSON.stringify(obj ?? {})}`)
      },
    }

    const fetchImpl = vi.fn(() => new Response('{}', { status: 403 })) as unknown as typeof fetch

    const config: NtfyConfig = { url: 'https://ntfy.mock', topic: 'instance-topic', userTopic: topic, locale: 'de' }

    try {
      await sendNtfyNotification(config, { title: 'StörDesk', body: 'Melder im Treppenhaus piept' }, '', fetchImpl, collect)
    } catch {
      // The send fails with `http_403` — the log line of the failure is the point
      // of the test.
    }

    const text = lines.join('\n')
    const digest = createHash('sha256').update(topic, 'utf8').digest('hex')

    expect(text).not.toContain(topic)
    expect(text).toContain(digest)
  })
})
