import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { PERMISSIONS, type PermissionKey, type UserSummary } from '@stoerdesk/shared'

import { ApiError } from '../lib/api'
import { HelpPopover } from '../components/help-popover'
import { helpTriggerClass } from '../components/help-trigger'

const handledErrorCodes = [
  'session_invalid',
  'forbidden',
  'invalid_request',
  'role_not_found',
  'role_key_taken',
  'system_role_protected',
  'role_in_use',
  'unknown_permission_key',
] as const

export const jsonHeaders = { 'content-type': 'application/json' }

export function errorMessage(t: TFunction<'settings'>, error: unknown): string {
  const code =
    error instanceof ApiError &&
    error.code !== undefined &&
    (handledErrorCodes as readonly string[]).includes(error.code)
      ? error.code
      : 'unknown'

  return t(`admin.roles.errors.${code}`)
}

/** The permission catalog grouped by its area (`PERMISSIONS` in the shared package). */
export const PERMISSION_GROUPS = (Object.keys(PERMISSIONS) as (keyof typeof PERMISSIONS)[]).map(
  (group) => ({
    group,
    keys: Object.values(PERMISSIONS[group]) as PermissionKey[],
  }),
)

/**
 * The translation key of a permission. Permission keys contain dots, which the
 * i18n library reads as nesting, so `ticket.comment.internal` is stored as the
 * flat key `ticket_comment_internal` under `admin.permissions`.
 */
export function permissionLabelKey(key: string): string {
  return key.replace(/\./g, '_')
}

export function PermissionCheckboxes({
  selected,
  onToggle,
}: {
  selected: string[]
  onToggle: (key: string) => void
}) {
  const { t } = useTranslation('settings')

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-1 text-sm text-slate-400">
        {t('admin.roles.fields.permissionsLabel')}
        <HelpPopover
          className={helpTriggerClass}
          label={t('help:triggerFor', { name: t('admin.roles.fields.permissionsLabel') })}
          text={t('admin.roles.permissionsHint')}
        />
      </div>
      {PERMISSION_GROUPS.map(({ group, keys }) => (
        <fieldset key={group} className="rounded border border-slate-700 p-2">
          <legend className="px-1 text-sm font-semibold text-slate-200">
            {t(`admin.permissionGroups.${group}`)}
          </legend>
          <div className="grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2">
            {keys.map((key) => (
              <label key={key} className="flex items-start gap-2 text-sm">
                <input
                  className="mt-1"
                  type="checkbox"
                  checked={selected.includes(key)}
                  onChange={() => onToggle(key)}
                />
                <span>
                  {t(`admin.permissions.${permissionLabelKey(key)}`)}
                  <span className="block font-mono text-[11px] text-slate-500">{key}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  )
}

/** The colleagues of a role: the checked users hold the role after the save (§3.8). */
export function RoleMemberCheckboxes({
  users,
  selected,
  onToggle,
}: {
  users: UserSummary[]
  selected: string[]
  onToggle: (userId: string) => void
}) {
  const { t } = useTranslation('settings')

  return (
    <fieldset className="flex flex-col gap-1 rounded border border-slate-700 p-2">
      <legend className="flex items-center gap-1 px-1 text-sm text-slate-400">
        {t('admin.roles.members')}
        <HelpPopover
          className={helpTriggerClass}
          label={t('help:triggerFor', { name: t('admin.roles.members') })}
          text={t('admin.roles.membersHint')}
        />
      </legend>
      {users.length === 0 ? (
        <p className="text-sm text-slate-500">{t('admin.roles.noUsers')}</p>
      ) : null}
      <div className="grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2">
        {users.map((user) => (
          <label key={user.id} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={selected.includes(user.id)}
              onChange={() => onToggle(user.id)}
            />
            <span>
              {[user.givenName, user.familyName].filter((part) => part !== '').join(' ') ||
                user.email}
              <span className="block text-[11px] text-slate-500">{user.email}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function toggleKey(selected: string[], key: string): string[] {
  return selected.includes(key) ? selected.filter((entry) => entry !== key) : [...selected, key]
}
