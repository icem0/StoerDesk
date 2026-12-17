import { describe, expect, it } from 'vitest'

import { DEFAULT_LEGAL_DATA, type LegalData, legalCompleteness } from '../schemas/legal'
import { renderImprint, renderLegalFooterLines, renderPrivacy, type LegalLive } from '../legal-render'

const data: LegalData = {
  ...DEFAULT_LEGAL_DATA,
  provider: {
    ...DEFAULT_LEGAL_DATA.provider,
    name: 'Muster GmbH',
    legalForm: 'GmbH',
    street: 'Weg 2',
    postalCode: '1010',
    city: 'Wien',
    country: 'Österreich',
    email: 'info@example.org',
    phone: '+43 1 1',
    registerCourt: 'Handelsgericht Wien',
    registerNumber: 'FN 1',
    vatId: 'ATU1',
  },
  authority: { name: 'DSB', url: '' },
}

const live: LegalLive = {
  contactRetentionMonths: 24,
  photoRetentionMonths: 12,
  locationRetentionMonths: 3,
  logRetentionDays: 90,
  auditRetentionDays: 365,
  throttleRetentionDays: 30,
  channels: [{ kind: 'ntfy', host: 'ntfy.sh' }],
}

describe('legal render', () => {
  it('reports nothing for an empty instance and never invents a value', () => {
    const imprint = renderImprint(DEFAULT_LEGAL_DATA, 'de')
    const rows = imprint.sections.flatMap((s) => s.rows)
    expect(rows).toEqual([])
    expect(legalCompleteness(DEFAULT_LEGAL_DATA).complete).toBe(false)
  })

  it('renders the entered provider data in the imprint', () => {
    const values = renderImprint(data, 'en').sections.flatMap((s) => s.rows.map((r) => r.value))
    expect(values).toContain('Muster GmbH')
    expect(values).toContain('Handelsgericht Wien')
    expect(values).toContain('info@example.org')
  })

  it('states the transfer to a third country when the public ntfy service is used', () => {
    const privacy = renderPrivacy(data, live, 'de')
    const transfer = privacy.sections.find((s) => s.id === 'transfer')
    expect(transfer?.paragraphs[0]).toContain('Kapitel V')
  })

  it('names the window of the positions in the retention section', () => {
    const privacy = renderPrivacy(data, { ...live, locationRetentionMonths: 7 }, 'de')
    const retention = privacy.sections.find((s) => s.id === 'retention')
    expect(retention?.items.join(' ')).toContain('Standorte von Kollegen werden 7 Monate')
  })

  it('uses the full override instead of the generated sections', () => {
    const custom = { ...data, imprint: { ...data.imprint, de: { addition: '', override: 'Nur Text' } } }
    const imprint = renderImprint(custom, 'de')
    expect(imprint.sections).toHaveLength(1)
    expect(imprint.sections[0]?.paragraphs).toEqual(['Nur Text'])
  })

  it('builds the mail footer from the entered lines only', () => {
    const lines = renderLegalFooterLines(data, 'de')
    expect(lines[0]).toBe('Muster GmbH, GmbH')
    expect(lines).toContain('Handelsgericht Wien, FN 1')
    expect(renderLegalFooterLines(DEFAULT_LEGAL_DATA, 'de')).toEqual([])
  })
})
