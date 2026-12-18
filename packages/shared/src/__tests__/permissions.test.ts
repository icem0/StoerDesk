import { describe, expect, it } from 'vitest'

import {
  DEFAULT_ROLES,
  PERMISSIONS,
  PERMISSION_KEYS,
  SYSTEM_ROLE_KEYS,
  isPermissionKey,
  type PermissionKey,
  type SystemRoleKey,
} from '../permissions.js'

function catalogValues(): string[] {
  return Object.values(PERMISSIONS).flatMap((group) => Object.values(group))
}

describe('permission catalog', () => {
  it('lists every catalog value exactly once in PERMISSION_KEYS', () => {
    const values = catalogValues()

    expect(PERMISSION_KEYS).toHaveLength(values.length)
    expect([...PERMISSION_KEYS].sort()).toEqual([...values].sort())
    expect(new Set(PERMISSION_KEYS).size).toBe(PERMISSION_KEYS.length)
  })

  it('uses snake_case for multi-word keys and camelCase for the accessors', () => {
    expect(PERMISSIONS.object.regenerateQr).toBe('object.regenerate_qr')
    expect(PERMISSIONS.ticket.photoRead).toBe('ticket.photo.read')
    expect(PERMISSIONS.ticket.photoWrite).toBe('ticket.photo.write')
    expect(PERMISSIONS.object.delete).toBe('object.delete')
    expect(PERMISSIONS.object.import).toBe('object.import')
  })

  it('recognizes catalog keys only', () => {
    expect(isPermissionKey('ticket.review')).toBe(true)
    expect(isPermissionKey('ticket.nonsense')).toBe(false)
    expect(isPermissionKey('admin.everything')).toBe(false)
  })

  it('knows the key of the internal comment', () => {
    expect(PERMISSIONS.ticket.internalComment).toBe('ticket.comment.internal')
    expect(isPermissionKey('ticket.comment.internal')).toBe(true)
  })
})

describe('default roles', () => {
  it('covers exactly the five default roles', () => {
    expect(Object.keys(DEFAULT_ROLES).sort()).toEqual([...SYSTEM_ROLE_KEYS].sort())
  })

  it('grants admin every permission and keeps the matrix sizes of specs/01 §3.3', () => {
    const sizes: Record<SystemRoleKey, number> = {
      reporter_internal: 8,
      office: 23,
      oncall: 19,
      admin: PERMISSION_KEYS.length,
      customer: 2,
    }

    for (const roleKey of SYSTEM_ROLE_KEYS) {
      const granted = DEFAULT_ROLES[roleKey]

      expect(granted).toHaveLength(sizes[roleKey])
      expect(new Set(granted).size).toBe(granted.length)
      expect(granted.every((key) => PERMISSION_KEYS.includes(key))).toBe(true)
    }

    expect([...DEFAULT_ROLES.admin].sort()).toEqual([...PERMISSION_KEYS].sort())
  })

  it('gives the customer his own tickets and his own objects and nothing else', () => {
    expect(DEFAULT_ROLES.customer).toEqual([
      PERMISSIONS.ticket.customerRead,
      PERMISSIONS.object.customerRead,
    ])

    for (const key of DEFAULT_ROLES.customer) {
      expect(DEFAULT_ROLES.reporter_internal).not.toContain(key)
    }

    expect(DEFAULT_ROLES.customer).not.toContain(PERMISSIONS.ticket.read)
    expect(DEFAULT_ROLES.customer).not.toContain(PERMISSIONS.object.read)
    expect(DEFAULT_ROLES.customer).not.toContain(PERMISSIONS.object.assign)
  })

  it('keeps the role matrix free of unknown keys', () => {
    for (const roleKey of SYSTEM_ROLE_KEYS) {
      for (const key of DEFAULT_ROLES[roleKey]) {
        const typed: PermissionKey = key

        expect(isPermissionKey(typed)).toBe(true)
      }
    }
  })

  it('grants the host update to the admin only', () => {
    expect(DEFAULT_ROLES.admin).toContain(PERMISSIONS.system.update)

    for (const roleKey of SYSTEM_ROLE_KEYS) {
      if (roleKey === 'admin') {
        continue
      }

      expect(DEFAULT_ROLES[roleKey]).not.toContain(PERMISSIONS.system.update)
    }
  })

  it('grants the read of the messages of other users to the admin only', () => {
    expect(DEFAULT_ROLES.admin).toContain(PERMISSIONS.notification.readAll)

    for (const roleKey of SYSTEM_ROLE_KEYS) {
      if (roleKey === 'admin') {
        continue
      }

      expect(DEFAULT_ROLES[roleKey]).not.toContain(PERMISSIONS.notification.readAll)
    }
  })

  it('grants the delete of past shifts to the admin only (ADR-0066)', () => {
    expect(PERMISSIONS.oncall.deletePast).toBe('oncall.delete_past')
    expect(DEFAULT_ROLES.admin).toContain(PERMISSIONS.oncall.deletePast)

    for (const roleKey of SYSTEM_ROLE_KEYS) {
      if (roleKey === 'admin') {
        continue
      }

      expect(DEFAULT_ROLES[roleKey]).not.toContain(PERMISSIONS.oncall.deletePast)
    }
  })

  it('grants the internal comment to the distribution and the technician, never to reporter or customer', () => {
    expect(DEFAULT_ROLES.admin).toContain(PERMISSIONS.ticket.internalComment)
    expect(DEFAULT_ROLES.office).toContain(PERMISSIONS.ticket.internalComment)
    expect(DEFAULT_ROLES.oncall).toContain(PERMISSIONS.ticket.internalComment)
    expect(DEFAULT_ROLES.reporter_internal).not.toContain(PERMISSIONS.ticket.internalComment)
    expect(DEFAULT_ROLES.customer).not.toContain(PERMISSIONS.ticket.internalComment)
  })

  it('lets the distribution plan the on-call and the technician close his work', () => {
    expect(DEFAULT_ROLES.office).toEqual(
      expect.arrayContaining([PERMISSIONS.oncall.plan, PERMISSIONS.oncall.admin]),
    )
    expect(DEFAULT_ROLES.oncall).toContain(PERMISSIONS.ticket.close)
    expect(DEFAULT_ROLES.oncall).not.toContain(PERMISSIONS.oncall.plan)
  })

  it('grants the own position to the roles of the house, never to the customer (ADR-0089)', () => {
    expect(DEFAULT_ROLES.admin).toContain(PERMISSIONS.ticket.location)
    expect(DEFAULT_ROLES.office).toContain(PERMISSIONS.ticket.location)
    // The technician of the readiness answers the request of the workflow —
    // without the right he could not answer it at all (WP-M71-04).
    expect(DEFAULT_ROLES.oncall).toContain(PERMISSIONS.ticket.location)

    for (const roleKey of SYSTEM_ROLE_KEYS) {
      if (roleKey === 'admin' || roleKey === 'office' || roleKey === 'oncall') {
        continue
      }

      expect(DEFAULT_ROLES[roleKey]).not.toContain(PERMISSIONS.ticket.location)
    }
  })
})
