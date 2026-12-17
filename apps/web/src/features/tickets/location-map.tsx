import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { apiBaseUrl } from '../../lib/api'

/**
 * The map of the instance (`specs/20-location-sharing.md` §20.9, ADR-0089,
 * WP-M71-04): the component draws the position of a colleague on the tiles of
 * the configured source.
 *
 * The component needs no library of its own: the tiles are `<img>` elements of
 * the same origin — the API proxies them from the source — so the CSP of the
 * app stays `default-src 'self'` and the source never sees the address of the
 * reader.
 *
 * The component answers nothing without a position, and a broken tile leaves
 * the attribution of the source and the link into the map app of the device.
 *
 * The public pages use the component **without a session**
 * (`specs/20-location-sharing.md` §20.7, §20.9, WP-M71-05b): the route of the
 * tiles needs the permission `ticket.read`, so they ask the narrow public
 * route with the **capability** of the ticket — a short-lived HMAC over the
 * ticket and the deadline of the visibility of its position. The capability
 * serves only the tiles around the visible position. Without a capability the
 * page shows the marker with the link into the map app of the device and asks
 * for no tile.
 */

/**
 * The numbers the map needs — the position of the ticket view and the
 * position of the public answer carry them both (§20.7).
 */
export type MapPosition = {
  latitude: number
  longitude: number
  /** The accuracy in metres the browser reported — empty when it reported none. */
  accuracyM: number | null
}

/** The size of a tile in pixels — the standard of the sources. */
const TILE_SIZE = 256

/** The edge of the frame of the map in pixels. */
const MAP_SIZE = 256

/** The zoom level of the map: the street around the position. */
const MAP_ZOOM = 16

/** The latitude the Web Mercator may show — the poles are cut off. */
const MERCATOR_LIMIT = 85.05112878

/** The header that carries the attribution of the source (§20.9). */
const ATTRIBUTION_HEADER = 'x-tile-attribution'

/** The metres one pixel of the map holds at the equator and at the zoom 0. */
const METRES_PER_PIXEL = 156543.03392804097

type Point = { x: number; y: number }

type Tile = Point & { left: number; top: number }

/**
 * The place of the position in the world of the tiles (Web Mercator). The
 * latitude is cut off at the limit of the projection, so the numbers stay
 * finite at the poles.
 */
function worldPixel(latitude: number, longitude: number, zoom: number): Point {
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

/** The tile of the position at the zoom level of the map (§20.9). */
function tileOf(latitude: number, longitude: number, zoom: number): Point {
  const point = worldPixel(latitude, longitude, zoom)

  return { x: Math.floor(point.x / TILE_SIZE), y: Math.floor(point.y / TILE_SIZE) }
}

/** The place of the position inside its tile, in pixels. */
function pixelInTile(latitude: number, longitude: number, zoom: number): Point {
  const point = worldPixel(latitude, longitude, zoom)
  const tile = tileOf(latitude, longitude, zoom)

  return { x: point.x - tile.x * TILE_SIZE, y: point.y - tile.y * TILE_SIZE }
}

/**
 * The address of a tile of the instance — the route of the proxy with the
 * session of the app (§20.9).
 */
function tileUrl(x: number, y: number): string {
  return `${apiBaseUrl}/v1/maps/tiles/${MAP_ZOOM}/${x}/${y}.png`
}

/**
 * The address of a tile of the public route (§20.9, WP-M71-05b): the
 * capability of the ticket is the only key — the public pages have no
 * session.
 */
function publicTileUrl(capability: string, x: number, y: number): string {
  return `${apiBaseUrl}/v1/public/map-tiles/${encodeURIComponent(capability)}/${MAP_ZOOM}/${x}/${y}.png`
}

/**
 * The tiles around the position: the tile of the position and its neighbours.
 * The position stands in the middle of the frame, so a tile that lies outside
 * of the world is left out.
 */
function tilesAround(latitude: number, longitude: number): Tile[] {
  const count = 2 ** MAP_ZOOM
  const center = tileOf(latitude, longitude, MAP_ZOOM)
  const pixel = pixelInTile(latitude, longitude, MAP_ZOOM)
  const tiles: Tile[] = []

  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      const x = center.x + dx
      const y = center.y + dy

      if (x < 0 || x >= count || y < 0 || y >= count) {
        continue
      }

      tiles.push({
        x,
        y,
        left: MAP_SIZE / 2 - pixel.x + dx * TILE_SIZE,
        top: MAP_SIZE / 2 - pixel.y + dy * TILE_SIZE,
      })
    }
  }

  return tiles
}

/**
 * The way into the map app of the device (the way of WP-M62-01): Apple Maps on
 * an iPhone, an iPad or a Mac, Google Maps everywhere else. The link reaches
 * the position even without a tile source.
 */
function positionMapHref(
  latitude: number,
  longitude: number,
  userAgent: string = navigator.userAgent,
): string {
  const query = encodeURIComponent(`${latitude},${longitude}`)

  return /iPhone|iPad|iPod|Macintosh/.test(userAgent)
    ? `https://maps.apple.com/?ll=${latitude},${longitude}`
    : `https://www.google.com/maps/search/?api=1&query=${query}`
}

/** The state of the source of the tiles (§20.9). */
type MapState =
  | { status: 'loading' }
  | { status: 'ready'; attribution: string; failed: boolean }
  | { status: 'unavailable'; code: string | null }

interface LocationMapProps {
  /** The position of the colleague — the component answers nothing without it. */
  position: MapPosition | null
  /**
   * Whether the component may ask the API for the tiles with the session of
   * the app (§20.9): the internal ticket view does, the public pages do not.
   */
  withSession?: boolean
  /**
   * The capability of the public tile route (§20.9, WP-M71-05b): the public
   * pages have no session, so they ask the narrow public route with the
   * capability of the ticket. Without a capability the page shows the marker
   * with the link into the map app of the device and asks for no tile.
   */
  tileCapability?: string | null
  /**
   * The points of a running course, oldest first (§20.2, WP-M71-08): the map
   * draws them as a trail up to the marker. Empty for a fixed point.
   */
  trail?: readonly { latitude: number; longitude: number }[]
}

export function LocationMap({
  position,
  withSession = true,
  tileCapability = null,
  trail = [],
}: LocationMapProps) {
  const { t } = useTranslation('ticket')
  const [state, setState] = useState<MapState>({ status: 'loading' })

  const latitude = position?.latitude ?? null
  const longitude = position?.longitude ?? null
  const capability = tileCapability !== null && tileCapability !== '' ? tileCapability : null

  useEffect(() => {
    if ((!withSession && capability === null) || latitude === null || longitude === null) {
      return
    }

    let active = true

    const center = tileOf(latitude, longitude, MAP_ZOOM)

    /**
     * The source of the tiles (§20.9): the answer of the tile of the position
     * carries the attribution of the source as a header, and the answer names
     * the reason when the instance has no source (`map_disabled`).
     */
    async function readSource(): Promise<void> {
      try {
        const response = await fetch(
          capability === null ? tileUrl(center.x, center.y) : publicTileUrl(capability, center.x, center.y),
          { credentials: capability === null ? 'include' : 'omit' },
        )

        if (!response.ok) {
          const body = (await response.json().catch(() => null)) as { code?: string } | null

          if (active) {
            setState({ status: 'unavailable', code: body?.code ?? null })
          }

          return
        }

        const attribution = response.headers.get(ATTRIBUTION_HEADER) ?? ''

        // The tile of the frame is in the cache of the browser — the `<img>`
        // of the map reads it from there.
        await response.arrayBuffer()

        if (active) {
          setState({ status: 'ready', attribution, failed: false })
        }
      } catch {
        if (active) {
          setState({ status: 'unavailable', code: null })
        }
      }
    }

    void readSource()

    return () => {
      active = false
    }
  }, [latitude, longitude, withSession, capability])

  if (position === null) {
    return null
  }

  // The tiles of the map: the public pages ask the narrow public route with
  // the capability of the ticket, the internal view the route of the session.
  const asksTiles = withSession || capability !== null
  const tiles = asksTiles ? tilesAround(position.latitude, position.longitude) : []
  const accuracy = position.accuracyM
  const metresPerPixel =
    (METRES_PER_PIXEL * Math.cos((position.latitude * Math.PI) / 180)) / 2 ** MAP_ZOOM
  // The trail of a running course (WP-M71-08): every point relative to the
  // marker in the centre of the frame; points outside the frame are clipped.
  const centre = worldPixel(position.latitude, position.longitude, MAP_ZOOM)
  const trailPoints =
    trail.length < 2
      ? ''
      : trail
          .map((point) => {
            const pixel = worldPixel(point.latitude, point.longitude, MAP_ZOOM)

            return `${(MAP_SIZE / 2 + pixel.x - centre.x).toFixed(1)},${(MAP_SIZE / 2 + pixel.y - centre.y).toFixed(1)}`
          })
          .join(' ')
  const accuracyRadius =
    accuracy === null || accuracy <= 0 ? 0 : Math.min(accuracy / metresPerPixel, MAP_SIZE)

  return (
    <div className="flex flex-col gap-2" data-testid="location-map">
      {state.status === 'ready' ? (
        <div
          className="relative overflow-hidden rounded-lg border border-slate-700 bg-slate-900"
          data-testid="location-map-frame"
          style={{ height: MAP_SIZE, width: MAP_SIZE }}
        >
          {tiles.map((tile) => (
            <img
              key={`${tile.x}/${tile.y}`}
              alt=""
              className="absolute"
              height={TILE_SIZE}
              onError={() =>
                setState((current) =>
                  current.status === 'ready' ? { ...current, failed: true } : current,
                )
              }
              src={
                capability === null ? tileUrl(tile.x, tile.y) : publicTileUrl(capability, tile.x, tile.y)
              }
              width={TILE_SIZE}
            />
          ))}

          {trailPoints !== '' ? (
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              data-testid="location-map-trail"
              height={MAP_SIZE}
              width={MAP_SIZE}
            >
              <polyline
                fill="none"
                points={trailPoints}
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={3}
                className="text-accent-500"
              />
            </svg>
          ) : null}

          {accuracyRadius > 0 ? (
            <span
              className="absolute block rounded-full bg-accent-600/20"
              data-testid="location-map-accuracy"
              style={{
                height: accuracyRadius * 2,
                left: MAP_SIZE / 2 - accuracyRadius,
                top: MAP_SIZE / 2 - accuracyRadius,
                width: accuracyRadius * 2,
              }}
            />
          ) : null}

          <span
            aria-label={t('detail.location.map.marker')}
            className="absolute block rounded-full border-2 border-white bg-accent-600"
            data-testid="location-map-marker"
            role="img"
            style={{ height: 16, left: MAP_SIZE / 2 - 8, top: MAP_SIZE / 2 - 8, width: 16 }}
          />
        </div>
      ) : null}

      {/*
        The public pages have no session (§20.7): without a capability of the
        ticket the marker stands alone — with the link into the map app of the
        device.
      */}
      {!asksTiles ? (
        <span
          aria-label={t('detail.location.map.marker')}
          className="block h-4 w-4 rounded-full border-2 border-white bg-accent-600"
          data-testid="location-map-marker"
          role="img"
        />
      ) : null}

      {state.status === 'unavailable' ? (
        <p className="text-xs text-slate-400" data-testid="location-map-notice">
          {state.code === 'map_disabled'
            ? t('detail.errors.map_disabled')
            : state.code === 'tile_capability_invalid'
              ? t('detail.errors.tile_capability_invalid')
              : t('detail.location.map.tileFailed')}
        </p>
      ) : null}

      {state.status === 'ready' && state.failed ? (
        <p className="text-xs text-rose-300" data-testid="location-map-tile-failed">
          {t('detail.location.map.tileFailed')}
        </p>
      ) : null}

      {state.status === 'ready' && state.attribution !== '' ? (
        <p className="text-xs text-slate-400" data-testid="location-map-attribution">
          {t('detail.location.map.attribution', { attribution: state.attribution })}
        </p>
      ) : null}

      <a
        className="inline-flex min-h-11 w-fit items-center gap-1 rounded px-1 text-sm text-accent-300 underline hover:text-accent-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
        data-testid="location-map-link"
        href={positionMapHref(position.latitude, position.longitude)}
        rel="noreferrer"
        target="_blank"
      >
        {t('detail.location.map.open')}
        <span aria-hidden="true">↗</span>
      </a>
    </div>
  )
}
