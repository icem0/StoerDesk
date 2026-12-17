import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { i18n } from '../../../i18n'
import { LocationMap } from '../location-map'

/**
 * The map of the instance (`specs/20-location-sharing.md` §20.9, ADR-0089,
 * WP-M71-04): the component draws the tiles of the same origin, the marker of
 * the position and the attribution of the source — and it keeps the link into
 * the map app of the device, also when the source is missing or a tile breaks.
 *
 * Since WP-M71-05b the component knows the **public** route as well: the
 * public pages have no session, so they ask the narrow public route with the
 * capability of the ticket.
 */

const POSITION = {
  latitude: 52.520008,
  longitude: 13.404954,
  accuracyM: 12.5,
  visibleUntil: '2026-12-17T12:00:00.000Z',
  capturedAt: '2026-12-17T11:30:00.000Z',
  userId: '33333333-3333-4333-8333-333333333333',
  sharedByName: 'Max Mustermann',
}

const TILE_BYTES = new Uint8Array([137, 80, 78, 71])

/** The answer of the API for a tile with the attribution of the source. */
function tileResponse(attribution = '© OpenStreetMap contributors'): Response {
  return new Response(TILE_BYTES, {
    status: 200,
    headers: { 'content-type': 'image/png', 'x-tile-attribution': attribution },
  })
}

function mockFetch(answer: () => Response): ReturnType<typeof vi.fn> {
  const fetchMock = vi.fn(async () => answer())

  vi.stubGlobal('fetch', fetchMock)

  return fetchMock
}

function renderMap(position: typeof POSITION | null) {
  return render(
    <I18nextProvider i18n={i18n}>
      <LocationMap position={position} />
    </I18nextProvider>,
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
  void i18n.changeLanguage('de')
})

describe('the map of the instance', () => {
  it('draws the tiles of the position with the marker and the attribution', async () => {
    const fetchMock = mockFetch(() => tileResponse())

    const { container } = renderMap(POSITION)

    await waitFor(() => expect(screen.getByTestId('location-map-frame')).toBeTruthy())

    // The tiles are `<img>` elements of the same origin — the route of the
    // proxy carries the three numbers (§20.9).
    const images = [...container.querySelectorAll('img')]

    expect(images.length).toBeGreaterThan(0)

    for (const image of images) {
      expect(image.getAttribute('src')).toMatch(/\/v1\/maps\/tiles\/16\/\d+\/\d+\.png$/)
    }

    expect(screen.getByTestId('location-map-marker')).toBeTruthy()
    expect(screen.getByTestId('location-map-attribution').textContent).toContain(
      '© OpenStreetMap contributors',
    )

    // The source answered once — the tile of the frame is in the cache of the
    // browser.
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('draws the trail of a running location history (WP-M71-08)', async () => {
    mockFetch(() => tileResponse())

    render(
      <I18nextProvider i18n={i18n}>
        <LocationMap
          position={POSITION}
          trail={[
            { latitude: 52.5195, longitude: 13.4045 },
            { latitude: 52.520008, longitude: 13.404954 },
          ]}
        />
      </I18nextProvider>,
    )

    const trail = await waitFor(() => screen.getByTestId('location-map-trail'))
    const points = trail.querySelector('polyline')?.getAttribute('points') ?? ''

    // The newest point is the marker in the centre of the frame.
    expect(points.split(' ')).toHaveLength(2)
    expect(points.endsWith('128.0,128.0')).toBe(true)
  })

  it('draws no trail for a fixed point', async () => {
    mockFetch(() => tileResponse())
    renderMap(POSITION)

    await waitFor(() => expect(screen.getByTestId('location-map-frame')).toBeTruthy())
    expect(screen.queryByTestId('location-map-trail')).toBeNull()
  })

  it('links into the map app of the device', async () => {
    mockFetch(() => tileResponse())

    renderMap(POSITION)

    await waitFor(() => expect(screen.getByTestId('location-map-link')).toBeTruthy())

    const link = screen.getByTestId('location-map-link')

    expect(link.getAttribute('href')).toBe(
      'https://www.google.com/maps/search/?api=1&query=52.520008%2C13.404954',
    )
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toBe('noreferrer')
  })

  it('answers nothing without a position', async () => {
    const fetchMock = mockFetch(() => tileResponse())

    const { container } = renderMap(null)

    await waitFor(() => expect(container.innerHTML).toBe(''))

    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('shows the notice and the link when the instance has no source', async () => {
    mockFetch(() =>
      new Response(JSON.stringify({ code: 'map_disabled', params: {} }), {
        status: 404,
        headers: { 'content-type': 'application/json' },
      }),
    )

    renderMap(POSITION)

    await waitFor(() => expect(screen.getByTestId('location-map-notice')).toBeTruthy())

    expect(screen.getByTestId('location-map-notice').textContent).toContain('keine Kartenquelle')
    expect(screen.queryByTestId('location-map-frame')).toBeNull()
    expect(screen.getByTestId('location-map-link')).toBeTruthy()
  })

  it('keeps the attribution and the link when a tile breaks', async () => {
    mockFetch(() => tileResponse('© Testkacheln'))

    const { container } = renderMap(POSITION)

    await waitFor(() => expect(screen.getByTestId('location-map-frame')).toBeTruthy())

    const image = container.querySelector('img')

    expect(image).not.toBeNull()

    fireEvent.error(image as HTMLImageElement)

    await waitFor(() => expect(screen.getByTestId('location-map-tile-failed')).toBeTruthy())

    expect(screen.getByTestId('location-map-attribution').textContent).toContain('© Testkacheln')
    expect(screen.getByTestId('location-map-link')).toBeTruthy()
  })

  it('asks the public route with the capability of the ticket', async () => {
    mockFetch(() => tileResponse())

    const { container } = render(
      <I18nextProvider i18n={i18n}>
        <LocationMap
          position={POSITION}
          tileCapability="capability-of-the-ticket"
          withSession={false}
        />
      </I18nextProvider>,
    )

    await waitFor(() => expect(screen.getByTestId('location-map-frame')).toBeTruthy())

    const images = [...container.querySelectorAll('img')]

    expect(images.length).toBeGreaterThan(0)

    // The public pages have no session: they ask the narrow public route with
    // the capability of the ticket (§20.9, WP-M71-05b).
    for (const image of images) {
      expect(image.getAttribute('src')).toMatch(
        /\/v1\/public\/map-tiles\/capability-of-the-ticket\/16\/\d+\/\d+\.png$/,
      )
    }
  })

  it('asks for no tile on a public page without a capability', async () => {
    const fetchMock = mockFetch(() => tileResponse())

    render(
      <I18nextProvider i18n={i18n}>
        <LocationMap position={POSITION} withSession={false} />
      </I18nextProvider>,
    )

    await waitFor(() => expect(screen.getByTestId('location-map-marker')).toBeTruthy())

    // Without a capability the page shows the marker with the link into the
    // map app of the device and asks for no tile.
    expect(fetchMock).not.toHaveBeenCalled()
    expect(screen.getByTestId('location-map-link')).toBeTruthy()
  })
})
