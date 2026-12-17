/**
 * Fits a picked picture into the limits of an upload (logo and app icon under
 * „Darstellung“). A file that already has an accepted type and stays below the
 * byte cap is read as it is. Every other picture (too large, too many pixels
 * or another format such as WebP, GIF, BMP or SVG) is decoded by the browser,
 * scaled down to at most `maxSide` pixels on its longer side and encoded again,
 * stepping the size down further until the result fits the byte cap. So the
 * administrator never has to shrink a logo by hand.
 */

export type FitImageOptions = {
  /** MIME types the server stores unchanged, e.g. `['image/png', 'image/jpeg']`. */
  types: string[]
  /** The byte cap of the stored picture. */
  maxBytes: number
  /** The longest side, in pixels, of a picture that has to be re-encoded. */
  maxSide: number
  /** `true` keeps a JPEG source as JPEG (smaller); otherwise always PNG. */
  allowJpeg: boolean
}

/** The smallest side a shrunk picture may get before giving up. */
const MIN_SIDE = 32

/** Each further step shrinks both sides to this share. */
const STEP = 0.8

export class FitImageError extends Error {}

export async function fitImage(file: File, options: FitImageOptions): Promise<string> {
  if (options.types.includes(file.type) && file.size <= options.maxBytes) {
    return readAsDataUrl(file)
  }

  if (!file.type.startsWith('image/') && file.type !== '') {
    throw new FitImageError('not_an_image')
  }

  const image = await decode(file)
  const width = image.naturalWidth || image.width
  const height = image.naturalHeight || image.height
  if (width === 0 || height === 0) {
    throw new FitImageError('not_an_image')
  }

  const output =
    options.allowJpeg && file.type === 'image/jpeg' && options.types.includes('image/jpeg')
      ? 'image/jpeg'
      : 'image/png'

  let scale = Math.min(1, options.maxSide / Math.max(width, height))
  for (;;) {
    const w = Math.max(1, Math.round(width * scale))
    const h = Math.max(1, Math.round(height * scale))
    const blob = await render(image, w, h, output)
    if (blob.size <= options.maxBytes) {
      return readAsDataUrl(blob)
    }
    if (Math.max(w, h) * STEP < MIN_SIDE) {
      throw new FitImageError('too_large')
    }
    scale *= STEP
  }
}

function decode(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(url)
      resolve(image)
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new FitImageError('not_an_image'))
    }
    image.src = url
  })
}

function render(image: HTMLImageElement, width: number, height: number, type: string): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (context === null) {
    return Promise.reject(new FitImageError('no_canvas'))
  }
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, 0, 0, width, height)

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob === null ? reject(new FitImageError('encode_failed')) : resolve(blob)),
      type,
      0.9,
    )
  })
}

export function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}
