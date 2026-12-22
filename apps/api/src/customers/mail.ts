import { eq } from 'drizzle-orm'

import { emailUsable, readEmailChannelConfiguration, storeRefreshToken } from '../notifications/config'
import { sendEmailNotification, type EmailConfig } from '../notifications/channels/email'
import type { Env } from '../config/env'
import type { Database } from '../db/client'
import { notificationChannels } from '../db/schema'

/**
 * The mails of the customer portal (`specs/19-customer-portal.md` §19.3,
 * ADR-0054, ADR-0046): the confirmation of the registration and the link of
 * the forgotten password.
 *
 * The mailbox of the instance is the row of the channel — the row wins over
 * the environment (ADR-0046). The registration exists only when the mailbox
 * has a host and a sender: without them there is no way to reach the
 * customer, and an account nobody can confirm is an account nobody can use.
 */

type Db = Database['database']

/** The effective mailbox of the instance — the row wins over the environment. */
export interface Mailbox {
  config: EmailConfig
  /** `true` when the mailbox can send a mail at all and a test send verified it (ADR-0077). */
  available: boolean
  /**
   * `true` when the mailbox is **cleanly set up** (`specs/19-customer-portal.md`
   * §19.13, ADR-0062): the channel exists, it is enabled, the host is set, the
   * sender is an address, the login is complete and a test send verified the
   * mailbox (ADR-0077). The registration of a
   * customer needs it — a mailbox that cannot deliver cannot confirm an
   * account.
   */
  ready: boolean
  /** The reasons why the mailbox is not ready — the administration names them. */
  reasons: string[]
}

/** Reads the mailbox of the instance and answers whether it can send. */
export async function readMailbox(database: Db, env: Env): Promise<Mailbox> {
  // One reader of the mailbox settings for the notification adapter and the portal
  // (ADR-0069 §4): the row wins over the environment.
  const effective = await readEmailChannelConfiguration(database, env)
  const settings = effective.config

  const [row] = await database
    .select({ enabled: notificationChannels.enabled })
    .from(notificationChannels)
    .where(eq(notificationChannels.kind, 'email'))
    .limit(1)

  const transport = settings.transport === 'm365' ? 'm365' : 'smtp'
  const host = settings.host ?? ''
  const from = settings.from ?? ''

  const config: EmailConfig = {
    to: [],
    transport,
    tenantId: settings.tenantId ?? '',
    clientId: settings.clientId ?? '',
    authMode: settings.authMode === 'delegated' ? 'delegated' : 'app',
    onRefreshToken: (token: string) => storeRefreshToken(database, token),
    host,
    port: Number(settings.port ?? env.SMTP_PORT),
    secure: (settings.secure ?? 'false') === 'true',
    user: settings.user ?? '',
    password: effective.secret,
    from,
    displayName: settings.displayName ?? '',
    templates: {
      ticket: settings.templateTicket ?? '',
      readiness: settings.templateReadiness ?? '',
      test: settings.templateTest ?? '',
      registration: settings.templateRegistration ?? '',
      passwordReset: settings.templatePasswordReset ?? '',
      customerTicket: settings.templateCustomerTicket ?? '',
    },
  }

  // §19.13 (ADR-0062): the reasons why the mailbox is not cleanly set up.
  const reasons: string[] = []

  if (row === undefined) {
    reasons.push('channel_missing')
  } else if (!row.enabled) {
    reasons.push('channel_disabled')
  }

  if (transport === 'm365') {
    if ((settings.tenantId ?? '') === '' || (settings.clientId ?? '') === '') {
      reasons.push('m365_missing')
    }

    if (effective.secret === '') {
      reasons.push('password_missing')
    }
  } else {
    if (host === '') {
      reasons.push('host_missing')
    }

    if (config.user !== '' && effective.secret === '') {
      reasons.push('password_missing')
    }
  }

  // The gate of ADR-0077: a mailbox that no test send has verified sends nothing.
  if (!effective.verified) {
    reasons.push('not_verified')
  }

  if (from === '') {
    reasons.push('sender_missing')
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(from)) {
    reasons.push('sender_invalid')
  }

  return {
    config,
    available: emailUsable(settings, effective.secret) && effective.verified,
    ready: reasons.length === 0,
    reasons,
  }
}

/**
 * Sends the confirmation of a registration. The body names the account and
 * carries the link — the link is the only secret of the registration.
 */
export async function sendRegistrationMail(
  mailbox: Mailbox,
  address: string,
  link: string,
  locale: 'de' | 'en',
): Promise<void> {
  const body =
    locale === 'en'
      ? `Welcome to the customer portal of the installation.\n\nYour account is ready. Please set your password over this link:\n${link}\n\nThe link is valid for 24 hours.`
      : `Willkommen im Kundenportal der Installation.\n\nIhr Konto ist angelegt. Bitte setzen Sie Ihr Passwort über diesen Link:\n${link}\n\nDer Link ist 24 Stunden gültig.`

  await sendEmailNotification(
    { ...mailbox.config, to: [address] },
    {
      title: locale === 'en' ? 'Your account of the customer portal' : 'Ihr Konto im Kundenportal',
      body,
      kind: 'registration',
      params: { link, email: address },
    },
    '',
  )
}

/** Sends the link of the forgotten password. */
export async function sendPasswordResetMail(
  mailbox: Mailbox,
  address: string,
  link: string,
  locale: 'de' | 'en',
): Promise<void> {
  const body =
    locale === 'en'
      ? `A new password was requested for your account.\n\nPlease set a new password over this link:\n${link}\n\nThe link is valid for 24 hours. If you did not ask for it, you can ignore this mail.`
      : `Für Ihr Konto wurde ein neues Passwort angefordert.\n\nBitte setzen Sie ein neues Passwort über diesen Link:\n${link}\n\nDer Link ist 24 Stunden gültig. Wenn Sie das nicht waren, ignorieren Sie diese E-Mail.`

  await sendEmailNotification(
    { ...mailbox.config, to: [address] },
    {
      title:
        locale === 'en'
          ? 'Your new password of the customer portal'
          : 'Ihr neues Passwort im Kundenportal',
      body,
      kind: 'password_reset',
      params: { link, email: address },
    },
    '',
  )
}
