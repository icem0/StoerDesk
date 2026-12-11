import Fastify from 'fastify'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { notFoundHandler, ROUTE_NOT_FOUND } from '../notFound'

/**
 * The answer of an unknown route (area E of the audit): the envelope of the API,
 * never the route pattern of Fastify and never the request URI.
 */

describe('notFoundHandler', () => {
  const app = Fastify()

  beforeAll(async () => {
    app.setNotFoundHandler(notFoundHandler)

    await app.ready()
  })

  afterAll(async () => {
    await app.close()
  })

  it('answers an unknown GET with the error envelope', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/admin/logs' })

    expect(response.statusCode).toBe(404)
    expect(response.json()).toEqual({ code: ROUTE_NOT_FOUND, params: {} })
  })

  it('answers an unknown write of the same path the same way', async () => {
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      const response = await app.inject({ method, url: '/api/v1/admin/logs' })

      expect(response.statusCode).toBe(404)
      expect(response.json()).toEqual({ code: ROUTE_NOT_FOUND, params: {} })
    }
  })

  it('does not echo the request URI of an unknown path', async () => {
    const secret = 'stoerdesk-7c1a4b8e9d0c1b2a'
    const response = await app.inject({ method: 'GET', url: `/api/v1/public/tickets/${secret}/status` })
    const body = response.body

    expect(response.statusCode).toBe(404)
    expect(body).not.toContain(secret)
    expect(body).not.toContain('not found')
    expect(response.json()).toEqual({ code: ROUTE_NOT_FOUND, params: {} })
  })
})
