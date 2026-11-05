import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button, DateInput, errorProps, Field, ModalFooter } from '@/components/ui'
import { useApiErrorMessages, useSettleInstallmentPlan } from '@/hooks'
import { apiErrorMessage } from '@/lib/apiError'
import { toDateInputValue } from '@/lib/format'
import { useToastStore } from '@/store/toastStore'
import type { InstallmentPlanDetail } from '@/types'

import { planErrorMessages, settlementPreview } from '../lib/planView'
import { usePlanFormat } from './planFormat'

/**
 * "Liquidar": you paid the whole statement or made a principal payment. Says what gets
 * registered at once (every installment left, as one expense on that day) and that the
 * payment itself is a transfer to the card.
 */
export function SettlePlan({
  plan,
  onBack,
  onDone,
}: {
  plan: InstallmentPlanDetail
  onBack: () => void
  onDone: () => void
}) {
  const { t } = useTranslation('settings')
  const { money, day } = usePlanFormat()
  const settle = useSettleInstallmentPlan()
  const generic = useApiErrorMessages()
  const pushToast = useToastStore(state => state.push)
  const today = toDateInputValue()
  const [date, setDate] = useState(today)
  const preview = settlementPreview(plan)
  const dateError =
    date === ''
      ? t('plans.errors.form.dateRequired')
      : date > today
        ? t('plans.errors.form.dateFuture')
        : date < plan.startDate
          ? t('plans.errors.form.settleBeforeStart')
          : null
  const error = apiErrorMessage(
    settle.error,
    planErrorMessages('settle', generic, key => t(`plans.errors.${key}`)),
  )

  return (
    <>
      <div className="space-y-5">
        <p className="text-body text-ink">{t('plans.settleIntro')}</p>
        <Field id="plan-settled-at" label={t('plans.settledAt')} error={dateError}>
          <DateInput
            id="plan-settled-at"
            value={date}
            min={plan.startDate}
            max={today}
            onChange={event => setDate(event.target.value)}
            invalid={Boolean(dateError)}
            data-autofocus
            {...errorProps('plan-settled-at', dateError)}
          />
        </Field>
        <ul className="list-disc space-y-1.5 pl-5 text-body-sm text-ink-muted">
          {preview.count > 0 && preview.from !== null ? (
            <li>
              {t('plans.settleRegisters', {
                amount: money(preview.amount),
                from: preview.from,
                total: plan.installmentCount,
                date: day(date || today),
              })}
            </li>
          ) : (
            <li>{t('plans.settleNothing')}</li>
          )}
          <li>{t('plans.settlePayment', { card: plan.account.name })}</li>
          <li>{t('plans.settleUndo')}</li>
        </ul>
        {error && (
          <p
            role="alert"
            className="rounded-sm bg-negative-soft px-3 py-2.5 text-body-sm text-negative"
          >
            {error}
          </p>
        )}
      </div>
      <ModalFooter>
        <Button variant="ghost" className="ml-auto" onClick={onBack} disabled={settle.isPending}>
          {t('plans.back')}
        </Button>
        <Button
          loading={settle.isPending}
          disabled={dateError !== null}
          onClick={() =>
            settle.mutate(
              { id: plan.id, settledAt: date },
              {
                onSuccess: () => {
                  pushToast(t('plans.settled'))
                  onDone()
                },
              },
            )
          }
        >
          {t('plans.confirmSettle')}
        </Button>
      </ModalFooter>
    </>
  )
}
