import { ArrowRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import { buttonClassName, useModalClose } from '@/components/ui'
import { isFinancedPurchase } from '@/lib/installments'
import { ROUTES } from '@/lib/routes'
import type { Transaction } from '@/types'

import { ReadOnlyMovementView } from './ReadOnlyMovementView'

/**
 * Read-only view of a row an installment plan owns: its FINANCED_PURCHASE or a
 * recognized installment. Both change only from the plan.
 */
export function PlanMovementView({ transaction }: { transaction: Transaction }) {
  const { t } = useTranslation('transactions')
  const requestClose = useModalClose()

  return (
    <ReadOnlyMovementView
      transaction={transaction}
      notice={t(
        isFinancedPurchase(transaction) ? 'form.financedReadOnly' : 'form.installmentReadOnly',
      )}
      action={
        <Link
          to={ROUTES.settings}
          onClick={requestClose}
          className={buttonClassName({ variant: 'ghost' })}
        >
          {t('form.goToPlans')}
          <ArrowRight aria-hidden className="size-4" />
        </Link>
      }
    />
  )
}
