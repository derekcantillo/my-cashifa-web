import { Check, CircleAlert, TriangleAlert, Undo2 } from 'lucide-react'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Badge, Button, Input, Modal, SectionError, Skeleton } from '@/components/ui'
import {
  useAccounts,
  useApplyBatch,
  useApproveAll,
  useAssistantBatch,
  useDecideProposal,
  useFormatters,
  useRollbackBatch,
} from '@/hooks'
import { cn } from '@/lib/cn'
import { dateKeyToDate, formatDayMonth } from '@/lib/format'
import { useToastStore } from '@/store/toastStore'
import {
  isCategory,
  TRANSACTION_TYPES,
  type AssistantBatch,
  type AssistantProposal,
  type TransactionType,
} from '@/types'

import {
  approvedCount,
  batchErrorKind,
  batchTone,
  canApply,
  canReview,
  canRollback,
  confirmationMatches,
  isDecidable,
  proposalTone,
  toApproveAll,
  type BatchAction,
} from '../lib/batch'

/**
 * A batch of movements the assistant proposed: Derek approves or rejects each row,
 * applies the approved ones (typed confirmation; the backend requires today's backup)
 * and can undo the whole batch. Every effect shown is the backend's preview.
 */
export function BatchCard({ batchId, compact = false }: { batchId: string; compact?: boolean }) {
  const { t } = useTranslation('assistant')
  const query = useAssistantBatch(batchId)

  if (query.isError && !query.data) {
    const kind = batchErrorKind('load', query.error, undefined)
    return <SectionError onRetry={() => void query.refetch()} message={t(`batch.errors.${kind}`)} />
  }
  if (!query.data) {
    return (
      <div className="space-y-3 rounded-md bg-surface-sunken p-4" aria-busy="true">
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-12 w-full" />
      </div>
    )
  }
  return <BatchBody batch={query.data} compact={compact} />
}

function BatchBody({ batch, compact }: { batch: AssistantBatch; compact: boolean }) {
  const { t } = useTranslation('assistant')
  const { locale } = useFormatters()
  const pushToast = useToastStore(state => state.push)
  const decide = useDecideProposal()
  const apply = useApplyBatch()
  const rollback = useRollbackBatch()
  const approveAll = useApproveAll()
  const [confirming, setConfirming] = useState<'apply' | 'rollback' | null>(null)
  const [lastAction, setLastAction] = useState<BatchAction | 'approveAll' | null>(null)

  const reviewable = canReview(batch)
  const pendingIds = toApproveAll(batch)
  const busy = decide.isPending || apply.isPending || rollback.isPending || approveAll.isPending
  const failed =
    lastAction === 'apply'
      ? apply.error
      : lastAction === 'rollback'
        ? rollback.error
        : lastAction === 'decide'
          ? decide.error
          : lastAction === 'approveAll'
            ? approveAll.error
            : null
  const errorKind =
    failed && lastAction
      ? batchErrorKind(lastAction === 'approveAll' ? 'decide' : lastAction, failed, batch)
      : null

  const setDecision = (proposal: AssistantProposal, approved: boolean) => {
    setLastAction('decide')
    decide.mutate({ proposalId: proposal.id, status: approved ? 'APPROVED' : 'REJECTED' })
  }

  return (
    <section
      aria-label={batch.title}
      className={cn(
        'space-y-4 rounded-card bg-surface-raised shadow-raised',
        compact ? 'p-4' : 'p-6',
      )}
    >
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <h3 className="text-body font-semibold text-ink">{batch.title}</h3>
          <p className="text-body-sm text-ink-muted">
            {t('batch.counts', { count: batch.counts.total, approved: approvedCount(batch) })}
            {reviewable &&
              ` · ${t('batch.expires', { date: formatDayMonth(new Date(batch.expiresAt), locale) })}`}
          </p>
        </div>
        <Badge tone={batchTone(batch.status)}>{t(`batch.status.${batch.status}`)}</Badge>
      </header>

      <ol className="divide-y divide-line">
        {batch.proposals.map(proposal => (
          <ProposalRow
            key={proposal.id}
            proposal={proposal}
            editable={reviewable && isDecidable(proposal)}
            disabled={busy}
            compact={compact}
            onDecide={approved => setDecision(proposal, approved)}
          />
        ))}
      </ol>

      {errorKind && (
        <p
          role="alert"
          className="flex gap-2 rounded-md bg-negative-soft px-3 py-2.5 text-body-sm text-ink"
        >
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-negative" />
          <span className="text-pretty">{t(`batch.errors.${errorKind}`)}</span>
        </p>
      )}

      {(reviewable || canRollback(batch)) && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {reviewable && (
            <>
              <Button
                variant="secondary"
                size="sm"
                icon={Check}
                disabled={pendingIds.length === 0 || busy}
                loading={approveAll.isPending}
                onClick={() => {
                  setLastAction('approveAll')
                  approveAll.mutate(batch.id)
                }}
              >
                {t('batch.approveAll')}
              </Button>
              <Button
                size="sm"
                disabled={!canApply(batch) || busy}
                loading={apply.isPending}
                onClick={() => setConfirming('apply')}
              >
                {t('batch.apply')}
              </Button>
            </>
          )}
          {!compact && canRollback(batch) && (
            <Button
              variant="secondary"
              size="sm"
              icon={Undo2}
              disabled={busy}
              loading={rollback.isPending}
              onClick={() => setConfirming('rollback')}
            >
              {t('batch.rollback')}
            </Button>
          )}
        </div>
      )}

      {confirming === 'apply' && (
        <ApplyDialog
          count={approvedCount(batch)}
          pending={apply.isPending}
          onCancel={() => setConfirming(null)}
          onConfirm={() => {
            setLastAction('apply')
            apply.mutate(batch.id, {
              onSuccess: result =>
                pushToast(t(`batch.applied.${result.status === 'APPLIED' ? 'ok' : 'partial'}`)),
              onSettled: () => setConfirming(null),
            })
          }}
        />
      )}
      {confirming === 'rollback' && (
        <Modal
          size="sm"
          title={t('batch.rollbackTitle')}
          onClose={() => !rollback.isPending && setConfirming(null)}
          footer={
            <>
              <Button
                variant="ghost"
                className="ml-auto"
                disabled={rollback.isPending}
                onClick={() => setConfirming(null)}
              >
                {t('batch.cancel')}
              </Button>
              <Button
                loading={rollback.isPending}
                onClick={() => {
                  setLastAction('rollback')
                  rollback.mutate(batch.id, {
                    onSuccess: result =>
                      pushToast(
                        t(`batch.rolledBack.${result.status === 'ROLLED_BACK' ? 'ok' : 'partial'}`),
                      ),
                    onSettled: () => setConfirming(null),
                  })
                }}
              >
                {t('batch.rollback')}
              </Button>
            </>
          }
        >
          <p className="text-body text-ink-muted text-pretty">{t('batch.rollbackBody')}</p>
        </Modal>
      )}
    </section>
  )
}

/** "Aplicar" asks Derek to type the word, and says what the backend will check. */
function ApplyDialog({
  count,
  pending,
  onCancel,
  onConfirm,
}: {
  count: number
  pending: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  const { t } = useTranslation('assistant')
  const [typed, setTyped] = useState('')
  const word = t('batch.confirmWord')
  const ok = confirmationMatches(typed, word)
  const inputId = useId()

  return (
    <Modal
      size="sm"
      title={t('batch.applyTitle', { count })}
      onClose={() => !pending && onCancel()}
      footer={
        <>
          <Button variant="ghost" className="ml-auto" disabled={pending} onClick={onCancel}>
            {t('batch.cancel')}
          </Button>
          <Button disabled={!ok} loading={pending} onClick={onConfirm}>
            {t('batch.apply')}
          </Button>
        </>
      }
    >
      <form
        className="space-y-3"
        onSubmit={event => {
          event.preventDefault()
          if (ok && !pending) onConfirm()
        }}
      >
        <p className="text-body text-ink-muted text-pretty">{t('batch.applyBody', { count })}</p>
        <label htmlFor={inputId} className="block text-body-sm font-medium text-ink">
          {t('batch.confirmLabel', { word })}
        </label>
        <Input
          id={inputId}
          autoComplete="off"
          value={typed}
          onChange={event => setTyped(event.target.value)}
        />
      </form>
    </Modal>
  )
}

function ProposalRow({
  proposal,
  editable,
  disabled,
  compact,
  onDecide,
}: {
  proposal: AssistantProposal
  editable: boolean
  disabled: boolean
  compact: boolean
  onDecide: (approved: boolean) => void
}) {
  const { t } = useTranslation(['assistant', 'transactions', 'categories'])
  const { money, locale } = useFormatters()
  const { data: accounts } = useAccounts()
  const { movement, before, changes, preview } = proposal
  const nameOf = (id: string | null) =>
    id
      ? (accounts?.find(account => account.id === id)?.name ?? t('assistant:batch.unknownAccount'))
      : null
  const typeLabel =
    movement.type && (TRANSACTION_TYPES as readonly string[]).includes(movement.type)
      ? t(`transactions:types.${movement.type as TransactionType}`)
      : null
  const categoryLabel =
    movement.category && isCategory(movement.category) ? t(`categories:${movement.category}`) : null
  const account = [nameOf(movement.accountId), nameOf(movement.toAccountId)]
    .filter(Boolean)
    .join(' → ')
  const day = movement.transactionDate?.slice(0, 10)
  const changed = (field: keyof typeof movement) => changes.includes(field)
  const checkboxId = useId()

  return (
    <li className={cn('grid gap-x-4 gap-y-2 py-4', !compact && 'sm:grid-cols-[auto_1fr_auto]')}>
      <div className="flex items-start gap-3 sm:contents">
        {editable ? (
          <input
            id={checkboxId}
            type="checkbox"
            checked={proposal.status === 'APPROVED'}
            disabled={disabled}
            onChange={event => onDecide(event.target.checked)}
            aria-label={t('assistant:batch.approveRow', { seq: proposal.seq })}
            className="mt-1 size-4 shrink-0 cursor-pointer accent-accent"
          />
        ) : (
          <span aria-hidden className="mt-1 size-4 shrink-0" />
        )}
        <div className="min-w-0 flex-1 space-y-1">
          <p className="flex flex-wrap items-baseline gap-x-2 text-body text-ink">
            <span className="font-medium">
              {t(`assistant:batch.kinds.${proposal.kind}`)}
              {typeLabel && proposal.kind !== 'CREATE_TRANSFER' && ` · ${typeLabel}`}
            </span>
            {movement.description && (
              <span className="truncate text-ink-muted">{movement.description}</span>
            )}
          </p>
          {proposal.memory ? (
            <p className="text-body-sm text-ink text-pretty">
              {proposal.memory.kind && (
                <span className="text-ink-subtle">
                  {t(`assistant:memory.kinds.${proposal.memory.kind}`)} ·{' '}
                </span>
              )}
              {proposal.memory.text}
            </p>
          ) : (
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-body-sm">
              <dt className="text-ink-subtle">{t('assistant:batch.fields.account')}</dt>
              <dd className={cn('text-ink', changed('accountId') && 'font-medium')}>
                {account || '—'}
              </dd>
              <dt className="text-ink-subtle">{t('assistant:batch.fields.amount')}</dt>
              <dd className="text-ink tabular-nums">
                {changed('amount') && before?.amount !== null && before?.amount !== undefined && (
                  <s className="mr-1.5 text-ink-subtle">{money(before.amount)}</s>
                )}
                <span className={cn(changed('amount') && 'font-medium')}>
                  {movement.amount === null ? '—' : money(movement.amount)}
                </span>
              </dd>
              <dt className="text-ink-subtle">{t('assistant:batch.fields.category')}</dt>
              <dd className={cn('text-ink', changed('category') && 'font-medium')}>
                {categoryLabel ?? '—'}
              </dd>
              {day && (
                <>
                  <dt className="text-ink-subtle">{t('assistant:batch.fields.date')}</dt>
                  <dd className={cn('text-ink', changed('transactionDate') && 'font-medium')}>
                    {formatDayMonth(dateKeyToDate(day), locale)}
                  </dd>
                </>
              )}
            </dl>
          )}
          {proposal.reason && (
            <p className="text-body-sm text-ink-muted text-pretty">{proposal.reason}</p>
          )}
        </div>
      </div>

      <div
        className={cn('space-y-1.5 text-body-sm', compact ? 'pl-7' : 'pl-7 sm:pl-0 sm:text-right')}
      >
        {!editable && (
          <Badge tone={proposalTone(proposal.status)}>
            {t(`assistant:batch.proposalStatus.${proposal.status}`)}
          </Badge>
        )}
        {preview?.accounts.map(item => (
          <p key={item.id} className="text-ink-muted tabular-nums">
            {item.movesBalance
              ? t('assistant:batch.balance', {
                  account: item.name,
                  before: money(item.balanceBefore),
                  after: money(item.balanceAfter),
                })
              : t('assistant:batch.balanceAnchored', { account: item.name })}
          </p>
        ))}
        {preview?.budgets.map(budget => (
          <p
            key={`${budget.periodLabel}-${budget.category}`}
            className={cn(
              'tabular-nums',
              budget.overLimitAfter ? 'text-negative' : 'text-ink-muted',
            )}
          >
            {t('assistant:batch.budget', {
              category: isCategory(budget.category)
                ? t(`categories:${budget.category}`)
                : budget.category,
              period: budget.periodLabel,
              spent: money(budget.spentAfter),
              limit: money(budget.limit),
            })}
            {budget.overLimitAfter && ` · ${t('assistant:batch.overLimit')}`}
          </p>
        ))}
        {[
          ...(preview?.warnings ?? []),
          ...(proposal.stale ? [t('assistant:batch.stale')] : []),
        ].map(warning => (
          <p key={warning} className="flex gap-1.5 text-warning sm:justify-end">
            <TriangleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
            <span className="text-pretty">{warning}</span>
          </p>
        ))}
        {proposal.status === 'FAILED' && proposal.errorStatus !== null && (
          <p className="text-negative">
            {t('assistant:batch.rowFailed', { status: proposal.errorStatus })}
          </p>
        )}
      </div>
    </li>
  )
}
