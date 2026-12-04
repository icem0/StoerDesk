import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import type {
  RoleListResponse,
  RoleSummary,
  UpdateRoleRequest,
  UserListResponse,
  UserSummary,
} from '@stoerdesk/shared'

import { useMe, usePermission } from '../auth/usePermission'
import { RowMenu } from '../components/row-menu'
import { apiFetch } from '../lib/api'
import {
  PermissionCheckboxes,
  RoleMemberCheckboxes,
  errorMessage,
  jsonHeaders,
  toggleKey,
} from './role-form-parts'
import { roleLabel } from './role-labels'
import { AdminLayout } from '../components/admin-layout'
import { HelpPopover } from '../components/help-popover'
import { helpTriggerClass } from '../components/help-trigger'

function useRoles() {
  return useQuery({
    queryKey: ['roles'],
    queryFn: () => apiFetch<RoleListResponse>('/v1/roles'),
    retry: false,
  })
}

function useUserList(enabled: boolean) {
  return useQuery({
    queryKey: ['users'],
    queryFn: () => apiFetch<UserListResponse>('/v1/users'),
    retry: false,
    enabled,
  })
}

/**
 * The editor of one role: labels in both languages, the permissions and the
 * colleagues who hold the role. `members` is `null` when the user list is not
 * readable — then the holders are left untouched.
 */
function EditRoleForm({ role, members }: { role: RoleSummary; members: UserSummary[] | null }) {
  const { t, i18n } = useTranslation('settings')
  const queryClient = useQueryClient()
  const [labelDe, setLabelDe] = useState(role.labelDe)
  const [labelEn, setLabelEn] = useState(role.labelEn)
  const [permissionKeys, setPermissionKeys] = useState<string[]>(role.permissionKeys)
  const [memberIds, setMemberIds] = useState<string[]>(
    (members ?? []).filter((user) => user.roleKeys.includes(role.key)).map((user) => user.id),
  )

  const mutation = useMutation({
    mutationFn: async () => {
      const body: UpdateRoleRequest = { labelDe, labelEn, permissionKeys }

      await apiFetch<RoleSummary>(`/v1/roles/${role.key}`, {
        method: 'PATCH',
        headers: jsonHeaders,
        body: JSON.stringify(body),
      })

      if (members !== null) {
        await apiFetch(`/v1/roles/${role.key}/users`, {
          method: 'PUT',
          headers: jsonHeaders,
          body: JSON.stringify({ userIds: memberIds }),
        })
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['roles'] })
      void queryClient.invalidateQueries({ queryKey: ['users'] })
      void queryClient.invalidateQueries({ queryKey: ['memberships'] })
    },
  })

  const deletion = useMutation({
    mutationFn: () => apiFetch(`/v1/roles/${role.key}`, { method: 'DELETE' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['roles'] })
      void queryClient.invalidateQueries({ queryKey: ['users'] })
    },
  })

  return (
    <form
      className="mt-4 flex flex-col gap-3 rounded border border-slate-700 bg-slate-900 p-4"
      onSubmit={(event) => {
        event.preventDefault()
        mutation.mutate()
      }}
    >
      <h2 className="text-lg font-semibold">
        {t('admin.roles.editTitle', { key: roleLabel(role, i18n.language) })}
      </h2>
      <label className="flex flex-col gap-1 text-sm">
        {t('admin.roles.fields.labelDe')}
        <input
          className="rounded bg-slate-950 p-2 text-slate-100"
          type="text"
          required
          maxLength={64}
          value={labelDe}
          onChange={(event) => setLabelDe(event.target.value)}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        {t('admin.roles.fields.labelEn')}
        <input
          className="rounded bg-slate-950 p-2 text-slate-100"
          type="text"
          required
          maxLength={64}
          value={labelEn}
          onChange={(event) => setLabelEn(event.target.value)}
        />
      </label>
      <PermissionCheckboxes
        selected={permissionKeys}
        onToggle={(key) => setPermissionKeys((current) => toggleKey(current, key))}
      />
      {members !== null ? (
        <RoleMemberCheckboxes
          users={members}
          selected={memberIds}
          onToggle={(userId) => setMemberIds((current) => toggleKey(current, userId))}
        />
      ) : null}
      {mutation.isError || deletion.isError ? (
        <p role="alert" className="text-sm text-red-400">
          {errorMessage(t, mutation.isError ? mutation.error : deletion.error)}
        </p>
      ) : null}
      <div className="flex gap-2">
        <button
          className="rounded bg-accent-600 px-4 py-2 font-medium text-white hover:bg-accent-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 disabled:opacity-50"
          type="submit"
          disabled={mutation.isPending}
        >
          {t('admin.roles.save')}
        </button>
        <button
          className="rounded border border-red-700 px-4 py-2 font-medium text-red-300 disabled:opacity-50"
          type="button"
          disabled={deletion.isPending}
          onClick={() => deletion.mutate()}
        >
          {t('admin.roles.delete')}
        </button>
      </div>
    </form>
  )
}

export function RolesPage() {
  const { t, i18n } = useTranslation('settings')
  const me = useMe()
  const canRead = usePermission('role.read')
  const canWrite = usePermission('role.write')
  const canReadUsers = usePermission('user.read')
  const canWriteUsers = usePermission('user.write')
  const [editingRoleKey, setEditingRoleKey] = useState<string | null>(null)

  const roles = useRoles()
  // Holders are assigned only by someone who may write roles and users (§3.8).
  const mayAssignMembers = canReadUsers && canWrite && canWriteUsers
  const users = useUserList(mayAssignMembers)
  const editingRole = roles.data?.roles.find((role) => role.key === editingRoleKey) ?? null

  if (me.isPending) {
    return <p>{t('admin.roles.loading')}</p>
  }

  if (me.isError) {
    return (
      <p role="alert" className="text-sm text-amber-300">
        {t('admin.roles.sessionNotice')}
      </p>
    )
  }

  if (!canRead) {
    return (
      <p role="alert" className="text-sm text-amber-300">
        {t('admin.roles.forbiddenNotice')}
      </p>
    )
  }

  // The form waits for the user list, so the holders of the role are known before
  // the first save; an unreadable list leaves the holders untouched.
  const usersReady = !mayAssignMembers || users.isSuccess || users.isError
  const members = users.isSuccess ? users.data.users : null

  return (
    <AdminLayout>
      <Link
        className="text-sm text-accent-300 underline-offset-2 hover:text-accent-400 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
        to="/settings"
      >
        {t('admin.back')}
      </Link>
      <div className="mt-2 flex items-center gap-1">
        <h1 className="text-2xl font-semibold">{t('admin.roles.title')}</h1>
        <HelpPopover
          className={helpTriggerClass}
          label={t('help:triggerFor', { name: t('admin.roles.title') })}
          text={t('admin.roles.systemHint')}
        />
      </div>
      {canWrite ? (
        <Link
          className="mt-4 inline-block rounded bg-accent-600 px-4 py-2 font-medium text-white hover:bg-accent-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
          to="/admin/roles/new"
        >
          {t('admin.roles.createTitle')}
        </Link>
      ) : null}
      {roles.isError ? (
        <p role="alert" className="mt-2 text-sm text-red-400">
          {errorMessage(t, roles.error)}
        </p>
      ) : null}
      <table className="mt-4 w-full text-left text-sm">
        <thead>
          <tr className="border-b border-slate-700 text-slate-400">
            <th>{t('admin.roles.table.label')}</th>
            <th>{t('admin.roles.table.key')}</th>
            <th>{t('admin.roles.table.kind')}</th>
            <th>{t('admin.roles.table.permissions')}</th>
            <th>{t('admin.roles.table.users')}</th>
            {canWrite ? <th>{t('admin.roles.table.actions')}</th> : null}
          </tr>
        </thead>
        <tbody>
          {(roles.data?.roles ?? []).map((role) => (
            <tr key={role.key} className="border-b border-slate-800">
              <td>{roleLabel(role, i18n.language)}</td>
              <td className="font-mono text-xs text-slate-400">{role.key}</td>
              <td>{role.isSystem ? t('admin.roles.system') : t('admin.roles.custom')}</td>
              <td>{role.permissionKeys.length}</td>
              <td>{role.userCount}</td>
              {canWrite ? (
                <td>
                  {role.key === 'admin' ? (
                    <span className="text-xs text-slate-400">{t('admin.roles.readOnly')}</span>
                  ) : (
                    <RowMenu
                      items={[
                        {
                          key: 'edit',
                          label: t('admin.roles.edit'),
                          onSelect: () =>
                            setEditingRoleKey(editingRoleKey === role.key ? null : role.key),
                        },
                      ]}
                    />
                  )}
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
      {canWrite && editingRole && editingRole.key !== 'admin' && usersReady ? (
        <EditRoleForm key={editingRole.key} role={editingRole} members={members} />
      ) : null}
    </AdminLayout>
  )
}
