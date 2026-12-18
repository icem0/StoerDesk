import { describe, expect, it } from 'vitest'

import { statusMarkersOf } from '../timeline-markers'

const at = (minute: number) => new Date(Date.UTC(2026, 11, 17, 8, minute))

describe('the milestones of the timeline', () => {
  it('are the changes of the status, each with the new status', () => {
    const markers = statusMarkersOf([
      { type: 'created', payload: {}, createdAt: at(0) },
      { type: 'comment', payload: { text: 'Hallo' }, createdAt: at(1) },
      { type: 'review_started', payload: {}, createdAt: at(2) },
      { type: 'work_order_set', payload: { fields: [] }, createdAt: at(3) },
      // The action „Statuswechsel“ of the same press sets the same status again.
      { type: 'work_order_set', payload: { to: 'WORK_ORDER_CREATED' }, createdAt: at(3) },
      { type: 'escalation_note', payload: { to: 'ASSIGNED' }, createdAt: at(4) },
      { type: 'escalated', payload: { stage: 'remind' }, createdAt: at(5) },
      { type: 'acknowledged', payload: {}, createdAt: at(6) },
    ])

    expect(markers).toEqual([
      { type: 'created', at: at(0).toISOString(), status: 'NEW' },
      { type: 'review_started', at: at(2).toISOString(), status: 'IN_REVIEW' },
      { type: 'work_order_set', at: at(3).toISOString(), status: 'WORK_ORDER_CREATED' },
      { type: 'escalation_note', at: at(4).toISOString(), status: 'ASSIGNED' },
      { type: 'acknowledged', at: at(6).toISOString(), status: 'ACKNOWLEDGED' },
    ])
  })

  it('show a reopened ticket again in its first status', () => {
    const markers = statusMarkersOf([
      { type: 'created', payload: {}, createdAt: at(0) },
      { type: 'closed', payload: {}, createdAt: at(1) },
      { type: 'reopened', payload: {}, createdAt: at(2) },
    ])

    expect(markers.map((marker) => marker.status)).toEqual(['NEW', 'CLOSED', 'NEW'])
  })
})
