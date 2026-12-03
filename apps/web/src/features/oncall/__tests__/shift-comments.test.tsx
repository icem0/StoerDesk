import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { i18n } from '../../../i18n'
import { ShiftComments } from '../shift-comments'

const shiftId = '22222222-2222-4222-8222-222222222222'
const anna = {
  id: '44444444-4444-4444-8444-444444444444',
  givenName: 'Anna',
  familyName: 'Elektro',
  email: 'anna@example.org',
}
const bert = {
  id: '55555555-5555-4555-8555-555555555555',
  givenName: 'Bert',
  familyName: 'Verwaltung',
  email: 'bert@example.org',
}

function renderComments(showNames = true) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  return render(
    <QueryClientProvider client={client}>
      <I18nextProvider i18n={i18n}>
        <ShiftComments shiftId={shiftId} showNames={showNames} />
      </I18nextProvider>
    </QueryClientProvider>,
  )
}

function stubApi(posted: unknown[]) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)

      if (url.endsWith('/mentionable')) {
        return Response.json({ users: [anna, bert] })
      }

      if (init?.method === 'POST') {
        posted.push(JSON.parse(String(init.body)))

        return Response.json({}, { status: 201 })
      }

      return Response.json({
        comments: [
          {
            id: '66666666-6666-4666-8666-666666666666',
            body: 'Schlüssel liegt bei @Bert Verwaltung',
            createdAt: new Date().toISOString(),
            author: anna,
            mentions: [bert],
          },
        ],
      })
    }),
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('ShiftComments', () => {
  it('shows the comments with their author and the marked mention', async () => {
    stubApi([])

    renderComments()

    expect(await screen.findByText('Anna Elektro')).toBeDefined()
    expect(screen.getByText('@Bert Verwaltung')).toBeDefined()
  })

  it('opens the users after @, takes one with Enter and sends the mention', async () => {
    const posted: unknown[] = []

    stubApi(posted)
    renderComments()

    const field = await screen.findByRole('combobox')

    await screen.findByText('Anna Elektro')

    fireEvent.change(field, { target: { value: 'Bitte @an', selectionStart: 9 } })

    const option = await screen.findByRole('option', { name: 'Anna Elektro' })

    expect(option).toBeDefined()

    fireEvent.keyDown(field, { key: 'Enter' })

    await waitFor(() =>
      expect((field as HTMLTextAreaElement).value).toBe('Bitte @Anna Elektro '),
    )
    expect(screen.getByText('Benachrichtigt:')).toBeDefined()

    fireEvent.click(screen.getByRole('button', { name: 'Kommentieren' }))

    await waitFor(() =>
      expect(posted).toEqual([{ body: 'Bitte @Anna Elektro', mentions: [anna.id] }]),
    )
  })

  it('sends no mention when the name left the text', async () => {
    const posted: unknown[] = []

    stubApi(posted)
    renderComments()

    const field = await screen.findByRole('combobox')

    fireEvent.change(field, { target: { value: '@be', selectionStart: 3 } })
    fireEvent.keyDown(field, { key: 'Enter' })
    await waitFor(() => expect((field as HTMLTextAreaElement).value).toBe('@Bert Verwaltung '))

    fireEvent.change(field, { target: { value: 'doch niemand', selectionStart: 12 } })
    expect(screen.getByText('Dieser Kommentar benachrichtigt niemanden.')).toBeDefined()

    fireEvent.click(screen.getByRole('button', { name: 'Kommentieren' }))

    await waitFor(() => expect(posted).toEqual([{ body: 'doch niemand', mentions: [] }]))
  })

  it('names no author and opens no list without the right to the names', async () => {
    stubApi([])

    renderComments(false)

    const field = await screen.findByRole('combobox')

    expect(await screen.findByText('Kollege/Kollegin')).toBeDefined()

    fireEvent.change(field, { target: { value: '@an', selectionStart: 3 } })

    expect(screen.queryByRole('listbox')).toBeNull()
  })
})
