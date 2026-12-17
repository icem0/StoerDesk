import { WORKFLOW_EVENT_STATUS, isWorkflowEvent } from './workflow'

/** A milestone of the timeline: a change of the status, at the moment it happened. */
export type StatusMarker = { type: string; at: string; status: string }

type MarkerEvent = { type: string; payload: unknown; createdAt: Date }

/** The status an event sets, or `undefined` for an event that sets none. */
function statusOf(event: MarkerEvent): string | undefined {
  const payload =
    typeof event.payload === 'object' && event.payload !== null
      ? (event.payload as Record<string, unknown>)
      : {}

  // The action „Statuswechsel“ writes the status it set (`to`); the arrival
  // of a ticket starts with the status of the report, `NEW` by default.
  if (typeof payload.to === 'string' && payload.to !== '') {
    return payload.to
  }

  if (event.type === 'created') {
    return typeof payload.status === 'string' && payload.status !== '' ? payload.status : 'NEW'
  }

  return isWorkflowEvent(event.type) ? WORKFLOW_EVENT_STATUS[event.type] : undefined
}

/**
 * The milestones of the timeline are the changes of the status (Matthias,
 * 2026-12-17): the first status of the ticket and every later event that
 * leaves it in another status, each with the new status, so the dot on the
 * axis carries the colour of that status. An event that keeps the status (a
 * second press, a comment) is no milestone. The events come oldest first.
 */
export function statusMarkersOf(events: readonly MarkerEvent[]): StatusMarker[] {
  const markers: StatusMarker[] = []
  let current: string | undefined

  for (const event of events) {
    const next = statusOf(event)

    if (next === undefined || next === current) {
      continue
    }

    markers.push({ type: event.type, at: event.createdAt.toISOString(), status: next })
    current = next
  }

  return markers
}
