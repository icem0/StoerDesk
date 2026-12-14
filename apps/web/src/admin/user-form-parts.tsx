import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import type { RoleListResponse, RoleSummary } from '@stoerdesk/shared'

import { ApiError, apiFetch } from '../lib/api'
import { HelpPopover } from '../components/help-popover'
import { helpTriggerClass } from '../components/help-trigger'
import { roleLabel } from './role-labels'
import { PERMISSION_GROUPS, permissionLabelKey } from './role-form-parts'

export type UserLocale = 'de' | 'en'
export type UserTheme = 'auto' | 'light' | 'dark'

export interface UserFormValues {
  email: string
  password: string
  givenName: string
  familyName: string
  locale: UserLocale
  theme: UserTheme
  active: boolean
  roleKeys: string[]
}

/** The explicit rights of a user on top of the roles (`specs/01-rbac.md` §3.10). */
export type PermissionOverrides = { allow: string[]; deny: string[] }

const handledErrorCodes = [
  'session_invalid',
  'forbidden',
  'invalid_request',
  'email_taken',
  'last_admin',
  'unknown_role_key',
  'unknown_permission_key',
  'user_not_found',
] as const

export const jsonHeaders = { 'content-type': 'application/json' }

export function errorMessage(t: TFunction<'settings'>, error: unknown): string {
  const code =
    error instanceof ApiError &&
    error.code !== undefined &&
    (handledErrorCodes as readonly string[]).includes(error.code)
      ? error.code
      : 'unknown'

  return t(`admin.users.errors.${code}`)
}

export function useRoles(enabled: boolean) {
  return useQuery({
    queryKey: ['roles'],
    queryFn: () => apiFetch<RoleListResponse>('/v1/roles'),
    retry: false,
    enabled,
  })
}

export function RoleCheckboxes({
  selected,
  roles,
  onToggle,
}: {
  selected: string[]
  roles: RoleSummary[]
  onToggle: (key: string) => void
}) {
  const { t, i18n } = useTranslation('settings')

  return (
    <fieldset className="flex flex-wrap gap-3">
      <legend className="mb-1 flex items-center gap-1 text-sm text-slate-400">
        {t('admin.users.fields.rolesLabel')}
        <HelpPopover
          className={helpTriggerClass}
          label={t('help:triggerFor', { name: t('admin.users.fields.rolesLabel') })}
          text={t('admin.users.fields.customerHint')}
        />
      </legend>
      {roles.map((role) => (
        <label key={role.key} className="flex items-center gap-1 text-sm">
          <input
            type="checkbox"
            checked={selected.includes(role.key)}
            onChange={() => onToggle(role.key)}
          />
          {roleLabel(role, i18n.language)}
        </label>
      ))}
    </fieldset>
  )
}

/**
 * The explicit rights of one user: every permission of the catalog gets one
 * choice — as the role grants it, allow it on top, or deny it whatever the roles
 * grant (§3.10). A key is never allowed and denied at once.
 */
export function PermissionOverrideGroups({
  value,
  onChange,
}: {
  value: PermissionOverrides
  onChange: (next: PermissionOverrides) => void
}) {
  const { t } = useTranslation('settings')

  const choose = (key: string, effect: 'role' | 'allow' | 'deny') => {
    const allow = value.allow.filter((entry) => entry !== key)
    const deny = value.deny.filter((entry) => entry !== key)

    onChange({
      allow: effect === 'allow' ? [...allow, key] : allow,
      deny: effect === 'deny' ? [...deny, key] : deny,
    })
  }

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1 flex items-center gap-1 text-sm text-slate-400">
        {t('admin.users.fields.permissionsLabel')}
        <HelpPopover
          className={helpTriggerClass}
          label={t('help:triggerFor', { name: t('admin.users.fields.permissionsLabel') })}
          text={t('admin.users.fields.overridesHint')}
        />
      </legend>
      {PERMISSION_GROUPS.map(({ group, keys }) => (
        <fieldset key={group} className="rounded border border-slate-700 p-2">
          <legend className="px-1 text-sm font-semibold text-slate-200">
            {t(`admin.permissionGroups.${group}`)}
          </legend>
          <div className="flex flex-col gap-1">
            {keys.map((key) => {
              const effect = value.allow.includes(key)
                ? 'allow'
                : value.deny.includes(key)
                  ? 'deny'
                  : 'role'

              return (
                <div
                  key={key}
                  className="flex flex-wrap items-center justify-between gap-2 text-sm"
                >
                  <span>
                    {t(`admin.permissions.${permissionLabelKey(key)}`)}
                    <span className="ml-2 font-mono text-[11px] text-slate-500">{key}</span>
                  </span>
                  <select
                    aria-label={t(`admin.permissions.${permissionLabelKey(key)}`)}
                    className="rounded bg-slate-950 p-1 text-sm text-slate-100"
                    value={effect}
                    onChange={(event) =>
                      choose(key, event.target.value as 'role' | 'allow' | 'deny')
                    }
                  >
                    <option value="role">{t('admin.users.overrides.roleDefault')}</option>
                    <option value="allow">{t('admin.users.overrides.allow')}</option>
                    <option value="deny">{t('admin.users.overrides.deny')}</option>
                  </select>
                </div>
              )
            })}
          </div>
        </fieldset>
      ))}
    </fieldset>
  )
}
