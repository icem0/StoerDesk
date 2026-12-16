import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join, resolve, sep } from 'node:path'
import { and, eq } from 'drizzle-orm'
import fp from 'fastify-plugin'

import { PERMISSIONS, ticketNoSchema } from '@stoerdesk/shared'
import { requirePermission } from '../auth/requirePermission'
import type { Database } from '../db/client'
import { ticketAttachments, tickets } from '../db/schema'

/**
 * The files of a comment (WP-M73-01).
 *
 * A colleague adds photos and documents to a normal or an internal comment.
 * They travel like the report photos (§7.4): base64 data URLs in the JSON body
 * of the comment. The claim of the client is never trusted — every file is
 * decoded, capped against `UPLOAD_MAX_BYTES` and typed by its bytes before a
 * single byte is written. Files live under
 * `<UPLOAD_DIR>/tickets/<ticketId>/attachments/<id>.<ext>`; the name of the
 * file on the device is kept for display and download only.
 *
 * Who sees a file follows the comment that carried it: the file of an
 * internal comment never leaves the house (ADR-0034), the customer portal
 * never lists it.
 */

type Db = Database['database']

/** At most five files per comment. */
export const MAX_COMMENT_ATTACHMENTS = 5

/** The longest kept file name. */
const MAX_FILE_NAME_LENGTH = 120

/** `data:<anything>;base64,<payload>` — the claimed type is ignored, the bytes decide. */
const DATA_URL_PATTERN = /^data:[^;,]*;base64,([A-Za-z0-9+/]+={0,2})$/

type AttachmentType = { mime: string; ext: string }

const startsWith = (buffer: Buffer, magic: readonly number[], offset = 0) =>
  buffer.byteLength >= offset + magic.length &&
  magic.every((byte, index) => buffer[offset + index] === byte)

const ZIP_TYPES: Record<string, AttachmentType> = {
  docx: {
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ext: 'docx',
  },
  xlsx: { mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', ext: 'xlsx' },
  pptx: {
    mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    ext: 'pptx',
  },
  odt: { mime: 'application/vnd.oasis.opendocument.text', ext: 'odt' },
  ods: { mime: 'application/vnd.oasis.opendocument.spreadsheet', ext: 'ods' },
}

const OLE_TYPES: Record<string, AttachmentType> = {
  doc: { mime: 'application/msword', ext: 'doc' },
  xls: { mime: 'application/vnd.ms-excel', ext: 'xls' },
}

function extensionOf(fileName: string): string {
  const dot = fileName.lastIndexOf('.')

  return dot === -1 ? '' : fileName.slice(dot + 1).toLowerCase()
}

/** Plain text: valid UTF-8 without NUL bytes. */
function isPlainText(buffer: Buffer): boolean {
  if (buffer.includes(0)) {
    return false
  }

  try {
    new TextDecoder('utf-8', { fatal: true }).decode(buffer)

    return true
  } catch {
    return false
  }
}

/**
 * The type of a file by its bytes. The Office containers (a ZIP or an OLE
 * file) need the extension to tell a Word file from an Excel file; a ZIP with
 * any other extension is refused. `null` means "not an accepted type".
 */
export function detectAttachmentType(buffer: Buffer, fileName: string): AttachmentType | null {
  const ext = extensionOf(fileName)

  if (startsWith(buffer, [0xff, 0xd8, 0xff])) return { mime: 'image/jpeg', ext: 'jpg' }
  if (startsWith(buffer, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { mime: 'image/png', ext: 'png' }
  }
  if (startsWith(buffer, [0x47, 0x49, 0x46, 0x38])) return { mime: 'image/gif', ext: 'gif' }
  if (startsWith(buffer, [0x52, 0x49, 0x46, 0x46]) && startsWith(buffer, [0x57, 0x45, 0x42, 0x50], 8)) {
    return { mime: 'image/webp', ext: 'webp' }
  }
  if (startsWith(buffer, [0x25, 0x50, 0x44, 0x46, 0x2d])) return { mime: 'application/pdf', ext: 'pdf' }
  if (startsWith(buffer, [0x50, 0x4b, 0x03, 0x04])) return ZIP_TYPES[ext] ?? null
  if (startsWith(buffer, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) {
    return OLE_TYPES[ext] ?? null
  }
  if ((ext === 'txt' || ext === 'csv') && buffer.byteLength > 0 && isPlainText(buffer)) {
    return ext === 'csv' ? { mime: 'text/csv', ext: 'csv' } : { mime: 'text/plain', ext: 'txt' }
  }

  return null
}

/** The name of the file without a path, control characters or a leading dot, at most 120 characters. */
export function cleanFileName(name: string, fallbackExt: string): string {
  const base = name.split(/[\\/]/).pop() ?? ''
  // eslint-disable-next-line no-control-regex
  const cleaned = base.replace(/[\u0000-\u001f\u007f"]/g, '').replace(/^\.+/, '').trim()

  if (cleaned === '') {
    return `datei.${fallbackExt}`
  }

  if (cleaned.length <= MAX_FILE_NAME_LENGTH) {
    return cleaned
  }

  const ext = extensionOf(cleaned)
  const keep = MAX_FILE_NAME_LENGTH - (ext === '' ? 0 : ext.length + 1)

  return ext === '' ? cleaned.slice(0, keep) : `${cleaned.slice(0, keep)}.${ext}`
}

/** Same `{ code, params }` envelope as the comment routes — never translated text. */
export class AttachmentError extends Error {
  readonly statusCode: number
  readonly code: string
  readonly params: Record<string, unknown>

  constructor(statusCode: number, code: string, params: Record<string, unknown> = {}) {
    super(code)
    this.name = 'AttachmentError'
    this.statusCode = statusCode
    this.code = code
    this.params = params
  }
}

export type AttachmentInput = { name: string; dataUrl: string }

export type DecodedAttachment = {
  buffer: Buffer
  fileName: string
  mime: string
  ext: string
}

/**
 * Decodes and checks the files of one comment BEFORE the write, so a wrong
 * file never leaves half a comment behind: count, data URL, size, type.
 */
export function decodeAttachments(
  inputs: readonly AttachmentInput[],
  maxBytes: number,
): DecodedAttachment[] {
  if (inputs.length > MAX_COMMENT_ATTACHMENTS) {
    throw new AttachmentError(422, 'attachment_limit_exceeded', {
      limit: MAX_COMMENT_ATTACHMENTS,
      received: inputs.length,
    })
  }

  return inputs.map((input, index) => {
    const payload = DATA_URL_PATTERN.exec(input.dataUrl)?.[1]

    if (payload === undefined) {
      throw new AttachmentError(422, 'attachment_type_unsupported', { index, name: input.name })
    }

    const buffer = Buffer.from(payload, 'base64')

    if (buffer.byteLength > maxBytes) {
      throw new AttachmentError(422, 'attachment_too_large', { index, name: input.name, maxBytes })
    }

    const type = detectAttachmentType(buffer, input.name)

    if (type === null) {
      throw new AttachmentError(422, 'attachment_type_unsupported', { index, name: input.name })
    }

    return { buffer, fileName: cleanFileName(input.name, type.ext), mime: type.mime, ext: type.ext }
  })
}

/**
 * Writes the files of one comment and their rows. Runs inside the transaction
 * of the comment event; the caller removes the written files when the
 * transaction fails (`removeAttachmentFiles`).
 */
export async function saveAttachments(
  tx: Db,
  options: { uploadDir: string; ticketId: string; eventId: string; uploaderUserId: string },
  files: readonly DecodedAttachment[],
  written: string[],
): Promise<{ id: string; fileName: string; mimeType: string; sizeBytes: number }[]> {
  const stored = []

  for (const file of files) {
    // The file name on the volume is a UUID, never the uploaded name (§15).
    const filePath = `tickets/${options.ticketId}/attachments/${randomUUID()}.${file.ext}`

    await mkdir(join(options.uploadDir, 'tickets', options.ticketId, 'attachments'), {
      recursive: true,
    })
    await writeFile(join(options.uploadDir, filePath), file.buffer)
    written.push(filePath)

    const [row] = await tx
      .insert(ticketAttachments)
      .values({
        ticketId: options.ticketId,
        eventId: options.eventId,
        filePath,
        fileName: file.fileName,
        mimeType: file.mime,
        sizeBytes: file.buffer.byteLength,
        uploaderUserId: options.uploaderUserId,
      })
      .returning({
        id: ticketAttachments.id,
        fileName: ticketAttachments.fileName,
        mimeType: ticketAttachments.mimeType,
        sizeBytes: ticketAttachments.sizeBytes,
      })

    if (row === undefined) {
      throw new AttachmentError(500, 'attachment_not_stored', { index: stored.length })
    }

    stored.push(row)
  }

  return stored
}

/** Best-effort removal of written files after a failed comment. */
export async function removeAttachmentFiles(uploadDir: string, filePaths: readonly string[]) {
  for (const filePath of filePaths) {
    try {
      await rm(join(uploadDir, filePath), { force: true })
    } catch {
      // A file that cannot be removed is an orphan, never a failed request.
    }
  }
}

/**
 * The `Content-Disposition` of a download: the plain ASCII name plus the
 * UTF-8 name of RFC 5987, so umlauts survive.
 */
export function contentDisposition(kind: 'inline' | 'attachment', fileName: string): string {
  const ascii = fileName.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_')

  return `${kind}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`
}

/**
 * Authenticated download of one comment file. Photos are answered inline, so
 * the history shows them as a preview; every other file is a download. The
 * reader needs `ticket.photo.read` like for the report photos — the customer
 * holds no such key and reads the files of his portal elsewhere.
 */
export const attachmentServeRoutes = fp<{ database: Db; uploadDir: string }>(
  async (app, { database, uploadDir }) => {
    app.get<{ Params: { ticketNo: string; attachmentId: string } }>(
      '/api/v1/tickets/:ticketNo/attachments/:attachmentId',
      { preHandler: requirePermission(database, PERMISSIONS.ticket.photoRead) },
      async (request, reply) => {
        const { ticketNo, attachmentId } = request.params

        if (!ticketNoSchema.safeParse(ticketNo).success) {
          return reply.code(400).send({ code: 'invalid_request', params: { fields: ['ticketNo'] } })
        }

        if (!/^[0-9a-f-]{36}$/i.test(attachmentId)) {
          return reply.code(404).send({ code: 'attachment_not_found', params: {} })
        }

        const [row] = await database
          .select({
            filePath: ticketAttachments.filePath,
            fileName: ticketAttachments.fileName,
            mimeType: ticketAttachments.mimeType,
          })
          .from(ticketAttachments)
          .innerJoin(tickets, eq(tickets.id, ticketAttachments.ticketId))
          .where(and(eq(ticketAttachments.id, attachmentId), eq(tickets.ticketNo, ticketNo)))
          .limit(1)

        if (row === undefined) {
          return reply.code(404).send({ code: 'attachment_not_found', params: {} })
        }

        return sendAttachment(reply, uploadDir, row)
      },
    )
  },
  { name: 'stoerdesk-ticket-attachment-serve' },
)

type Reply = {
  code: (status: number) => Reply
  header: (name: string, value: string) => Reply
  send: (body: unknown) => unknown
}

/** Streams one stored file back with its verified type; shared with the portal. */
export async function sendAttachment(
  reply: Reply,
  uploadDir: string,
  row: { filePath: string; fileName: string; mimeType: string },
) {
  const resolved = resolve(uploadDir, row.filePath)

  if (!resolved.startsWith(resolve(uploadDir) + sep)) {
    return reply.code(404).send({ code: 'attachment_not_found', params: {} })
  }

  let buffer: Buffer

  try {
    buffer = await readFile(resolved)
  } catch {
    return reply.code(404).send({ code: 'attachment_not_found', params: {} })
  }

  const inline = row.mimeType.startsWith('image/')

  return reply
    .code(200)
    .header('content-type', row.mimeType)
    .header('content-disposition', contentDisposition(inline ? 'inline' : 'attachment', row.fileName))
    .header('x-content-type-options', 'nosniff')
    .header('cache-control', 'private, no-store')
    .send(buffer)
}
