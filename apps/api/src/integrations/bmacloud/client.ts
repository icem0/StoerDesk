/**
 * Read-only client of the BMAcloud API v2 (`specs/17-bmacloud-sync.md` §17.2,
 * ADR-0003).
 *
 * Every read is a `GET`. The one write is `updateAnlageContacts` (ADR-0076,
 * WP-M51-04): it reads the full Anlage, replaces only the contact fields and
 * sends it back with `PUT /anlagen/{id}` — the other write endpoints
 * (`POST /anlagen`, `PUT /anlagen/{id}/melder`) stay unreachable. The bearer
 * key never appears in an error message, an error param or a log line.
 */

/**
 * One row of `GET /anlagentypen` — the reference list that turns anlage `typ` into a
 * human-readable type name (§17.2); the shared `bmaAnlagentypSchema` validates it.
 */
export interface BmaAnlagentyp {
  typid: number
  descr: string
  herstellername?: string | null
}

export interface BmaCloudConfig {
  /** Base URL of the API, e.g. https://bmacloud.de/api/v2/ */
  baseUrl: string
  /** Bearer key of the tenant; empty disables the client. */
  apiKey: string
}

/**
 * One Anlage as far as StörDesk reads it (§17.3). The wire format of `aid` is an
 * integer (`Anlagen-ID` in the OpenAPI spec); `bmaAnlageSchema` normalises it.
 */
export interface BmaAnlage {
  aid: string | number
  nr: string
  firma: string
  anlagenort?: string | null
  str?: string | null
  plz?: string | null
  ort?: string | null
  status?: string | null
  /** `Anlage-Typ` id; resolved through `anlagentypen()` (WP-M2-65). */
  typ?: number | null
  ansprechpVN?: string | null
  ansprechpNN?: string | null
  mail?: string | null
  tel?: string | null
  ansprechpAGVN?: string | null
  ansprechpAGNN?: string | null
  mailAG?: string | null
  telAG?: string | null
}

/** The contact fields of an Anlage that StörDesk may write (ADR-0076). */
export const BMA_CONTACT_FIELDS = [
  'ansprechpVN',
  'ansprechpNN',
  'mail',
  'tel',
  'ansprechpAGVN',
  'ansprechpAGNN',
  'mailAG',
  'telAG',
] as const

export type BmaContactPatch = Partial<Record<(typeof BMA_CONTACT_FIELDS)[number], string>>

/** Fields of the answer the `PUT` must not echo back (read-only in the spec). */
const READ_ONLY_FIELDS = [
  'aid',
  'status',
  'notizen_vor_beginn_wartung',
  'notizen_bei_abschluss_wartung',
  'notizen_vor_beginn_vollprufung',
  'notizen_bei_abschluss_vollprufung',
]

export type BmaCloudErrorCode = 'bma_not_configured' | 'bma_request_failed' | 'bma_bad_response'

export class BmaCloudError extends Error {
  readonly code: BmaCloudErrorCode

  constructor(code: BmaCloudErrorCode, message: string) {
    super(message)
    this.name = 'BmaCloudError'
    this.code = code
  }
}

export interface BmaCloudClient {
  /** Complete object set of the tenant — one `GET /anlagen` call per run. */
  listAnlagen(): Promise<BmaAnlage[]>
  /** A single Anlage, or `null` for an unknown `aid`. */
  anlage(aid: string): Promise<BmaAnlage | null>
  /** Reference list of the Anlage types of the tenant — one `GET /anlagentypen` call. */
  anlagentypen(): Promise<BmaAnlagentyp[]>
  /**
   * Writes the contact fields of one Anlage (ADR-0076): `GET` of the full
   * Anlage, the patch merged into it, `PUT /anlagen/{id}`. Only the keys of
   * `BMA_CONTACT_FIELDS` are taken from the patch.
   */
  updateAnlageContacts(aid: string, patch: BmaContactPatch): Promise<void>
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** The deadline of one BMAcloud request (WP-M60-01). */
export const BMA_TIMEOUT_MS = 30_000

export function createBmaCloudClient(
  config: BmaCloudConfig,
  fetchImpl: typeof fetch = fetch,
): BmaCloudClient {
  const baseUrl = config.baseUrl.replace(/\/+$/, '')
  const apiKey = config.apiKey.trim()

  async function get(path: string): Promise<Response> {
    return request(path, 'GET')
  }

  async function request(path: string, method: 'GET' | 'PUT', body?: unknown): Promise<Response> {
    if (apiKey === '') {
      throw new BmaCloudError('bma_not_configured', 'BMA_API_KEY is not set')
    }

    try {
      return await fetchImpl(`${baseUrl}${path}`, {
        method,
        // The sync lists every system of the tenant, so it gets more time than
        // a notification; a server that never answers still ends (WP-M60-01).
        signal: AbortSignal.timeout(BMA_TIMEOUT_MS),
        headers: {
          accept: 'application/json',
          authorization: `Bearer ${apiKey}`,
          ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      })
    } catch {
      // The cause may carry the URL but never the key; keep the message generic.
      throw new BmaCloudError('bma_request_failed', 'BMAcloud request failed')
    }
  }

  async function json(response: Response): Promise<unknown> {
    try {
      return await response.json()
    } catch {
      throw new BmaCloudError('bma_bad_response', 'BMAcloud answered no JSON')
    }
  }

  return {
    async listAnlagen(): Promise<BmaAnlage[]> {
      const response = await get('/anlagen')

      if (!response.ok) {
        throw new BmaCloudError('bma_request_failed', `BMAcloud answered ${response.status}`)
      }

      const body = await json(response)

      if (!Array.isArray(body)) {
        throw new BmaCloudError('bma_bad_response', 'BMAcloud /anlagen is not an array')
      }

      return body as BmaAnlage[]
    },

    async anlage(aid: string): Promise<BmaAnlage | null> {
      const response = await get(`/anlagen/${encodeURIComponent(aid)}`)

      if (response.status === 404) {
        return null
      }

      if (!response.ok) {
        throw new BmaCloudError('bma_request_failed', `BMAcloud answered ${response.status}`)
      }

      const body = await json(response)

      if (!isRecord(body)) {
        throw new BmaCloudError('bma_bad_response', 'BMAcloud /anlagen/{aid} is not an object')
      }

      return body as unknown as BmaAnlage
    },

    async anlagentypen(): Promise<BmaAnlagentyp[]> {
      const response = await get('/anlagentypen')

      if (!response.ok) {
        throw new BmaCloudError('bma_request_failed', `BMAcloud answered ${response.status}`)
      }

      const body = await json(response)

      if (!Array.isArray(body)) {
        throw new BmaCloudError('bma_bad_response', 'BMAcloud /anlagentypen is not an array')
      }

      return body as BmaAnlagentyp[]
    },

    async updateAnlageContacts(aid: string, patch: BmaContactPatch): Promise<void> {
      const path = `/anlagen/${encodeURIComponent(aid)}`
      const current = await get(path)

      if (!current.ok) {
        throw new BmaCloudError('bma_request_failed', `BMAcloud answered ${current.status}`)
      }

      const body = await json(current)

      if (!isRecord(body)) {
        throw new BmaCloudError('bma_bad_response', 'BMAcloud /anlagen/{aid} is not an object')
      }

      const next: Record<string, unknown> = { ...body }

      for (const field of READ_ONLY_FIELDS) {
        delete next[field]
      }

      for (const field of BMA_CONTACT_FIELDS) {
        const value = patch[field]

        if (value !== undefined) {
          next[field] = value
        }
      }

      const written = await request(path, 'PUT', next)

      if (!written.ok) {
        throw new BmaCloudError('bma_request_failed', `BMAcloud answered ${written.status}`)
      }
    },
  }
}
