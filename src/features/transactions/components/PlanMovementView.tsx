import { ArrowRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import { Button, buttonClassName, useModalClose } from '@/components/ui'
import { isFinancedPurchase } from '@/lib/installments'
import { ROUTES } from '@/lib/routes'
import { useInstallmentPlanModalStore } from '@/store/installmentPlanModalStore'
import { useTransactionModalStore } from '@/store/transactionModalStore'
import type { Transaction } from '@/types'

import { ReadOnlyMovementView } from './ReadOnlyMovementView'

/**
 * Read-only view of a row an installment plan owns: its FINANCED_PURCHASE or a
 * recognized installment. Both change only from the plan, which "Ver plan" opens.
 */
export function PlanMovementView({ transaction }: { transaction: Transaction }) {
  const { t } = useTranslation('transactions')
  const requestClose = useModalClose()
  const closeTransaction = useTransactionModalStore(state => state.close)
  const openPlan = useInstallmentPlanModalStore(state => state.open)
  const planId = transaction.installmentPlanId

  return (
    <ReadOnlyMovementView
      transaction={transaction}
      notice={t(
        isFinancedPurchase(transaction) ? 'form.financedReadOnly' : 'form.installmentReadOnly',
      )}
      action={
        planId ? (
          <Button
            variant="ghost"
            onClick={() => {
              // Nothing to discard here: a read-only view swaps straight to the plan.
              closeTransaction()
              openPlan(planId)
            }}
          >
            {t('form.viewPlan')}
            <ArrowRight aria-hidden className="size-4" />
          </Button>
        ) : (
          <Link
            to={ROUTES.settings}
            onClick={requestClose}
            className={buttonClassName({ variant: 'ghost' })}
          >
            {t('form.goToPlans')}
            <ArrowRight aria-hidden className="size-4" />
          </Link>
        )
      }
    />
  )
}
