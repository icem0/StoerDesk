import { useTranslation } from 'react-i18next'
import { Link, Navigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'

import {
  isComingSoonChannel,
  notificationChannelKindSchema,
  type ChannelConfiguration,
  type ChannelConfigurationListResponse,
} from '@stoerdesk/shared'
import { usePermission } from '../auth/usePermission'
import { apiFetch } from '../lib/api'
import { ChannelCard } from './channel-form-parts'

/**
 * The page of one channel (`/admin/channels/:kind`, WP-M29-05, WP-M48-04): the
 * server-side settings of exactly one channel. The overview `/admin/channels`
 * links here with the button „Konfigurieren“.
 *
 * - The mailbox has its own page — `/admin/channels/email` leads to `/admin/email`.
 * - A channel that is not set up yet opens with an empty form, so the button of
 *   the overview always leads to a form.
 * - A channel that is announced but not ready names itself „coming soon“.
 * - An unknown kind names itself not found.
 */
export function ChannelPage() {
  const { t } = useTranslation('settings')
  const { kind } = useParams<{ kind: string }>()
  const mayRead = usePermission('notification.read')
  const mayWrite = usePermission('notification.write')

  const query = useQuery({
    queryKey: ['channels'],
    queryFn: () => apiFetch<ChannelConfigurationListResponse>('/v1/admin/channels'),
    enabled: mayRead,
    retry: false,
  })

  const parsed = notificationChannelKindSchema.safeParse(kind)

  if (parsed.success && parsed.data === 'email') {
    return <Navigate replace to="/admin/email" />
  }

  const back = (
    <Link
      className="inline-flex min-h-11 items-center self-start rounded bg-slate-800 px-3 text-sm hover:bg-slate-700"
      to="/admin/channels"
    >
      {t('admin.channels.backToOverview')}
    </Link>
  )

  if (!parsed.success) {
    return (
      <section className="mt-6 flex flex-col gap-6">
        {back}
        <h1 className="text-xl font-semibold">{t('admin.channels.channelNotFound')}</h1>
        <p className="text-sm text-slate-400">{t('admin.channels.channelNotFoundHint')}</p>
      </section>
    )
  }

  const name = t(`admin.channels.kinds.${parsed.data}`)

  if (isComingSoonChannel(parsed.data)) {
    return (
      <section className="mt-6 flex flex-col gap-6">
        {back}
        <h1 className="text-xl font-semibold">{name}</h1>
        <p className="text-sm text-slate-400">{t('admin.channels.comingSoonPage', { name })}</p>
      </section>
    )
  }

  if (mayRead && query.isLoading) {
    return (
      <section className="mt-6 flex flex-col gap-6">
        {back}
        <p className="text-sm text-slate-400">{t('admin.channels.loading')}</p>
      </section>
    )
  }

  const stored = query.data?.channels.find((channel) => channel.kind === parsed.data)
  // A channel without a row yet: an empty form the admin fills and saves.
  const channel: ChannelConfiguration = stored ?? {
    kind: parsed.data,
    enabled: false,
    label: name,
    config: {},
    secretSet: false,
    verified: false,
  }

  return (
    <section className="mt-6 flex flex-col gap-6">
      {back}
      <h1 className="text-xl font-semibold">{name}</h1>
      <ChannelCard
        channel={channel}
        key={stored === undefined ? 'new' : 'stored'}
        mayWrite={mayWrite}
        showTitle={false}
      />
    </section>
  )
}
