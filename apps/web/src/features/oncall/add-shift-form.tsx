import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { fromZonedTime } from 'date-fns-tz'
import { ONCALL_TIMEZONE, type OnCallShift } from '@stoerdesk/shared'

import { ApiError, apiFetch } from '../../lib/api'
import { HelpPopover } from '../../components/help-popover'
import { helpTriggerClass } from '../../components/help-trigger'

/**
 * One shift by hand (`specs/04-oncall.md` §4a.11.6, WP-M69-03).
 *
 * The plan creates the regular shifts; an extra duty — a second technician
 * for the same hours, a shift that overlaps one of another pool, a single
 * evening — is added here with its own start and end. A technician may hold
 * overlapping shifts: the weekly plan names the other pool as a note, it
 * never refuses. The form sends `POST /api/v1/oncall/shifts` (`oncall.plan`);
 * the times are read in Europe/Berlin.
 */

type Pool = { id: string; name: string; active?: boolean }
type Member = { id: string; givenName: string; familyName: string; email: string }

function memberName(member: Member): string {
  const name = `${member.givenName} ${member.familyName}`.trim()

  return name === '' ? member.email : name
}

export function AddShiftForm(props: {
  pools: Pool[]
  defaultPoolId: string
  mayAdmin: boolean
  onCreated: (shift: OnCallShift) => void
}) {
  const { t } = useTranslation('oncall')
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [poolId, setPoolId] = useState(props.defaultPoolId)
  const [startsAt, setStartsAt] = useState('')
  const [endsAt, setEndsAt] = useState('')
  const [userId, setUserId] = useState('')
  const [publish, setPublish] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const pool = poolId === '' ? props.defaultPoolId : poolId
  const members = useQuery({
    queryKey: ['oncall', 'members', pool],
    queryFn: () => apiFetch<{ members: Member[] }>(`/v1/oncall/pools/${pool}/members`),
    retry: false,
    enabled: open && pool !== '',
  })

  const create = useMutation({
    mutationFn: () =>
      apiFetch<OnCallShift>('/v1/oncall/shifts', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          poolId: pool,
          ...(userId === '' ? {} : { userId, publish: publish && props.mayAdmin }),
          startsAt: fromZonedTime(startsAt, ONCALL_TIMEZONE).toISOString(),
          endsAt: fromZonedTime(endsAt, ONCALL_TIMEZONE).toISOString(),
        }),
      }),
    onSuccess: (shift) => {
      setError(null)
      setOpen(false)
      setStartsAt('')
      setEndsAt('')
      setUserId('')
      void queryClient.invalidateQueries({ queryKey: ['oncall'] })
      props.onCreated(shift)
    },
    onError: (cause) => {
      setError(
        cause instanceof ApiError && cause.code === 'oncall_shift_range_invalid'
          ? t('admin.errors.oncall_shift_range_invalid')
          : t('admin.errors.unknown'),
      )
    },
  })

  if (!open) {
    return (
      <button
        className="rounded border border-slate-600 px-3 py-2 text-slate-200 hover:border-slate-400"
        data-testid="planning-add-shift"
        onClick={() => {
          setPoolId(props.defaultPoolId)
          setOpen(true)
        }}
        type="button"
      >
        {t('admin.addShift.open')}
      </button>
    )
  }

  const valid =
    pool !== '' && startsAt !== '' && endsAt !== '' && new Date(endsAt) > new Date(startsAt)

  return (
    <form
      className="mt-3 flex w-full flex-col gap-3 rounded border border-slate-700 bg-slate-950/40 p-3"
      data-testid="planning-add-shift-form"
      onSubmit={(event) => {
        event.preventDefault()
        if (valid) {
          create.mutate()
        } else {
          setError(t('admin.errors.oncall_shift_range_invalid'))
        }
      }}
    >
      <div className="flex items-center gap-1">
        <h3 className="font-semibold">{t('admin.addShift.title')}</h3>
        <HelpPopover
          className={helpTriggerClass}
          topic={t('admin.addShift.title')}
          text={t('admin.addShift.hint')}
        />
      </div>
      <div className="flex flex-wrap items-end gap-3 text-sm">
        <label className="flex flex-col gap-1">
          {t('admin.grid.pool')}
          <select
            className="rounded bg-slate-950 p-2 text-slate-100"
            onChange={(event) => {
              setPoolId(event.target.value)
              setUserId('')
            }}
            value={pool}
          >
            {props.pools.map((row) => (
              <option key={row.id} value={row.id}>
                {row.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          {t('admin.grid.startsAt')}
          <input
            className="rounded bg-slate-950 p-2 text-slate-100"
            onChange={(event) => setStartsAt(event.target.value)}
            required
            type="datetime-local"
            value={startsAt}
          />
        </label>
        <label className="flex flex-col gap-1">
          {t('admin.grid.endsAt')}
          <input
            className="rounded bg-slate-950 p-2 text-slate-100"
            onChange={(event) => setEndsAt(event.target.value)}
            required
            type="datetime-local"
            value={endsAt}
          />
        </label>
        <label className="flex flex-col gap-1">
          {t('admin.grid.technician')}
          <select
            className="rounded bg-slate-950 p-2 text-slate-100"
            onChange={(event) => setUserId(event.target.value)}
            value={userId}
          >
            <option value="">{t('admin.grid.unassigned')}</option>
            {(members.data?.members ?? []).map((member) => (
              <option key={member.id} value={member.id}>
                {memberName(member)}
              </option>
            ))}
          </select>
        </label>
        {userId !== '' && props.mayAdmin ? (
          <label className="flex items-center gap-2">
            <input
              checked={publish}
              onChange={(event) => setPublish(event.target.checked)}
              type="checkbox"
            />
            {t('admin.addShift.publish')}
          </label>
        ) : null}
      </div>
      {error !== null ? (
        <p className="text-sm text-rose-400" role="alert">
          {error}
        </p>
      ) : null}
      <div className="flex gap-2">
        <button
          className="rounded bg-accent-600 px-4 py-2 font-medium text-white hover:bg-accent-700 disabled:opacity-50"
          disabled={create.isPending}
          type="submit"
        >
          {t('admin.addShift.submit')}
        </button>
        <button
          className="text-sm text-slate-400 hover:text-slate-200"
          onClick={() => {
            setOpen(false)
            setError(null)
          }}
          type="button"
        >
          {t('common:back')}
        </button>
      </div>
    </form>
  )
}
