import { DEFAULT_LEGAL_DATA } from '@stoerdesk/shared'

/** A legal data set that passes `legalCompleteness` (ADR-0081). Fictional values only. */
const DATA = {
  ...DEFAULT_LEGAL_DATA,
  provider: {
    ...DEFAULT_LEGAL_DATA.provider,
    name: 'Muster Betrieb GmbH',
    street: 'Hauptstraße 1',
    postalCode: '1010',
    city: 'Wien',
    country: 'Österreich',
    email: 'kontakt@example.org',
    phone: '+43 1 000000',
    vatId: 'ATU00000000',
  },
  authority: { name: 'Datenschutzbehörde', url: 'https://www.dsb.gv.at' },
}

/** The stored `legal` settings value. */
export const COMPLETE_LEGAL = { data: DATA, version: 1, updatedAt: null }
