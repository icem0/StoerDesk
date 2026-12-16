import { useContext, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link, UNSAFE_DataRouterContext, useBlocker } from 'react-router-dom'
import type { TFunction } from 'i18next'
import {
  ESCALATION_STAGE_EVENTS,
  escalationFirstStageKey,
  escalationRuleConfigSchema,
  escalationStagesBodySchema,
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

/**
 * The message of a failed save of the draft (WP-M46-01): the code of the
 * answer names it — the field paths of `invalid_request`, an unknown target,
 * an expired session, a missing permission. „Stufen ungültig“ is only the
 * chain issue of the stage write.
 */
function draftErrorMessage(
  t: TFunction<'settings'>,
  error: unknown,
  step: 'stages' | 'rules',
): string {
  if (!(error instanceof ApiError)) {
    return t('admin.escalation.errors.unknown')
  }

  if (error.code === 'session_invalid' || error.code === 'forbidden') {
    return t(`admin.escalation.errors.${error.code}`)
  }

  const raw = (error.params as Record<string, unknown> | undefined)?.fields
  const fields = Array.isArray(raw)
    ? raw.map(String).join(', ')
    : typeof raw === 'string'
      ? raw
      : ''

  if (error.code === 'invalid_request') {
    return step === 'stages'
      ? t('admin.escalation.errors.stageChainInvalid')
      : t('admin.escalation.errors.invalidFields', { fields })
  }

  if (error.code === 'invalid_target' || error.code === 'invalid_status_key') {
    return t(`admin.escalation.errors.${error.code}`, { fields })
  }

  return t('admin.escalation.errors.unknown')
}

/** The same JSON — the draft equals the saved state (WP-M46-01). */
function sameConfig(left: EscalationConfig, right: EscalationConfig): boolean {
  return JSON.stringify(left) === JSON.stringify(right)
}

/**
 * Asks before the page is left with an unsaved draft (WP-M46-01): the router
 * blocker for a navigation inside the app — only inside a data router — and
 * `beforeunload` for a reload or a closed tab.
 */
function LeaveGuard({ when, message }: { when: boolean; message: string }) {
  const dataRouter = useContext(UNSAFE_DataRouterContext)

  useEffect(() => {
    if (!when) {
      return undefined
    }

    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }

    window.addEventListener('beforeunload', warn)

    return () => window.removeEventListener('beforeunload', warn)
  }, [when])

  return dataRouter === null ? null : <RouterLeaveGuard message={message} when={when} />
}

function RouterLeaveGuard({ when, message }: { when: boolean; message: string }) {
  const blocker = useBlocker(when)

  useEffect(() => {
    if (blocker.state === 'blocked') {
      if (window.confirm(message)) {
        blocker.proceed()
      } else {
        blocker.reset()
      }
    }
  }, [blocker, message])

  return null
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
  const [dragStageKey, setDragStageKey] = useState<string | null>(null)
  const [savedConfig, setSavedConfig] = useState<EscalationConfig | null>(null)
  const saved = savedConfig ?? configQuery.data ?? { stages: [], rules: [] }
  // The draft of the stages and their rules (WP-M46-01, `specs/13-ui.md`
  // §14.14): no field sends a request; the save bar sends the draft.
  const [draft, setDraft] = useState<EscalationConfig | null>(null)
  const config = draft ?? saved
  const dirty = draft !== null && !sameConfig(draft, saved)
  // Remounts the rule editors after „Verwerfen“ and after a save, so they read
  // the restored or the saved rule again.
  const [formVersion, setFormVersion] = useState(0)
  const [invalidStageKey, setInvalidStageKey] = useState<string | null>(null)
  const [draftInvalid, setDraftInvalid] = useState(false)
  const [justSaved, setJustSaved] = useState(false)

  function changeDraft(next: EscalationConfig) {
    setDraft(next)
    setDraftInvalid(false)
    setInvalidStageKey(null)
    setJustSaved(false)
    saveDraft.reset()
  }

  const saveDraft = useMutation({
    // Stages first, then rules — one after the other, never in parallel: the
    // rules may name a new stage, a removed stage takes its rules along.
    mutationFn: async (next: EscalationConfig): Promise<EscalationConfig> => {
      let result: EscalationConfig = saved
      const stagesChanged = JSON.stringify(next.stages) !== JSON.stringify(saved.stages)
      const rulesChanged = JSON.stringify(next.rules) !== JSON.stringify(saved.rules)

      if (stagesChanged) {
        try {
          result = await apiFetch<EscalationConfig>('/v1/escalation/stages', {
            method: 'PUT',
            headers: jsonHeaders,
            body: JSON.stringify({ stages: next.stages }),
          })
        } catch (error) {
          throw { step: 'stages' as const, error }
        }
      }

      if (rulesChanged) {
        const stageKeys = new Set(next.stages.map((stage) => stage.key))

        try {
          result = await apiFetch<EscalationConfig>('/v1/escalation/config', {
            method: 'PUT',
            headers: jsonHeaders,
            body: JSON.stringify({
              rules: next.rules.filter(
                (rule) => rule.stageKey === null || stageKeys.has(rule.stageKey),
              ),
            }),
          })
        } catch (error) {
          throw { step: 'rules' as const, error }
        }
      }

      return result
    },
    onSuccess: (answer) => {
      setSavedConfig(answer)
      setDraft(null)
      setFormVersion((version) => version + 1)
      setJustSaved(true)
    },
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
    onSuccess: (answer, merged) => {
      setSavedConfig({ stages: merged.stages, rules: answer.rules })
      setDraft(null)
      setFormVersion((version) => version + 1)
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
   * The stages a `status_change` action can name (WP-M52-02): the active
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

  /** Puts a new arrangement of the stages into the draft (WP-M52-03): the order is only the view. */
  function moveStage(fromKey: string, toKey: string) {
    if (firstStageKey === null || fromKey === toKey) {
      return
    }

    changeDraft({ ...config, stages: arrangeStages(config.stages, firstStageKey, fromKey, toKey) })
  }

  /** Puts one changed stage into the draft: the server keeps the chain as a whole. */
  function saveStage(key: string, change: Partial<EscalationStageConfig>) {
    changeDraft({
      ...config,
      stages: config.stages.map((entry) => (entry.key === key ? { ...entry, ...change } : entry)),
    })
  }

  /**
   * Validates the draft with the shared schemas and saves it (WP-M46-01). An
   * invalid draft marks the stage of the first failing path and sends nothing.
   */
  function submitDraft() {
    if (draft === null) {
      return
    }

    const stagesResult = escalationStagesBodySchema.safeParse({ stages: draft.stages })

    if (!stagesResult.success) {
      const index = stagesResult.error.issues[0]?.path[1]

      setDraftInvalid(true)
      setInvalidStageKey(typeof index === 'number' ? (draft.stages[index]?.key ?? null) : null)
      return
    }

    const invalidRule = draft.rules.find(
      (rule) => !escalationRuleConfigSchema.safeParse(rule).success,
    )

    if (invalidRule !== undefined) {
      setDraftInvalid(true)
      setInvalidStageKey(invalidRule.stageKey)
      return
    }

    setDraftInvalid(false)
    setInvalidStageKey(null)
    saveDraft.mutate(draft)
  }

  function discardDraft() {
    setDraft(null)
    setDraftInvalid(false)
    setInvalidStageKey(null)
    saveDraft.reset()
    setFormVersion((version) => version + 1)
  }

  const saveFailure = saveDraft.error as { step?: 'stages' | 'rules'; error?: unknown } | null

  return (
    <section className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold">{t('admin.escalation.title')}</h1>
      </div>

      <div className="flex flex-wrap items-center gap-2" data-testid="escalation-tabs">
        <HelpPopover
          className={popoverClass}
          topic={t('admin.escalation.tabs.stages')}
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
        <div className="flex flex-col gap-2 panel p-3" data-testid="escalation-import-preview">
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

      <div className="flex flex-col gap-4">
        <ol className="flex flex-col" data-testid="escalation-stage-list">
          {config.stages.map((stage, stageIndex) => {
            const key = stage.key
            const isFirst = stage.key === firstStageKey
            const movable = canWrite && !isFirst
            const previous = config.stages[stageIndex - 1]
            const next = config.stages[stageIndex + 1]
            const stageRules = rulesOfStage(key)
            // A stage has exactly one rule (WP-M52-04): its display condition and its actions.
            const stageRule = stageRules[0]

            return (
              <li
                key={key}
                className={`pb-4 ${dragStageKey !== null && dragStageKey !== key && !isFirst ? 'rounded-lg outline-dashed outline-1 outline-slate-700' : ''}`}
                data-testid={`escalation-stage-${key}`}
                onDragOver={(event) => {
                  // The start stage stays on top: nothing is dropped onto it.
                  if (dragStageKey !== null && !isFirst) {
                    event.preventDefault()
                  }
                }}
                onDrop={(event) => {
                  event.preventDefault()

                  if (dragStageKey !== null && !isFirst) {
                    moveStage(dragStageKey, key)
                  }

                  setDragStageKey(null)
                }}
              >
                <div
                  aria-invalid={invalidStageKey === key ? true : undefined}
                  className={`min-w-0 rounded-lg border bg-slate-900 ${
                    invalidStageKey === key
                      ? 'border-rose-500'
                      : stage.active
                        ? 'border-slate-700'
                        : 'border-dashed border-slate-700 opacity-80'
                  }`}
                  data-testid={`escalation-stage-card-${key}`}
                >
                  <header className="flex items-start justify-between gap-2 border-b border-slate-800 px-3 py-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      {movable ? (
                        <span
                          aria-label={t('admin.escalation.stage.drag', { name: stageName(key) })}
                          className="flex min-h-11 min-w-8 cursor-grab select-none items-center justify-center rounded text-lg leading-none text-slate-500 hover:text-slate-200 active:cursor-grabbing"
                          data-testid={`escalation-stage-drag-${key}`}
                          draggable
                          onDragEnd={() => setDragStageKey(null)}
                          onDragStart={(event) => {
                            event.dataTransfer.effectAllowed = 'move'
                            event.dataTransfer.setData('text/plain', key)
                            setDragStageKey(key)
                          }}
                          role="img"
                          title={t('admin.escalation.stage.drag', { name: stageName(key) })}
                        >
                          <svg
                            aria-hidden="true"
                            className="h-4 w-4"
                            fill="currentColor"
                            viewBox="0 0 16 16"
                          >
                            <circle cx="5" cy="3" r="1.5" />
                            <circle cx="11" cy="3" r="1.5" />
                            <circle cx="5" cy="8" r="1.5" />
                            <circle cx="11" cy="8" r="1.5" />
                            <circle cx="5" cy="13" r="1.5" />
                            <circle cx="11" cy="13" r="1.5" />
                          </svg>
                        </span>
                      ) : null}
                      {/* The colour of the stage (WP-M54-05): a marker beside its name. */}
                      {stage.color ? (
                        <span
                          aria-hidden="true"
                          className="h-3 w-3 shrink-0 rounded-full"
                          style={{ backgroundColor: stage.color }}
                        />
                      ) : null}
                      <h2 className="text-base font-semibold text-slate-100">{stageName(key)}</h2>
                      <code
                        className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-xs text-slate-400"
                        data-testid={`escalation-stage-id-${key}`}
                        title={t('admin.escalation.stage.key')}
                      >
                        {key}
                      </code>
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
                          ...(movable && previous !== undefined && previous.key !== firstStageKey
                            ? [
                                {
                                  key: 'up',
                                  label: t('admin.escalation.stage.moveUp'),
                                  onSelect: () => moveStage(key, previous.key),
                                },
                              ]
                            : []),
                          ...(movable && next !== undefined
                            ? [
                                {
                                  key: 'down',
                                  label: t('admin.escalation.stage.moveDown'),
                                  onSelect: () => moveStage(key, next.key),
                                },
                              ]
                            : []),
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
                        <StageEventSelect
                          disabled={!canWrite}
                          value={stage.reachedBy?.[0] ?? ''}
                          onChange={(event) =>
                            saveStage(key, { reachedBy: event === '' ? [] : [event] })
                          }
                        />
                        {/* The colour of the stage (WP-M54-05) — a marker beside its name. */}
                        <label className="flex min-h-11 flex-col text-xs text-slate-400">
                          {t('admin.escalation.stage.color')}
                          <span className="flex items-center gap-1">
                            <input
                              className="h-11 w-11 cursor-pointer rounded border border-slate-700 bg-transparent disabled:opacity-60"
                              disabled={!canWrite}
                              type="color"
                              value={stage.color ?? '#64748b'}
                              onChange={(event) => saveStage(key, { color: event.target.value })}
                            />
                            {stage.color ? (
                              <button
                                className="min-h-11 px-1 underline disabled:opacity-60"
                                disabled={!canWrite}
                                onClick={() => saveStage(key, { color: null })}
                                type="button"
                              >
                                {t('admin.escalation.stage.colorNone')}
                              </button>
                            ) : null}
                          </span>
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
                          {stageRules.length > 0 ? stageName(key) : '—'}
                        </p>
                        <div className="mt-2 flex gap-2">
                          <button
                            className="min-h-11 rounded bg-rose-600 px-3 py-2 text-sm font-medium text-white hover:bg-rose-500"
                            onClick={() => {
                              // The rules of the stage leave the draft with it.
                              changeDraft({
                                stages: withoutStage(config.stages, key, firstStageKey),
                                rules: config.rules.filter((rule) => rule.stageKey !== key),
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

                    {stageRule === undefined ? null : (
                      <div data-testid={`escalation-rules-${key}`}>
                        <RuleForm
                          key={`${stageRule.key}:${formVersion}`}
                          rule={stageRule}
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
                            changeDraft({
                              ...config,
                              rules: config.rules.map((entry) =>
                                entry.key === stageRule.key ? next : entry,
                              ),
                            })
                          }
                        />
                      </div>
                    )}
                  </div>
                </div>
              </li>
            )
          })}
        </ol>

        {canWrite ? (
          <div className="flex items-center gap-1">
            <Link
              className="inline-block self-start rounded bg-accent-600 px-4 py-2 font-medium text-white hover:bg-accent-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
              to="/admin/workflow/stages/new"
            >
              {t('admin.escalation.stage.add')}
            </Link>
            <HelpPopover
              className={popoverClass}
              topic={t('admin.escalation.stage.add')}
              text={t('help:escalation.chainMore')}
            />
          </div>
        ) : null}

        {canWrite && (dirty || saveDraft.isPending || justSaved || saveDraft.isError) ? (
          <div
            className="sticky bottom-0 z-10 flex flex-wrap items-center gap-3 rounded-lg border border-slate-700 bg-slate-900/95 p-3 shadow-lg"
            data-testid="escalation-save-bar"
          >
            {dirty || saveDraft.isPending ? (
              <>
                <button
                  className="min-h-11 rounded bg-accent-600 px-4 py-2 text-sm font-medium text-white hover:bg-accent-700 disabled:opacity-50"
                  disabled={saveDraft.isPending}
                  onClick={submitDraft}
                  type="button"
                >
                  {t('admin.escalation.draft.save')}
                </button>
                <button
                  className="min-h-11 rounded bg-slate-700 px-4 py-2 text-sm text-slate-100 hover:bg-slate-600 disabled:opacity-50"
                  disabled={saveDraft.isPending}
                  onClick={discardDraft}
                  type="button"
                >
                  {t('admin.escalation.draft.discard')}
                </button>
              </>
            ) : null}
            <span aria-live="polite" className="text-sm text-slate-300">
              {saveDraft.isPending
                ? t('admin.escalation.draft.saving')
                : justSaved && !dirty
                  ? t('admin.escalation.draft.saved')
                  : ''}
            </span>
            {draftInvalid ? (
              <p role="alert" className="text-sm text-rose-400">
                {t('admin.escalation.draft.invalid')}
              </p>
            ) : null}
            {saveDraft.isError ? (
              <p role="alert" className="text-sm text-rose-400">
                {draftErrorMessage(t, saveFailure?.error, saveFailure?.step ?? 'rules')}
              </p>
            ) : null}
          </div>
        ) : null}

        <LeaveGuard message={t('admin.escalation.draft.leaveConfirm')} when={dirty} />

        {!canWrite ? (
          <p className="text-sm text-amber-300">{t('admin.escalation.readOnly')}</p>
        ) : null}
      </div>
    </section>
  )
}

const stageKeyPattern = /^[a-z][a-z0-9_]{0,39}$/

/**
 * The stages in a new arrangement (WP-M52-03): `fromKey` takes the place of
 * `toKey`. The arrangement is only the view of the page — a stage is entered
 * through its button, never by the order — so the positions are renumbered
 * 1…n and the start stage stays on top.
 */
export function arrangeStages(
  stages: readonly EscalationStageConfig[],
  firstStageKey: string,
  fromKey: string,
  toKey: string,
): EscalationStageConfig[] {
  const first = stages.find((stage) => stage.key === firstStageKey)
  const rest = stages.filter((stage) => stage.key !== firstStageKey)
  const from = rest.findIndex((stage) => stage.key === fromKey)
  const to = rest.findIndex((stage) => stage.key === toKey)

  if (from !== -1 && to !== -1 && from !== to) {
    const [moved] = rest.splice(from, 1)

    if (moved !== undefined) {
      rest.splice(to, 0, moved)
    }
  }

  return [...(first === undefined ? [] : [first]), ...rest].map((stage, index) => ({
    ...stage,
    position: index + 1,
  }))
}

/**
 * The stages without `key` (WP-M52-03): a stage that named the removed one as
 * its predecessor hangs at the start stage instead, so the set stays valid.
 */
export function withoutStage(
  stages: readonly EscalationStageConfig[],
  key: string,
  firstStageKey: string | null,
): EscalationStageConfig[] {
  return stages
    .filter((stage) => stage.key !== key)
    .map((stage) => (stage.predecessor === key ? { ...stage, predecessor: firstStageKey } : stage))
}

/** The ID a German name suggests (WP-M52-03): „Prüfung Büro“ → `pruefung_buero`. */
export function suggestStageKey(name: string): string {
  const key = name
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^[^a-z]+/, '')
    .replace(/_+$/, '')

  return key.slice(0, 40).replace(/_+$/, '')
}

/**
 * The form of a new stage (WP-M14-65, WP-M52-03): an ID and the names. The
 * stages have no hierarchy — the new stage is placed at the end of the view
 * and hangs at the start stage; the order is changed by dragging on the page.
 */
export function AddStageForm({
  stages,
  onAdd,
}: {
  stages: EscalationStageConfig[]
  onAdd: (stage: EscalationStageConfig) => void
}) {
  const { t } = useTranslation('settings')
  const [key, setKey] = useState('')
  const [keyTouched, setKeyTouched] = useState(false)
  const [nameDe, setNameDe] = useState('')
  const [nameEn, setNameEn] = useState('')
  const [active, setActive] = useState(true)
  const [stageEvent, setStageEvent] = useState('')
  const [invalid, setInvalid] = useState(false)

  const firstStageKey = escalationFirstStageKey(stages)
  const valid =
    stageKeyPattern.test(key) &&
    !stages.some((stage) => stage.key === key) &&
    nameDe.trim() !== '' &&
    nameEn.trim() !== ''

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
      position: Math.min(20, Math.max(0, ...stages.map((stage) => stage.position)) + 1),
      active,
      predecessor: firstStageKey,
      reachedBy: stageEvent === '' ? [] : [stageEvent],
    })
    setKey('')
    setKeyTouched(false)
    setNameDe('')
    setNameEn('')
    setActive(true)
    setStageEvent('')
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
          {t('admin.escalation.stage.nameDe')}
          <input
            className="w-48 rounded bg-slate-950 p-2 text-sm text-slate-100"
            required
            value={nameDe}
            onChange={(event) => {
              setNameDe(event.target.value)

              if (!keyTouched) {
                setKey(suggestStageKey(event.target.value))
              }
            }}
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
          {t('admin.escalation.stage.key')}
          <input
            className="w-48 rounded bg-slate-950 p-2 font-mono text-sm text-slate-100"
            required
            value={key}
            onChange={(event) => {
              setKey(event.target.value)
              setKeyTouched(true)
            }}
          />
        </label>
        <HelpPopover
          className={popoverClass}
          topic={t('admin.escalation.stage.key')}
          text={t('help:escalation.stageIdMore')}
        />
        <label className="flex min-h-11 items-center gap-2 text-xs text-slate-400">
          <input
            checked={active}
            type="checkbox"
            onChange={(event) => setActive(event.target.checked)}
          />
          {t('admin.escalation.stage.active')}
        </label>
        <StageEventSelect value={stageEvent} onChange={setStageEvent} />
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
 * The action of a stage (WP-M65-01): the workflow event the button of the
 * stage writes in the ticket view — „Ablehnen“ among them. A stage without an
 * action has no button; it only escalates. An event outside the offered list
 * that a stage already names stays selectable, so the form never drops it.
 */
export function StageEventSelect({
  value,
  onChange,
  disabled = false,
}: {
  value: string
  onChange: (event: string) => void
  disabled?: boolean
}) {
  const { t } = useTranslation('settings')
  const events: string[] = [...ESCALATION_STAGE_EVENTS]

  if (value !== '' && !events.includes(value)) {
    events.push(value)
  }

  return (
    <label className="flex flex-col text-xs text-slate-400">
      {t('admin.escalation.stage.event')}
      <select
        className="min-h-11 w-56 rounded bg-slate-950 p-2 text-sm text-slate-100 disabled:opacity-60"
        data-testid="escalation-stage-event"
        disabled={disabled}
        value={value}
        onChange={(change) => onChange(change.target.value)}
      >
        <option value="">{t('admin.escalation.stage.eventNone')}</option>
        {events.map((entry) => (
          <option key={entry} value={entry}>
            {t(`admin.escalation.stage.events.${entry}`, { defaultValue: entry })}
          </option>
        ))}
      </select>
    </label>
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
}: {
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
}) {
  const { t } = useTranslation('settings')
  // Every change goes into the draft, valid or not (WP-M46-01): „Speichern“
  // validates the draft and names the place of the error.
  function apply(next: EscalationRuleConfig) {
    onSave(next)
  }

  return (
    <div
      className={`rounded border bg-slate-950/40 ${
        rule.active ? 'border-slate-700' : 'border-dashed border-slate-700'
      }`}
      data-testid={`escalation-rule-${rule.key}`}
    >
      <header className="flex items-center justify-end border-b border-slate-800 px-3 py-1">
        <label className="flex min-h-11 items-center gap-2 text-xs text-slate-300">
          <input
            checked={rule.active}
            disabled={!canWrite}
            type="checkbox"
            onChange={(event) => apply({ ...rule, active: event.target.checked })}
          />
          {t('admin.escalation.rule.active')}
        </label>
      </header>
      <div className="p-3">
        <section className="flex flex-col gap-2">
          <header className="flex items-center gap-1">
            <h4 className="text-xs font-medium uppercase tracking-wide text-slate-400">
              {t('admin.escalation.rule.displayCondition')}
            </h4>
            <HelpPopover
              className={`${popoverClass} -my-3`}
              topic={t('admin.escalation.rule.displayCondition')}
              text={t('help:escalation.displayConditionMore')}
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
              topic={t('admin.escalation.rule.actions')}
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
