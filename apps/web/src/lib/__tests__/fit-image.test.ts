import { afterEach, describe, expect, it, vi } from 'vitest'

import { fitImage, FitImageError } from '../fit-image'

/**
 * `fitImage` shrinks a picked logo or app icon in the browser instead of
 * refusing it. jsdom has no image decoder and no canvas, so the stubs below
 * are the browser: an `Image` that "decodes" to a given size (or fails) and a
 * canvas whose encoded size grows with its pixels.
 */
function stubBrowser(size: { width: number; height: number } | null, bytesPerPixel = 1) {
  const drawn: Array<{ width: number; height: number; type: string }> = []

  class FakeImage {
    onload: (() => void) | null = null
    onerror: (() => void) | null = null
    naturalWidth = size?.width ?? 0
    naturalHeight = size?.height ?? 0
    width = this.naturalWidth
    height = this.naturalHeight
    set src(_value: string) {
      queueMicrotask(() => (size === null ? this.onerror?.() : this.onload?.()))
    }
  }

  vi.stubGlobal('Image', FakeImage)
  URL.createObjectURL = () => 'blob:x'
  URL.revokeObjectURL = () => undefined

  const realCreate = document.createElement.bind(document)
  vi.spyOn(document, 'createElement').mockImplementation(((tag: string) => {
    if (tag !== 'canvas') {
      return realCreate(tag)
    }
    const canvas = {
      width: 0,
      height: 0,
      getContext: () => ({ drawImage: () => undefined, imageSmoothingEnabled: false, imageSmoothingQuality: 'low' }),
      toBlob: (done: (blob: Blob) => void, type: string) => {
        drawn.push({ width: canvas.width, height: canvas.height, type })
        done(new Blob([new Uint8Array(Math.ceil(canvas.width * canvas.height * bytesPerPixel))], { type }))
      },
    }
    return canvas as unknown as HTMLCanvasElement
  }) as typeof document.createElement)

  return drawn
}

const logo = { types: ['image/png', 'image/jpeg'], maxBytes: 1024 * 1024, maxSide: 1024, allowJpeg: true }

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('fitImage', () => {
  it('keeps a PNG below the cap as it is, without decoding it', async () => {
    const drawn = stubBrowser({ width: 10, height: 10 })
    const file = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], 'logo.png', { type: 'image/png' })

    const value = await fitImage(file, logo)

    expect(value.startsWith('data:image/png;base64,')).toBe(true)
    expect(drawn).toHaveLength(0)
  })

  it('shrinks a large JPEG to the longest side and keeps it a JPEG', async () => {
    const drawn = stubBrowser({ width: 4000, height: 2000 }, 0.2)
    const file = new File([new Uint8Array(3 * 1024 * 1024)], 'logo.jpg', { type: 'image/jpeg' })

    const value = await fitImage(file, logo)

    expect(value.startsWith('data:image/jpeg;base64,')).toBe(true)
    expect(drawn).toEqual([{ width: 1024, height: 512, type: 'image/jpeg' }])
  })

  it('turns another format into a PNG and steps down until it fits the cap', async () => {
    const drawn = stubBrowser({ width: 2048, height: 2048 }, 4)
    const file = new File([new Uint8Array(10)], 'logo.webp', { type: 'image/webp' })

    const value = await fitImage(file, logo)

    expect(value.startsWith('data:image/png;base64,')).toBe(true)
    expect(drawn[0]).toEqual({ width: 1024, height: 1024, type: 'image/png' })
    const last = drawn.at(-1)!
    expect(last.width * last.height * 4).toBeLessThanOrEqual(1024 * 1024)
  })

  it('refuses a file that is no readable picture', async () => {
    stubBrowser(null)
    const file = new File([new Uint8Array(2 * 1024 * 1024)], 'logo.png', { type: 'image/png' })

    await expect(fitImage(file, logo)).rejects.toBeInstanceOf(FitImageError)
  })

  it('refuses a file that is no picture at all', async () => {
    stubBrowser({ width: 10, height: 10 })
    const file = new File(['%PDF'], 'logo.pdf', { type: 'application/pdf' })

    await expect(fitImage(file, logo)).rejects.toBeInstanceOf(FitImageError)
  })
})
