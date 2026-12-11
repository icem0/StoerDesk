import { afterEach, describe, expect, it, vi } from 'vitest'

import type { Database } from '../../db/client'
import { createLogCapture, LOG_BUFFER_MAX, LOG_FLUSH_ENTRIES, LOG_FLUSH_MS } from '../capture'

type Db = Database['database']

/** A database whose `insert(...).values(rows)` records each batch. */
function recordingDatabase(fail = false) {
  const batches: unknown[][] = []
  const database = {
    insert: () => ({
      values: async (rows: unknown[]) => {
        if (fail) throw new Error('database gone')
        batches.push(rows)
      },
    }),
  } as unknown as Db

  return { database, batches }
}

const silent = { write: () => true }

/** Writes `count` job lines at `info` into the stream of the capture. */
function writeLines(stream: NodeJS.WritableStream, count: number) {
  for (let index = 0; index < count; index += 1) {
    stream.write(JSON.stringify({ level: 30, time: Date.now(), msg: `job line ${index}`, queue: 'q' }) + '\n')
  }
}

describe('the buffer of the log capture (WP-M60-08)', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('writes a full batch with one insert', async () => {
    const { database, batches } = recordingDatabase()
    const capture = createLogCapture(database, 'info', 'info', silent, silent)

    writeLines(capture.stream, LOG_FLUSH_ENTRIES * 2 + 5)
    await capture.flush()

    expect(batches.map((batch) => batch.length)).toEqual([LOG_FLUSH_ENTRIES, LOG_FLUSH_ENTRIES, 5])
  })

  it('writes a batch that is not full after the flush time', async () => {
    vi.useFakeTimers()
    const { database, batches } = recordingDatabase()
    const capture = createLogCapture(database, 'info', 'info', silent, silent)

    writeLines(capture.stream, 3)
    await vi.advanceTimersByTimeAsync(LOG_FLUSH_MS - 10)
    expect(batches).toHaveLength(0)

    await vi.advanceTimersByTimeAsync(20)
    await capture.flush()
    expect(batches.map((batch) => batch.length)).toEqual([3])
  })

  it('counts and reports a failed write instead of swallowing it', async () => {
    const { database } = recordingDatabase(true)
    const errors: string[] = []
    const capture = createLogCapture(database, 'info', 'info', silent, {
      write: (chunk: string) => errors.push(chunk),
    })

    writeLines(capture.stream, 3)
    await capture.flush()
    writeLines(capture.stream, 2)
    await capture.flush()

    expect(capture.stats()).toEqual({ dropped: 0, failed: 5 })
    // Reported once, not once per failure.
    expect(errors).toHaveLength(1)
    expect(errors[0]).toContain('3 entries not written')
  })

  it('drops and counts the oldest entries while the database hangs', async () => {
    let release: () => void = () => undefined
    const batches: unknown[][] = []
    const database = {
      insert: () => ({
        values: (rows: unknown[]) =>
          new Promise<void>((resolve) => {
            batches.push(rows)
            release = resolve
          }),
      }),
    } as unknown as Db
    const capture = createLogCapture(database, 'info', 'info', silent, silent)

    // The first full batch hangs; everything behind it waits in the bounded buffer.
    writeLines(capture.stream, LOG_FLUSH_ENTRIES)
    writeLines(capture.stream, LOG_BUFFER_MAX + 7)

    expect(batches).toHaveLength(1)
    expect(capture.stats().dropped).toBe(7)

    // Once the database answers, the buffer is written in full batches.
    const done = capture.flush()
    for (let round = 0; round < 40 && batches.length < 1 + LOG_BUFFER_MAX / LOG_FLUSH_ENTRIES; round += 1) {
      release()
      await new Promise((resolve) => setTimeout(resolve, 0))
    }
    release()
    await done

    const written = batches.slice(1).reduce((sum, batch) => sum + batch.length, 0)
    expect(written).toBe(LOG_BUFFER_MAX)
  })

  it('writes what is buffered on close and nothing after', async () => {
    const { database, batches } = recordingDatabase()
    const capture = createLogCapture(database, 'info', 'info', silent, silent)

    writeLines(capture.stream, 4)
    await capture.close()
    writeLines(capture.stream, 2)
    await capture.flush()

    expect(batches.map((batch) => batch.length)).toEqual([4])
  })

  it('lets the logger produce only the lines the console or the table reads', () => {
    const { database } = recordingDatabase()
    const capture = createLogCapture(database, 'warn', 'info', silent, silent)

    expect(capture.pinoLevel()).toBe('info')

    capture.setLevel('error')
    expect(capture.pinoLevel()).toBe('error')

    capture.setLevel('debug')
    expect(capture.pinoLevel()).toBe('debug')
  })
})
