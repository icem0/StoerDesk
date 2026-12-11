import type { FastifyReply, FastifyRequest } from 'fastify'

/**
 * The answer of an unknown route (area E of the audit). The handler of
 * Fastify names the route pattern of the request and interpolates the request URI
 * into it, which hands the internal route table of the API to any caller that
 * walks the paths and lets one request amplify its own answer. This handler
 * answers the envelope of the API (`{ code, params }`) and logs the method and
 * the machine code only — the URI may carry a capability token (SEC-011 class).
 */

export const ROUTE_NOT_FOUND = 'route_not_found'

/** The `404` envelope of an unknown route, for every method. */
export function notFoundHandler(request: FastifyRequest, reply: FastifyReply) {
  request.log.warn({ code: ROUTE_NOT_FOUND, method: request.method })

  return reply.code(404).send({ code: ROUTE_NOT_FOUND, params: {} })
}
