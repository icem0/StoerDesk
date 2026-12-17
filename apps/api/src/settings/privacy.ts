import { eq } from 'drizzle-orm'

import { LOCATION_RETENTION_MONTHS_DEFAULT } from '@stoerdesk/shared'

import type { Database } from '../db/client'
import { settings } from '../db/schema'

/**
 * Privacy retention settings (`specs/14-nfr.md` §15.2, ADR-0014 decision 1,
 * WP-M10-15, WP-M71-06).
 *
 * The three retention windows are stored as separate jsonb rows in the `settings`
 * table under `privacy.contact_retention_months`,
 * `privacy.photo_retention_months` and `privacy.location_retention_months` and
 * fall back to the 24-month defaults of `PLAN.md` §15 — the positions fall back
 * to three months (`specs/20-location-sharing.md` §20.9, ADR-0089 decision 8).
 * Every window counts from the **closing of the ticket**, the start the instance
 * uses for the contacts and the photos.
 */

/** Settings keys of the three retention windows. */
export const CONTACT_RETENTION_MONTHS_KEY = 'privacy.contact_retention_months'
export const PHOTO_RETENTION_MONTHS_KEY = 'privacy.photo_retention_months'
export const LOCATION_RETENTION_MONTHS_KEY = 'privacy.location_retention_months'

/** Defaults of `PLAN.md` §15 when no row is configured. */
export const DEFAULT_RETENTION_MONTHS = 24

/**
 * The default of the window of the positions (`specs/20-location-sharing.md`
 * §20.9): three months — the shared constant of the contract of the answer.
 */
export const DEFAULT_LOCATION_RETENTION_MONTHS = LOCATION_RETENTION_MONTHS_DEFAULT

/**
 * A configured window is a whole number of months; a row below one month falls
 * back to the default so a misconfigured window can never anonymise live data.
 */
export const MINIMUM_RETENTION_MONTHS = 1

type Db = Database['database']

async function readSetting(database: Db, key: string): Promise<unknown> {
  const rows = await database
    .select({ value: settings.value })
    .from(settings)
    .where(eq(settings.key, key))
    .limit(1)

  return rows[0]?.value
}

function retentionMonthsOf(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= MINIMUM_RETENTION_MONTHS
    ? value
    : fallback
}

export type PrivacyRetentionSettings = {
  contactRetentionMonths: number
  photoRetentionMonths: number
  /** The window of the positions of the colleagues (§20.9). */
  locationRetentionMonths: number
}

/** The windows an administration writes — every window it leaves out keeps its value. */
export type PrivacyRetentionInput = Partial<PrivacyRetentionSettings>

/**
 * Reads the three retention windows from `settings`, answering the 24-month
 * defaults of `PLAN.md` §15 — three months for the positions (§20.9) — where no
 * row exists or a row is malformed.
 */
export async function readPrivacyRetentionSettings(
  database: Db,
): Promise<PrivacyRetentionSettings> {
  const [contact, photo, location] = await Promise.all([
    readSetting(database, CONTACT_RETENTION_MONTHS_KEY),
    readSetting(database, PHOTO_RETENTION_MONTHS_KEY),
    readSetting(database, LOCATION_RETENTION_MONTHS_KEY),
  ])

  return {
    contactRetentionMonths: retentionMonthsOf(contact, DEFAULT_RETENTION_MONTHS),
    photoRetentionMonths: retentionMonthsOf(photo, DEFAULT_RETENTION_MONTHS),
    locationRetentionMonths: retentionMonthsOf(location, DEFAULT_LOCATION_RETENTION_MONTHS),
  }
}

/**
 * Upserts the retention windows in one transaction and answers the effective
 * values; an omitted window keeps its current value or default.
 */
export async function storePrivacyRetentionSettings(
  database: Db,
  retention?: PrivacyRetentionInput,
): Promise<PrivacyRetentionSettings> {
  const rows: { key: string; value: number }[] = []

  if (retention?.contactRetentionMonths !== undefined) {
    rows.push({ key: CONTACT_RETENTION_MONTHS_KEY, value: retention.contactRetentionMonths })
  }

  if (retention?.photoRetentionMonths !== undefined) {
    rows.push({ key: PHOTO_RETENTION_MONTHS_KEY, value: retention.photoRetentionMonths })
  }

  if (retention?.locationRetentionMonths !== undefined) {
    rows.push({ key: LOCATION_RETENTION_MONTHS_KEY, value: retention.locationRetentionMonths })
  }

  if (rows.length > 0) {
    await database.transaction(async (tx) => {
      for (const row of rows) {
        await tx
          .insert(settings)
          .values({ key: row.key, value: row.value })
          .onConflictDoUpdate({
            target: settings.key,
            set: { value: row.value, updatedAt: new Date() },
          })
      }
    })
  }

  return await readPrivacyRetentionSettings(database)
}
