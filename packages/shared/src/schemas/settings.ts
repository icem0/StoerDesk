import { z } from 'zod'

import { notificationChannelKindSchema } from './notification.js'

/** The default rounding of the corners of the tiles in px (WP-M75-01). */
export const DEFAULT_CORNER_RADIUS = 12

/** The roundest corner of a tile in px (WP-M75-01). */
export const MAX_CORNER_RADIUS = 24

/**
 * Public branding of the GUI (`PLAN.md` §14, WP-M2-29). One jsonb row under the
 * key `branding` of the existing `settings` table: `{ companyName }`.
 *
 * `companyName` is what an admin configures in the administration
 * (WP-M2-30). The empty string means "no company name configured — show the
 * product name alone" (WP-M2-31).
 *
 * `logo` (WP-M4-09) is an optional base64 data URL of the company logo. The
 * empty string means "no logo — show only the product name / company name".
 */

export const brandingResponseSchema = z.object({
  companyName: z.string().max(80),
  titleEnabled: z.boolean(),
  logo: z.string(),
  /**
   * The colour of the internal comment (ADR-0034): the background of the field
   * and of the entry in the history. A hex value of the form `#rrggbb`.
   */
  internalCommentColor: z.string(),
  /**
   * The accent colour of the interface (ADR-0036): the active menu entry, the
   * links of the settings menu, the focus ring and the unread badge. A value of
   * the instance, configured under „Darstellung“ and defaulting to the blue of
   * the shell (`DEFAULT_ACCENT_COLOR`).
   */
  accentColor: z.string(),
  /**
   * The sort direction of the history of a ticket under „Darstellung“: `'desc'`
   * puts the newest event of the history on top, `'asc'` the oldest one.
   * Defaults to `'desc'`.
   */
  historySortDirection: z.enum(['asc', 'desc']),
  /**
   * The background of the interface (WP-M54-03): a hex colour the shell mixes
   * into the dark and the light page as a tint, so the text stays readable.
   * `''` keeps the plain page of the theme.
   */
  backgroundColor: z.string(),
  /** The gradient over the background (WP-M54-03): none, linear or radial. */
  backgroundGradient: z.enum(['none', 'linear', 'radial']),
  /** The second colour of the gradient; `''` uses the accent colour. */
  gradientColor: z.string(),
  /** The direction of the linear gradient in degrees, 0–359 (0 runs upwards); default 160. */
  gradientAngle: z.number().int().min(0).max(359),
  /** The colour of the frames of the pages and sections (WP-M55-01); `''` keeps the neutral frame. */
  panelColor: z.string(),
  /** The rounding of the corners of every tile in px, 0–24 (WP-M75-01); default 12. */
  cornerRadius: z.number().int().min(0).max(MAX_CORNER_RADIUS),
  /** The app icon (WP-M54-03): a square PNG data URL for the tab and the home screen; `''` keeps the product icon. */
  icon: z.string(),
})

/** The kinds of the background gradient of the interface (WP-M54-03). */
export const BACKGROUND_GRADIENTS = ['none', 'linear', 'radial'] as const

export type BackgroundGradient = (typeof BACKGROUND_GRADIENTS)[number]

/** The default direction of the linear gradient: from the top left down to the bottom right. */
export const DEFAULT_GRADIENT_ANGLE = 160

/** The default sort direction of the history of a ticket: the newest event on top. */
export const DEFAULT_HISTORY_SORT_DIRECTION: 'asc' | 'desc' = 'desc'

/** The sort direction of the history of a ticket under „Darstellung“. */
export type HistorySortDirection = 'asc' | 'desc'

/** The default colour of the internal comment: a dark red (ADR-0034). */
export const DEFAULT_INTERNAL_COMMENT_COLOR = '#7f1d1d'

/** A colour of the form `#rrggbb`. */
export const hexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/)

/** The default accent colour of the interface: the blue of the shell (ADR-0036). */
export const DEFAULT_ACCENT_COLOR = '#0ea5e9'

/**
 * The display values of the ticket view: every colleague who may read a ticket
 * may read a colour of the presentation, so the route needs no `settings.read`.
 * The accent colour of the interface (ADR-0036) travels here as well, because a
 * colour of the presentation is no secret and the shell needs both colours.
 */
export const displaySettingsResponseSchema = z.object({
  internalCommentColor: z.string(),
  accentColor: z.string(),
  /** The sort direction of the history of a ticket under „Darstellung“. */
  historySortDirection: z.enum(['asc', 'desc']),
})

/** Whether the installation captures a ticket title at all (`PLAN.md` §14, WP-M9-24). */
export const titleSwitchResponseSchema = z.object({
  titleEnabled: z.boolean(),
})

export type TitleSwitchResponse = z.infer<typeof titleSwitchResponseSchema>

export const updateBrandingRequestSchema = z.object({
  companyName: z.string().trim().max(80),
  titleEnabled: z.boolean().default(false),
  logo: z.string().optional(),
  /** The colour of the internal comment; a body without it keeps the stored one. */
  internalCommentColor: hexColorSchema.optional(),
  /** The accent colour of the interface (ADR-0036); a body without it keeps it. */
  accentColor: hexColorSchema.optional(),
  /** The sort direction of the history of a ticket; a body without it keeps the stored one. */
  historySortDirection: z.enum(['asc', 'desc']).optional(),
  /** The background tint (WP-M54-03); `''` removes it, a body without it keeps it. */
  backgroundColor: z.union([hexColorSchema, z.literal('')]).optional(),
  /** The gradient kind (WP-M54-03); a body without it keeps it. */
  backgroundGradient: z.enum(['none', 'linear', 'radial']).optional(),
  /** The second colour of the gradient; `''` means the accent colour. */
  gradientColor: z.union([hexColorSchema, z.literal('')]).optional(),
  /** The direction of the linear gradient in degrees; a body without it keeps it. */
  gradientAngle: z.number().int().min(0).max(359).optional(),
  /** The colour of the frames (WP-M55-01); `''` removes it, a body without it keeps it. */
  panelColor: z.union([hexColorSchema, z.literal('')]).optional(),
  /** The rounding of the tiles in px (WP-M75-01); a body without it keeps it. */
  cornerRadius: z.number().int().min(0).max(MAX_CORNER_RADIUS).optional(),
  /** The app icon as a PNG data URL; `''` removes it, a body without it keeps it. */
  icon: z.string().optional(),
})

export type BrandingResponse = z.infer<typeof brandingResponseSchema>
export type UpdateBrandingRequest = z.infer<typeof updateBrandingRequestSchema>
export type DisplaySettingsResponse = z.infer<typeof displaySettingsResponseSchema>

/** The mandatory minimum channels of critical tickets (`WP-M14-18`). */
export const minimumChannelsResponseSchema = z.object({
  channels: z.array(notificationChannelKindSchema),
})

export type MinimumChannelsResponse = z.infer<typeof minimumChannelsResponseSchema>

/**
 * The colours of the kinds of notification (WP-M54-06): one `#rrggbb` per
 * kind of the inbox — ticket, readiness, system. A colour of the presentation
 * is no secret, every signed-in user reads it for the inbox.
 */
export const notificationColorsSchema = z.object({
  ticket: hexColorSchema,
  oncall: hexColorSchema,
  system: hexColorSchema,
})

export type NotificationColors = z.infer<typeof notificationColorsSchema>

/** The default colours of the kinds: sky for tickets, emerald for the readiness, slate for the system. */
export const DEFAULT_NOTIFICATION_COLORS: NotificationColors = {
  ticket: '#0ea5e9',
  oncall: '#10b981',
  system: '#64748b',
}
