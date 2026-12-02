import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import type { TFunction } from 'i18next'
import {
  escalationFirstStageKey,
  escalationRuleKey,
  escalationRuleConfigSchema,
  type EscalationConfig,
  type EscalationRuleConfig,
  type EscalationStageConfig,
  type TicketStatusResponse,
  type UserListResponse,
} from '@stoerdesk/shared'

import { useMe, usePermission } from '../auth/usePermission'
import { RowMenu } from '../components/row-menu'
import { HelpPopover } from '../components/help-popover'
import { ApiError, apiFetch } from '../lib/api'
import { languagesOf, localizedName } from '../lib/localized-name'
import { EscalationConditionBuilder } from './escalation-condition-builder'
import { EscalationActionEditor } from './escalation-action-editor'
import {
  buildExport,
  parseImport,
  planImport,
  type TransferPlan,
  type TransferReferences,
} from './escalation-transfer'

/**
 * The escalation administration (`specs/07-escalation.md` §7.1–§7.9, ADR-0017,
 * WP-M13-14/15/16).
 *
 * The page carries the stages with their names, their active flag and their rules: the condition — the waiting
 * clock is its timer leaf (ADR-0064) — and the ordered actions of a rule. The
 * administration saves the rules with one request
 * (`PUT /api/v1/escalation/config`) and the stage names with
 * `PUT /api/v1/escalation/stages`. Without `settings.write` the editors stay
 * read-only; the server enforces the permission again. Without `settings.read`
 * the page names the missing permission, an expired session names itself and a
 * configuration that cannot be read answers with the code of the answer — a
 * load that failed is never shown as a failed save.
 *
 * Since WP-M16-19 the stage list follows the rule of `specs/13-ui.md` §14.8
 * (ADR-0043): a stage shows **one** name — the name of the language of the
 * interface — and the actions of the stage sit behind one `…` button. The
 * editor of a stage opens with „Bearbeiten“ and carries the key and one field
 * per language of the stage.
 *
 * The deadline hours per priority live on their own page `/admin/deadlines`
 * (`DeadlinesPage`, linked from the settings menu), not here.
 */

const handledErrorCodes = ['session_invalid', 'forbidden', 'invalid_request'] as const
const handledLoadCodes = [...handledErrorCodes, 'config_invalid'] as const
const jsonHeaders = { 'content-type': 'application/json' }

/**
 * The trigger of an explanation (`specs/13-ui.md` §14.13, ADR-0060, WP-M44-01).
 *
 * The explanations of this page stand behind the ⓘ at their place — the intro
 * of the page is the page-level ⓘ of the shell, the mechanics of the chain, of
 * the clock, of the condition and of the actions sit beside the thing they
 * explain. Only what belongs to a rule stays visible: the read-only notice, the
 * reason of a blocked removal and the error texts.
 */
const popoverClass =
  'flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400'

function errorMessage(t: TFunction<'settings'>, error: unknown): string {
  const code =
    error instanceof ApiError &&
    error.code !== undefined &&
    (handledErrorCodes as readonly string[]).includes(error.code)
      ? error.code
      : 'unknown'

  return t(`admin.escalation.errors.${code}`)
}

/** The message of a configuration that could not be read — never the text of a failed save. */
function loadErrorMessage(t: TFunction<'settings'>, error: unknown): string {
  const code =
    error instanceof ApiError &&
    error.code !== undefined &&
    (handledLoadCodes as readonly string[]).includes(error.code)
      ? error.code
      : 'load'

  return t(`admin.escalation.errors.${code}`)
}

function useEscalationConfig() {
  return useQuery({
    queryKey: ['escalation-config'],
    queryFn: () => apiFetch<EscalationConfig>('/v1/escalation/config'),
    retry: false,
  })
}

function useChannelNames() {
  return useQuery({
    queryKey: ['escalation-channels'],
    queryFn: () => apiFetch<{ channels: string[] }>('/v1/escalation/channels'),
    retry: false,
  })
}

function useWebhookIds() {
  return useQuery({
    queryKey: ['escalation-webhooks'],
    queryFn: () => apiFetch<{ webhooks: { id: string }[] }>('/v1/webhooks'),
    retry: false,
  })
}

function useStatuses() {
  return useQuery({
    queryKey: ['escalation-statuses'],
    queryFn: () => apiFetch<{ statuses: TicketStatusResponse[] }>('/v1/admin/statuses'),
    retry: false,
  })
}

/** The readiness pools a distribution target can name (§7.14, WP-M14-84). */
function usePoolTargets() {
  return useQuery({
    queryKey: ['escalation-pools'],
    queryFn: () => apiFetch<{ pools: { id: string; name: string }[] }>('/v1/oncall/pools'),
    retry: false,
  })
}

/** The user groups a distribution target can name (§7.14, WP-M14-84). */
function useGroupTargets() {
  return useQuery({
    queryKey: ['escalation-groups'],
    queryFn: () => apiFetch<{ groups: { id: string; name: string }[] }>('/v1/groups'),
    retry: false,
  })
}

/** The users a notify target can name (§7.5, WP-M14-90). */
function useUserTargets() {
  return useQuery({
    queryKey: ['users'],
    queryFn: () => apiFetch<UserListResponse>('/v1/users'),
    retry: false,
  })
}

export function EscalationPage() {
  const { t, i18n } = useTranslation('settings')
  const configQuery = useEscalationConfig()
  const channelsQuery = useChannelNames()
  const webhooksQuery = useWebhookIds()
  const statusesQuery = useStatuses()
  const poolsQuery = usePoolTargets()
  const groupsQuery = useGroupTargets()
  const usersQuery = useUserTargets()
  const me = useMe()
  const canRead = usePermission('settings.read')
  const canWrite = usePermission('settings.write')

  const [removeCandidate, setRemoveCandidate] = useState<string | null>(null)
  const [plan, setPlan] = useState<TransferPlan | null>(null)
  const [importInvalid, setImportInvalid] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const [editingStageKey, setEditingStageKey] = useState<string | null>(null)
  const [savedConfig, setSavedConfig] = useState<EscalationConfig | null>(null)
  const config = savedConfig ?? configQuery.data ?? { stages: [], rules: [] }

  const saveRules = useMutation({
    mutationFn: (body: { rules: EscalationRuleConfig[] }) =>
      apiFetch<unknown>('/v1/escalation/config', {
        method: 'PUT',
        headers: jsonHeaders,
        body: JSON.stringify(body),
      }),
    onSuccess: (saved) => setSavedConfig({ ...config, rules: (saved as EscalationConfig).rules }),
  })

  const saveStages = useMutation({
    mutationFn: (body: { stages: EscalationStageConfig[] }) =>
      apiFetch<unknown>('/v1/escalation/stages', {
        method: 'PUT',
        headers: jsonHeaders,
        body: JSON.stringify(body),
      }),
    onSuccess: (saved) => setSavedConfig({ ...config, stages: (saved as EscalationConfig).stages }),
  })

  const importConfig = useMutation({
    mutationFn: async (merged: EscalationConfig) => {
      // The stages first: the rules of the file may name a new stage.
      await apiFetch<unknown>('/v1/escalation/stages', {
        method: 'PUT',
        headers: jsonHeaders,
        body: JSON.stringify({ stages: merged.stages }),
      })

      return apiFetch<EscalationConfig>('/v1/escalation/config', {
        method: 'PUT',
        headers: jsonHeaders,
        body: JSON.stringify({ rules: merged.rules }),
      })
    },
    onSuccess: (saved, merged) => {
      setSavedConfig({ stages: merged.stages, rules: saved.rules })
      setPlan(null)
    },
  })

  if (me.isPending) {
    return <p className="text-slate-400">{t('admin.escalation.loading')}</p>
  }

  if (me.isError) {
    return (
      <p role="alert" className="text-sm text-amber-300">
        {t('admin.escalation.sessionNotice')}
      </p>
    )
  }

  if (!canRead) {
    return (
      <p role="alert" className="text-sm text-amber-300">
        {t('admin.escalation.forbiddenNotice')}
      </p>
    )
  }

  if (configQuery.isPending) {
    return <p className="text-slate-400">{t('admin.escalation.loading')}</p>
  }

  if (configQuery.isError) {
    return (
      <p role="alert" className="text-rose-400 text-sm">
        {loadErrorMessage(t, configQuery.error)}
      </p>
    )
  }

  const stageNames = new Map<string, Record<string, string>>(
    config.stages.map((stage) => [stage.key, stage.names]),
  )

  function stageName(key: string): string {
    const names = stageNames.get(key)

    return names === undefined ? key : localizedName(names, i18n.language, key)
  }

  const firstStageKey = escalationFirstStageKey(config.stages)
  const stageLabels: Record<string, string> = {}

  for (const stage of config.stages) {
    stageLabels[stage.key] = stageName(stage.key)
  }

  const statusKeys = (statusesQuery.data?.statuses ?? [])
    .filter((status) => status.active)
    .map((status) => status.key)

  /**
   * The stages a `status_change` action can name (WP-M50-02): the active
   * stages that a workflow event reaches — the event the action writes.
   */
  const stageTargets = config.stages
    .filter((stage) => stage.active && (stage.reachedBy ?? []).length > 0)
    .map((stage) => ({ key: stage.key, name: stageName(stage.key) }))

  const poolTargets = (poolsQuery.data?.pools ?? [])
    .filter((pool) => pool.name.trim() !== '')
    .map((pool) => ({ id: pool.id, name: pool.name }))
  const groupTargets = (groupsQuery.data?.groups ?? [])
    .filter((group) => group.name.trim() !== '')
    .map((group) => ({ id: group.id, name: group.name }))
  const userTargets = (usersQuery.data?.users ?? []).map((user) => ({
    id: user.id,
    name: `${user.givenName} ${user.familyName}`.trim() || user.email,
  }))

  const idSet = (query: { isSuccess: boolean }, ids: string[]) =>
    query.isSuccess ? new Set(ids) : null
  const references: TransferReferences = {
    webhooks: idSet(
      webhooksQuery,
      (webhooksQuery.data?.webhooks ?? []).map((webhook) => webhook.id),
    ),
    pools: idSet(
      poolsQuery,
      poolTargets.map((pool) => pool.id),
    ),
    groups: idSet(
      groupsQuery,
      groupTargets.map((group) => group.id),
    ),
    users: idSet(
      usersQuery,
      userTargets.map((user) => user.id),
    ),
    statuses: idSet(statusesQuery, statusKeys),
  }

  function exportConfig() {
    const url = URL.createObjectURL(new Blob([buildExport(config)], { type: 'application/json' }))
    const link = document.createElement('a')

    link.href = url
    link.download = 'escalation-config.json'
    link.click()
    URL.revokeObjectURL(url)
  }

  async function chooseImportFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]

    event.target.value = ''
    importConfig.reset()

    if (file === undefined) {
      return
    }

    const imported = parseImport(await file.text())

    setImportInvalid(imported === null)
    setPlan(imported === null ? null : planImport(config, imported, references))
  }

  const rulesOfStage = (key: string) => config.rules.filter((rule) => rule.stageKey === key)

  /** Saves one changed stage: the server keeps the chain as a whole. */
  function saveStage(key: string, change: Partial<EscalationStageConfig>) {
    saveStages.mutate({
      stages: config.stages.map((entry) => (entry.key === key ? { ...entry, ...change } : entry)),
    })
  }

  return (
    <section className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold">{t('admin.escalation.title')}</h1>
      </div>

      <div className="flex flex-wrap items-center gap-2" data-testid="escalation-tabs">
        <HelpPopover
          className={popoverClass}
          label={t('help:triggerFor', { name: t('admin.escalation.tabs.stages') })}
          text={t('help:escalation.stagesMore')}
        />
        <button
          className="min-h-11 rounded bg-slate-700 px-3 py-2 text-sm text-slate-100 hover:bg-slate-600"
          data-testid="escalation-export"
          onClick={exportConfig}
          type="button"
        >
          {t('admin.escalation.transfer.export')}
        </button>
        {canWrite ? (
          <>
            <button
              className="min-h-11 rounded bg-slate-700 px-3 py-2 text-sm text-slate-100 hover:bg-slate-600"
              onClick={() => fileInput.current?.click()}
              type="button"
            >
              {t('admin.escalation.transfer.import')}
            </button>
            <input
              ref={fileInput}
              accept="application/json,.json"
              className="hidden"
              data-testid="escalation-import-file"
              onChange={(event) => void chooseImportFile(event)}
              type="file"
            />
          </>
        ) : null}
      </div>

      {importInvalid ? (
        <p role="alert" className="text-sm text-rose-400">
          {t('admin.escalation.transfer.invalidFile')}
        </p>
      ) : null}

      {plan !== null ? (
        <div
          className="flex flex-col gap-2 rounded border border-slate-700 bg-slate-900 p-3"
          data-testid="escalation-import-preview"
        >
          <p className="text-sm text-slate-200">
            {t('admin.escalation.transfer.summary', {
              stagesAdded: plan.stagesAdded.length,
              stagesKept: plan.stagesKept.length,
              rulesAdded: plan.rulesAdded,
              rulesSkipped: plan.rulesSkipped,
            })}
          </p>
          {plan.problems.length > 0 ? (
            <div role="alert" className="text-sm text-rose-400">
              <p>{t('admin.escalation.transfer.blocked')}</p>
              <ul className="list-disc pl-5">
                {plan.problems.map((problem) => (
                  <li key={`${problem.code}:${problem.subject}`}>
                    {t(`admin.escalation.transfer.problems.${problem.code}`, {
                      subject: problem.subject,
                    })}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {importConfig.isError ? (
            <p role="alert" className="text-sm text-rose-400">
              {errorMessage(t, importConfig.error)}
            </p>
          ) : null}
          <div className="flex gap-2">
            <button
              className="min-h-11 rounded bg-accent-600 px-4 py-2 text-sm font-medium text-white hover:bg-accent-700 disabled:opacity-50"
              disabled={
                plan.problems.length > 0 ||
                importConfig.isPending ||
                (plan.stagesAdded.length === 0 && plan.rulesAdded === 0)
              }
              onClick={() => importConfig.mutate(plan.config)}
              type="button"
            >
              {t('admin.escalation.transfer.confirm')}
            </button>
            <button
              className="min-h-11 rounded bg-slate-700 px-4 py-2 text-sm text-slate-100 hover:bg-slate-600"
              onClick={() => setPlan(null)}
              type="button"
            >
              {t('admin.escalation.transfer.cancel')}
            </button>
          </div>
        </div>
      ) : null}

      {saveRules.isError ? (
        <p role="alert" className="text-sm text-rose-400">
          {errorMessage(t, saveRules.error)}
        </p>
      ) : null}

      <div className="flex flex-col gap-4">
        <ol className="flex flex-col" data-testid="escalation-stage-list">
          {config.stages.map((stage, stageIndex) => {
            const key = stage.key
            const isFirst = stage.key === firstStageKey
            const isLast = stageIndex === config.stages.length - 1
            const otherStages = config.stages.filter((entry) => entry.key !== key)
            const stageRules = rulesOfStage(key)
            const hasButton = (stage.reachedBy ?? []).length > 0

            return (
              <li
                key={key}
                className="relative flex gap-3 pb-4"
                data-testid={`escalation-stage-${key}`}
              >
                {/* The rail of the chain: the number of the stage and the line to the next one. */}
                <div className="flex w-8 shrink-0 flex-col items-center">
                  <span
                    aria-hidden="true"
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold ${
                      stage.active
                        ? 'bg-accent-600 text-white'
                        : 'border border-slate-600 bg-slate-900 text-slate-400'
                    }`}
                  >
                    {stageIndex + 1}
                  </span>
                  {isLast ? null : (
                    <span aria-hidden="true" className="mt-1 w-px flex-1 bg-slate-700" />
                  )}
                </div>

                <div
                  className={`min-w-0 flex-1 rounded-lg border bg-slate-900 ${
                    stage.active ? 'border-slate-700' : 'border-dashed border-slate-700 opacity-80'
                  }`}
                >
                  <header className="flex items-start justify-between gap-2 border-b border-slate-800 px-3 py-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold text-slate-100">{stageName(key)}</h2>
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs ${
                          stage.active
                            ? 'bg-emerald-900/50 text-emerald-300'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {stage.active
                          ? t('admin.escalation.stage.on')
                          : t('admin.escalation.stage.off')}
                      </span>
                      {isFirst ? (
                        <span className="rounded-full bg-sky-900/50 px-2 py-0.5 text-xs text-sky-300">
                          {t('admin.escalation.stage.startBadge')}
                        </span>
                      ) : stage.predecessor !== null ? (
                        <span className="text-xs text-slate-400">
                          {t('admin.escalation.stage.after', {
                            name: stageName(stage.predecessor),
                          })}
                        </span>
                      ) : null}
                    </div>
                    {canWrite ? (
                      <RowMenu
                        items={[
                          {
                            key: 'edit',
                            label: t('admin.escalation.stage.edit'),
                            onSelect: () =>
                              setEditingStageKey(editingStageKey === key ? null : key),
                          },
                          ...(isFirst
                            ? []
                            : [
                                {
                                  key: 'remove',
                                  label: t('admin.escalation.stage.remove'),
                                  tone: 'danger' as const,
                                  onSelect: () => setRemoveCandidate(key),
                                },
                              ]),
                        ]}
                      />
                    ) : null}
                  </header>

                  <div className="flex flex-col gap-4 p-3">
                    {editingStageKey === key ? (
                      <div className="flex flex-wrap items-end gap-2 rounded border border-slate-700 bg-slate-950/40 p-3">
                        <label className="text-xs text-slate-400">
                          {t('admin.escalation.stage.key')}
                          <input
                            className="w-40 rounded bg-slate-950 p-2 text-sm text-slate-100 read-only:opacity-60"
                            readOnly
                            value={key}
                          />
                        </label>
                        {languagesOf(stage.names).map((locale) => (
                          <label className="text-xs text-slate-400" key={locale}>
                            {locale === 'de'
                              ? t('admin.escalation.stage.nameDe')
                              : locale === 'en'
                                ? t('admin.escalation.stage.nameEn')
                                : locale}
                            <input
                              className="w-48 rounded bg-slate-950 p-2 text-sm text-slate-100 disabled:opacity-60"
                              disabled={!canWrite}
                              required
                              value={stage.names[locale] ?? ''}
                              onChange={(event) =>
                                void saveStage(key, {
                                  names: { ...stage.names, [locale]: event.target.value },
                                })
                              }
                            />
                          </label>
                        ))}
                        <label className="text-xs text-slate-400">
                          {t('admin.escalation.stage.predecessor')}
                          <select
                            className="w-48 rounded bg-slate-950 p-2 text-sm text-slate-100 disabled:opacity-60"
                            disabled={!canWrite || isFirst}
                            value={stage.predecessor ?? ''}
                            onChange={(event) =>
                              void saveStage(key, {
                                predecessor: event.target.value === '' ? null : event.target.value,
                              })
                            }
                          >
                            <option disabled value="">
                              {t('admin.escalation.stage.predecessorNone')}
                            </option>
                            {otherStages.map((entry) => (
                              <option key={entry.key} value={entry.key}>
                                {stageName(entry.key)}
                              </option>
                            ))}
                          </select>
                        </label>
                        <HelpPopover
                          className={popoverClass}
                          label={t('help:triggerFor', {
                            name: t('admin.escalation.stage.predecessor'),
                          })}
                          text={t('help:escalation.chainMore')}
                        />
                        <label className="flex min-h-11 items-center gap-2 text-xs text-slate-400">
                          <input
                            checked={stage.active}
                            disabled={!canWrite}
                            type="checkbox"
                            onChange={(event) =>
                              void saveStage(key, { active: event.target.checked })
                            }
                          />
                          {t('admin.escalation.stage.active')}
                        </label>
                      </div>
                    ) : null}

                    {removeCandidate === key ? (
                      <div
                        className="rounded border border-rose-500/60 bg-rose-950/20 p-3 text-sm text-rose-200"
                        role="alertdialog"
                      >
                        <p>{t('admin.escalation.stage.removeHint')}</p>
                        <p className="mt-1 text-xs text-rose-300">
                          {t('admin.escalation.stage.removeRules')}
                          {': '}
                          {stageRules.map((rule) => rule.key).join(', ') || '—'}
                        </p>
                        <div className="mt-2 flex gap-2">
                          <button
                            className="min-h-11 rounded bg-rose-600 px-3 py-2 text-sm font-medium text-white hover:bg-rose-500"
                            onClick={() => {
                              void saveStages.mutate({
                                stages: config.stages.filter((entry) => entry.key !== key),
                              })
                              setRemoveCandidate(null)
                            }}
                            type="button"
                          >
                            {t('admin.escalation.stage.removeConfirm')}
                          </button>
                          <button
                            className="min-h-11 rounded bg-slate-700 px-3 py-2 text-sm text-slate-200 hover:bg-slate-600"
                            onClick={() => setRemoveCandidate(null)}
                            type="button"
                          >
                            {t('admin.escalation.stage.removeCancel')}
                          </button>
                        </div>
                      </div>
                    ) : null}

                    <section
                      className="flex flex-col gap-2 rounded border border-sky-900/60 bg-sky-950/20 p-3"
                      data-testid={`escalation-display-${key}`}
                    >
                      <header className="flex items-center gap-1">
                        <h3 className="text-sm font-medium text-sky-200">
                          {t('admin.escalation.display.title')}
                        </h3>
                        <HelpPopover
                          className={`${popoverClass} -my-3`}
                          label={t('help:triggerFor', {
                            name: t('admin.escalation.display.title'),
                          })}
                          text={t('admin.escalation.display.help')}
                        />
                      </header>
                      {isFirst ? (
                        <p className="text-sm text-slate-300">
                          {t('admin.escalation.display.first')}
                        </p>
                      ) : (
                        <>
                          {hasButton ? null : (
                            <p className="text-sm text-amber-300">
                              {t('admin.escalation.display.noButton')}
                            </p>
                          )}
                          <EscalationConditionBuilder
                            initial={stage.condition ?? { all: [] }}
                            canWrite={canWrite}
                            stageNames={stageLabels}
                            pools={poolTargets}
                            onCondition={(next) => void saveStage(key, { condition: next })}
                          />
                        </>
                      )}
                    </section>

                    <div className="flex flex-col gap-3" data-testid={`escalation-rules-${key}`}>
                      {stageRules.map((rule, ruleIndex) => (
                        <RuleForm
                          key={rule.key}
                          number={ruleIndex + 1}
                          rule={rule}
                          canWrite={canWrite}
                          channels={channelsQuery.data?.channels ?? []}
                          endpointIds={(webhooksQuery.data?.webhooks ?? []).map(
                            (entry) => entry.id,
                          )}
                          stages={stageTargets}
                          pools={poolTargets}
                          groups={groupTargets}
                          users={userTargets}
                          stageNames={stageLabels}
                          onSave={(next) =>
                            void saveRules.mutate({
                              rules: config.rules.map((entry) =>
                                entry.key === rule.key ? next : entry,
                              ),
                            })
                          }
                          onRemove={() =>
                            void saveRules.mutate({
                              rules: config.rules.filter((entry) => entry.key !== rule.key),
                            })
                          }
                        />
                      ))}
                    </div>

                    {canWrite ? (
                      <button
                        className="min-h-11 self-start rounded border border-dashed border-slate-600 px-3 py-2 text-sm text-slate-200 hover:border-slate-400 hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
                        data-testid={`escalation-rule-add-${key}`}
                        onClick={() =>
                          void saveRules.mutate({
                            rules: [...config.rules, newRule(key, config.rules)],
                          })
                        }
                        type="button"
                      >
                        {t('admin.escalation.rule.add')}
                      </button>
                    ) : null}
                  </div>
                </div>
              </li>
            )
          })}
        </ol>

        {canWrite ? (
          <Link
            className="inline-block self-start rounded bg-accent-600 px-4 py-2 font-medium text-white hover:bg-accent-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
            to="/admin/workflow/stages/new"
          >
            {t('admin.escalation.stage.add')}
          </Link>
        ) : null}

        {saveStages.isError ? (
          <p role="alert" className="text-sm text-rose-400">
            {t('admin.escalation.errors.stageChainInvalid')}
          </p>
        ) : null}

        {!canWrite ? (
          <p className="text-sm text-amber-300">{t('admin.escalation.readOnly')}</p>
        ) : null}
      </div>
    </section>
  )
}

const stageKeyPattern = /^[a-z][a-z0-9_]{0,39}$/

/**
 * A new rule of a stage (WP-M50-01): the next free number of the stage, an
 * empty trigger condition, no actions — and inactive, so it never fires before
 * the office has configured and switched it on.
 */
export function newRule(
  stageKey: string,
  rules: readonly EscalationRuleConfig[],
): EscalationRuleConfig {
  const taken = new Set(rules.map((rule) => rule.key))
  let number = 1

  while (taken.has(escalationRuleKey(stageKey, number))) {
    number += 1
  }

  return {
    key: escalationRuleKey(stageKey, number),
    stageKey,
    condition: { all: [] },
    actions: [],
    active: false,
  }
}

/** The add row of the stage tab: a new stage joins the chain (WP-M14-65). */
export function AddStageForm({
  stages,
  onAdd,
}: {
  stages: EscalationStageConfig[]
  onAdd: (stage: EscalationStageConfig) => void
}) {
  const { t } = useTranslation('settings')
  const nextPosition = Math.min(20, Math.max(0, ...stages.map((stage) => stage.position)) + 1)
  const [key, setKey] = useState('')
  const [nameDe, setNameDe] = useState('')
  const [nameEn, setNameEn] = useState('')
  const [position, setPosition] = useState(String(nextPosition))
  const [active, setActive] = useState(true)
  const [predecessor, setPredecessor] = useState(() => {
    const last = stages.reduce<EscalationStageConfig | undefined>(
      (best, stage) => (best === undefined || stage.position > best.position ? stage : best),
      undefined,
    )

    return last?.key ?? ''
  })
  const [invalid, setInvalid] = useState(false)

  const positionValue = Number(position)
  const valid =
    stageKeyPattern.test(key) &&
    nameDe.trim() !== '' &&
    nameEn.trim() !== '' &&
    predecessor !== '' &&
    Number.isInteger(positionValue) &&
    positionValue >= 1 &&
    positionValue <= 20

  function submit(event: FormEvent) {
    event.preventDefault()

    if (!valid) {
      setInvalid(true)
      return
    }

    setInvalid(false)
    onAdd({
      key,
      names: { de: nameDe.trim(), en: nameEn.trim() },
      position: positionValue,
      active,
      predecessor,
      reachedBy: [],
      condition: { all: [] },
    })
    setKey('')
    setNameDe('')
    setNameEn('')
    setActive(true)
    setPosition(
      String(
        Math.min(20, Math.max(0, ...stages.map((stage) => stage.position), positionValue) + 1),
      ),
    )
  }

  return (
    <form
      className="rounded border border-dashed p-3 border-slate-600 bg-slate-900/60"
      data-testid="escalation-stage-add"
      onSubmit={submit}
    >
      <p className="mb-2 text-sm font-medium text-slate-200">{t('admin.escalation.stage.add')}</p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-xs text-slate-400">
          {t('admin.escalation.stage.key')}
          <input
            className="w-40 rounded bg-slate-950 p-2 text-sm text-slate-100"
            required
            value={key}
            onChange={(event) => setKey(event.target.value)}
          />
        </label>
        <label className="text-xs text-slate-400">
          {t('admin.escalation.stage.nameDe')}
          <input
            className="w-48 rounded bg-slate-950 p-2 text-sm text-slate-100"
            required
            value={nameDe}
            onChange={(event) => setNameDe(event.target.value)}
          />
        </label>
        <label className="text-xs text-slate-400">
          {t('admin.escalation.stage.nameEn')}
          <input
            className="w-48 rounded bg-slate-950 p-2 text-sm text-slate-100"
            required
            value={nameEn}
            onChange={(event) => setNameEn(event.target.value)}
          />
        </label>
        <label className="text-xs text-slate-400">
          {t('admin.escalation.stage.position')}
          <input
            className="w-20 rounded bg-slate-950 p-2 text-sm text-slate-100"
            max={20}
            min={1}
            required
            step={1}
            type="number"
            value={position}
            onChange={(event) => setPosition(event.target.value)}
          />
        </label>
        <label className="text-xs text-slate-400">
          {t('admin.escalation.stage.predecessor')}
          <select
            className="w-48 rounded bg-slate-950 p-2 text-sm text-slate-100"
            value={predecessor}
            onChange={(event) => setPredecessor(event.target.value)}
          >
            {stages.map((stage) => (
              <option key={stage.key} value={stage.key}>
                {stage.names.de ?? stage.key}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-slate-400">
          {t('admin.escalation.stage.active')}
          <input
            checked={active}
            type="checkbox"
            onChange={(event) => setActive(event.target.checked)}
          />
        </label>
        <button
          className="min-h-11 rounded bg-accent-600 px-4 py-2 text-sm font-medium text-white hover:bg-accent-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
          type="submit"
        >
          {t('admin.escalation.stage.addConfirm')}
        </button>
      </div>
      {invalid ? (
        <p className="mt-2 text-sm text-rose-400" role="alert">
          {t('admin.escalation.stage.addInvalid')}
        </p>
      ) : null}
    </form>
  )
}

/**
 * The form of one rule: its condition and its ordered actions (WP-M13-15/16).
 * The waiting clock of a rule is the timer leaf of its condition (ADR-0064,
 * WP-M45-04) — the frame „Zeitliche Abfolge“ with the start event, the
 * percentage and the minutes is gone: not every stage has or needs a waiting
 * time.
 */
function RuleForm({
  number,
  rule,
  canWrite,
  channels,
  endpointIds,
  stages,
  pools,
  groups,
  users,
  stageNames,
  onSave,
  onRemove,
}: {
  number: number
  rule: EscalationRuleConfig
  canWrite: boolean
  channels: string[]
  endpointIds: string[]
  stages: { key: string; name: string }[]
  pools: { id: string; name: string }[]
  groups: { id: string; name: string }[]
  users: { id: string; name: string }[]
  stageNames: Record<string, string>
  onSave: (next: EscalationRuleConfig) => void
  onRemove: () => void
}) {
  const { t } = useTranslation('settings')
  function apply(next: EscalationRuleConfig) {
    if (escalationRuleConfigSchema.safeParse(next).success) {
      onSave(next)
    }
  }

  return (
    <div
      className={`rounded border bg-slate-950/40 ${
        rule.active ? 'border-slate-700' : 'border-dashed border-slate-700'
      }`}
      data-testid={`escalation-rule-${rule.key}`}
    >
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-3 py-1">
        <h3 className="text-sm font-medium text-slate-200">
          {t('admin.escalation.rule.title', { number })}
        </h3>
        <div className="flex items-center gap-2">
          <label className="flex min-h-11 items-center gap-2 text-xs text-slate-300">
            <input
              checked={rule.active}
              disabled={!canWrite}
              type="checkbox"
              onChange={(event) => apply({ ...rule, active: event.target.checked })}
            />
            {t('admin.escalation.rule.active')}
          </label>
          {canWrite ? (
            <button
              className="min-h-11 rounded px-2 text-xs text-rose-300 hover:bg-rose-950/40 hover:text-rose-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
              onClick={onRemove}
              type="button"
            >
              {t('admin.escalation.rule.remove', { number })}
            </button>
          ) : null}
        </div>
      </header>
      <div className="p-3">
        <section className="flex flex-col gap-2">
          <header className="flex items-center gap-1">
            <h4 className="text-xs font-medium uppercase tracking-wide text-slate-400">
              {t('admin.escalation.rule.trigger')}
            </h4>
            <HelpPopover
              className={`${popoverClass} -my-3`}
              label={t('help:triggerFor', { name: t('admin.escalation.rule.trigger') })}
              text={t('admin.escalation.rule.triggerHelp')}
            />
          </header>
          <EscalationConditionBuilder
            initial={rule.condition}
            canWrite={canWrite}
            stageNames={stageNames}
            pools={pools}
            onCondition={(next) => apply({ ...rule, condition: next })}
          />
        </section>

        <section className="mt-4 flex flex-col gap-2">
          <header className="flex items-center gap-1">
            <h4 className="text-xs font-medium uppercase tracking-wide text-slate-400">
              {t('admin.escalation.rule.actions')}
            </h4>
            <HelpPopover
              className={`${popoverClass} -my-3`}
              label={t('help:triggerFor', { name: t('admin.escalation.rule.actions') })}
              text={t('help:escalation.actionsMore')}
            />
          </header>
          <EscalationActionEditor
            initial={rule.actions}
            channels={channels}
            endpointIds={endpointIds}
            stages={stages}
            pools={pools}
            groups={groups}
            users={users}
            canWrite={canWrite}
            onActions={(next) => apply({ ...rule, actions: next })}
          />
        </section>
      </div>
    </div>
  )
}
