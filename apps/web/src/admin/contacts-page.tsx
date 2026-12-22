import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { ContactChangeRequest, ObjectContact } from '@stoerdesk/shared'

import { useMe, usePermission } from '../auth/usePermission'
import { HelpPopover } from '../components/help-popover'
import { ApiError, apiFetch } from '../lib/api'
import { Link } from 'react-router-dom'

/**
 * The contacts of the objects (`/admin/contacts`, ADR-0076, WP-M51-02): every
 * contact a report or the office saved for an object, searchable, editable and
 * deletable. Reading needs `object.read`, a change `object.write`; the server
 * enforces both again.
 */

const jsonHeaders = { 'content-type': 'application/json' }
const inputClass = 'w-full rounded bg-slate-950 p-2 text-sm text-slate-100 disabled:opacity-60'
const buttonClass =
  'min-h-11 rounded px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400'
const popoverClass =
  'flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400'

type Draft = { givenName: string; familyName: string; email: string; phone: string; role: string }

const emptyDraft: Draft = { givenName: '', familyName: '', email: '', phone: '', role: '' }

function draftOf(contact: ObjectContact): Draft {
  return {
    givenName: contact.givenName,
    familyName: contact.familyName,
    email: contact.email ?? '',
    phone: contact.phone ?? '',
    role: contact.role ?? '',
  }
}

function errorCode(error: unknown): string {
  const known = [
    'invalid_request',
    'object_not_found',
    'object_contact_exists',
    'object_contact_managed_by_bma',
    'bma_request_failed',
    'bma_not_configured',
    'forbidden',
  ]

  return error instanceof ApiError && known.includes(error.code ?? '')
    ? (error.code ?? '')
    : 'unknown'
}

function ContactFields({ draft, onChange }: { draft: Draft; onChange: (draft: Draft) => void }) {
  const { t } = useTranslation('settings')

  return (
    <>
      {(['givenName', 'familyName', 'email', 'phone', 'role'] as const).map((field) => (
        <label className="flex flex-col gap-1 text-sm text-slate-300" key={field}>
          {t(`admin.contacts.fields.${field}`)}
          <input
            className={inputClass}
            onChange={(event) => onChange({ ...draft, [field]: event.target.value })}
            type={field === 'email' ? 'email' : field === 'phone' ? 'tel' : 'text'}
            value={draft[field]}
          />
        </label>
      ))}
    </>
  )
}

/**
 * The open proposals „Ich bin der neue Ansprechpartner“ (ADR-0082 §5, WP-M57-03b):
 * the proposed person beside the stored one. „Freigeben“ writes into BMAcloud
 * for an object of BMAcloud — BMAcloud stays the system of record.
 */
function ContactRequests({ canWrite }: { canWrite: boolean }) {
  const { t } = useTranslation('settings')
  const queryClient = useQueryClient()
  const requests = useQuery({
    queryKey: ['contact-requests'],
    queryFn: () => apiFetch<{ requests: ContactChangeRequest[] }>('/v1/contact-requests'),
    retry: false,
  })
  const decide = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'approve' | 'reject' }) =>
      apiFetch<unknown>(`/v1/contact-requests/${id}/${action}`, { method: 'POST' }),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['contact-requests'] })
      void queryClient.invalidateQueries({ queryKey: ['object-contacts'] })
    },
  })
  const list = requests.data?.requests ?? []
  if (list.length === 0) return null
  const code =
    decide.error instanceof ApiError &&
    ['bma_request_failed', 'bma_not_configured', 'contact_request_decided'].includes(
      decide.error.code ?? '',
    )
      ? decide.error.code
      : 'unknown'

  return (
    <section
      className="flex flex-col gap-3 panel panel-attention p-4"
      data-testid="contact-requests"
    >
      <h2 className="text-lg font-semibold">
        {t('admin.contacts.requests.title', { count: list.length })}
      </h2>
      {decide.isError ? (
        <p role="alert" className="text-sm text-rose-400">
          {t(`admin.contacts.requests.errors.${code}`)}
        </p>
      ) : null}
      <ul className="flex flex-col gap-2">
        {list.map((request) => (
          <li
            key={request.id}
            className="flex flex-col gap-1 panel-inset p-3 text-sm"
          >
            <p className="text-xs text-slate-400">
              {request.objectNo} · {request.objectName}
              {request.bma ? ` · ${t('admin.contacts.requests.bma')}` : ''}
            </p>
            <p>
              <span className="text-slate-400">{t('admin.contacts.requests.proposed')}: </span>
              <span className="font-semibold">
                {`${request.givenName} ${request.familyName}`.trim()}
              </span>
              {[request.email, request.phone].filter(Boolean).map((value) => ` · ${value}`)}
            </p>
            <p className="text-slate-400">
              {t('admin.contacts.requests.current')}:{' '}
              {request.current === null
                ? t('admin.contacts.requests.none')
                : [request.current.name, request.current.email, request.current.phone]
                    .filter(Boolean)
                    .join(' · ')}
            </p>
            {canWrite ? (
              <div className="flex gap-2">
                <button
                  className={`${buttonClass} bg-accent-600 text-white`}
                  disabled={decide.isPending}
                  type="button"
                  onClick={() => decide.mutate({ id: request.id, action: 'approve' })}
                >
                  {t('admin.contacts.requests.approve')}
                </button>
                <button
                  className={`${buttonClass} border border-slate-700`}
                  disabled={decide.isPending}
                  type="button"
                  onClick={() => decide.mutate({ id: request.id, action: 'reject' })}
                >
                  {t('admin.contacts.requests.reject')}
                </button>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  )
}

export function ContactsPage() {
  const { t } = useTranslation('settings')
  const queryClient = useQueryClient()
  const me = useMe()
  const canRead = usePermission('object.read')
  const canWrite = usePermission('object.write')
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<{ id: string; draft: Draft } | null>(null)
  const [objectNo, setObjectNo] = useState('')
  const [newDraft, setNewDraft] = useState<Draft>(emptyDraft)

  const contacts = useQuery({
    queryKey: ['object-contacts', search],
    queryFn: () =>
      apiFetch<{ contacts: ObjectContact[] }>(
        `/v1/object-contacts?${new URLSearchParams({ search }).toString()}`,
      ),
    enabled: canRead,
    retry: false,
  })
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['object-contacts'] })

  const save = useMutation({
    mutationFn: ({ id, draft }: { id: string; draft: Draft }) =>
      apiFetch<{ contact: ObjectContact }>(`/v1/object-contacts/${id}`, {
        method: 'PATCH',
        headers: jsonHeaders,
        body: JSON.stringify(draft),
      }),
    onSuccess: () => {
      setEditing(null)
      void refresh()
    },
  })
  const add = useMutation({
    mutationFn: () =>
      apiFetch<{ contact: ObjectContact }>(
        `/v1/objects/${encodeURIComponent(objectNo.trim())}/contacts`,
        { method: 'POST', headers: jsonHeaders, body: JSON.stringify(newDraft) },
      ),
    onSuccess: () => {
      setNewDraft(emptyDraft)
      setObjectNo('')
      void refresh()
    },
  })
  const remove = useMutation({
    mutationFn: (id: string) =>
      apiFetch<unknown>(`/v1/object-contacts/${id}`, { method: 'DELETE' }),
    onSuccess: () => void refresh(),
  })

  if (me.isPending) {
    return <p className="text-slate-400">{t('admin.contacts.loading')}</p>
  }

  if (me.isError || !canRead) {
    return (
      <p role="alert" className="text-sm text-amber-300">
        {t('admin.contacts.forbiddenNotice')}
      </p>
    )
  }

  const failed = save.error ?? add.error ?? remove.error

  return (
    <section className="page-stack">
      <Link className="back-link" to="/settings">
        {t('admin.back')}
      </Link>
      <div className="flex items-center gap-2">
        <h1 className="text-2xl font-semibold">{t('admin.contacts.title')}</h1>
        <HelpPopover
          className={popoverClass}
          topic={t('admin.contacts.title')}
          text={t('help:settingsMenu.contactsMore')}
        />
      </div>

      {failed !== null ? (
        <p role="alert" className="text-sm text-rose-400">
          {t(`admin.contacts.errors.${errorCode(failed) || 'unknown'}`)}
        </p>
      ) : null}

      <ContactRequests canWrite={canWrite} />

      {canWrite ? (
        <form
          className="grid gap-3 panel p-4 sm:grid-cols-3"
          data-testid="contact-add"
          onSubmit={(event) => {
            event.preventDefault()
            add.mutate()
          }}
        >
          <h2 className="text-lg font-semibold sm:col-span-3">{t('admin.contacts.addTitle')}</h2>
          <label className="flex flex-col gap-1 text-sm text-slate-300">
            {t('admin.contacts.fields.objectNo')}
            <input
              className={inputClass}
              onChange={(event) => setObjectNo(event.target.value)}
              required
              value={objectNo}
            />
          </label>
          <ContactFields draft={newDraft} onChange={setNewDraft} />
          <button
            className={`${buttonClass} bg-accent-600 text-white sm:col-span-3 sm:w-fit`}
            type="submit"
          >
            {t('admin.contacts.add')}
          </button>
        </form>
      ) : (
        <p className="text-sm text-amber-300">{t('admin.contacts.readOnly')}</p>
      )}

      <section className="flex flex-col gap-3 panel p-4">
        <h2 className="text-lg font-semibold">{t('admin.contacts.listTitle')}</h2>
        <label className="flex flex-col gap-1 text-sm text-slate-300">
          {t('admin.contacts.search')}
          <input
            className={inputClass}
            onChange={(event) => setSearch(event.target.value)}
            type="search"
            value={search}
          />
        </label>

        {contacts.data !== undefined && contacts.data.contacts.length === 0 ? (
          <p className="text-sm text-slate-400">{t('admin.contacts.empty')}</p>
        ) : null}

        <ul className="flex flex-col gap-2" data-testid="contact-list">
          {contacts.data?.contacts.map((contact) => (
            <li
              className="flex flex-col gap-2 panel-inset p-3"
              key={contact.id}
            >
              <p className="text-xs text-slate-400">
                {contact.objectNo} · {contact.objectName} ·{' '}
                {t(`admin.contacts.sources.${contact.source}`)}
              </p>
              {editing?.id === contact.id ? (
                <form
                  className="grid gap-2 sm:grid-cols-3"
                  onSubmit={(event) => {
                    event.preventDefault()
                    save.mutate(editing)
                  }}
                >
                  <ContactFields
                    draft={editing.draft}
                    onChange={(draft) => setEditing({ id: contact.id, draft })}
                  />
                  <div className="flex gap-2 sm:col-span-3">
                    <button className={`${buttonClass} bg-accent-600 text-white`} type="submit">
                      {t('admin.contacts.save')}
                    </button>
                    <button
                      className={`${buttonClass} border border-slate-700`}
                      onClick={() => setEditing(null)}
                      type="button"
                    >
                      {t('admin.contacts.cancel')}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm">
                    <span className="font-semibold">{contact.name}</span>
                    {contact.role !== null ? ` (${contact.role})` : ''}
                    {[contact.email, contact.phone]
                      .filter((value) => value !== null)
                      .map((value) => ` · ${value ?? ''}`)}
                  </p>
                  {canWrite ? (
                    <div className="flex gap-2">
                      <button
                        className={`${buttonClass} border border-slate-700`}
                        onClick={() => setEditing({ id: contact.id, draft: draftOf(contact) })}
                        type="button"
                      >
                        {t('admin.contacts.edit')}
                      </button>
                      <button
                        className={`${buttonClass} border border-rose-800 text-rose-300`}
                        onClick={() => {
                          if (
                            window.confirm(t('admin.contacts.confirmDelete', { name: contact.name }))
                          ) {
                            remove.mutate(contact.id)
                          }
                        }}
                        type="button"
                      >
                        {t('admin.contacts.delete')}
                      </button>
                    </div>
                  ) : null}
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>
    </section>
  )
}
