import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { Button, Card, CardHeader, InlineError, SectionError, Skeleton } from '@/components/ui'
import { planErrorMessages } from '@/features/installments/lib/planView'
import {
  useApiErrorMessages,
  useFormatters,
  usePendingInstallments,
  usePendingRecurringExpenses,
  useRecognizeInstallment,
  useRegisterPendingInstallments,
} from '@/hooks'
import { apiErrorMessage } from '@/lib/apiError'
import { dateKeyToDate, formatDayMonth } from '@/lib/format'
import { useInstallmentPlanModalStore } from '@/store/installmentPlanModalStore'
import { useToastStore } from '@/store/toastStore'
import { useTransactionModalStore } from '@/store/transactionModalStore'
import type { PendingInstallment, RecurringExpense } from '@/types'

interface PendingRecurringCardProps {
  periodId: string | undefined
  className?: string
}

/**
 * What the period still has to register: active recurring expenses with nothing
 * registered yet, and card installments due in it ("Cuotas de tarjeta"). An installment
 * registers straight away (an expense without account, on its due date, with the
 * purchase's category); the estimated interest is only a reference.
 */
export function PendingRecurringCard({ periodId, className }: PendingRecurringCardProps) {
  const { t } = useTranslation(['transactions', 'settings'])
  const recurring = usePendingRecurringExpenses(periodId)
  const installments = usePendingInstallments(periodId)
  const registerAll = useRegisterPendingInstallments()
  const generic = useApiErrorMessages()
  const pushToast = useToastStore(state => state.push)

  // The installments can fail alone (e.g. a backend without installment plans): the
  // recurring expenses still show, with a retry for the installments.
  const isError = recurring.isError
  const isPending = recurring.isPending || installments.isPending
  const expenses = recurring.data ?? []
  const dueInstallments = installments.data ?? []
  const registerAllError = apiErrorMessage(
    registerAll.error,
    planErrorMessages('register', generic, key => t(`settings:plans.errors.${key}`)),
  )

  return (
    <Card as="section" aria-labelledby="pending-title" className={className}>
      <CardHeader
        title={t('pending.title')}
        titleId="pending-title"
        action={
          periodId &&
          dueInstallments.length > 1 && (
            <Button
              variant="ghost"
              size="sm"
              className="-mr-2 text-accent hover:text-accent"
              loading={registerAll.isPending}
              onClick={() =>
                registerAll.mutate(periodId, {
                  onSuccess: registered =>
                    pushToast(t('pending.installmentsRegistered', { count: registered.length })),
                })
              }
            >
              {t('pending.registerAll')}
            </Button>
          )
        }
      />

      {isError ? (
        <SectionError onRetry={() => void recurring.refetch()} className="mt-4" />
      ) : isPending ? (
        <ul aria-busy className="mt-2 divide-y divide-line">
          {[0, 1, 2].map(index => (
            <li key={index} className="flex items-center gap-3 py-3">
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3.5 w-28" />
                <Skeleton className="h-3 w-20" />
              </div>
              <Skeleton className="h-3.5 w-16" />
            </li>
          ))}
        </ul>
      ) : expenses.length === 0 && dueInstallments.length === 0 && !installments.isError ? (
        <p className="mt-3 text-body text-ink-muted">{t('pending.upToDate')}</p>
      ) : (
        <div className="mt-2 space-y-4">
          {expenses.length > 0 && (
            <PendingGroup
              title={dueInstallments.length > 0 ? t('pending.recurringGroup') : undefined}
            >
              {expenses.map(expense => (
                <RecurringRow key={expense.id} expense={expense} />
              ))}
            </PendingGroup>
          )}
          {dueInstallments.length > 0 && (
            <PendingGroup title={t('pending.installmentsGroup')}>
              {dueInstallments.map(installment => (
                <InstallmentRow
                  key={`${installment.planId}-${installment.number}`}
                  installment={installment}
                />
              ))}
            </PendingGroup>
          )}
          {installments.isError && (
            <div className="pt-2">
              <p className="text-body-sm text-ink-muted">{t('pending.installmentsError')}</p>
              <InlineError onRetry={() => void installments.refetch()} />
            </div>
          )}
          {registerAllError && (
            <p role="alert" className="text-body-sm text-negative">
              {registerAllError}
            </p>
          )}
        </div>
      )}
    </Card>
  )
}

function PendingGroup({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div>
      {title && <h3 className="pt-2 text-body-sm font-medium text-ink-muted">{title}</h3>}
      <ul className="divide-y divide-line">{children}</ul>
    </div>
  )
}

function RecurringRow({ expense }: { expense: RecurringExpense }) {
  const { t } = useTranslation('transactions')
  const { money } = useFormatters()
  const openForRecurring = useTransactionModalStore(state => state.openForRecurring)

  return (
    <li className="flex items-center gap-3 py-3">
      <div className="min-w-0 flex-1">
        {/* Up to two lines, then ellipsis; the full name on hover. */}
        <p title={expense.name} className="line-clamp-2 text-body font-medium break-words text-ink">
          {expense.name}
        </p>
        <p className="text-body-sm text-ink-muted tabular-nums">
          {money(expense.estimatedAmount)} · {t('pending.due', { day: expense.dayOfMonth })}
        </p>
      </div>
      <Button
        variant="ghost"
        size="sm"
        aria-label={t('pending.registerLabel', { name: expense.name })}
        onClick={() => openForRecurring(expense)}
        className="-mr-2 text-accent hover:text-accent"
      >
        {t('pending.register')}
      </Button>
    </li>
  )
}

/** "Portátil · cuota 3/36", the card and due date, the principal and the estimated interest. */
function InstallmentRow({ installment }: { installment: PendingInstallment }) {
  const { t } = useTranslation(['transactions', 'settings'])
  const { money, locale } = useFormatters()
  const recognize = useRecognizeInstallment()
  const generic = useApiErrorMessages()
  const pushToast = useToastStore(state => state.push)
  const openPlan = useInstallmentPlanModalStore(state => state.open)
  const [error, setError] = useState<string | null>(null)
  const name = t('transactions:pending.installmentName', {
    name: installment.description,
    number: installment.number,
    total: installment.installmentCount,
  })

  return (
    <li className="flex items-start gap-3 py-3">
      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={() => openPlan(installment.planId)}
          className="line-clamp-2 text-left text-body font-medium break-words text-ink underline-offset-4 hover:underline"
        >
          {name}
        </button>
        <p className="text-body-sm text-ink-muted">
          {t('transactions:pending.installmentDue', {
            card: installment.accountName,
            date: formatDayMonth(dateKeyToDate(installment.dueDate), locale),
          })}
        </p>
        <p className="text-body-sm text-ink-muted tabular-nums">
          <span className="font-medium text-ink">{money(installment.principal)}</span>
          {' · '}
          {t('transactions:pending.estimatedInterest', {
            amount: money(installment.estimatedInterest),
          })}
        </p>
        {error && (
          <p role="alert" className="mt-1 text-body-sm text-negative">
            {error}
          </p>
        )}
      </div>
      <Button
        variant="ghost"
        size="sm"
        aria-label={t('transactions:pending.registerLabel', { name })}
        loading={recognize.isPending}
        onClick={() => {
          setError(null)
          recognize.mutate(
            { id: installment.planId, number: installment.number },
            {
              onSuccess: () =>
                pushToast(t('settings:plans.registered', { number: installment.number })),
              onError: failure =>
                setError(
                  apiErrorMessage(
                    failure,
                    planErrorMessages('register', generic, key =>
                      t(`settings:plans.errors.${key}`),
                    ),
                  ),
                ),
            },
          )
        }}
        className="-mr-2 text-accent hover:text-accent"
      >
        {t('transactions:pending.register')}
      </Button>
    </li>
  )
}
