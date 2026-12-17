import { createHmac, timingSafeEqual } from 'node:crypto'

import { and, desc, eq, isNotNull } from 'drizzle-orm'
import fp from 'fastify-plugin'
import { z } from 'zod'

import { PERMISSIONS } from '@stoerdesk/shared'

import { requirePermission } from '../auth/requirePermission'
import type { Env } from '../config/env'
import type { Database } from '../db/client'
import { locations } from '../db/schema'

/**
 * The tiles of the map of the instance (`specs/20-location-sharing.md` §20.9,
 * ADR-0089):
 *
 * `GET /api/v1/maps/tiles/:z/:x/:y.png` — one tile of the map, guarded by the
 * permission `ticket.read`. The server fetches the tile from the configured
 * source, keeps it in the memory of the process for a short time and answers
 * it as its own file — the browser loads it as an `<img>` of the same origin,
 * so the CSP of the app stays `default-src 'self'` and the source never sees
 * the address of the reader.
 *
 * Two consequences the design depends on: the CSP of the app stays
 * `default-src 'self'` (the tiles are `<img>` elements of the same origin) and
 * the source never sees the address of the reader — only the server talks to
 * it.
 *
 * The proxy never forwards an arbitrary address: only the configured template
 * is filled with the three numbers of a tile, and the numbers are checked
 * before the request leaves the process.
 *
 * Without a source (`MAP_TILE_URL` empty) the route answers
 * `404 map_disabled`: the instance has no map, and the ticket view shows the
 * link into the map app of the device only.
 *
 * **The public tile route** (`GET /api/v1/public/map-tiles/:capability/:z/:x/:y.png`,
 * WP-M71-05b) serves the tiles of the public pages. The public pages have no
 * session, so they carry a **short-lived capability** of the ticket — an HMAC
 * over the ticket and the deadline of the visibility of its position, signed
 * with the secret of the instance (the pattern of the iCal token). The route
 * serves only the tiles **around the visible position**: a capability is no
 * open tile proxy for the internet.
 */

/** The zoom levels the proxy accepts (§20.9): 0 … 19. */
export const MAP_MAX_ZOOM = 19

/** How long a tile stays in the memory of the process (§20.9). */
export const MAP_TILE_TTL_MS = 10 * 60_000

/** How many tiles the memory of the process holds at the same time. */
export const MAP_TILE_CACHE_SIZE = 256

/** The largest tile the proxy accepts — a tile of a map is a few kilobytes. */
export const MAP_TILE_MAX_BYTES = 4 * 1024 * 1024

/** How long the proxy waits for the source. */
export const MAP_TILE_TIMEOUT_MS = 10_000

/** The header that carries the attribution of the source (§20.9). */
export const MAP_ATTRIBUTION_HEADER = 'x-tile-attribution'

/** The path of the public tile route (§20.9). */
export const PUBLIC_MAP_TILE_PATH = '/api/v1/public/map-tiles/'

/**
 * The answer of a capability that is malformed, a forged or an expired one
 * (§20.9). The same code answers a ticket without a visible position — the
 * route never tells a caller whether a ticket exists.
 */
export const TILE_CAPABILITY_INVALID = 'tile_capability_invalid'

/** The number of tiles around the position per side — the window (§20.9). */
export const MAP_TILE_WINDOW = 1

/** The size of a tile in pixels — the standard of the sources. */
const TILE_SIZE = 256

/** The latitude the Web Mercator may show — the poles are cut off. */
const MERCATOR_LIMIT = 85.05112878

/** The three numbers of a tile — nothing else is a tile (§20.9). */
const TILE_NUMBER = /^\d{1,6}$/

/** The signature of a capability — the base64url of an HMAC-SHA256. */
const CAPABILITY_SIGNATURE = /^[A-Za-z0-9_-]+$/

/** The deadline of a capability — the milliseconds of the visibility. */
const CAPABILITY_DEADLINE = /^\d{10,}$/

type Db = Database['database']

export type MapRouteOptions = {
  database: Db
  env: Env
}

/** The source of the tiles — `null` when the instance has none (§20.9). */
export type MapTileSource = {
  /** The template of the source with `{z}`, `{x}` and `{y}`. */
  template: string
  /** The attribution of the source — it stays visible in the map. */
  attribution: string
  /** The name of the instance in the request of the server. */
  userAgent: string
}

/**
 * A value of the configuration that leaves the process in a header: the line
 * breaks are removed and the length is capped — a header of the API must not
 * carry a second header.
 */
function headerValue(value: string, maxLength: number): string {
  return value.replace(/[\r\n]+/g, ' ').trim().slice(0, maxLength)
}

/**
 * The source of the tiles of the instance. Without `MAP_TILE_URL` the instance
 * has no map: the route answers `404 map_disabled` and the ticket view shows
 * the link into the map app of the device only (§20.9).
 */
export function mapTileSource(env: Env): MapTileSource | null {
  const template = env.MAP_TILE_URL.trim()

  if (template === '') {
    return null
  }

  return {
    template,
    attribution: headerValue(env.MAP_TILE_ATTRIBUTION, 200),
    userAgent: headerValue(env.MAP_TILE_USER_AGENT, 200),
  }
}

/**
 * Fills the three numbers into the template of the source. Nothing else is
 * proxied — the address of the request never reaches the source.
 */
export function mapTileUrl(template: string, z: number, x: number, y: number): string {
  return template
    .replaceAll('{z}', String(z))
    .replaceAll('{x}', String(x))
    .replaceAll('{y}', String(y))
}

/**
 * Whether the three numbers are a tile of the world (§20.9): the zoom level
 * lies between 0 and 19, and the column and the row lie in the range of the
 * zoom level.
 */
export function isMapTile(z: number, x: number, y: number): boolean {
  if (!Number.isInteger(z) || !Number.isInteger(x) || !Number.isInteger(y)) {
    return false
  }

  if (z < 0 || z > MAP_MAX_ZOOM) {
    return false
  }

  const count = 2 ** z

  return x >= 0 && x < count && y >= 0 && y < count
}

/**
 * The place of a position in the world of the tiles (Web Mercator) — the same
 * arithmetic as the component of the web app, so both name the same tile.
 */
function worldPixel(latitude: number, longitude: number, zoom: number): { x: number; y: number } {
  const clamped = Math.min(MERCATOR_LIMIT, Math.max(-MERCATOR_LIMIT, latitude))
  const latRad = (clamped * Math.PI) / 180
  const count = 2 ** zoom

  return {
    x: ((longitude + 180) / 360) * count * TILE_SIZE,
    y:
      ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) *
      count *
      TILE_SIZE,
  }
}

/** The tile of a position at a zoom level (§20.9). */
export function mapTileOf(
  latitude: number,
  longitude: number,
  zoom: number,
): { x: number; y: number } {
  const point = worldPixel(latitude, longitude, zoom)

  return { x: Math.floor(point.x / TILE_SIZE), y: Math.floor(point.y / TILE_SIZE) }
}

/**
 * Whether a tile lies in the window around a position (§20.9): the tile of
 * the position and its neighbours. The public tile route serves only these
 * tiles — a capability is no open tile proxy for the internet.
 */
export function isMapTileNear(
  latitude: number,
  longitude: number,
  z: number,
  x: number,
  y: number,
): boolean {
  if (!isMapTile(z, x, y)) {
    return false
  }

  const center = mapTileOf(latitude, longitude, z)

  return Math.abs(x - center.x) <= MAP_TILE_WINDOW && Math.abs(y - center.y) <= MAP_TILE_WINDOW
}

/** The capability of a ticket for the public tile route (§20.9). */
export type TileCapability = {
  /** The ticket of the capability. */
  ticketId: string
  /** The deadline of the visibility of the position (epoch milliseconds). */
  expiresAt: number
}

/** The signature of a capability — the HMAC of the ticket and the deadline. */
function capabilitySignature(ticketId: string, expiresAt: number, secret: string): Buffer {
  return createHmac('sha256', secret).update(`${ticketId}.${expiresAt}`).digest()
}

/**
 * The capability of a ticket for the public tile route (§20.9, ADR-0089):
 * `<ticketId>.<deadline>.<base64url(HMAC-SHA256(ticketId + "." + deadline,
 * SESSION_SECRET))>` — the pattern of the iCal token.
 *
 * The capability is bound to the ticket **and** to the deadline of the
 * visibility of its position: after the deadline the token is worthless.
 */
export function tileCapabilityFor(ticketId: string, visibleUntil: Date, secret: string): string {
  const deadline = visibleUntil.getTime()
  const signature = capabilitySignature(ticketId, deadline, secret).toString('base64url')

  return `${ticketId}.${deadline}.${signature}`
}

/**
 * Resolves a capability: `null` for a malformed, a forged and an expired one.
 * The signature is compared with `timingSafeEqual`, so the time of the answer
 * tells a caller nothing about the secret.
 */
export function verifyTileCapability(
  token: string,
  secret: string,
  now: number = Date.now(),
): TileCapability | null {
  const parts = token.split('.')

  if (parts.length !== 3) {
    return null
  }

  const [ticketId, deadlineText, signature] = parts

  if (
    ticketId === undefined ||
    deadlineText === undefined ||
    signature === undefined ||
    !z.uuid().safeParse(ticketId).success ||
    !CAPABILITY_DEADLINE.test(deadlineText) ||
    !CAPABILITY_SIGNATURE.test(signature)
  ) {
    return null
  }

  const deadline = Number.parseInt(deadlineText, 10)
  const provided = Buffer.from(signature, 'base64url')
  const expected = capabilitySignature(ticketId, deadline, secret)

  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
    return null
  }

  if (deadline <= now) {
    // The visibility of the position is over: the capability is worthless.
    return null
  }

  return { ticketId, expiresAt: deadline }
}

/** The position of a colleague as the rows of the table hold it. */
export type VisiblePosition = {
  latitude: number
  longitude: number
  /** The accuracy in metres the browser reported — empty when it reported none. */
  accuracyM: number | null
  /** The end of the course — empty for a fixed point (WP-M71-08). */
  visibleUntil: Date | null
  /** The time the browser read the position. */
  capturedAt: Date
}

/**
 * The window of a capability for a fixed point (§20.9, WP-M71-08): a fixed
 * point has no end of its visibility, so the capability of the public page
 * lives one hour and every load of the page signs a fresh one.
 */
export const FIXED_POINT_CAPABILITY_MS = 60 * 60_000

/**
 * The deadline of the capability for a position: the end of a course, or one
 * hour from now for a fixed point.
 */
export function capabilityDeadline(visibleUntil: Date | null, now: Date = new Date()): Date {
  return visibleUntil ?? new Date(now.getTime() + FIXED_POINT_CAPABILITY_MS)
}

/**
 * The position of a colleague that is visible right now (§20.7, WP-M71-08):
 * the newest position a colleague shared through the workflow. A fixed point
 * stays visible; a course is visible while it runs, and after its end the
 * ticket shows no position. The positions of the comments ride with their
 * comments and are never the position of the ticket (§20.8).
 *
 * The read lives in the map module: the public tile route needs the position
 * of the ticket of a capability, and the public answer of a ticket needs the
 * same row.
 */
export async function readVisiblePosition(
  database: Db,
  ticketId: string,
  now: Date = new Date(),
): Promise<VisiblePosition | null> {
  const rows = await database
    .select({
      latitude: locations.latitude,
      longitude: locations.longitude,
      accuracyM: locations.accuracyM,
      visibleUntil: locations.visibleUntil,
      capturedAt: locations.capturedAt,
    })
    .from(locations)
    .where(and(eq(locations.ticketId, ticketId), isNotNull(locations.requestId)))
    .orderBy(desc(locations.createdAt))
    .limit(1)

  const row = rows[0]

  if (row === undefined) {
    return null
  }

  if (row.visibleUntil !== null && row.visibleUntil.getTime() <= now.getTime()) {
    return null
  }

  return {
    latitude: row.latitude,
    longitude: row.longitude,
    accuracyM: row.accuracyM,
    visibleUntil: row.visibleUntil,
    capturedAt: row.capturedAt,
  }
}

/** A tile of the map as the browser gets it. */
export type MapTile = {
  /** The bytes of the tile. */
  body: Buffer
  /** The content type of the source — `image/png` for the standard sources. */
  contentType: string
}

/** The tiles of the process: a tile stays in the memory for a short time (§20.9). */
export type MapTileCache = {
  /** The tile of the key — `undefined` when it is unknown or too old. */
  get: (key: string) => MapTile | undefined
  /** Puts a tile into the memory of the process. */
  set: (key: string, tile: MapTile) => void
}

/**
 * The cache of the tiles (§20.9): the tiles stay in the memory of the process
 * for a short time, so a map that is opened twice does not ask the source
 * twice. The oldest entry leaves the cache when the memory is full.
 */
export function createMapTileCache(
  ttlMs: number = MAP_TILE_TTL_MS,
  maxEntries: number = MAP_TILE_CACHE_SIZE,
): MapTileCache {
  const entries = new Map<string, { tile: MapTile; expiresAt: number }>()

  return {
    get(key) {
      const entry = entries.get(key)

      if (entry === undefined) {
        return undefined
      }

      if (entry.expiresAt <= Date.now()) {
        entries.delete(key)
        return undefined
      }

      return entry.tile
    },
    set(key, tile) {
      // The insertion order is the age of the entries: the oldest one leaves
      // the cache first.
      entries.delete(key)
      entries.set(key, { tile, expiresAt: Date.now() + ttlMs })

      while (entries.size > maxEntries) {
        const oldest = entries.keys().next()

        if (oldest.done === true) {
          break
        }

        entries.delete(oldest.value)
      }
    },
  }
}

/**
 * The tile of the source — the cache answers first, otherwise the server asks
 * the source. `null` means that the source has no such tile or does not
 * answer; the route turns it into `502 map_tile_unavailable`.
 */
export async function loadMapTile(
  source: MapTileSource,
  cache: MapTileCache,
  z: number,
  x: number,
  y: number,
): Promise<MapTile | null> {
  const key = `${z}/${x}/${y}`
  const cached = cache.get(key)

  if (cached !== undefined) {
    return cached
  }

  let response: Response

  try {
    response = await fetch(mapTileUrl(source.template, z, x, y), {
      headers: {
        // The tile usage policy of the source asks for the name of the
        // application in the request of the server.
        'user-agent': source.userAgent,
        accept: 'image/png,image/*;q=0.8',
      },
      signal: AbortSignal.timeout(MAP_TILE_TIMEOUT_MS),
    })
  } catch {
    return null
  }

  if (!response.ok) {
    return null
  }

  const body = Buffer.from(await response.arrayBuffer())

  if (body.byteLength === 0 || body.byteLength > MAP_TILE_MAX_BYTES) {
    return null
  }

  const contentType =
    (response.headers.get('content-type') ?? 'image/png').split(';')[0] ?? 'image/png'
  const tile: MapTile = { body, contentType }

  cache.set(key, tile)

  return tile
}

export const mapRoutes = fp<MapRouteOptions>(
  async (app, { database, env }) => {
    // The tiles live in the memory of the process (§20.9).
    const cache = createMapTileCache()

    app.get<{ Params: { z: string; x: string; y: string } }>(
      '/api/v1/maps/tiles/:z/:x/:y.png',
      { preHandler: requirePermission(database, PERMISSIONS.ticket.read) },
      async (request, reply) => {
        const source = mapTileSource(env)

        if (source === null) {
          // The instance has no map (§20.9).
          return reply.code(404).send({ code: 'map_disabled', params: {} })
        }

        const { z, x, y } = request.params

        if (!TILE_NUMBER.test(z) || !TILE_NUMBER.test(x) || !TILE_NUMBER.test(y)) {
          return reply
            .code(400)
            .send({ code: 'invalid_request', params: { fields: ['z', 'x', 'y'] } })
        }

        const zoom = Number.parseInt(z, 10)
        const column = Number.parseInt(x, 10)
        const row = Number.parseInt(y, 10)

        // The zoom level lies between 0 and 19, the column and the row in the
        // range of the zoom level (§20.9).
        if (!isMapTile(zoom, column, row)) {
          return reply
            .code(400)
            .send({ code: 'invalid_request', params: { fields: ['z', 'x', 'y'] } })
        }

        const tile = await loadMapTile(source, cache, zoom, column, row)

        if (tile === null) {
          // The source has no such tile or does not answer.
          return reply.code(502).send({ code: 'map_tile_unavailable', params: {} })
        }

        return reply
          .code(200)
          .header('content-type', tile.contentType)
          .header(MAP_ATTRIBUTION_HEADER, source.attribution)
          .header('cache-control', 'private, max-age=300')
          .send(tile.body)
      },
    )

    /**
     * The public tile route (§20.9, ADR-0089, WP-M71-05b): the tiles of the
     * public pages — the status page of the QR code and the narrow ticket view
     * of the object. The pages have no session, so they carry the capability
     * of the ticket in the path.
     *
     * The route answers **nothing** without a valid capability, and every
     * failure answers the same code: a malformed, a forged and an expired
     * capability, a ticket without a visible position and a tile outside the
     * window around the position answer `404 tile_capability_invalid`. The
     * route is no oracle: it never tells a caller whether a ticket exists and
     * never where the position of the colleague lies.
     */
    app.get<{ Params: { capability: string; z: string; x: string; y: string } }>(
      '/api/v1/public/map-tiles/:capability/:z/:x/:y.png',
      async (request, reply) => {
        const capability = verifyTileCapability(request.params.capability, env.SESSION_SECRET)

        if (capability === null) {
          return reply.code(404).send({ code: TILE_CAPABILITY_INVALID, params: {} })
        }

        // The position of the ticket of the capability — only while its
        // visibility lasts.
        const position = await readVisiblePosition(database, capability.ticketId)

        if (position === null) {
          // A ticket without a visible position answers like a wrong ticket.
          return reply.code(404).send({ code: TILE_CAPABILITY_INVALID, params: {} })
        }

        const { z, x, y } = request.params

        if (!TILE_NUMBER.test(z) || !TILE_NUMBER.test(x) || !TILE_NUMBER.test(y)) {
          return reply.code(404).send({ code: TILE_CAPABILITY_INVALID, params: {} })
        }

        const zoom = Number.parseInt(z, 10)
        const column = Number.parseInt(x, 10)
        const row = Number.parseInt(y, 10)

        // Only the tiles around the visible position (§20.9): a tile outside
        // the window answers like a wrong capability.
        if (!isMapTileNear(position.latitude, position.longitude, zoom, column, row)) {
          return reply.code(404).send({ code: TILE_CAPABILITY_INVALID, params: {} })
        }

        const source = mapTileSource(env)

        if (source === null) {
          // The instance has no map (§20.9).
          return reply.code(404).send({ code: 'map_disabled', params: {} })
        }

        // The tile comes from the same source and the same cache as the
        // internal route (§20.9).
        const tile = await loadMapTile(source, cache, zoom, column, row)

        if (tile === null) {
          // The source has no such tile or does not answer.
          return reply.code(502).send({ code: 'map_tile_unavailable', params: {} })
        }

        return reply
          .code(200)
          .header('content-type', tile.contentType)
          .header(MAP_ATTRIBUTION_HEADER, source.attribution)
          // The answer is addressed by a capability token, so no shared cache
          // (the CDN in front of the stack) may store a copy of it.
          .header('cache-control', 'no-store')
          .send(tile.body)
      },
    )
  },
  { name: 'stoerdesk-map-tiles' },
)
