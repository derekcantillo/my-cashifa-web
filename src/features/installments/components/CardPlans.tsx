import { ChevronRight, Plus } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button, ProgressBar } from '@/components/ui'
import { useInstallmentPlanDetails } from '@/hooks'
import { cn } from '@/lib/cn'
import { useInstallmentPlanModalStore } from '@/store/installmentPlanModalStore'
import type { Account, InstallmentPlan, InstallmentPlanDetail } from '@/types'

import { nextInstallment, pendingInstallments, planProgress, splitPlans } from '../lib/planView'
import { usePlanFormat } from './planFormat'

interface CardPlansProps {
  card: Account
  /** This card's plans, from one GET /installment-plans for every card. */
  plans: readonly InstallmentPlan[]
}

/**
 * A card's installment plans in Mis productos: each running one with its progress k/N,
 * the principal still to be billed and the next installment (from the backend's
 * schedule); finished and settled ones behind a toggle. Each opens its detail.
 */
export function CardPlans({ card, plans }: CardPlansProps) {
  const { t } = useTranslation('settings')
  const openCreate = useInstallmentPlanModalStore(state => state.openCreate)
  const [showClosed, setShowClosed] = useState(false)
  const { active, closed } = splitPlans(plans)
  const details = useInstallmentPlanDetails(active.map(plan => plan.id))
  // The cut and payment days set every installment's dates: without them, no plans.
  const hasCycle =
    card.creditCard?.statementDay !== null &&
    card.creditCard?.statementDay !== undefined &&
    card.creditCard.paymentDueDay !== null

  if (plans.length === 0 && !hasCycle) return null

  return (
    <section aria-label={t('plans.listLabel', { name: card.name })} className="space-y-2 pl-8">
      {active.length > 0 && (
        <ul className="divide-y divide-line rounded-sm bg-surface-sunken/60 px-3">
          {active.map((plan, index) => (
            <PlanRow key={plan.id} plan={plan} detail={details[index]?.data} />
          ))}
        </ul>
      )}
      {showClosed && closed.length > 0 && (
        <ul className="divide-y divide-line px-3">
          {closed.map(plan => (
            <PlanRow key={plan.id} plan={plan} />
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        {hasCycle && (
          <Button size="sm" variant="ghost" icon={Plus} onClick={() => openCreate(card.id)}>
            {t('plans.add')}
          </Button>
        )}
        {closed.length > 0 && (
          <Button
            size="sm"
            variant="ghost"
            aria-expanded={showClosed}
            onClick={() => setShowClosed(value => !value)}
          >
            {t(showClosed ? 'plans.hideClosed' : 'plans.showClosed', { count: closed.length })}
          </Button>
        )}
      </div>
    </section>
  )
}

function PlanRow({ plan, detail }: { plan: InstallmentPlan; detail?: InstallmentPlanDetail }) {
  const { t } = useTranslation('settings')
  const { money, day } = usePlanFormat()
  const open = useInstallmentPlanModalStore(state => state.open)
  const progress = planProgress(plan)
  const running = plan.status === 'ACTIVE'
  const next = detail ? nextInstallment(detail) : null
  const pending = detail ? pendingInstallments(detail).length : 0

  return (
    <li>
      <button
        type="button"
        onClick={() => open(plan.id)}
        className={cn(
          '-mx-3 flex w-[calc(100%+1.5rem)] items-center gap-3 rounded-sm px-3 py-3 text-left transition-tactile',
          'hover:bg-surface-sunken active:bg-surface-sunken',
        )}
      >
        <span className="min-w-0 flex-1 space-y-1.5">
          <span className="flex items-baseline justify-between gap-3">
            <span className="truncate text-body font-medium text-ink">{plan.description}</span>
            <span className="shrink-0 text-body-sm text-ink-muted tabular-nums">
              {running
                ? t('plans.progressShort', { current: progress.current, total: progress.total })
                : t(`plans.status.${plan.status}`)}
            </span>
          </span>
          {running && (
            <ProgressBar
              value={progress.percent}
              label={t('plans.progress', { current: progress.current, total: progress.total })}
            />
          )}
          {running && (
            <span className="block text-body-sm text-ink-muted tabular-nums">
              {t('plans.toBill', { amount: money(plan.remainingPrincipal) })}
              {detail === undefined ? (
                // Inside a button: a span, not the Skeleton's div.
                <span
                  aria-hidden
                  className="ml-2 inline-block h-3 w-28 animate-pulse rounded-sm bg-line align-middle"
                />
              ) : (
                next &&
                ` · ${t('plans.next', {
                  number: next.number,
                  amount: money(next.principal),
                  date: day(next.statementDate),
                })}`
              )}
            </span>
          )}
          {pending > 0 && (
            <span className="block text-body-sm text-warning">
              {t('plans.pendingCount', { count: pending })}
            </span>
          )}
        </span>
        <ChevronRight aria-hidden className="size-4 shrink-0 text-ink-subtle" />
      </button>
    </li>
  )
}
