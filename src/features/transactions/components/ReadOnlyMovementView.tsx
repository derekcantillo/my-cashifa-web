import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { Button, Eyebrow, ModalFooter, useModalClose } from '@/components/ui'
import { useFormatters } from '@/hooks'
import { CATEGORY_META } from '@/lib/categoryMeta'
import { formatDate } from '@/lib/format'
import { isFinancedPurchase } from '@/lib/installments'
import { getTransactionDirection } from '@/lib/transactionDirection'
import type { Transaction } from '@/types'

interface ReadOnlyMovementViewProps {
  transaction: Transaction
  /** Why it can't be changed here, and where it can. */
  notice: ReactNode
  /** Link to where it's managed (left of "Cerrar"). */
  action?: ReactNode
}

/**
 * A movement another flow owns (a loan, an installment plan): its data and where to
 * change it, without edit or delete. Editing it here would leave that flow out of step;
 * the backend answers 409 anyway.
 */
export function ReadOnlyMovementView({ transaction, notice, action }: ReadOnlyMovementViewProps) {
  const { t } = useTranslation(['transactions', 'categories'])
  const { locale, money } = useFormatters()
  const requestClose = useModalClose()
  const direction = getTransactionDirection(transaction.type)
  // A purchase in installments is card debt, not money in or out: no sign.
  const sign = isFinancedPurchase(transaction) ? '' : direction === 'in' ? '+' : '−'

  return (
    <>
      <div className="space-y-6">
        <div className="rounded-sm bg-surface-sunken px-3 py-2.5 text-body-sm text-ink-muted">
          {notice}
        </div>
        <dl className="grid gap-5 sm:grid-cols-2">
          <Datum label={t('transactions:form.type')}>
            {t(`transactions:types.${transaction.type}`)}
          </Datum>
          <Datum label={t('transactions:form.amount')}>
            <span className={direction === 'in' ? 'text-positive' : undefined}>
              {sign}
              {money(transaction.amount)}
            </span>
          </Datum>
          <Datum label={t('transactions:form.category')}>
            {t(CATEGORY_META[transaction.category].translationKey)}
          </Datum>
          <Datum label={t('transactions:form.date')}>
            {formatDate(transaction.transactionDate, {
              locale,
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })}
          </Datum>
          <Datum label={t('transactions:form.account')}>
            {transaction.account?.name ?? (
              <span className="font-normal text-ink-muted">{t('transactions:form.noAccount')}</span>
            )}
          </Datum>
          {transaction.description && (
            <Datum label={t('transactions:form.note')}>{transaction.description}</Datum>
          )}
        </dl>
      </div>

      <ModalFooter>
        {action}
        <Button variant="secondary" className="ml-auto" onClick={requestClose}>
          {t('transactions:form.close')}
        </Button>
      </ModalFooter>
    </>
  )
}

function Datum({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt>
        <Eyebrow as="span">{label}</Eyebrow>
      </dt>
      <dd className="mt-1.5 text-body font-medium text-ink tabular-nums">{children}</dd>
    </div>
  )
}
