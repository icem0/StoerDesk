import { useState, type ChangeEvent } from 'react'
import { useTranslation } from 'react-i18next'

import { HelpPopover } from '../../components/help-popover'
import { helpTriggerClass } from '../../components/help-trigger'
import { apiBaseUrl } from '../../lib/api'
import {
  compressImage,
  dataUrlByteSize,
  type CompressedPhoto,
  type CompressOptions,
} from './image-compress'

/**
 * The files of a comment (WP-M73-01).
 *
 * A colleague adds photos and documents to a normal or an internal comment.
 * On a phone the camera opens with one tap („Foto aufnehmen“); the second
 * button opens the gallery or the files of the device. Photos are shrunk on
 * the device like the report photos (`image-compress.ts`), every other file
 * travels as it is. The server checks the type and the size again — the
 * checks here only spare a needless upload.
 */

/** At most five files per comment — the server holds the same limit. */
export const MAX_COMMENT_ATTACHMENTS = 5

/** The default of `UPLOAD_MAX_BYTES`: 10 MB per file. */
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024

/** What the picker offers: photos, PDF, Office and text files. */
export const ATTACHMENT_ACCEPT = [
  'image/*',
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.pptx',
  '.odt',
  '.ods',
  '.txt',
  '.csv',
].join(',')

export type PendingAttachment = { name: string; dataUrl: string; sizeBytes: number }

type Compressor = (file: Blob, options?: CompressOptions) => Promise<CompressedPhoto>

function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()

    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error ?? new Error('read_failed'))
    reader.readAsDataURL(file)
  })
}

/** A photo the browser can shrink; an animated GIF stays as it is. */
function isShrinkablePhoto(file: File): boolean {
  return file.type.startsWith('image/') && file.type !== 'image/gif'
}

/** The name of a shrunk photo ends in `.jpg`, because the canvas writes a JPEG. */
function jpegName(name: string): string {
  const dot = name.lastIndexOf('.')

  return `${dot <= 0 ? name || 'foto' : name.slice(0, dot)}.jpg`
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} kB`

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export type CommentAttachmentPickerProps = {
  files: PendingAttachment[]
  onChange: (files: PendingAttachment[]) => void
  disabled?: boolean
  /** Injectable for tests: jsdom has no canvas, so the compressor is swapped out. */
  compress?: Compressor
}

export function CommentAttachmentPicker({
  files,
  onChange,
  disabled = false,
  compress = compressImage,
}: CommentAttachmentPickerProps) {
  const { t } = useTranslation('ticket')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function addFiles(selected: File[]) {
    if (selected.length === 0) return

    if (files.length + selected.length > MAX_COMMENT_ATTACHMENTS) {
      setError(t('detail.attachments.errors.limit', { max: MAX_COMMENT_ATTACHMENTS }))
      return
    }

    setBusy(true)

    try {
      const added: PendingAttachment[] = []

      for (const file of selected) {
        let entry: PendingAttachment

        if (isShrinkablePhoto(file)) {
          try {
            const photo = await compress(file)
            entry = { name: jpegName(file.name), dataUrl: photo.dataUrl, sizeBytes: photo.sizeBytes }
          } catch {
            setError(t('detail.attachments.errors.photo', { name: file.name }))
            return
          }
        } else {
          if (file.size > MAX_ATTACHMENT_BYTES) {
            setError(
              t('detail.attachments.errors.tooLarge', {
                name: file.name,
                max: formatFileSize(MAX_ATTACHMENT_BYTES),
              }),
            )
            return
          }

          const dataUrl = await readAsDataUrl(file)
          entry = { name: file.name, dataUrl, sizeBytes: dataUrlByteSize(dataUrl) }
        }

        added.push(entry)
      }

      setError(null)
      onChange([...files, ...added])
    } catch {
      setError(t('detail.attachments.errors.read'))
    } finally {
      setBusy(false)
    }
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files === null ? [] : [...event.target.files]

    // Reset before the async work, so selecting the same file again fires again.
    event.target.value = ''
    void addFiles(selected)
  }

  const full = files.length >= MAX_COMMENT_ATTACHMENTS
  const buttonClass =
    'tile-inner-radius inline-flex min-h-11 cursor-pointer items-center gap-2 border border-slate-600 bg-slate-800 px-3 py-2 text-sm text-slate-200 transition-colors hover:border-slate-500 hover:bg-slate-700 focus-within:ring-2 focus-within:ring-accent-400'
  const off = disabled || busy || full

  return (
    <div className="flex flex-col gap-2" data-testid="comment-attachments">
      <div className="flex flex-wrap items-center gap-2">
        <span className="sr-only">{t('detail.attachments.label')}</span>
        <label className={`${buttonClass} ${off ? 'pointer-events-none opacity-50' : ''}`}>
          <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 9a2 2 0 0 1 2-2h1.5l1.5-2h8l1.5 2H19a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9Z" />
            <circle cx="12" cy="13" r="3.5" strokeWidth="2" />
          </svg>
          {t('detail.attachments.camera')}
          <input
            accept="image/*"
            capture="environment"
            className="sr-only"
            data-testid="comment-camera-input"
            disabled={off}
            type="file"
            onChange={handleChange}
          />
        </label>
        <label className={`${buttonClass} ${off ? 'pointer-events-none opacity-50' : ''}`}>
          <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="m21 11-8.5 8.5a5 5 0 0 1-7-7L14 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L15 7" />
          </svg>
          {t('detail.attachments.pick')}
          <input
            accept={ATTACHMENT_ACCEPT}
            className="sr-only"
            data-testid="comment-file-input"
            disabled={off}
            multiple
            type="file"
            onChange={handleChange}
          />
        </label>
        <HelpPopover
          className={helpTriggerClass}
          topic={t('detail.attachments.label')}
          text={t('detail.attachments.hint', {
            max: MAX_COMMENT_ATTACHMENTS,
            size: formatFileSize(MAX_ATTACHMENT_BYTES),
          })}
        />
        {busy ? <span className="text-xs text-slate-400">{t('detail.attachments.busy')}</span> : null}
      </div>

      {files.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {files.map((file, index) => (
            <li
              className="flex items-center gap-3 rounded-lg border border-slate-700 bg-slate-800/60 p-2"
              data-testid="comment-attachment-pending"
              key={`${index}-${file.name}`}
            >
              {file.dataUrl.startsWith('data:image/') ? (
                <img alt="" className="h-12 w-12 shrink-0 rounded object-cover" src={file.dataUrl} />
              ) : (
                <FileIcon />
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm text-slate-200">{file.name}</span>
                <span className="block text-xs text-slate-400">{formatFileSize(file.sizeBytes)}</span>
              </span>
              <button
                aria-label={t('detail.attachments.remove', { name: file.name })}
                className="min-h-11 min-w-11 rounded-lg border border-slate-700 px-3 text-sm text-slate-200 hover:bg-slate-700"
                disabled={disabled}
                type="button"
                onClick={() => onChange(files.filter((_, other) => other !== index))}
              >
                <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18 18 6M6 6l12 12" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {error !== null ? (
        <p className="text-sm text-amber-300" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}

function FileIcon() {
  return (
    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded bg-slate-700 text-slate-300">
      <svg aria-hidden="true" className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Zm0 0v5h5" />
      </svg>
    </span>
  )
}

export type StoredAttachment = {
  id: string
  eventId: string
  fileName: string
  mimeType: string
  sizeBytes: number
}

export function attachmentUrl(ticketNo: string, attachmentId: string): string {
  return `${apiBaseUrl}/v1/tickets/${ticketNo}/attachments/${attachmentId}`
}

/**
 * The files of one comment in the history: photos as a preview that opens
 * large, every other file as a download link with its name and size.
 */
export function CommentAttachmentList({
  ticketNo,
  attachments,
  onOpenPhoto,
}: {
  ticketNo: string
  attachments: StoredAttachment[]
  onOpenPhoto: (photo: { id: string; url: string; alt: string }) => void
}) {
  const { t } = useTranslation('ticket')

  if (attachments.length === 0) return null

  const photos = attachments.filter((file) => file.mimeType.startsWith('image/'))
  const others = attachments.filter((file) => !file.mimeType.startsWith('image/'))

  return (
    <div className="mt-2 flex flex-col gap-2" data-testid="history-attachments">
      {photos.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {photos.map((photo) => {
            const url = attachmentUrl(ticketNo, photo.id)

            return (
              <button
                key={photo.id}
                className="h-24 w-24 overflow-hidden rounded-lg border border-slate-700 bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 sm:h-28 sm:w-28"
                data-testid="history-attachment-photo"
                type="button"
                aria-label={t('detail.attachments.open', { name: photo.fileName })}
                onClick={() => onOpenPhoto({ id: photo.id, url, alt: photo.fileName })}
              >
                <img alt={photo.fileName} className="h-full w-full object-cover" loading="lazy" src={url} />
              </button>
            )
          })}
        </div>
      ) : null}
      {others.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {others.map((file) => (
            <li key={file.id}>
              <a
                className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-lg border border-slate-700 bg-slate-800/60 px-3 py-1.5 text-sm text-accent-300 hover:bg-slate-700"
                data-testid="history-attachment-file"
                download={file.fileName}
                href={attachmentUrl(ticketNo, file.id)}
              >
                <svg aria-hidden="true" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-1m-4-4-4 4m0 0-4-4m4 4V4" />
                </svg>
                <span className="truncate">{file.fileName}</span>
                <span className="shrink-0 text-xs text-slate-400">{formatFileSize(file.sizeBytes)}</span>
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
