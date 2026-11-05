import { Pencil, Trash2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import {
  Badge,
  Button,
  ConfirmDeleteDialog,
  Eyebrow,
  ModalFooter,
  ProgressBar,
  useModalClose,
} from '@/components/ui'
import {
  useApiErrorMessages,
  useDeleteInstallmentPlan,
  useRecognizeInstallment,
  useUnrecognizeInstallment,
  useUnsettleInstallmentPlan,
} from '@/hooks'
import { apiErrorMessage } from '@/lib/apiError'
import { CATEGORY_META } from '@/lib/categoryMeta'
import { useToastStore } from '@/store/toastStore'
import type { InstallmentPlanDetail, InstallmentScheduleItem } from '@/types'

import {
  installmentAction,
  planErrorMessages,
  planLocks,
  planProgress,
  STATE_TONES,
  type PlanAction,
} from '../lib/planView'
import { usePlanFormat } from './planFormat'

interface PlanDetailProps {
  plan: InstallmentPlanDetail
  onEdit: () => void
  onSettle: () => void
  /** After deleting it. */
  onDeleted: () => void
}

/**
 * A plan: its terms, progress and the backend's schedule, one row per installment with
 * its state. Pending installments can be registered and recognized ones undone; the plan
 * can be edited, settled (or the settlement undone) and deleted.
 */
export function PlanDetail({ plan, onEdit, onSettle, onDeleted }: PlanDetailProps) {
  const { t } = useTranslation(['settings', 'categories'])
  const { money, day, rate } = usePlanFormat()
  const requestClose = useModalClose()
  const pushToast = useToastStore(state => state.push)
  const generic = useApiErrorMessages()
  const recognize = useRecognizeInstallment()
  const unrecognize = useUnrecognizeInstallment()
  const unsettle = useUnsettleInstallmentPlan()
  const remove = useDeleteInstallmentPlan()
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [deleteBlocked, setDeleteBlocked] = useState(false)
  // Which row is working, so only its button spins.
  const [busy, setBusy] = useState<number | null>(null)

  const locks = planLocks(plan)
  const progress = planProgress(plan)
  const message = (action: PlanAction, error: unknown) =>
    apiErrorMessage(
      error,
      planErrorMessages(action, generic, key => t(`settings:plans.errors.${key}`)),
    )
  const actionError =
    message('register', recognize.error) ??
    message('undo', unrecognize.error) ??
    message('unsettle', unsettle.error)

  const runOnRow = (item: InstallmentScheduleItem) => {
    const action = installmentAction(plan, item)
    if (!action) return
    recognize.reset()
    unrecognize.reset()
    setBusy(item.number)
    const mutation = action === 'register' ? recognize : unrecognize
    mutation.mutate(
      { id: plan.id, number: item.number },
      {
        onSuccess: () =>
          pushToast(
            t(action === 'register' ? 'settings:plans.registered' : 'settings:plans.undone', {
              number: item.number,
            }),
          ),
        onSettled: () => setBusy(null),
      },
    )
  }

  const kindLabel = t(`settings:plans.kinds.${plan.kind}`)

  return (
    <>
      <div className="space-y-6">
        <section aria-label={t('settings:plans.summary')} className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-3 text-body-sm">
              <span className="font-medium text-ink">
                {t('settings:plans.progress', { current: progress.current, total: progress.total })}
              </span>
              <StatusWord plan={plan} />
            </div>
            <ProgressBar
              value={progress.percent}
              label={t('settings:plans.progress', {
                current: progress.current,
                total: progress.total,
              })}
              tone={plan.status === 'ACTIVE' ? 'accent' : 'neutral'}
            />
          </div>

          <dl className="grid gap-4 sm:grid-cols-2">
            <Datum label={t('settings:plans.kind')}>{kindLabel}</Datum>
            <Datum label={t('settings:plans.category')}>
              {plan.category ? (
                t(CATEGORY_META[plan.category].translationKey)
              ) : (
                <span className="font-normal text-ink-muted">{t('settings:plans.noCategory')}</span>
              )}
            </Datum>
            <Datum label={t('settings:plans.principal')}>{money(plan.principal)}</Datum>
            <Datum label={t('settings:plans.installments')}>
              {t('settings:plans.installmentsValue', {
                count: plan.installmentCount,
                amount: money(plan.installmentAmount),
              })}
            </Datum>
            <Datum label={t('settings:plans.startDate')}>{day(plan.startDate)}</Datum>
            <Datum label={t('settings:plans.monthlyRate')}>
              {rate(plan.monthlyRate, plan.effectiveAnnualRate)}
            </Datum>
            <Datum label={t('settings:plans.remainingPrincipal')}>
              {money(plan.remainingPrincipal)}
            </Datum>
            <Datum
              label={t('settings:plans.remainingInterest')}
              hint={t('settings:plans.interestHint')}
            >
              {money(plan.estimatedRemainingInterest)}
            </Datum>
          </dl>
          <p className="text-body-sm text-ink-muted">
            {t(
              plan.recognizeInstallments
                ? 'settings:plans.countsAsExpense'
                : 'settings:plans.notExpense',
            )}
          </p>
        </section>

        <section aria-labelledby="plan-schedule-title" className="space-y-2">
          <Eyebrow as="h3" id="plan-schedule-title">
            {t('settings:plans.schedule')}
          </Eyebrow>
          <ul className="divide-y divide-line">
            {plan.schedule.map(item => {
              const action = installmentAction(plan, item)
              return (
                <li key={item.number} className="flex items-center gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-body font-medium text-ink tabular-nums">
                      {t('settings:plans.installmentNumber', {
                        number: item.number,
                        total: plan.installmentCount,
                      })}
                      <span className="ml-2 font-normal text-ink-muted">
                        {money(item.recognizedAmount ?? item.principal)}
                      </span>
                    </p>
                    <p className="text-body-sm text-ink-muted tabular-nums">
                      {t('settings:plans.dates', {
                        cut: day(item.statementDate),
                        due: day(item.dueDate),
                      })}
                      {' · '}
                      {t('settings:plans.estimatedInterest', {
                        amount: money(item.estimatedInterest),
                      })}
                    </p>
                  </div>
                  <Badge tone={STATE_TONES[item.state]}>
                    {t(`settings:plans.states.${item.state}`)}
                  </Badge>
                  {action && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="-mr-2"
                      loading={busy === item.number}
                      disabled={busy !== null && busy !== item.number}
                      aria-label={t(
                        action === 'register'
                          ? 'settings:plans.registerLabel'
                          : 'settings:plans.undoLabel',
                        { number: item.number },
                      )}
                      onClick={() => runOnRow(item)}
                    >
                      {t(action === 'register' ? 'settings:plans.register' : 'settings:plans.undo')}
                    </Button>
                  )}
                </li>
              )
            })}
          </ul>
        </section>

        {(actionError || deleteBlocked) && (
          <p
            role="alert"
            className="rounded-sm bg-negative-soft px-3 py-2.5 text-body-sm text-negative"
          >
            {deleteBlocked ? t('settings:plans.errors.deleteRecognized') : actionError}
          </p>
        )}
      </div>

      <ModalFooter>
        <Button
          variant="danger-ghost"
          icon={Trash2}
          className="-ml-2"
          onClick={() => (locks.canDelete ? setConfirmingDelete(true) : setDeleteBlocked(true))}
        >
          {t('settings:plans.delete')}
        </Button>
        <div className="ml-auto flex flex-wrap justify-end gap-2">
          {locks.canSettle && (
            <Button variant="ghost" onClick={onSettle}>
              {t('settings:plans.settle')}
            </Button>
          )}
          {locks.canUnsettle && (
            <Button
              variant="ghost"
              loading={unsettle.isPending}
              onClick={() =>
                unsettle.mutate(plan.id, {
                  onSuccess: () => pushToast(t('settings:plans.unsettled')),
                })
              }
            >
              {t('settings:plans.unsettle')}
            </Button>
          )}
          <Button variant="secondary" icon={Pencil} onClick={onEdit}>
            {t('settings:plans.edit')}
          </Button>
          <Button variant="ghost" onClick={requestClose}>
            {t('settings:plans.close')}
          </Button>
        </div>
      </ModalFooter>

      {confirmingDelete && (
        <ConfirmDeleteDialog
          title={t('settings:plans.deleteTitle')}
          confirmLabel={t('settings:plans.delete')}
          isPending={remove.isPending}
          error={message('remove', remove.error)}
          onConfirm={() =>
            remove.mutate(plan.id, {
              onSuccess: () => {
                pushToast(t('settings:plans.deleted'))
                onDeleted()
              },
            })
          }
          onCancel={() => setConfirmingDelete(false)}
        >
          <p>{t('settings:plans.deleteBody', { name: plan.description })}</p>
          {plan.kind === 'PURCHASE' && (
            <p>
              {t('settings:plans.deletePurchase', {
                amount: money(plan.principal),
                card: plan.account.name,
              })}
            </p>
          )}
        </ConfirmDeleteDialog>
      )}
    </>
  )
}

/** "Liquidado el 3 nov" / "Terminado"; nothing while it runs (the progress says it). */
function StatusWord({ plan }: { plan: InstallmentPlanDetail }) {
  const { t } = useTranslation('settings')
  const { day } = usePlanFormat()
  if (plan.status === 'SETTLED') {
    return (
      <span className="text-ink-muted">
        {plan.settledAt
          ? t('plans.settledOn', { date: day(plan.settledAt) })
          : t('plans.status.SETTLED')}
      </span>
    )
  }
  if (plan.status === 'FINISHED') {
    return <span className="text-ink-muted">{t('plans.status.FINISHED')}</span>
  }
  return null
}

function Datum({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <dt>
        <Eyebrow as="span">{label}</Eyebrow>
      </dt>
      <dd className="mt-1 text-body font-medium text-ink tabular-nums">{children}</dd>
      {hint && <dd className="text-body-sm text-ink-subtle">{hint}</dd>}
    </div>
  )
}
