import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter } from 'react-router-dom'

import { i18n } from '../../../i18n'
import { InboxPage } from '../inbox-page'

const ownUserId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'

const task = {
  id: '11111111-1111-4111-8111-111111111111',
  eventType: 'ticket.assigned',
  params: { ticketNo: 'ST-2026-0001', priority: 'normal', objectName: 'Rathaus' },
  ticketNo: 'ST-2026-0001',
  shiftId: null,
  createdAt: '2026-11-17T09:30:00.000Z',
  lastAt: '2026-11-17T09:30:00.000Z',
  occurrences: 1,
  ticket: null,
  stageNames: null,
  group: null,
  deliveries: [],
  readAt: null,
}

const readinessTask = {
  id: '33333333-3333-4333-8333-333333333333',
  eventType: 'oncall.assigned',
  params: { poolName: 'Bereitschaft Nord' },
  ticketNo: null,
  shiftId: '44444444-4444-4444-8444-444444444444',
  createdAt: '2026-11-17T10:30:00.000Z',
  lastAt: '2026-11-17T10:30:00.000Z',
  occurrences: 1,
  ticket: null,
  stageNames: null,
  group: null,
  deliveries: [],
  readAt: null,
}

/**
 * No backend: the page reads the **tasks** of the user (§11.18, ADR-0052), the
 * web-push config of WP-M14-124 and marks a task as read. The fake answers the
 * routes of WP-M30-02 and WP-M14-124 and records the read receipt, so the
 * list, the texts, the links and the receipt run in memory.
 */
function stub(
  items: unknown[] = [task],
  webPushConfig = { publicKey: '', subscribed: false, subscriptions: 0 },
  options: {
    permissions?: string[]
    registered?: boolean
    groups?: { id: string; name: string }[]
    hasMore?: boolean
  } = {},
) {
  const readReceipts: string[] = []

  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)

      if (url.includes('/v1/me')) {
        return Response.json({
          user: {
            id: ownUserId,
            email: 'own@example.org',
            givenName: 'Ola',
            familyName: 'Owner',
            locale: 'de',
            theme: 'auto',
            roles: [],
            permissions: options.permissions ?? [],
          },
        })
      }

      if (url.includes('/read-all') && init?.method === 'POST') {
        readReceipts.push(url)

        return Response.json({ count: 1 })
      }

      if (url.includes('/read') && init?.method === 'PATCH') {
        readReceipts.push(url)

        return Response.json({
          id: task.id,
          readAt: new Date().toISOString(),
        })
      }

      if (url.includes('/accounts/webpush/check')) {
        return Response.json({ registered: options.registered ?? true })
      }

      if (url.includes('/accounts/webpush')) {
        return Response.json(webPushConfig)
      }

      return Response.json({ items, groups: options.groups ?? [], hasMore: options.hasMore ?? false })
    }),
  )

  return readReceipts
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  return render(
    <QueryClientProvider client={client}>
      <I18nextProvider i18n={i18n}>
        <MemoryRouter initialEntries={['/notifications']}>
          <InboxPage />
        </MemoryRouter>
      </I18nextProvider>
    </QueryClientProvider>,
  )
}

/**
 * The browser of the user: the probe of WP-M14-142 asks this browser for its
 * own push subscription. The stubs below are the four states of the probe.
 */
function stubBrowser(state: 'subscribed' | 'not_subscribed' | 'unsupported' | 'denied' | 'unknown') {
  Reflect.deleteProperty(navigator, 'serviceWorker')
  Reflect.deleteProperty(window, 'PushManager')
  Reflect.deleteProperty(window, 'Notification')

  if (state === 'unsupported') {
    return
  }

  const subscription =
    state === 'subscribed' ? { endpoint: 'https://push.example.org/secret/42' } : null

  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: {
      getRegistration: vi.fn(async () => {
        if (state === 'unknown') {
          throw new Error('no service worker in this context')
        }

        return { pushManager: { getSubscription: vi.fn(async () => subscription) } }
      }),
    },
  })
  Object.defineProperty(window, 'PushManager', { configurable: true, value: class {} })
  Object.defineProperty(window, 'Notification', {
    configurable: true,
    value: { permission: state === 'denied' ? 'denied' : 'default' },
  })
}

afterEach(() => {
  Reflect.deleteProperty(navigator, 'serviceWorker')
  Reflect.deleteProperty(window, 'PushManager')
  Reflect.deleteProperty(window, 'Notification')
  vi.unstubAllGlobals()
})

describe('InboxPage', () => {
  it('shows the readable text of every task', async () => {
    stub([
      task,
      {
        ...task,
        id: '22222222-2222-4222-8222-222222222222',
        eventType: 'ticket.escalated',
        ticketNo: 'ST-2026-0002',
        params: { ticketNo: 'ST-2026-0002', priority: 'high', objectName: 'Rathaus' },
      },
    ])

    renderPage()

    expect(await screen.findByText('Meldung ST-2026-0001 ist dir zugewiesen.')).toBeTruthy()
    expect(screen.getByText('Meldung ST-2026-0002 ist eskaliert.')).toBeTruthy()
  })

  it('shows the ticket, the reason, the group and the way of a task (ADR-0068)', async () => {
    stub([
      {
        ...task,
        eventType: 'ticket.escalated',
        params: {
          ticketNo: 'ST-2026-0001',
          targetKind: 'pool',
          targetName: 'Pool Verwaltung',
          escalationStage: 'NEW',
        },
        occurrences: 3,
        ticket: {
          status: 'IN_REVIEW',
          statusNames: { de: 'In Prüfung', en: 'In review' },
          statusColor: '#0ea5e9',
          terminal: false,
          priority: 'critical',
          objectName: 'Rathaus',
          objectLocation: 'Markt 1 12345 Musterstadt',
          shortText: 'Aufzug steht',
        },
        stageNames: { de: 'Eingang', en: 'Intake' },
        group: { id: '66666666-6666-4666-8666-666666666666', name: 'Verwaltung' },
        deliveries: [
          { channel: 'webpush', state: 'SENT' },
          { channel: 'email', state: 'FAILED' },
        ],
      },
    ])

    renderPage()

    expect(
      await screen.findByText('Meldung ST-2026-0001: Workflow-Regel in der Stufe „Eingang“ ausgelöst.'),
    ).toBeTruthy()
    expect(screen.getByText('Kritisch')).toBeTruthy()
    expect(screen.getByText('Rathaus · Markt 1 12345 Musterstadt')).toBeTruthy()
    expect(screen.getByText('Aufzug steht')).toBeTruthy()
    expect(screen.getByText('In Prüfung')).toBeTruthy()
    expect(screen.getByText('Stufe Eingang')).toBeTruthy()
    expect(screen.getByText('über Pool Pool Verwaltung')).toBeTruthy()
    // The pool names the group already — no second line for it (ADR-0068).
    expect(screen.queryByText('Gruppe Verwaltung')).toBeNull()
    expect(screen.getByText(/3× gemeldet/)).toBeTruthy()
    expect(screen.getByText('Push ✓')).toBeTruthy()
    expect(screen.getByText('E-Mail ✗')).toBeTruthy()
  })

  it('shows the task of a finished ticket as done, without a quittature', async () => {
    stub([
      {
        ...task,
        ticket: {
          status: 'CLOSED',
          statusNames: { de: 'Abgeschlossen' },
          statusColor: null,
          terminal: true,
          priority: 'normal',
          objectName: 'Rathaus',
          objectLocation: null,
          shortText: null,
        },
      },
    ])

    renderPage()

    expect(await screen.findByText('Erledigt')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Quittieren' })).toBeNull()
  })

  it('marks a task as read when it is opened', async () => {
    const readReceipts = stub()

    renderPage()

    fireEvent.click(
      await screen.findByRole('link', { name: 'Meldung ST-2026-0001 ist dir zugewiesen.' }),
    )

    await vi.waitFor(() => {
      expect(readReceipts).toHaveLength(1)
    })
    expect(readReceipts[0]).toContain(task.id)
  })

  it('marks every task as read at once', async () => {
    const readReceipts = stub()

    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: 'Alle als gelesen markieren' }))

    await vi.waitFor(() => {
      expect(readReceipts.some((url) => url.includes('/read-all'))).toBe(true)
    })
  })

  it('offers the user groups of the tasks and „load more“', async () => {
    stub([task], undefined, {
      groups: [{ id: '66666666-6666-4666-8666-666666666666', name: 'Verwaltung' }],
      hasMore: true,
    })

    renderPage()

    expect(await screen.findByRole('option', { name: 'Verwaltung' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Mehr laden' })).toBeTruthy()
  })

  it('names the object of a ticket that is gone from the params of the message', async () => {
    stub([
      {
        ...task,
        eventType: 'ticket.assignment_answered',
        params: {
          ticketNo: 'ST-2026-0001',
          objectName: 'OKA Serverraum',
          answer: 'accepted',
          assigneeName: 'Ola Owner',
        },
      },
    ])

    renderPage()

    expect(await screen.findByText('OKA Serverraum')).toBeTruthy()
  })

  it('names the status change of an escalation and the stage of a rule (ADR-0068)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input)

        if (url.includes('/notifications/items?')) {
          return Response.json({
            items: [
              {
                ...task,
                eventType: 'ticket.escalated',
                params: { ticketNo: 'ST-2026-0001', fromStatus: 'NEW', toStatus: 'IN_REVIEW' },
              },
              {
                ...task,
                id: '22222222-2222-4222-8222-222222222222',
                eventType: 'ticket.escalated',
                ticketNo: 'ST-2026-0002',
                params: { ticketNo: 'ST-2026-0002', escalationStage: 'intake' },
                stageNames: { de: 'Eingang' },
              },
            ],
            groups: [],
            hasMore: false,
            statuses: { NEW: { de: 'Neu' }, IN_REVIEW: { de: 'In Prüfung' } },
          })
        }

        return Response.json({})
      }),
    )

    renderPage()

    expect(
      await screen.findByText('Meldung ST-2026-0001: Statuswechsel von „Neu“ zu „In Prüfung“.'),
    ).toBeTruthy()
    expect(
      screen.getByText('Meldung ST-2026-0002: Workflow-Regel in der Stufe „Eingang“ ausgelöst.'),
    ).toBeTruthy()
  })

  it('names who handed a shift over and to whom, and who deleted one (ADR-0068)', async () => {
    stub([
      {
        ...readinessTask,
        eventType: 'oncall.released',
        params: {
          poolName: 'SiTec',
          release: 'reassigned',
          successorName: 'Ola Owner',
          actorName: 'Ada Admin',
        },
      },
      {
        ...readinessTask,
        id: '55555555-5555-4555-8555-555555555555',
        eventType: 'oncall.released',
        params: { poolName: 'SiTec', release: 'reassigned', releasedToPool: true },
      },
      {
        ...readinessTask,
        id: '77777777-7777-4777-8777-777777777777',
        eventType: 'oncall.released',
        params: { poolName: 'SiTec', release: 'deleted', actorName: 'Ada Admin' },
      },
    ])

    renderPage()

    expect(
      await screen.findByText(
        'Deine Bereitschaft SiTec wurde an Ola Owner übergeben (durch Ada Admin).',
      ),
    ).toBeTruthy()
    expect(
      screen.getByText('Deine Bereitschaft SiTec wurde wieder für den Pool freigegeben.'),
    ).toBeTruthy()
    expect(screen.getByText('Deine Bereitschaft SiTec wurde von Ada Admin gelöscht.')).toBeTruthy()
  })

  it('links the ticket of a task to the ticket', async () => {
    stub()

    renderPage()

    const link = await screen.findByRole('link', {
      name: 'Meldung ST-2026-0001 ist dir zugewiesen.',
    })

    expect(link.getAttribute('href')).toBe('/tickets/ST-2026-0001')
  })

  it('links a task of the readiness to the calendar', async () => {
    stub([readinessTask])

    renderPage()

    const link = await screen.findByRole('link', {
      name: 'Bereitschaft Bereitschaft Nord ist dir zugeteilt.',
    })

    expect(link.getAttribute('href')).toBe('/oncall')
  })

  it('names the release of a shift (ADR-0058)', async () => {
    stub([
      {
        id: '55555555-5555-4555-8555-555555555555',
        eventType: 'oncall.released',
        params: { poolName: 'Bereitschaft Nord', release: 'deleted' },
        ticketNo: null,
        shiftId: '44444444-4444-4444-8444-444444444444',
        createdAt: '2026-11-17T11:30:00.000Z',
        lastAt: '2026-11-17T11:30:00.000Z',
        occurrences: 1,
        ticket: null,
        stageNames: null,
        group: null,
        deliveries: [],
        readAt: null,
      },
    ])

    renderPage()

    const link = await screen.findByRole('link', {
      name: 'Deine Bereitschaft Bereitschaft Nord wurde gelöscht.',
    })

    expect(link.getAttribute('href')).toBe('/oncall')
  })

  it('names the channel and the machine code of a failed delivery', async () => {
    stub([
      {
        id: '55555555-5555-4555-8555-555555555555',
        eventType: 'notification.delivery_failed',
        params: { channel: 'ntfy', code: 'send_failed', eventType: 'ticket.assigned' },
        ticketNo: 'ST-2026-0003',
        shiftId: null,
        createdAt: '2026-11-17T11:30:00.000Z',
        lastAt: '2026-11-17T11:30:00.000Z',
        occurrences: 1,
        ticket: null,
        stageNames: null,
        group: null,
        deliveries: [],
        readAt: null,
      },
    ])

    renderPage()

    const text = await screen.findByRole('link', {
      name: 'Eine Zustellung ist fehlgeschlagen (ntfy, Fehlercode send_failed).',
    })

    // The text leads to the failed attempts of the channel, the ticket number
    // to the ticket of the failed message (ADR-0068).
    expect(text.getAttribute('href')).toBe('/admin/delivery?state=FAILED&channel=ntfy')
    expect(screen.getByRole('link', { name: 'ST-2026-0003' }).getAttribute('href')).toBe(
      '/tickets/ST-2026-0003',
    )
  })

  it('acknowledges an unread task with its own button', async () => {
    const readReceipts = stub()

    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: 'Quittieren' }))

    await vi.waitFor(() => {
      expect(readReceipts).toHaveLength(1)
    })
    expect(readReceipts[0]).toContain(task.id)
  })

  it('offers a quittature for every unread task', async () => {
    const readReceipts = stub([
      task,
      { ...task, id: '22222222-2222-4222-8222-222222222222', ticketNo: 'ST-2026-0002' },
    ])

    renderPage()

    const buttons = await screen.findAllByRole('button', { name: 'Quittieren' })

    expect(buttons).toHaveLength(2)

    fireEvent.click(buttons[1] as HTMLElement)

    await vi.waitFor(() => {
      expect(readReceipts).toHaveLength(1)
    })
    expect(readReceipts[0]).toContain('22222222-2222-4222-8222-222222222222')
  })

  it('requests the chosen number of tasks and the filter of the unhandled ones', async () => {
    const urls: string[] = []

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      urls.push(String(input))

      return Response.json({ items: [] })
    })

    vi.stubGlobal('fetch', fetchMock)

    renderPage()

    await screen.findByText('Nichts zu tun: StörDesk hat dir nichts zu tun gegeben.')

    expect(
      urls.some((url) => url.includes('/v1/notifications/items') && url.includes('limit=50')),
    ).toBe(true)
  })

  it('shows the empty state without a task', async () => {
    stub([])

    renderPage()

    expect(
      await screen.findByText('Nichts zu tun: StörDesk hat dir nichts zu tun gegeben.'),
    ).toBeTruthy()
  })

  it('names the missing server configuration instead of the browser (WP-M14-143)', async () => {
    stub([task])
    stubBrowser('not_subscribed')

    renderPage()

    expect(
      await screen.findByText(
        'Web Push ist auf diesem Server nicht konfiguriert (die VAPID-Schlüssel fehlen).',
      ),
    ).toBeTruthy()
    const helpLink = await screen.findByRole('link', {
      name: 'Web Push ist auf diesem Server nicht konfiguriert (die VAPID-Schlüssel fehlen).',
    })
    expect(helpLink.getAttribute('href')).toBe('/help/web-push')
  })
})

describe('InboxPage system disruptions (ADR-0074)', () => {
  const disruption = {
    id: '55555555-5555-4555-8555-555555555555',
    eventType: 'notification.delivery_failed',
    params: { channel: 'email', errorCode: 'send_failed' },
    ticketNo: null,
    shiftId: null,
    createdAt: '2026-11-17T11:00:00.000Z',
    lastAt: '2026-11-17T11:00:00.000Z',
    occurrences: 1,
    ticket: null,
    stageNames: null,
    group: null,
    deliveries: [],
    readAt: null,
  }

  it('frames a delivery failure in red and names it as a system fault', async () => {
    stub([disruption, task])

    const { container } = renderPage()

    expect(await screen.findByText('Systemstörung')).toBeTruthy()

    const frames = container.querySelectorAll('[data-disruption="true"]')

    expect(frames).toHaveLength(1)
    expect(frames[0]?.className).toContain('border-rose-500')
    // A ticket message never takes the red frame.
    expect(container.querySelectorAll('li:not([data-disruption])').length).toBeGreaterThan(0)
    expect(
      container.querySelector('li:not([data-disruption])')?.className,
    ).not.toContain('border-rose-500')
  })
})
