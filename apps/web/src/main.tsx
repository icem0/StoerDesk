import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { I18nextProvider } from 'react-i18next'
import { RouterProvider } from 'react-router-dom'

import { ConsentBanner } from './features/consent/consent-banner'
import { i18n } from './i18n'
import { installClientLog } from './lib/client-log'
import { router } from './routes'
import { replayInternalActions, replayOutbox, replayShiftActions } from './lib/outbox'
import './styles.css'

const queryClient = new QueryClient()

const container = document.getElementById('root')

if (!container) {
  throw new Error('Root container #root not found')
}

// Register the service worker so the app shell is available offline
// (WP-M2-09a). Best effort: browsers without service workers or a dev server
// without /sw.js just keep working online.
//
// The update check is forced (`registration.update()`): the browser compares
// the script of the worker at most once a day, and a worker that is too old
// serves the old shell from the precache — a document without the manifest
// link, so the browser offers no install of the app (WP-M22-01).
if (typeof navigator.serviceWorker !== 'undefined') {
  void navigator.serviceWorker
    .register('/sw.js')
    .then((registration) => registration.update())
    .catch(() => undefined)
}

// Reports written while offline are replayed on app start and whenever the
// browser comes back online (WP-M2-09a). Internal writes use the same triggers
// (WP-M5-01): reports first, then internal actions, then on-call shift writes
// (WP-M8-15).
void replayOutbox()
  .catch(() => undefined)
  .finally(() => {
    void replayInternalActions()
      .catch(() => undefined)
      .finally(() => {
        void replayShiftActions().catch(() => undefined)
      })
  })

if (typeof window.addEventListener === 'function') {
  window.addEventListener('online', () => {
    void replayOutbox()
      .catch(() => undefined)
      .finally(() => {
        void replayInternalActions()
          .catch(() => undefined)
          .finally(() => {
            void replayShiftActions().catch(() => undefined)
          })
      })
  })
}

installClientLog(router)

createRoot(container).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <I18nextProvider i18n={i18n}>
        <RouterProvider router={router} />
        <ConsentBanner />
      </I18nextProvider>
    </QueryClientProvider>
  </StrictMode>,
)
