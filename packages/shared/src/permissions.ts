/**
 * Permission catalog and the default role matrix — the single source of truth for
 * the database seed, the API guards and the UI (`specs/01-rbac.md` §3.3, §3.4).
 * Multi-word keys use snake_case; the key value is the permission string itself.
 */
export const PERMISSIONS = {
  ticket: {
    read: 'ticket.read',
    create: 'ticket.create',
    review: 'ticket.review',
    assign: 'ticket.assign',
    offer: 'ticket.offer',
    claim: 'ticket.claim',
    accept: 'ticket.accept',
    decline: 'ticket.decline',
    acknowledge: 'ticket.acknowledge',
    close: 'ticket.close',
    reopen: 'ticket.reopen',
    cancel: 'ticket.cancel',
    delete: 'ticket.delete',
    comment: 'ticket.comment',
    /**
     * The internal comment — the note of the colleagues that never reaches the
     * customer (ADR-0034). The distribution and the technician hold it by
     * default; the administration may grant it to any other role.
     */
    internalComment: 'ticket.comment.internal',
    photoRead: 'ticket.photo.read',
    photoWrite: 'ticket.photo.write',
    /**
     * The own tickets of the customer (`specs/19-customer-portal.md` §19.1,
     * ADR-0053): the tickets whose customer is the signed-in user. The key
     * belongs to the role `customer` only.
     */
    customerRead: 'ticket.customer.read',
    /**
     * The own position of a colleague (`specs/20-location-sharing.md` §20.5,
     * ADR-0089): the right to share **his own** position. The roles `admin`,
     * `office` (Bereitschafts-Distribution) and `oncall` (Service-Mitarbeiter)
     * carry it, the role `customer` never does.
     */
    location: 'ticket.location',
  },
  object: {
    read: 'object.read',
    write: 'object.write',
    delete: 'object.delete',
    regenerateQr: 'object.regenerate_qr',
    import: 'object.import',
    /**
     * The own objects of the customer (`specs/19-customer-portal.md` §19.1,
     * ADR-0053) — the objects of his assignments.
     */
    customerRead: 'object.customer.read',
    /**
     * The assignment of a trained person to an object
     * (`specs/19-customer-portal.md` §19.2, ADR-0053).
     */
    assign: 'object.assign',
  },
  oncall: {
    read: 'oncall.read',
    plan: 'oncall.plan',
    confirm: 'oncall.confirm',
    swap: 'oncall.swap',
    admin: 'oncall.admin',
    readNames: 'oncall.read_names',
    /**
     * The delete of a shift of the past that holds its place in the history
     * (ADR-0066): a confirmed, swapped or published shift that started. The
     * key belongs to no default role except `admin`: the administration
     * grants it to a role or to a colleague, and the interface asks three
     * times before the delete.
     */
    deletePast: 'oncall.delete_past',
  },
  user: {
    read: 'user.read',
    write: 'user.write',
  },
  role: {
    read: 'role.read',
    write: 'role.write',
  },
  settings: {
    read: 'settings.read',
    write: 'settings.write',
  },
  apikey: {
    read: 'apikey.read',
    write: 'apikey.write',
  },
  stats: {
    read: 'stats.read',
    export: 'stats.export',
  },
  notification: {
    read: 'notification.read',
    write: 'notification.write',
    readAll: 'notification.read_all',
  },
  system: {
    update: 'system.update',
  },
  /** The audit log of the installation (ADR-0075): admins only. */
  log: {
    read: 'log.read',
    write: 'log.write',
  },
  /** The protocol of the instance (ADR-0071): who did what, and when. */
  audit: {
    read: 'audit.read',
  },
} as const

type PermissionGroups = typeof PERMISSIONS
type PermissionValue<T> = T[keyof T]

export type PermissionKey = PermissionValue<{
  [K in keyof PermissionGroups]: PermissionValue<PermissionGroups[K]>
}>

export const PERMISSION_KEYS: PermissionKey[] = [
  PERMISSIONS.ticket.read,
  PERMISSIONS.ticket.create,
  PERMISSIONS.ticket.review,
  PERMISSIONS.ticket.assign,
  PERMISSIONS.ticket.offer,
  PERMISSIONS.ticket.claim,
  PERMISSIONS.ticket.accept,
  PERMISSIONS.ticket.decline,
  PERMISSIONS.ticket.acknowledge,
  PERMISSIONS.ticket.close,
  PERMISSIONS.ticket.reopen,
  PERMISSIONS.ticket.cancel,
  PERMISSIONS.ticket.delete,
  PERMISSIONS.ticket.comment,
  PERMISSIONS.ticket.internalComment,
  PERMISSIONS.ticket.photoRead,
  PERMISSIONS.ticket.photoWrite,
  PERMISSIONS.ticket.customerRead,
  PERMISSIONS.ticket.location,
  PERMISSIONS.object.read,
  PERMISSIONS.object.write,
  PERMISSIONS.object.delete,
  PERMISSIONS.object.regenerateQr,
  PERMISSIONS.object.import,
  PERMISSIONS.object.customerRead,
  PERMISSIONS.object.assign,
  PERMISSIONS.oncall.read,
  PERMISSIONS.oncall.plan,
  PERMISSIONS.oncall.confirm,
  PERMISSIONS.oncall.swap,
  PERMISSIONS.oncall.admin,
  PERMISSIONS.oncall.readNames,
  PERMISSIONS.oncall.deletePast,
  PERMISSIONS.user.read,
  PERMISSIONS.user.write,
  PERMISSIONS.role.read,
  PERMISSIONS.role.write,
  PERMISSIONS.settings.read,
  PERMISSIONS.settings.write,
  PERMISSIONS.apikey.read,
  PERMISSIONS.apikey.write,
  PERMISSIONS.stats.read,
  PERMISSIONS.stats.export,
  PERMISSIONS.notification.read,
  PERMISSIONS.notification.write,
  PERMISSIONS.notification.readAll,
  PERMISSIONS.system.update,
  PERMISSIONS.log.read,
  PERMISSIONS.log.write,
  PERMISSIONS.audit.read,
]

/**
 * The default roles of a new installation (`specs/01-rbac.md` §3.1). They are a
 * bootstrap: the seed creates them once, afterwards the administration owns
 * them. The keys are internal and stay stable; the label is what people see:
 *
 * - `admin` — Administration, always every right.
 * - `office` — Bereitschafts-Distribution: the on-call manager. Plans and
 *   assigns the shifts, maintains the on-call pools and distributes the
 *   tickets to the technicians.
 * - `oncall` — Service-Mitarbeiter: the technician of the on-call pool.
 * - `reporter_internal` — Meldender Mitarbeiter: reports malfunctions.
 * - `customer` — Kunde: his own tickets and objects only.
 */
export const SYSTEM_ROLE_KEYS = [
  'reporter_internal',
  'office',
  'oncall',
  'admin',
  /**
   * The customer of an installation (`specs/19-customer-portal.md` §19.1,
   * ADR-0053): he sees his own tickets and his own objects and nothing else.
   */
  'customer',
] as const

export type SystemRoleKey = (typeof SYSTEM_ROLE_KEYS)[number]

/**
 * Bezeichnung der Standardrollen in beiden Sprachen. Der Seed legt sie bei der
 * Erstinstallation an; danach pflegt die Administration sie über die Rollen-API.
 */
export const SYSTEM_ROLE_LABELS: Record<SystemRoleKey, { de: string; en: string }> = {
  reporter_internal: { de: 'Meldender Mitarbeiter', en: 'Reporting staff member' },
  office: { de: 'Bereitschafts-Distribution', en: 'On-call distribution' },
  oncall: { de: 'Service-Mitarbeiter', en: 'Service technician' },
  admin: { de: 'Administration', en: 'Administration' },
  customer: { de: 'Kunde', en: 'Customer' },
}

/** Permission set of the default roles, seeded into `role_permissions` once. */
export const DEFAULT_ROLES: Record<SystemRoleKey, PermissionKey[]> = {
  /** Meldender Mitarbeiter: reports, adds photos and comments, follows up. */
  reporter_internal: [
    PERMISSIONS.ticket.read,
    PERMISSIONS.ticket.create,
    PERMISSIONS.ticket.comment,
    PERMISSIONS.ticket.photoRead,
    PERMISSIONS.ticket.photoWrite,
    PERMISSIONS.object.read,
    PERMISSIONS.notification.read,
    PERMISSIONS.notification.write,
  ],
  /**
   * Bereitschafts-Distribution: the on-call manager. Plans, assigns and
   * publishes the shifts, maintains the pools, decides swaps, and distributes
   * the tickets to the technicians up to the close.
   */
  office: [
    PERMISSIONS.ticket.read,
    PERMISSIONS.ticket.create,
    PERMISSIONS.ticket.review,
    PERMISSIONS.ticket.assign,
    PERMISSIONS.ticket.offer,
    PERMISSIONS.ticket.close,
    PERMISSIONS.ticket.reopen,
    PERMISSIONS.ticket.cancel,
    PERMISSIONS.ticket.comment,
    PERMISSIONS.ticket.internalComment,
    PERMISSIONS.ticket.photoRead,
    PERMISSIONS.ticket.photoWrite,
    /**
     * The distribution may share its own position too
     * (`specs/20-location-sharing.md` §20.5, ADR-0089) — the right belongs to
     * the roles of the house, never to the customer.
     */
    PERMISSIONS.ticket.location,
    PERMISSIONS.object.read,
    PERMISSIONS.oncall.read,
    PERMISSIONS.oncall.plan,
    PERMISSIONS.oncall.admin,
    PERMISSIONS.oncall.readNames,
    PERMISSIONS.user.read,
    PERMISSIONS.settings.read,
    PERMISSIONS.stats.read,
    PERMISSIONS.notification.read,
    PERMISSIONS.notification.write,
  ],
  /**
   * Service-Mitarbeiter: the technician of the on-call pool. Takes, accepts,
   * declines and acknowledges tickets, closes the work he finished, and
   * confirms and swaps his own shifts.
   */
  oncall: [
    PERMISSIONS.ticket.read,
    PERMISSIONS.ticket.claim,
    PERMISSIONS.ticket.accept,
    PERMISSIONS.ticket.decline,
    PERMISSIONS.ticket.acknowledge,
    PERMISSIONS.ticket.close,
    PERMISSIONS.ticket.comment,
    PERMISSIONS.ticket.internalComment,
    PERMISSIONS.ticket.photoRead,
    PERMISSIONS.ticket.photoWrite,
    /**
     * The technician shares his own position too
     * (`specs/20-location-sharing.md` §20.5, ADR-0089) — without the right he
     * could not answer the request of the workflow at all.
     */
    PERMISSIONS.ticket.location,
    PERMISSIONS.object.read,
    PERMISSIONS.oncall.read,
    PERMISSIONS.oncall.readNames,
    PERMISSIONS.oncall.confirm,
    PERMISSIONS.oncall.swap,
    PERMISSIONS.settings.read,
    PERMISSIONS.notification.read,
    PERMISSIONS.notification.write,
  ],
  admin: [...PERMISSION_KEYS],
  /**
   * The customer of an installation (`specs/19-customer-portal.md` §19.1,
   * ADR-0053): his own tickets and his own objects — nothing else. The
   * internal routes answer `403 forbidden` for him.
   */
  customer: [PERMISSIONS.ticket.customerRead, PERMISSIONS.object.customerRead],
}

export function isPermissionKey(value: string): value is PermissionKey {
  return (PERMISSION_KEYS as string[]).includes(value)
}
