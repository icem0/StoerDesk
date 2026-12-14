import { createHmac } from 'node:crypto'

import { createChallenge, randomInt, verifySolution } from 'altcha-lib'
import { deriveKey } from 'altcha-lib/algorithms/sha'
import type { Challenge, Payload } from 'altcha-lib/types'
import fp from 'fastify-plugin'

/**
 * Altcha proof-of-work primitives of the public report path
 * (`specs/06-report-form.md` §7.6, WP-M2-07b, WP-M60-14).
 *
 * A captcha is only ever asked for a **suspicious** report — WP-M2-07 counts the
 * reports per IP and per QR token, WP-M2-07c decides — so this module only issues a
 * SHA-256 proof of work and verifies the solved payload: no API key, no third-party
 * reputation check, no invisible mode. `altcha-lib` 2 speaks the **v2 protocol**: the
 * challenge is `{ parameters, signature }` and the `altcha` web component of the form
 * answers with `{ challenge, solution }`, the shape `altchaVerificationSchema` of the
 * shared package validates.
 *
 * The challenge runs in deterministic mode: the server picks a secret counter between
 * 1 and `ALTCHA_MAX_NUMBER` and only the key derived from it opens the challenge, so
 * `ALTCHA_MAX_NUMBER` stays the difficulty it was in v1. The expiry is part of the
 * signed parameters: without it a single solved payload could be replayed for every
 * later report of that IP or token.
 */

/** Same envelope as the report route (`PLAN.md` §3): code plus params, never text. */
class AltchaRouteError extends Error {
  readonly statusCode: number
  readonly code: string
  readonly params: Record<string, unknown>

  constructor(statusCode: number, code: string, params: Record<string, unknown> = {}) {
    super(code)
    this.name = 'AltchaRouteError'
    this.statusCode = statusCode
    this.code = code
    this.params = params
  }
}

/** The challenge the client receives — the v2 object `altcha-lib` creates. */
export type AltchaChallenge = Challenge

/** The solved payload: the challenge without a code challenge plus the found solution. */
export type AltchaPayload = Payload

/** A solved payload stays usable for this long — as long as the suspicion window. */
export const ALTCHA_CHALLENGE_TTL_MS = 10 * 60 * 1000

/** One SHA-256 round per attempt: the counter alone sets the work, like in v1. */
const ALTCHA_ALGORITHM = 'SHA-256'
const ALTCHA_COST = 1

/**
 * The second key of deterministic mode signs the expected derived key. It is derived
 * from `ALTCHA_SECRET`, so an installation keeps a single captcha setting.
 */
function keySignatureSecretOf(secret: string): string {
  return createHmac('sha256', secret).update('altcha-key-signature').digest('hex')
}

/** Issues one SHA-256 proof of work signed with `secret`; `maxNumber` is its difficulty. */
export async function createAltchaChallenge(
  secret: string,
  maxNumber: number,
  ttlMs = ALTCHA_CHALLENGE_TTL_MS,
): Promise<AltchaChallenge> {
  return createChallenge({
    algorithm: ALTCHA_ALGORITHM,
    cost: ALTCHA_COST,
    counter: randomInt(maxNumber),
    deriveKey,
    expiresAt: new Date(Date.now() + ttlMs),
    hmacSignatureSecret: secret,
    hmacKeySignatureSecret: keySignatureSecretOf(secret),
  })
}

/**
 * Checks the HMAC signature of the challenge parameters, the expiry and the derived
 * key of the solution (`specs/06-report-form.md` §7.6). Never throws for a malformed
 * payload — the caller only sees `true`/`false`.
 */
export async function verifyAltchaPayload(
  payload: AltchaPayload,
  secret: string,
): Promise<boolean> {
  if (secret === '') {
    return false
  }

  try {
    const result = await verifySolution({
      challenge: payload.challenge,
      solution: payload.solution,
      deriveKey,
      hmacSignatureSecret: secret,
      hmacKeySignatureSecret: keySignatureSecretOf(secret),
    })

    return result.verified
  } catch {
    return false
  }
}

export type PublicAltchaRouteOptions = {
  secret: string
  maxNumber: number
}

export const publicAltchaRoutes = fp<PublicAltchaRouteOptions>(
  async (app, { secret, maxNumber }) => {
    // Unauthenticated like every public route; the captcha is only fetched after the
    // server answered `400 captcha_required` (WP-M2-07d), never before.
    app.post('/api/v1/public/altcha/challenge', async (_request, reply) => {
      if (secret === '') {
        // Not configured: the form never shows a widget, WP-M2-07c stores a
        // suspicious report with `suspected_spam` instead of asking for one.
        throw new AltchaRouteError(404, 'altcha_not_configured', {})
      }

      return reply.code(200).send(await createAltchaChallenge(secret, maxNumber))
    })
  },
  { name: 'public-altcha-routes' },
)
