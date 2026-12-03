/**
 * Writes the text to the clipboard. `navigator.clipboard` exists only in a
 * secure context (HTTPS or localhost); an installation served over plain HTTP
 * falls back to the selection of a hidden field.
 */
export async function copyText(text: string): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText !== undefined) {
    try {
      await navigator.clipboard.writeText(text)

      return
    } catch {
      // Denied or unavailable: try the selection below.
    }
  }

  const field = document.createElement('textarea')
  field.value = text
  field.setAttribute('readonly', '')
  field.style.position = 'fixed'
  field.style.opacity = '0'
  document.body.appendChild(field)
  field.select()

  try {
    if (!document.execCommand('copy')) throw new Error('copy refused')
  } finally {
    document.body.removeChild(field)
  }
}
