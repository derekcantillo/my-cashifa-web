import { ArrowRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import { buttonClassName, useModalClose } from '@/components/ui'
import { loanPath } from '@/lib/routes'
import type { Transaction } from '@/types'

import { loanIdOf } from '../lib/loanTransactions'
import { ReadOnlyMovementView } from './ReadOnlyMovementView'

/** Read-only view of a LOAN_GIVEN / LOAN_REPAYMENT movement (changes go through Préstamos). */
export function LoanMovementView({ transaction }: { transaction: Transaction }) {
  const { t } = useTranslation('transactions')
  const requestClose = useModalClose()
  const loanId = loanIdOf(transaction)

  return (
    <ReadOnlyMovementView
      transaction={transaction}
      notice={t('form.loanReadOnly')}
      action={
        loanId && (
          <Link
            to={loanPath(loanId)}
            onClick={requestClose}
            className={buttonClassName({ variant: 'ghost' })}
          >
            {t('form.viewLoan')}
            <ArrowRight aria-hidden className="size-4" />
          </Link>
        )
      }
    />
  )
}
