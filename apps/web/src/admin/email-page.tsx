import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'

import type {
  ChannelConfigurationListResponse,
  ChannelTestResponse,
  M365LoginPollResponse,
  M365LoginStartResponse,
  NotificationDeliveryListResponse,
} from '@stoerdesk/shared'
import { ApiError, apiFetch } from '../lib/api'
import { usePermission } from '../auth/usePermission'
import { AdminLayout } from '../components/admin-layout'
import { HelpPopover } from '../components/help-popover'
import { helpTriggerClass } from '../components/help-trigger'
import { makeReasonOf } from './channel-form-parts'

/**
 * The mailbox of the instance (`specs/10-notifications.md` §11.5a, §11.12,
 * ADR-0046): the administration of the e-mail channel.
 *
 * The page holds the SMTP connection, the sender with its display name, the
 * templates of the messages, the test mail to an address and the log of the
 * last deliveries. The configuration lives in the row of the channel — the
 * row wins over the environment (§11.2) — and the page reads and writes it
 * over the channel administration of §11.11.
 *
 * The body of every mail is HTML with the ticket link (§11.5); the templates
 * are plain texts with the placeholders of §11.5a, the server renders them.
 */

const jsonHeaders = { 'content-type': 'application/json' }

interface MailConfig {
  /** The way to send (ADR-0069): standard SMTP or Microsoft 365 over Graph. */
  transport: 'smtp' | 'm365'
  /** Microsoft 365: the app with a client secret, or a signed-in user (delegated, ADR-0072). */
  authMode: 'app' | 'delegated'
  tenantId: string
  clientId: string
  host: string
  port: string
  secure: string
  user: string
  from: string
  displayName: string
  templates: {
    ticket: string
    readiness: string
    test: string
    registration: string
    passwordReset: string
    customerTicket: string
  }
}

/** The empty configuration of the mailbox. */
const emptyConfig: MailConfig = {
  transport: 'smtp',
  authMode: 'app',
  tenantId: '',
  clientId: '',
  host: '',
  port: '587',
  secure: 'false',
  user: '',
  from: '',
  displayName: '',
  templates: {
    ticket: '',
    readiness: '',
    test: '',
    registration: '',
    passwordReset: '',
    customerTicket: '',
  },
}

/** The configuration of the e-mail channel out of the answer of the channels. */
function configOf(channels: ChannelConfigurationListResponse['channels']): MailConfig {
  const channel = channels.find((entry) => entry.kind === 'email')

  if (channel === undefined) {
    return emptyConfig
  }

  return {
    transport: channel.config.transport === 'm365' ? 'm365' : 'smtp',
    authMode: channel.config.authMode === 'delegated' ? 'delegated' : 'app',
    tenantId: channel.config.tenantId ?? '',
    clientId: channel.config.clientId ?? '',
    host: channel.config.host ?? '',
    port: channel.config.port ?? '587',
    secure: channel.config.secure ?? 'false',
    user: channel.config.user ?? '',
    from: channel.config.from ?? '',
    displayName: channel.config.displayName ?? '',
    templates: {
      ticket: channel.config.templateTicket ?? '',
      readiness: channel.config.templateReadiness ?? '',
      test: channel.config.templateTest ?? '',
      registration: channel.config.templateRegistration ?? '',
      passwordReset: channel.config.templatePasswordReset ?? '',
      customerTicket: channel.config.templateCustomerTicket ?? '',
    },
  }
}

/**
 * The text of a request that never reached the mail server: the machine code of
 * the API has a text in the settings namespace, a code without a text names
 * itself (WP-M41-01).
 */
function testErrorText(error: unknown, translate: (key: string) => string): string {
  const code = error instanceof ApiError && typeof error.code === 'string' ? error.code : 'unknown'
  const key = `settings:admin.channels.errors.${code}`
  const translated = translate(key)

  return translated === key ? translate('settings:admin.channels.errors.unknown') : translated
}

export function EmailPage() {
  const { t } = useTranslation('common')
  const { t: st } = useTranslation('settings')
  const reasonOf = makeReasonOf(st)
  const queryClient = useQueryClient()
  const mayRead = usePermission('notification.read')
  const mayWrite = usePermission('notification.write')

  const channels = useQuery({
    queryKey: ['admin-channels'],
    queryFn: () => apiFetch<ChannelConfigurationListResponse>('/v1/admin/channels'),
    retry: false,
    enabled: mayRead,
  })

  /** The log of the last deliveries of the mailbox (ADR-0046, §11.8). */
  const deliveries = useQuery({
    queryKey: ['mailDeliveries'],
    queryFn: () =>
      apiFetch<NotificationDeliveryListResponse>(
        '/v1/admin/notifications/deliveries?channel=email',
      ),
    enabled: mayRead,
    retry: false,
  })

  const [values, setValues] = useState<MailConfig | null>(null)
  const [testAddress, setTestAddress] = useState('')
  /** The write-only secret: the SMTP password or the client secret of Microsoft 365. */
  const [secret, setSecret] = useState('')

  const config = values ?? configOf(channels.data?.channels ?? [])
  const mailbox = (channels.data?.channels ?? []).find((entry) => entry.kind === 'email')
  const secretSet = mailbox?.secretSet === true
  const isM365 = config.transport === 'm365'
  const isDelegated = isM365 && config.authMode === 'delegated'
  /** Signed in once the stored way is the delegated one and a token is stored. */
  const storedDelegated =
    configOf(channels.data?.channels ?? []).authMode === 'delegated' && secretSet

  const [login, setLogin] = useState<M365LoginStartResponse | null>(null)
  const [loginResult, setLoginResult] = useState<M365LoginPollResponse | null>(null)

  const startLogin = useMutation({
    mutationFn: () =>
      apiFetch<M365LoginStartResponse>('/v1/admin/channels/email/m365/login', {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({
          tenantId: config.tenantId.trim(),
          clientId: config.clientId.trim(),
        }),
      }),
    onSuccess: (started) => {
      setLoginResult(null)
      setLogin(started)
    },
  })

  // While the code is shown, ask the server once per interval whether the user finished.
  useEffect(() => {
    if (login === null) {
      return undefined
    }

    const timer = window.setTimeout(
      () => {
        apiFetch<M365LoginPollResponse>('/v1/admin/channels/email/m365/login/poll', {
          method: 'POST',
          headers: jsonHeaders,
          body: '{}',
        })
          .then((result) => {
            if (result.state === 'pending') {
              setLogin({ ...login })
              return
            }

            setLogin(null)
            setLoginResult(result)

            if (result.state === 'done') {
              setValues(null)
              void queryClient.invalidateQueries({ queryKey: ['admin-channels'] })
            }
          })
          .catch(() => {
            setLogin(null)
            setLoginResult({ state: 'failed', code: 'm365_login_failed' })
          })
      },
      Math.max(1, login.interval) * 1000,
    )

    return () => window.clearTimeout(timer)
  }, [login, queryClient])

  const save = useMutation({
    mutationFn: ({ config, secret }: { config: MailConfig; secret: string }) =>
      apiFetch<{ kind: string }>('/v1/admin/channels/email', {
        method: 'PATCH',
        headers: jsonHeaders,
        body: JSON.stringify({
          enabled: true,
          // An empty secret leaves the stored one untouched (write-only, §11.2).
          ...(secret === '' ? {} : { secret }),
          config: {
            transport: config.transport,
            authMode: config.authMode,
            tenantId: config.tenantId,
            clientId: config.clientId,
            host: config.host,
            port: config.port,
            secure: config.secure,
            user: config.user,
            from: config.from,
            displayName: config.displayName,
            templateTicket: config.templates.ticket,
            templateReadiness: config.templates.readiness,
            templateTest: config.templates.test,
            templateRegistration: config.templates.registration,
            templatePasswordReset: config.templates.passwordReset,
            templateCustomerTicket: config.templates.customerTicket,
          },
        }),
      }),
    onSuccess: () => {
      setValues(null)
      setSecret('')
      void queryClient.invalidateQueries({ queryKey: ['admin-channels'] })
    },
  })

  const sendTest = useMutation({
    mutationFn: (address: string) =>
      apiFetch<ChannelTestResponse>('/v1/admin/channels/email/test', {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({ address }),
      }),
    // A successful test verifies the mailbox (ADR-0077): the state is read again.
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-channels'] })
    },
  })

  function update(
    field: Exclude<keyof MailConfig, 'templates' | 'transport' | 'authMode'>,
    value: string,
  ): void {
    setValues({ ...config, [field]: value })
  }

  function updateTemplate(field: keyof MailConfig['templates'], value: string): void {
    setValues({ ...config, templates: { ...config.templates, [field]: value } })
  }

  return (
    <AdminLayout>
      <Link
        className="back-link"
        to="/settings"
      >
        {t('branding.back')}
      </Link>

      <div className="mt-2 flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">{st('admin.email.title')}</h1>
        <Link
          className="mt-1 inline-block text-xs text-sky-300 underline hover:text-sky-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          to="/admin/channels"
        >
          {st('admin.email.channelsLink')}
        </Link>
      </div>

      {!mayRead ? (
        <p className="mt-6 text-sm text-amber-400">{st('admin.email.forbidden')}</p>
      ) : (
        <div className="mt-6 flex flex-col gap-6">
          <section className="flex flex-col gap-3 panel p-4">
            <div className="flex items-center gap-1">
              <h2 className="text-lg font-semibold">
                {isM365 ? st('admin.email.m365Connection') : st('admin.email.connection')}
              </h2>
              {isM365 ? (
                <HelpPopover
                  className={helpTriggerClass}
                  topic={st('admin.email.m365Connection')}
                  text={st('admin.email.m365Help')}
                />
              ) : null}
            </div>

            <fieldset className="flex flex-col gap-1 text-sm" disabled={!mayWrite}>
              <legend className="mb-1 flex items-center gap-1">
                {st('admin.email.transport')}
                <HelpPopover
                  className={helpTriggerClass}
                  topic={st('admin.email.transport')}
                  text={st('admin.email.transportHint')}
                />
              </legend>
              <label className="flex items-center gap-2" htmlFor="email-transport-smtp">
                <input
                  checked={!isM365}
                  id="email-transport-smtp"
                  name="email-transport"
                  onChange={() => setValues({ ...config, transport: 'smtp' })}
                  type="radio"
                />
                {st('admin.email.transportSmtp')}
              </label>
              <label className="flex items-center gap-2" htmlFor="email-transport-m365">
                <input
                  checked={isM365}
                  id="email-transport-m365"
                  name="email-transport"
                  onChange={() => setValues({ ...config, transport: 'm365' })}
                  type="radio"
                />
                {st('admin.email.transportM365')}
              </label>
            </fieldset>

            {isM365 ? (
              <>
                <fieldset className="flex flex-col gap-1 text-sm" disabled={!mayWrite}>
                  <legend className="mb-1 flex items-center gap-1">
                    {st('admin.email.authMode')}
                    <HelpPopover
                      className={helpTriggerClass}
                      topic={st('admin.email.authMode')}
                      text={st('admin.email.authModeHint')}
                    />
                  </legend>
                  <label className="flex items-center gap-2" htmlFor="email-auth-app">
                    <input
                      checked={!isDelegated}
                      id="email-auth-app"
                      name="email-auth-mode"
                      onChange={() => setValues({ ...config, authMode: 'app' })}
                      type="radio"
                    />
                    {st('admin.email.authModeApp')}
                  </label>
                  <label className="flex items-center gap-2" htmlFor="email-auth-delegated">
                    <input
                      checked={isDelegated}
                      id="email-auth-delegated"
                      name="email-auth-mode"
                      onChange={() => setValues({ ...config, authMode: 'delegated' })}
                      type="radio"
                    />
                    {st('admin.email.authModeDelegated')}
                  </label>
                </fieldset>

                <div className="flex items-end gap-1">
                  <label
                    className="flex min-w-0 flex-1 flex-col gap-1 text-sm"
                    htmlFor="email-tenant-id"
                  >
                    {st('admin.email.tenantId')}
                    <input
                      className="rounded bg-slate-950 p-2"
                      disabled={!mayWrite}
                      id="email-tenant-id"
                      onChange={(event) => update('tenantId', event.target.value)}
                      value={config.tenantId}
                    />
                  </label>
                  <HelpPopover
                    className={helpTriggerClass}
                    topic={st('admin.email.tenantId')}
                    text={st('admin.email.tenantIdHelp')}
                  />
                </div>

                <div className="flex items-end gap-1">
                  <label
                    className="flex min-w-0 flex-1 flex-col gap-1 text-sm"
                    htmlFor="email-client-id"
                  >
                    {st('admin.email.clientId')}
                    <input
                      className="rounded bg-slate-950 p-2"
                      disabled={!mayWrite}
                      id="email-client-id"
                      onChange={(event) => update('clientId', event.target.value)}
                      value={config.clientId}
                    />
                  </label>
                  <HelpPopover
                    className={helpTriggerClass}
                    topic={st('admin.email.clientId')}
                    text={st('admin.email.clientIdHelp')}
                  />
                </div>

                {isDelegated ? (
                  <div className="flex flex-col gap-2 text-sm">
                    <p>
                      {storedDelegated && config.from !== ''
                        ? st('admin.email.loginAs', { account: config.from })
                        : st('admin.email.loginNone')}
                    </p>
                    <button
                      className="min-h-11 self-start rounded bg-accent-600 px-4 font-medium text-white disabled:opacity-50"
                      disabled={
                        !mayWrite ||
                        startLogin.isPending ||
                        login !== null ||
                        config.tenantId.trim() === '' ||
                        config.clientId.trim() === ''
                      }
                      id="email-login"
                      onClick={() => startLogin.mutate()}
                      type="button"
                    >
                      {storedDelegated ? st('admin.email.loginAgain') : st('admin.email.login')}
                    </button>

                    {login !== null ? (
                      <p className="rounded bg-slate-950 p-3" role="status">
                        {st('admin.email.loginWaiting', {
                          uri: login.verificationUri,
                          code: login.userCode,
                        })}{' '}
                        <a
                          className="text-sky-300 underline"
                          href={login.verificationUri}
                          rel="noreferrer"
                          target="_blank"
                        >
                          {login.verificationUri}
                        </a>
                        <strong className="ml-2 font-mono text-base" id="email-login-code">
                          {login.userCode}
                        </strong>
                      </p>
                    ) : null}

                    {loginResult?.state === 'done' ? (
                      <p className="text-emerald-400" role="status">
                        {st('admin.email.loginDone', { account: loginResult.account ?? '' })}
                      </p>
                    ) : null}

                    {loginResult?.state === 'failed' ? (
                      <p className="text-rose-400" role="alert">
                        {reasonOf(loginResult.code ?? '', 'email')}
                        {loginResult.detail === undefined
                          ? null
                          : ` ${st('admin.email.loginDetail', { detail: loginResult.detail })}`}
                      </p>
                    ) : null}

                    {startLogin.isError ? (
                      <p className="text-rose-400" role="alert">
                        {testErrorText(startLogin.error, st)}
                      </p>
                    ) : null}
                  </div>
                ) : (
                  <div className="flex items-end gap-1">
                    <label
                      className="flex min-w-0 flex-1 flex-col gap-1 text-sm"
                      htmlFor="email-client-secret"
                    >
                      {st('admin.email.clientSecret')}
                      <input
                        autoComplete="new-password"
                        className="rounded bg-slate-950 p-2"
                        disabled={!mayWrite}
                        id="email-client-secret"
                        onChange={(event) => setSecret(event.target.value)}
                        placeholder={
                          secretSet
                            ? st('admin.channels.secretSet')
                            : st('admin.channels.secretUnset')
                        }
                        type="password"
                        value={secret}
                      />
                    </label>
                    <HelpPopover
                      className={helpTriggerClass}
                      topic={st('admin.email.clientSecret')}
                      text={st('admin.email.clientSecretHelp')}
                    />
                  </div>
                )}
              </>
            ) : (
              <>
                <label className="flex flex-col gap-1 text-sm" htmlFor="email-host">
                  {st('admin.channels.fields.host')}
                  <input
                    className="rounded bg-slate-950 p-2"
                    disabled={!mayWrite}
                    id="email-host"
                    onChange={(event) => update('host', event.target.value)}
                    value={config.host}
                  />
                </label>

                <div className="flex flex-wrap gap-3">
                  <label className="flex flex-col gap-1 text-sm" htmlFor="email-port">
                    {st('admin.channels.fields.port')}
                    <input
                      className="rounded bg-slate-950 p-2"
                      disabled={!mayWrite}
                      id="email-port"
                      onChange={(event) => update('port', event.target.value)}
                      value={config.port}
                    />
                  </label>

                  {/* A checkbox, not a text field (WP-M46-02): the stored value
                      stays the string 'true' or 'false' of the channel config. */}
                  <div className="flex items-end gap-1">
                    <label
                      className="flex min-h-11 items-center gap-2 text-sm"
                      htmlFor="email-secure"
                    >
                      <input
                        checked={config.secure === 'true'}
                        disabled={!mayWrite}
                        id="email-secure"
                        onChange={(event) =>
                          update('secure', event.target.checked ? 'true' : 'false')
                        }
                        type="checkbox"
                      />
                      {st('admin.email.secure')}
                    </label>
                    <HelpPopover
                      className={helpTriggerClass}
                      topic={st('admin.email.secure')}
                      text={st('admin.email.secureHelp')}
                    />
                  </div>

                  <label className="flex flex-col gap-1 text-sm" htmlFor="email-user">
                    {st('admin.channels.fields.user')}
                    <input
                      className="rounded bg-slate-950 p-2"
                      disabled={!mayWrite}
                      id="email-user"
                      onChange={(event) => update('user', event.target.value)}
                      value={config.user}
                    />
                  </label>
                </div>

                <label className="flex flex-col gap-1 text-sm" htmlFor="email-password">
                  {st('admin.channels.secret')}
                  <input
                    autoComplete="new-password"
                    className="rounded bg-slate-950 p-2"
                    disabled={!mayWrite}
                    id="email-password"
                    onChange={(event) => setSecret(event.target.value)}
                    placeholder={
                      secretSet ? st('admin.channels.secretSet') : st('admin.channels.secretUnset')
                    }
                    type="password"
                    value={secret}
                  />
                </label>
              </>
            )}
          </section>

          <section className="flex flex-col gap-3 panel p-4">
            <h2 className="text-lg font-semibold">{st('admin.email.sender')}</h2>

            <div className="flex items-end gap-1">
              <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm" htmlFor="email-from">
                {isM365 ? st('admin.email.senderMailbox') : st('admin.channels.fields.from')}
                <input
                  className="rounded bg-slate-950 p-2"
                  disabled={!mayWrite}
                  id="email-from"
                  onChange={(event) => update('from', event.target.value)}
                  readOnly={isDelegated}
                  value={config.from}
                />
              </label>
              {isM365 ? (
                <HelpPopover
                  className={helpTriggerClass}
                  topic={st('admin.email.senderMailbox')}
                  text={st('admin.email.senderMailboxHelp')}
                />
              ) : null}
            </div>

            <div className="flex items-end gap-1">
              <label
                className="flex min-w-0 flex-1 flex-col gap-1 text-sm"
                htmlFor="email-display-name"
              >
                {st('admin.email.displayName')}
                <input
                  className="rounded bg-slate-950 p-2"
                  disabled={!mayWrite}
                  id="email-display-name"
                  onChange={(event) => update('displayName', event.target.value)}
                  value={config.displayName}
                />
              </label>
              <HelpPopover
                className={helpTriggerClass}
                topic={st('admin.email.displayName')}
                text={st('admin.email.displayNameHelp')}
              />
            </div>
          </section>

          <section className="flex flex-col gap-3 panel p-4">
            <div className="flex items-center gap-1">
              <h2 className="text-lg font-semibold">{st('admin.email.templates')}</h2>
              <HelpPopover
                className={helpTriggerClass}
                topic={st('admin.email.templates')}
                text={st('admin.email.templatesHint')}
              />
            </div>

            <button
              className="min-h-9 self-start rounded bg-slate-800 px-2 text-xs font-medium text-slate-300 hover:bg-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:opacity-50"
              disabled={!mayWrite}
              onClick={() => updateTemplate('ticket', st('admin.email.standardTicket'))}
              type="button"
            >
              {st('admin.email.standardReset')}
            </button>

            <label className="flex flex-col gap-1 text-sm" htmlFor="email-template-ticket">
              {st('admin.email.templateTicket')}
              <textarea
                className="min-h-24 rounded bg-slate-950 p-2 font-mono text-xs"
                disabled={!mayWrite}
                id="email-template-ticket"
                onChange={(event) => updateTemplate('ticket', event.target.value)}
                value={config.templates.ticket}
              />
            </label>

            <button
              className="min-h-9 self-start rounded bg-slate-800 px-2 text-xs font-medium text-slate-300 hover:bg-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:opacity-50"
              disabled={!mayWrite}
              onClick={() => updateTemplate('readiness', st('admin.email.standardReadiness'))}
              type="button"
            >
              {st('admin.email.standardReset')}
            </button>

            <label className="flex flex-col gap-1 text-sm" htmlFor="email-template-readiness">
              {st('admin.email.templateReadiness')}
              <textarea
                className="min-h-24 rounded bg-slate-950 p-2 font-mono text-xs"
                disabled={!mayWrite}
                id="email-template-readiness"
                onChange={(event) => updateTemplate('readiness', event.target.value)}
                value={config.templates.readiness}
              />
            </label>

            <button
              className="min-h-9 self-start rounded bg-slate-800 px-2 text-xs font-medium text-slate-300 hover:bg-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:opacity-50"
              disabled={!mayWrite}
              onClick={() => updateTemplate('test', st('admin.email.standardTest'))}
              type="button"
            >
              {st('admin.email.standardReset')}
            </button>

            <label className="flex flex-col gap-1 text-sm" htmlFor="email-template-test">
              {st('admin.email.templateTest')}
              <textarea
                className="min-h-24 rounded bg-slate-950 p-2 font-mono text-xs"
                disabled={!mayWrite}
                id="email-template-test"
                onChange={(event) => updateTemplate('test', event.target.value)}
                value={config.templates.test}
              />
            </label>

            <button
              className="min-h-9 self-start rounded bg-slate-800 px-2 text-xs font-medium text-slate-300 hover:bg-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:opacity-50"
              disabled={!mayWrite}
              onClick={() => updateTemplate('registration', st('admin.email.standardRegistration'))}
              type="button"
            >
              {st('admin.email.standardReset')}
            </button>

            <label className="flex flex-col gap-1 text-sm" htmlFor="email-template-registration">
              {st('admin.email.templateRegistration')}
              <textarea
                className="min-h-24 rounded bg-slate-950 p-2 font-mono text-xs"
                disabled={!mayWrite}
                id="email-template-registration"
                onChange={(event) => updateTemplate('registration', event.target.value)}
                value={config.templates.registration}
              />
            </label>

            <button
              className="min-h-9 self-start rounded bg-slate-800 px-2 text-xs font-medium text-slate-300 hover:bg-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:opacity-50"
              disabled={!mayWrite}
              onClick={() =>
                updateTemplate('passwordReset', st('admin.email.standardPasswordReset'))
              }
              type="button"
            >
              {st('admin.email.standardReset')}
            </button>

            <label className="flex flex-col gap-1 text-sm" htmlFor="email-template-password-reset">
              {st('admin.email.templatePasswordReset')}
              <textarea
                className="min-h-24 rounded bg-slate-950 p-2 font-mono text-xs"
                disabled={!mayWrite}
                id="email-template-password-reset"
                onChange={(event) => updateTemplate('passwordReset', event.target.value)}
                value={config.templates.passwordReset}
              />
            </label>

            <button
              className="min-h-9 self-start rounded bg-slate-800 px-2 text-xs font-medium text-slate-300 hover:bg-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:opacity-50"
              disabled={!mayWrite}
              onClick={() =>
                updateTemplate('customerTicket', st('admin.email.standardCustomerTicket'))
              }
              type="button"
            >
              {st('admin.email.standardReset')}
            </button>

            <label className="flex flex-col gap-1 text-sm" htmlFor="email-template-customer-ticket">
              {st('admin.email.templateCustomerTicket')}
              <textarea
                className="min-h-24 rounded bg-slate-950 p-2 font-mono text-xs"
                disabled={!mayWrite}
                id="email-template-customer-ticket"
                onChange={(event) => updateTemplate('customerTicket', event.target.value)}
                value={config.templates.customerTicket}
              />
            </label>
          </section>

          <section className="flex flex-col gap-3 panel p-4">
            <h2 className="text-lg font-semibold">{st('admin.email.test')}</h2>

            {mailbox !== undefined ? (
              <p
                className={`text-sm ${mailbox.verified ? 'text-emerald-400' : 'text-amber-400'}`}
                data-testid="mailbox-state"
              >
                {mailbox.verified ? st('admin.email.verified') : st('admin.email.unverified')}
              </p>
            ) : null}

            <label className="flex flex-col gap-1 text-sm" htmlFor="email-test-address">
              {st('admin.email.testAddress')}
              <input
                className="rounded bg-slate-950 p-2"
                disabled={!mayWrite}
                id="email-test-address"
                onChange={(event) => setTestAddress(event.target.value)}
                type="email"
                value={testAddress}
              />
            </label>

            <button
              className="min-h-11 self-start rounded bg-accent-600 px-4 font-medium text-white disabled:opacity-50"
              disabled={!mayWrite || sendTest.isPending || testAddress.trim() === ''}
              onClick={() => sendTest.mutate(testAddress.trim())}
              type="button"
            >
              {st('admin.channels.test')}
            </button>

            {sendTest.isSuccess ? (
              <p
                className={`text-sm ${sendTest.data?.delivered ? 'text-emerald-400' : 'text-rose-400'}`}
                role="status"
              >
                {sendTest.data?.delivered
                  ? st('admin.channels.testDelivered')
                  : st('admin.channels.testFailed', {
                      reason: reasonOf(sendTest.data?.code ?? '', 'email'),
                    })}
              </p>
            ) : null}

            {sendTest.isError ? (
              <p className="text-sm text-rose-400" role="alert">
                {testErrorText(sendTest.error, st)}
              </p>
            ) : null}
          </section>

          <section className="flex flex-col gap-3 panel p-4">
            <h2 className="text-lg font-semibold">{st('admin.email.log')}</h2>

            {(deliveries.data?.deliveries ?? []).length === 0 ? (
              <p className="text-sm text-slate-400">{st('admin.email.logEmpty')}</p>
            ) : (
              <ul className="flex flex-col gap-1 text-sm">
                {(deliveries.data?.deliveries ?? []).map((delivery) => (
                  <li className="flex flex-wrap items-center gap-3" key={delivery.id}>
                    <span className="text-slate-400">
                      {new Date(delivery.sentAt).toLocaleString('de-DE')}
                    </span>
                    <span>{delivery.eventType}</span>
                    <span className="text-slate-400">{delivery.recipient}</span>
                    <span
                      className={delivery.state === 'SENT' ? 'text-emerald-400' : 'text-rose-400'}
                    >
                      {delivery.state}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <div className="flex items-center gap-3">
            <button
              className="min-h-11 rounded bg-accent-600 px-4 font-medium text-white disabled:opacity-50"
              disabled={!mayWrite || save.isPending}
              onClick={() => save.mutate({ config, secret })}
              type="button"
            >
              {st('admin.email.save')}
            </button>

            {save.isSuccess ? (
              <p className="text-sm text-emerald-400">{st('admin.email.saved')}</p>
            ) : null}

            {save.isError ? (
              <p className="text-sm text-rose-400" role="alert">
                {st('admin.email.saveFailed')}
              </p>
            ) : null}
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
