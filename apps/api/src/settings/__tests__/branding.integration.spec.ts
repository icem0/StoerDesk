import { eq } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { createSession } from '../../auth/session'
import { migrationsFolder, openTestDatabase } from '../../db/__tests__/helpers/testDatabase'
import * as schema from '../../db/schema'
import { seedRbac } from '../../db/seed-rbac'
import { buildServer } from '../../index'

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped branding settings integration: ${testDatabase.reason}\n`)
}

const { users, roles, userRoles, settings } = schema

type BrandingResponseBody = {
  companyName?: string
  titleEnabled?: boolean
  logo: string
  internalCommentColor?: string
  accentColor?: string
  historySortDirection?: string
}
type ErrorResponseBody = { code?: string; params?: Record<string, unknown> }

function onlyRow<T>(rows: T[], what: string): T {
  const [row] = rows

  if (!row) {
    throw new Error(`expected one ${what}`)
  }

  return row
}

describe.skipIf(testDatabase.status === 'unavailable')(
  'branding settings API — GET and PUT /api/v1/settings/branding (integration)',
  () => {
    const url = testDatabase.status === 'available' ? testDatabase.url : ''
    const client = postgres(url, { max: 2 })
    const db = drizzle(client, { schema })

    let app: FastifyInstance
    let adminId = ''
    let officeId = ''
    let strangerId = ''
    const cookies: Record<'admin' | 'office', string> = { admin: '', office: '' }

    async function userIdFor(email: string): Promise<string> {
      const inserted = await db
        .insert(users)
        .values({ email, passwordHash: 'no-login-for-this-test-user' })
        .returning({ id: users.id })

      return onlyRow(inserted, `user ${email}`).id
    }

    async function roleIdFor(key: string): Promise<string> {
      return onlyRow(
        await db.select({ id: roles.id }).from(roles).where(eq(roles.key, key)),
        key,
      ).id
    }

    async function sessionCookieFor(userId: string): Promise<string> {
      const session = await createSession(db, userId, 1)

      return `session=${session.token}`
    }

    function getBranding(cookie?: string) {
      return app.inject({
        method: 'GET',
        url: '/api/v1/settings/branding',
        headers: cookie === undefined ? {} : { cookie },
      })
    }

    function putBranding(cookie: string, payload: Record<string, unknown>) {
      return app.inject({
        method: 'PUT',
        url: '/api/v1/settings/branding',
        headers: { cookie },
        payload,
      })
    }

    function getDisplay(cookie?: string) {
      return app.inject({
        method: 'GET',
        url: '/api/v1/settings/display',
        headers: cookie === undefined ? {} : { cookie },
      })
    }

    beforeAll(async () => {
      await migrate(db, { migrationsFolder })
      await seedRbac(db)

      adminId = await userIdFor('admin-branding@example.org')
      officeId = await userIdFor('office-branding@example.org')
      // A colleague without a role: the display route needs `ticket.read`.
      strangerId = await userIdFor('stranger-branding@example.org')

      await db.insert(userRoles).values([
        { userId: adminId, roleId: await roleIdFor('admin') },
        { userId: officeId, roleId: await roleIdFor('office') },
      ])

      cookies['admin'] = await sessionCookieFor(adminId)
      cookies['office'] = await sessionCookieFor(officeId)

      process.env.DATABASE_URL = url
      process.env.NODE_ENV = 'test'
      process.env.API_LOG_LEVEL = 'silent'
      process.env.RATE_LIMIT_MAX = '10000'

      app = await buildServer()
    })

    afterAll(async () => {
      await app.close()
      await client.end({ timeout: 2 })

      if (testDatabase.status === 'available') {
        await testDatabase.close()
      }
    })

    it('answers 401 to an anonymous GET', async () => {
      const response = await getBranding()

      expect(response.statusCode).toBe(401)
      expect(response.json<ErrorResponseBody>().code).toBe('session_invalid')
    })

    it('answers 401 to an anonymous PUT', async () => {
      const response = await putBranding('', { companyName: 'Beispiel GmbH' })

      expect(response.statusCode).toBe(401)
    })

    it('refuses the write for a role without settings.write', async () => {
      const get = await getBranding(cookies['office'])
      const put = await putBranding(cookies['office'], { companyName: 'Beispiel GmbH' })

      expect(get.statusCode).toBe(200)
      expect(put.statusCode).toBe(403)
      expect(put.json<ErrorResponseBody>()).toEqual({ code: 'forbidden', params: {} })
    })

    it('answers the empty company name before anything is configured', async () => {
      const response = await getBranding(cookies['admin'])

      expect(response.statusCode).toBe(200)
      expect(response.json<BrandingResponseBody>()).toEqual({ companyName: '', titleEnabled: false, logo: '', internalCommentColor: '#7f1d1d', accentColor: '#0ea5e9', historySortDirection: 'desc', backgroundColor: '', backgroundGradient: 'none', gradientColor: '', gradientAngle: 160, panelColor: '', cornerRadius: 12, icon: '' })
    })

    it('stores and returns the company name', async () => {
      const put = await putBranding(cookies['admin'], { companyName: 'Beispiel GmbH' })

      expect(put.statusCode).toBe(200)
      expect(put.json<BrandingResponseBody>()).toEqual({ companyName: 'Beispiel GmbH', titleEnabled: false, logo: '', internalCommentColor: '#7f1d1d', accentColor: '#0ea5e9', historySortDirection: 'desc', backgroundColor: '', backgroundGradient: 'none', gradientColor: '', gradientAngle: 160, panelColor: '', cornerRadius: 12, icon: '' })

      const get = await getBranding(cookies['admin'])

      expect(get.statusCode).toBe(200)
      expect(get.json<BrandingResponseBody>()).toEqual({ companyName: 'Beispiel GmbH', titleEnabled: false, logo: '', internalCommentColor: '#7f1d1d', accentColor: '#0ea5e9', historySortDirection: 'desc', backgroundColor: '', backgroundGradient: 'none', gradientColor: '', gradientAngle: 160, panelColor: '', cornerRadius: 12, icon: '' })
    })

    it('resets to the empty name', async () => {
      await putBranding(cookies['admin'], { companyName: '' })

      const response = await getBranding(cookies['admin'])

      expect(response.statusCode).toBe(200)
      expect(response.json<BrandingResponseBody>()).toEqual({ companyName: '', titleEnabled: false, logo: '', internalCommentColor: '#7f1d1d', accentColor: '#0ea5e9', historySortDirection: 'desc', backgroundColor: '', backgroundGradient: 'none', gradientColor: '', gradientAngle: 160, panelColor: '', cornerRadius: 12, icon: '' })
    })

    it('rejects a too long name with 400 invalid_request', async () => {
      const response = await putBranding(cookies['admin'], {
        companyName: 'a'.repeat(201),
      })

      expect(response.statusCode).toBe(400)
      expect(response.json<ErrorResponseBody>()).toEqual({
        code: 'invalid_request',
        params: { fields: ['companyName'] },
      })
    })

    it('rejects a missing name with 400 invalid_request', async () => {
      const response = await putBranding(cookies['admin'], {})

      expect(response.statusCode).toBe(400)
      expect(response.json<ErrorResponseBody>()).toEqual({
        code: 'invalid_request',
        params: { fields: ['companyName'] },
      })
    })

    it('answers titleEnabled false before anything is configured', async () => {
      const response = await getBranding(cookies['admin'])

      expect(response.statusCode).toBe(200)
      expect(response.json<BrandingResponseBody>()).toEqual({ companyName: '', titleEnabled: false, logo: '', internalCommentColor: '#7f1d1d', accentColor: '#0ea5e9', historySortDirection: 'desc', backgroundColor: '', backgroundGradient: 'none', gradientColor: '', gradientAngle: 160, panelColor: '', cornerRadius: 12, icon: '' })
    })

    it('stores and returns titleEnabled true', async () => {
      const put = await putBranding(cookies['admin'], { companyName: 'Beispiel GmbH', titleEnabled: true })

      expect(put.statusCode).toBe(200)
      expect(put.json<BrandingResponseBody>()).toEqual({ companyName: 'Beispiel GmbH', titleEnabled: true, logo: '', internalCommentColor: '#7f1d1d', accentColor: '#0ea5e9', historySortDirection: 'desc', backgroundColor: '', backgroundGradient: 'none', gradientColor: '', gradientAngle: 160, panelColor: '', cornerRadius: 12, icon: '' })

      const get = await getBranding(cookies['admin'])

      expect(get.statusCode).toBe(200)
      expect(get.json<BrandingResponseBody>()).toEqual({ companyName: 'Beispiel GmbH', titleEnabled: true, logo: '', internalCommentColor: '#7f1d1d', accentColor: '#0ea5e9', historySortDirection: 'desc', backgroundColor: '', backgroundGradient: 'none', gradientColor: '', gradientAngle: 160, panelColor: '', cornerRadius: 12, icon: '' })
    })

    it('resets titleEnabled to false', async () => {
      await putBranding(cookies['admin'], { companyName: 'Beispiel GmbH', titleEnabled: false })

      const response = await getBranding(cookies['admin'])

      expect(response.statusCode).toBe(200)
      expect(response.json<BrandingResponseBody>()).toEqual({ companyName: 'Beispiel GmbH', titleEnabled: false, logo: '', internalCommentColor: '#7f1d1d', accentColor: '#0ea5e9', historySortDirection: 'desc', backgroundColor: '', backgroundGradient: 'none', gradientColor: '', gradientAngle: 160, panelColor: '', cornerRadius: 12, icon: '' })
    })

    it('rejects a logo whose bytes do not match the claim', async () => {
      const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0x00, 0x00, 0x00])
      const response = await putBranding(
        cookies['admin'],
        { companyName: 'Beispiel GmbH', logo: `data:image/png;base64,${jpeg.toString('base64')}` },
      )

      expect(response.statusCode).toBe(400)
      expect(response.json<ErrorResponseBody>()).toEqual({ code: 'invalid_request', params: { fields: ['logo'] } })
    })

    it('stores a real PNG and a real JPEG logo whose base64 contains a slash', async () => {
      const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from([0xff, 0xff, 0xff])])
      const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0xff, 0xff, 0xfc])
      for (const [mime, bytes] of [['png', png], ['jpeg', jpeg]] as const) {
        const logo = `data:image/${mime};base64,${bytes.toString('base64')}`
        expect(logo.split(',')[1]).toContain('/')
        const response = await putBranding(cookies['admin'], { companyName: 'Beispiel GmbH', logo })

        expect(response.statusCode).toBe(200)
        expect(response.json<BrandingResponseBody>().logo).toBe(logo)
      }
    })

    it('stores a logo of almost 1 MB beside an app icon (one body above the default limit)', async () => {
      const png = Buffer.alloc(1000 * 1024)
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(png)
      const logo = `data:image/png;base64,${png.toString('base64')}`
      const response = await putBranding(cookies['admin'], { companyName: 'Beispiel GmbH', logo })

      expect(response.statusCode).toBe(200)
      expect(response.json<BrandingResponseBody>().logo).toBe(logo)
    })

    it('rejects a logo above 1 MB with the logo error, not a cut-off body', async () => {
      const png = Buffer.alloc(1024 * 1024 + 1)
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(png)
      const response = await putBranding(
        cookies['admin'],
        { companyName: 'Beispiel GmbH', logo: `data:image/png;base64,${png.toString('base64')}` },
      )

      expect(response.statusCode).toBe(400)
      expect(response.json<ErrorResponseBody>()).toEqual({ code: 'invalid_request', params: { fields: ['logo'] } })
    })

    it('answers the default colour of the internal comment', async () => {
      const response = await getDisplay(cookies['admin'])

      expect(response.statusCode).toBe(200)
      expect(response.json<{ internalCommentColor?: string }>().internalCommentColor).toBe('#7f1d1d')
    })

    it('stores the colour of the internal comment and answers it for the ticket view', async () => {
      const put = await putBranding(cookies['admin'], {
        companyName: 'Beispiel GmbH',
        internalCommentColor: '#450a0a',
      })

      expect(put.statusCode).toBe(200)
      expect(put.json<BrandingResponseBody>().internalCommentColor).toBe('#450a0a')

      const display = await getDisplay(cookies['office'])

      expect(display.statusCode).toBe(200)
      expect(display.json<{ internalCommentColor?: string }>().internalCommentColor).toBe('#450a0a')
    })

    it('keeps the stored colour when the body carries none', async () => {
      const put = await putBranding(cookies['admin'], { companyName: 'Beispiel GmbH' })

      expect(put.statusCode).toBe(200)
      expect(put.json<BrandingResponseBody>().internalCommentColor).toBe('#450a0a')
    })

    it('rejects a colour that is no hex value', async () => {
      const response = await putBranding(cookies['admin'], {
        companyName: 'Beispiel GmbH',
        internalCommentColor: 'darkred',
      })

      expect(response.statusCode).toBe(400)
      expect(response.json<ErrorResponseBody>().code).toBe('invalid_request')
    })

    it('answers the default accent colour of the interface', async () => {
      const branding = await getBranding(cookies['admin'])

      expect(branding.statusCode).toBe(200)
      expect(branding.json<BrandingResponseBody>().accentColor).toBe('#0ea5e9')

      const display = await getDisplay(cookies['office'])

      expect(display.statusCode).toBe(200)
      expect(display.json<{ accentColor?: string }>().accentColor).toBe('#0ea5e9')
    })

    it('stores the accent colour and answers it for the shell and the view', async () => {
      const put = await putBranding(cookies['admin'], {
        companyName: 'Beispiel GmbH',
        accentColor: '#0f766e',
      })

      expect(put.statusCode).toBe(200)
      expect(put.json<BrandingResponseBody>().accentColor).toBe('#0f766e')

      const branding = await getBranding(cookies['admin'])

      expect(branding.statusCode).toBe(200)
      expect(branding.json<BrandingResponseBody>()).toEqual({
        companyName: 'Beispiel GmbH',
        titleEnabled: false,
        logo: '',
        internalCommentColor: '#450a0a',
        accentColor: '#0f766e',
        historySortDirection: 'desc',
        backgroundColor: '',
        backgroundGradient: 'none',
        gradientColor: '',
        gradientAngle: 160,
        panelColor: '',
        cornerRadius: 12,
        icon: '',
      })

      const display = await getDisplay(cookies['office'])

      expect(display.statusCode).toBe(200)
      expect(display.json<{ accentColor?: string }>().accentColor).toBe('#0f766e')
    })

    it('keeps the stored accent colour when the body carries none', async () => {
      const put = await putBranding(cookies['admin'], { companyName: 'Beispiel GmbH' })

      expect(put.statusCode).toBe(200)
      expect(put.json<BrandingResponseBody>().accentColor).toBe('#0f766e')
    })

    it('rejects an accent colour that is no hex value', async () => {
      const response = await putBranding(cookies['admin'], {
        companyName: 'Beispiel GmbH',
        accentColor: 'teal',
      })

      expect(response.statusCode).toBe(400)
      expect(response.json<ErrorResponseBody>().code).toBe('invalid_request')
    })

    it('answers 403 to the display route for a colleague without ticket.read', async () => {
      const response = await getDisplay(await sessionCookieFor(strangerId))

      expect(response.statusCode).toBe(403)
      expect(response.json<ErrorResponseBody>().code).toBe('forbidden')
    })

    it('reads the direction of a row of an older version and writes the new key', async () => {
      const oldRow = {
        companyName: 'Beispiel GmbH',
        titleEnabled: false,
        logo: '',
        internalCommentColor: '#7f1d1d',
        accentColor: '#0ea5e9',
        ticketSortDirection: 'asc',
      }

      await db
        .insert(settings)
        .values({ key: 'branding', value: oldRow })
        .onConflictDoUpdate({ target: settings.key, set: { value: oldRow, updatedAt: new Date() } })

      const branding = await getBranding(cookies['admin'])

      expect(branding.statusCode).toBe(200)
      expect(branding.json<BrandingResponseBody>().historySortDirection).toBe('asc')

      const display = await getDisplay(cookies['office'])

      expect(display.statusCode).toBe(200)
      expect(display.json<{ historySortDirection?: string }>().historySortDirection).toBe('asc')

      const put = await putBranding(cookies['admin'], { companyName: 'Beispiel GmbH' })

      expect(put.statusCode).toBe(200)
      expect(put.json<BrandingResponseBody>().historySortDirection).toBe('asc')

      const stored = onlyRow(
        await db.select({ value: settings.value }).from(settings).where(eq(settings.key, 'branding')).limit(1),
        'branding row',
      ).value as Record<string, unknown>

      expect(stored.historySortDirection).toBe('asc')
      expect(stored).not.toHaveProperty('ticketSortDirection')

      await putBranding(cookies['admin'], { companyName: 'Beispiel GmbH', historySortDirection: 'desc', backgroundColor: '', backgroundGradient: 'none', gradientColor: '', gradientAngle: 160, panelColor: '', cornerRadius: 12, icon: '' })
    })
    it('stores the background, the gradient and the app icon of the look (WP-M54-03)', async () => {
      const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00])
      const icon = `data:image/png;base64,${png.toString('base64')}`
      const put = await putBranding(cookies['admin'], {
        companyName: 'Beispiel GmbH',
        backgroundColor: '#123456',
        backgroundGradient: 'radial',
        gradientColor: '#abcdef',
        gradientAngle: 45,
        icon,
      })

      expect(put.statusCode).toBe(200)
      expect(put.json<BrandingResponseBody>()).toMatchObject({
        backgroundColor: '#123456',
        backgroundGradient: 'radial',
        gradientColor: '#abcdef',
        gradientAngle: 45,
        icon,
      })

      // A body without the look keeps it.
      const kept = await putBranding(cookies['admin'], { companyName: 'Beispiel GmbH' })
      expect(kept.json<BrandingResponseBody>()).toMatchObject({ backgroundGradient: 'radial', gradientAngle: 45, icon })

      // An angle outside 0–359 is refused.
      const badAngle = await putBranding(cookies['admin'], { companyName: 'Beispiel GmbH', gradientAngle: 360 })
      expect(badAngle.statusCode).toBe(400)

      // An icon whose bytes are no PNG is refused.
      const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0x00, 0x00, 0x00])
      const refused = await putBranding(cookies['admin'], {
        companyName: 'Beispiel GmbH',
        icon: `data:image/png;base64,${jpeg.toString('base64')}`,
      })
      expect(refused.statusCode).toBe(400)
      expect(refused.json<ErrorResponseBody>()).toEqual({ code: 'invalid_request', params: { fields: ['icon'] } })

      // `''` resets every part of the look.
      const reset = await putBranding(cookies['admin'], {
        companyName: 'Beispiel GmbH',
        backgroundColor: '',
        backgroundGradient: 'none',
        gradientColor: '',
        icon: '',
      })
      expect(reset.json<BrandingResponseBody>()).toMatchObject({ backgroundColor: '', backgroundGradient: 'none', icon: '' })
    })

    it('stores the rounding of the tiles and keeps it without the field (WP-M75-01)', async () => {
      const put = await putBranding(cookies['admin'], { companyName: 'Beispiel GmbH', cornerRadius: 0 })
      expect(put.statusCode).toBe(200)
      expect(put.json<BrandingResponseBody>()).toMatchObject({ cornerRadius: 0 })

      const kept = await putBranding(cookies['admin'], { companyName: 'Beispiel GmbH' })
      expect(kept.json<BrandingResponseBody>()).toMatchObject({ cornerRadius: 0 })

      const tooRound = await putBranding(cookies['admin'], { companyName: 'Beispiel GmbH', cornerRadius: 25 })
      expect(tooRound.statusCode).toBe(400)

      await putBranding(cookies['admin'], { companyName: 'Beispiel GmbH', cornerRadius: 12 })
    })
  },
)
