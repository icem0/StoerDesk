import { eq } from 'drizzle-orm'

import type { Env } from '../config/env'
import type { Database } from '../db/client'
import { notificationChannels } from '../db/schema'
import { pollDeviceLogin, startDeviceLogin, GraphError, type DeviceLogin } from './channels/m365'
import { publicSettings, readEffectiveChannel, recordEmailProof } from './config'

type Db = Database['database']

/**
 * The one-time sign-in of the delegated Microsoft 365 way (ADR-0070): the
 * administration starts it, types the code at Microsoft and the instance keeps
 * the refresh token as the write-only secret of the mailbox. The pending code
 * lives in the memory of the server for its ten to fifteen minutes — a restart
 * only means "start again".
 */
interface Pending {
  deviceCode: string
  tenantId: string
  clientId: string
  expiresAt: number
}

let pending: Pending | undefined

/** Starts the sign-in of the saved tenant and client; the code never leaves the server. */
export async function startM365Signin(
  database: Db,
  env: Env,
  fetchImpl?: typeof fetch,
): Promise<Pick<DeviceLogin, 'userCode' | 'verificationUri' | 'expiresIn' | 'interval'>> {
  const effective = await readEffectiveChannel(database, env, 'email')
  const tenantId = effective.config.tenantId ?? ''
  const clientId = effective.config.clientId ?? ''

  if (tenantId === '' || clientId === '') {
    throw new GraphError('m365_incomplete', 'Tenant or client is missing')
  }

  const login = await startDeviceLogin(tenantId, clientId, fetchImpl)

  pending = { deviceCode: login.deviceCode, tenantId, clientId, expiresAt: Date.now() + login.expiresIn * 1000 }

  return {
    userCode: login.userCode,
    verificationUri: login.verificationUri,
    expiresIn: login.expiresIn,
    interval: login.interval,
  }
}

/**
 * Asks once whether the user finished the sign-in. On success the refresh token
 * becomes the secret of the mailbox, the account becomes the sender, and every
 * earlier proof is withdrawn — the new connection must pass a test send first.
 */
export async function completeM365Signin(
  database: Db,
  env: Env,
  fetchImpl?: typeof fetch,
): Promise<{ status: 'pending' } | { status: 'signed_in'; account: string }> {
  if (pending === undefined || pending.expiresAt < Date.now()) {
    pending = undefined

    throw new GraphError('m365_signin_expired', 'No sign-in is waiting')
  }

  let result

  try {
    result = await pollDeviceLogin(pending.tenantId, pending.clientId, pending.deviceCode, fetchImpl)
  } catch (error) {
    pending = undefined

    throw error
  }

  if (result.status === 'pending') {
    return { status: 'pending' }
  }

  pending = undefined

  const [row] = await database
    .select({ config: notificationChannels.config })
    .from(notificationChannels)
    .where(eq(notificationChannels.kind, 'email'))
    .limit(1)

  const config = {
    ...publicSettings(row?.config ?? {}),
    transport: 'm365',
    m365Auth: 'delegated',
    account: result.account,
    from: result.account,
  }

  await database
    .insert(notificationChannels)
    .values({ kind: 'email', name: 'email', enabled: true, config, secret: result.refreshToken })
    .onConflictDoUpdate({
      target: notificationChannels.kind,
      set: { config, secret: result.refreshToken, updatedAt: new Date() },
    })

  await recordEmailProof(database, env, false)

  return { status: 'signed_in', account: result.account }
}
