import { eq } from 'drizzle-orm'
import fp from 'fastify-plugin'

import {
  BACKGROUND_GRADIENTS,
  DEFAULT_CORNER_RADIUS,
  DEFAULT_GRADIENT_ANGLE,
  MAX_CORNER_RADIUS,
  type BackgroundGradient,
  brandingResponseSchema,
  DEFAULT_ACCENT_COLOR,
  DEFAULT_HISTORY_SORT_DIRECTION,
  displaySettingsResponseSchema,
  PERMISSIONS,
  titleSwitchResponseSchema,
  type HistorySortDirection,
  updateBrandingRequestSchema,
} from '@stoerdesk/shared'
import { requirePermission } from '../auth/requirePermission'
import type { Database } from '../db/client'
import { settings } from '../db/schema'
import { BRANDING_KEY, parseTitleEnabled } from './branding-state'
import { detectImageType } from '../tickets/photos'

/**
 * Public branding settings (`PLAN.md` §14, WP-M2-29 / WP-M4-09).
 *
 * One jsonb row under the key `branding` of the existing `settings` table:
 * `{ companyName, titleEnabled, logo }`. No new table, no migration.
 *
 * `GET /api/v1/settings/branding` — `settings.read`, answers `{ companyName, titleEnabled, logo }`
 * (`''`, `false` and `''` when nothing is configured yet).
 * `PUT /api/v1/settings/branding` — `settings.write`, upserts the row and
 * answers the stored value. A malformed body answers `400 invalid_request`.
 * `logo` is an optional `data:image/jpeg` / `data:image/png` base64 URL (at most
 * `MAX_LOGO_BYTES`); `''` or `null` removes the logo. WP-M2-04c and WP-M9-32 both
 * verify the bytes with `detectImageType` — the claim never wins.
 *
 * The row carries the colour of the internal comment as well (ADR-0034): the
 * administration sets it under „Darstellung", and `GET /api/v1/settings/display`
 * (`ticket.read`) answers it for the ticket view — a colour is no secret.
 *
 * Since ADR-0036 the row carries the accent colour of the interface as well:
 * `accentColor` answers in the branding response for the shell and in the
 * display response beside the internal comment colour. One save of the
 * Darstellung writes the whole row, a body without the colour keeps the stored
 * one, and the shell carries the value into the CSS property `--brand-accent`.
 *
 * The row carries the direction of the history of a ticket as well (WP-M16-24c):
 * the switch under „Darstellung“ steers the events of the history, the key of
 * the row is `historySortDirection`, and a row of an older version with the key
 * `ticketSortDirection` is read as long as the new key is missing.
 */

/**
 * At most 1 MB of logo payload stored in the settings row. The page of the
 * Darstellung shrinks a larger picture in the browser before it is sent, so
 * this cap only stops a client that skips that step.
 */
export const MAX_LOGO_BYTES = 1024 * 1024

/** `data:image/jpeg` / `data:image/png` base64 data URL. */
const LOGO_DATA_URL = /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/

/** A colour of the form `#rrggbb`. */
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/

/** The default colour of the internal comment: a dark red (ADR-0034). */
const DEFAULT_INTERNAL_COMMENT_COLOR = '#7f1d1d'

function storedCompanyName(value: unknown): string {
  return (
    value !== null &&
    value !== undefined &&
    typeof value === 'object' &&
    typeof (value as { companyName?: unknown }).companyName === 'string'
      ? (value as { companyName: string }).companyName
      : ''
  )
}

function storedTitleEnabled(value: unknown): boolean {
  return parseTitleEnabled(value)
}

function storedLogo(value: unknown): string {
  return (
    value !== null &&
    value !== undefined &&
    typeof value === 'object' &&
    typeof (value as { logo?: unknown }).logo === 'string'
      ? (value as { logo: string }).logo
      : ''
  )
}

/**
 * The colour of the internal comment (ADR-0034): the stored value of the row,
 * else the default of the server — a dark red. A row with a value that is no
 * hex colour answers the default as well.
 */
function storedInternalCommentColor(value: unknown): string {
  const color =
    value !== null &&
    value !== undefined &&
    typeof value === 'object' &&
    typeof (value as { internalCommentColor?: unknown }).internalCommentColor === 'string'
      ? (value as { internalCommentColor: string }).internalCommentColor
      : ''

  return HEX_COLOR.test(color) ? color : DEFAULT_INTERNAL_COMMENT_COLOR
}

/**
 * The accent colour of the interface (ADR-0036): the stored value of the row,
 * else the default of the server — the blue the shell painted before. The
 * administration sets it under „Darstellung“ and the shell carries it into
 * `--brand-accent`; a row with a value that is no hex colour answers the
 * default as well.
 */
function storedAccentColor(value: unknown): string {
  const color =
    value !== null &&
    value !== undefined &&
    typeof value === 'object' &&
    typeof (value as { accentColor?: unknown }).accentColor === 'string'
      ? (value as { accentColor: string }).accentColor
      : ''

  return HEX_COLOR.test(color) ? color : DEFAULT_ACCENT_COLOR
}

/**
 * The sort direction of the history of a ticket under „Darstellung“: the stored
 * value of the row, else the default of the server — `'desc'` puts the newest
 * event of the history on top. A row with a value that is not `'asc'` or
 * `'desc'` answers the default.
 *
 * A row of an older version carries the key `ticketSortDirection` (the
 * direction steered the list of the tickets then); it is the fallback as long
 * as the row has no key `historySortDirection` (WP-M16-24c).
 */
function storedHistorySortDirection(value: unknown): HistorySortDirection {
  const row =
    value !== null && value !== undefined && typeof value === 'object'
      ? (value as { historySortDirection?: unknown; ticketSortDirection?: unknown })
      : {}

  for (const candidate of [row.historySortDirection, row.ticketSortDirection]) {
    if (candidate === 'asc' || candidate === 'desc') {
      return candidate
    }
  }

  return DEFAULT_HISTORY_SORT_DIRECTION
}

/** At most 200 kB of app icon payload (WP-M54-03). */
const MAX_ICON_BYTES = 200 * 1024

/** The body of a save: logo and icon base64 encoded, plus the other fields. */
const BRANDING_BODY_LIMIT = Math.ceil((MAX_LOGO_BYTES + MAX_ICON_BYTES) * 1.4) + 64 * 1024

/** `data:image/png` base64 data URL — the app icon is a PNG. */
const ICON_DATA_URL = /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/

/** The string value of a key of the row, else `''`. */
function storedString(value: unknown, key: string): string {
  const field =
    value !== null && value !== undefined && typeof value === 'object'
      ? (value as Record<string, unknown>)[key]
      : undefined

  return typeof field === 'string' ? field : ''
}

/** A stored hex colour of the row, else `''` (WP-M54-03). */
function storedOptionalColor(value: unknown, key: string): string {
  const color = storedString(value, key)

  return HEX_COLOR.test(color) ? color : ''
}

/** The stored gradient kind of the row, else `'none'` (WP-M54-03). */
function storedGradient(value: unknown): BackgroundGradient {
  const kind = storedString(value, 'backgroundGradient')

  return (BACKGROUND_GRADIENTS as readonly string[]).includes(kind) ? (kind as BackgroundGradient) : 'none'
}

/** The stored direction of the linear gradient, else the default (160°). */
function storedGradientAngle(value: unknown): number {
  const angle =
    value !== null && value !== undefined && typeof value === 'object'
      ? (value as Record<string, unknown>).gradientAngle
      : undefined

  return typeof angle === 'number' && Number.isInteger(angle) && angle >= 0 && angle <= 359
    ? angle
    : DEFAULT_GRADIENT_ANGLE
}

/** The stored rounding of the tiles in px, else the default (WP-M75-01). */
function storedCornerRadius(value: unknown): number {
  const radius =
    value !== null && value !== undefined && typeof value === 'object'
      ? (value as Record<string, unknown>).cornerRadius
      : undefined

  return typeof radius === 'number' && Number.isInteger(radius) && radius >= 0 && radius <= MAX_CORNER_RADIUS
    ? radius
    : DEFAULT_CORNER_RADIUS
}

/** The stored app icon of the row, else `''` (WP-M54-03). */
function storedIcon(value: unknown): string {
  const icon = storedString(value, 'icon')

  return ICON_DATA_URL.test(icon) ? icon : ''
}

/** Validates an app icon: a PNG data URL whose bytes are a PNG; `''` removes it. */
function validateIcon(icon: string): string | { code: string; params: Record<string, unknown> } {
  if (icon === '') {
    return ''
  }
  const invalid = { code: 'invalid_request', params: { fields: ['icon'] } }
  if (!ICON_DATA_URL.test(icon)) {
    return invalid
  }
  const buffer = Buffer.from(icon.split(',')[1] ?? '', 'base64')
  if (buffer.byteLength > MAX_ICON_BYTES || detectImageType(buffer)?.mime !== 'image/png') {
    return invalid
  }
  return icon
}

/** The display fields of the row the shell paints with (WP-M54-03). */
function storedLook(value: unknown) {
  return {
    backgroundColor: storedOptionalColor(value, 'backgroundColor'),
    backgroundGradient: storedGradient(value),
    gradientColor: storedOptionalColor(value, 'gradientColor'),
    gradientAngle: storedGradientAngle(value),
    panelColor: storedOptionalColor(value, 'panelColor'),
    cornerRadius: storedCornerRadius(value),
    icon: storedIcon(value),
  }
}

/** Validates an optional logo data URL; `''`/`null`/`undefined` means "remove". */
function validateLogo(logo: unknown): string | { code: string; params: Record<string, unknown> } {
  if (logo === undefined || logo === null || logo === '') {
    return ''
  }
  const match = typeof logo === 'string' ? LOGO_DATA_URL.exec(logo) : null
  if (typeof logo !== 'string' || match === null) {
    return { code: 'invalid_request', params: { fields: ['logo'] } }
  }
  // The claim is the subtype of the prefix. Splitting the whole URL at '/'
  // read a piece of the base64 payload instead (it contains '/'), so every
  // real logo failed the check below.
  const claimed = `image/${match[1]}`
  const payload = logo.slice(logo.indexOf(',') + 1)
  const buffer = Buffer.from(payload, 'base64')
  if (buffer.byteLength > MAX_LOGO_BYTES) {
    return { code: 'invalid_request', params: { fields: ['logo'] } }
  }
  // SEC-019: the bytes win over the claim, like the ticket photos do (WP-M2-04c).
  const detected = detectImageType(buffer)
  if (detected === null || detected.mime !== claimed) {
    return { code: 'invalid_request', params: { fields: ['logo'] } }
  }
  return logo
}

export const settingsBrandingRoutes = fp<{ database: Database['database'] }>(
  async (app, { database }) => {
    app.get(
      '/api/v1/settings/branding',
      { preHandler: requirePermission(database, PERMISSIONS.settings.read) },
      async () => {
        const rows = await database
          .select({ value: settings.value })
          .from(settings)
          .where(eq(settings.key, BRANDING_KEY))
          .limit(1)

        return brandingResponseSchema.parse({
          companyName: storedCompanyName(rows[0]?.value),
          titleEnabled: storedTitleEnabled(rows[0]?.value),
          logo: storedLogo(rows[0]?.value),
          internalCommentColor: storedInternalCommentColor(rows[0]?.value),
          accentColor: storedAccentColor(rows[0]?.value),
          historySortDirection: storedHistorySortDirection(rows[0]?.value),
          ...storedLook(rows[0]?.value),
        })
      },
    )

    /**
     * The display values of the ticket view (ADR-0034): the colour of the
     * internal comment. Every colleague who may read a ticket may read a colour
     * of the presentation, so the route needs no `settings.read` — a colour is
     * no secret.
     */
    app.get(
      '/api/v1/settings/display',
      { preHandler: requirePermission(database, PERMISSIONS.ticket.read) },
      async () => {
        const rows = await database
          .select({ value: settings.value })
          .from(settings)
          .where(eq(settings.key, BRANDING_KEY))
          .limit(1)

        return displaySettingsResponseSchema.parse({
          internalCommentColor: storedInternalCommentColor(rows[0]?.value),
          accentColor: storedAccentColor(rows[0]?.value),
          historySortDirection: storedHistorySortDirection(rows[0]?.value),
        })
      },
    )

    // Whether the installation captures a ticket title at all. The internal
    // creation form needs this before it renders its title field; `ticket.create`
    // is exactly the permission of everyone who may use that form (`reporter_internal`
    // holds it but not `settings.read`), and the flag is already public through
    // the QR resolve, so this route discloses nothing new.
    app.get(
      '/api/v1/settings/title-switch',
      { preHandler: requirePermission(database, PERMISSIONS.ticket.create) },
      async () => {
        const rows = await database
          .select({ value: settings.value })
          .from(settings)
          .where(eq(settings.key, BRANDING_KEY))
          .limit(1)

        return titleSwitchResponseSchema.parse({ titleEnabled: storedTitleEnabled(rows[0]?.value) })
      },
    )

    app.put(
      '/api/v1/settings/branding',
      {
        // The logo and the app icon travel base64 encoded (≈ 4/3 of the
        // bytes) in one body; the default limit of 1 MiB would cut a 1 MB
        // logo off before its own check could answer.
        bodyLimit: BRANDING_BODY_LIMIT,
        preHandler: requirePermission(database, PERMISSIONS.settings.write),
      },
      async (request, reply) => {
        const parsed = updateBrandingRequestSchema.safeParse(request.body)

        if (!parsed.success) {
          return reply.code(400).send({ code: 'invalid_request', params: { fields: ['companyName'] } })
        }

        const logo = validateLogo(parsed.data.logo)
        if (typeof logo === 'object') {
          return reply.code(400).send(logo)
        }

        // A body without the colour keeps the stored one — the page of the
        // Darstellung sends the colour, an older client does not.
        const current = await database
          .select({ value: settings.value })
          .from(settings)
          .where(eq(settings.key, BRANDING_KEY))
          .limit(1)

        const internalCommentColor =
          parsed.data.internalCommentColor ?? storedInternalCommentColor(current[0]?.value)

        // A body without the accent colour keeps the stored one — the page of the
        // Darstellung sends the colour, an older client does not (ADR-0036).
        const accentColor = parsed.data.accentColor ?? storedAccentColor(current[0]?.value)

        // A body without the sort direction keeps the stored one — the page of the
        // Darstellung sends the direction, an older client does not.
        const historySortDirection =
          parsed.data.historySortDirection ?? storedHistorySortDirection(current[0]?.value)

        // The look of the shell (WP-M54-03): a body without a field keeps the stored one.
        const storedLookValues = storedLook(current[0]?.value)
        const icon = validateIcon(parsed.data.icon ?? storedLookValues.icon)
        if (typeof icon === 'object') {
          return reply.code(400).send(icon)
        }

        const row = {
          companyName: parsed.data.companyName,
          titleEnabled: parsed.data.titleEnabled,
          logo,
          internalCommentColor,
          accentColor,
          historySortDirection,
          backgroundColor: parsed.data.backgroundColor ?? storedLookValues.backgroundColor,
          backgroundGradient: parsed.data.backgroundGradient ?? storedLookValues.backgroundGradient,
          gradientColor: parsed.data.gradientColor ?? storedLookValues.gradientColor,
          gradientAngle: parsed.data.gradientAngle ?? storedLookValues.gradientAngle,
          panelColor: parsed.data.panelColor ?? storedLookValues.panelColor,
          cornerRadius: parsed.data.cornerRadius ?? storedLookValues.cornerRadius,
          icon,
        }

        await database
          .insert(settings)
          .values({
            key: BRANDING_KEY,
            value: row,
          })
          .onConflictDoUpdate({
            target: settings.key,
            set: {
              value: row,
              updatedAt: new Date(),
            },
          })

        return brandingResponseSchema.parse(row)
      },
    )
  },
  { name: 'stoerdesk-settings-branding' },
)
