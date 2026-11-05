import { Banknote, CreditCard, Landmark, Smartphone, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Amount, Button } from '@/components/ui'
import { CardPlans } from '@/features/installments/components/CardPlans'
import { useFormatters } from '@/hooks'
import { dateKeyToDate, formatDayMonth } from '@/lib/format'
import { useAccountModalStore } from '@/store/accountModalStore'
import { useTransactionModalStore } from '@/store/transactionModalStore'
import type { Account, InstallmentPlan } from '@/types'

import {
  cardSummaryParts,
  debitCardLabel,
  formatCardSummary,
  productKind,
  type ProductKind,
} from '../lib/products'
import { StatementAnchorModal } from './StatementAnchorModal'

const ICONS: Record<ProductKind, LucideIcon> = {
  account: Landmark,
  wallet: Smartphone,
  cash: Banknote,
  card: CreditCard,
}

/**
 * One product of "Mis productos". Accounts and wallets: balance (and the debit card).
 * Credit card: what's owed, available, over limit and limit, cut and next payment, its
 * actions and its installment plans; without a limit it only asks to be configured.
 */
export function ProductRow({
  account,
  plans = [],
}: {
  account: Account
  /** The card's installment plans. */
  plans?: readonly InstallmentPlan[]
}) {
  const { t } = useTranslation('settings')
  const { money, locale } = useFormatters()
  const openAccount = useAccountModalStore(state => state.open)
  const openTransfer = useTransactionModalStore(state => state.openTransfer)
  const [anchoring, setAnchoring] = useState(false)
  const kind = productKind(account.type)
  const Icon = ICONS[kind]
  const card = account.creditCard
  const summary = cardSummaryParts(card)

  const details = [
    t(`accounts.types.${account.type}`),
    debitCardLabel(account, t('products.debitCard')),
    kind === 'card' && account.cardLast4 ? `•••• ${account.cardLast4}` : null,
  ].filter(Boolean)

  const cycle = card
    ? [
        card.statementDay !== null &&
          (card.statementDay === 31
            ? t('products.cutEndOfMonth')
            : t('products.cutDay', { day: card.statementDay })),
        card.nextPaymentDate &&
          t('products.nextPayment', {
            date: formatDayMonth(dateKeyToDate(card.nextPaymentDate), locale),
          }),
        card.remainingInstallmentPrincipal > 0 &&
          t('products.installmentsToBill', { amount: money(card.remainingInstallmentPrincipal) }),
      ].filter(Boolean)
    : []

  const payCard = () => openTransfer({ toAccountId: account.id, cardPayment: true })

  return (
    <li className="space-y-3 py-4">
      <div className="flex items-start gap-3">
        <Icon className="mt-0.5 size-5 shrink-0 text-ink-muted" aria-hidden />
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="truncate text-body font-medium text-ink">{account.name}</p>
          <p className="text-body-sm text-ink-muted">{details.join(' · ')}</p>
          {summary && (
            <p className="text-body-sm text-ink">
              {formatCardSummary(
                summary,
                (key, amount) => t(`products.summary.${key}`, { amount }),
                money,
              )}
            </p>
          )}
          {cycle.length > 0 && <p className="text-body-sm text-ink-muted">{cycle.join(' · ')}</p>}
          {kind === 'card' && !summary && (
            <p className="text-body-sm text-warning">{t('products.unconfigured')}</p>
          )}
        </div>
        {kind !== 'card' && (
          <Amount
            value={account.currentBalance}
            className={account.currentBalance < 0 ? 'text-negative' : 'text-ink'}
          />
        )}
      </div>

      <div className="flex flex-wrap gap-2 pl-8">
        {kind === 'card' ? (
          <>
            {summary ? (
              <Button size="sm" variant="secondary" onClick={payCard}>
                {t('products.payCard')}
              </Button>
            ) : (
              // Without a limit, the statement is what configures it (limit and debt).
              <Button size="sm" variant="secondary" onClick={() => setAnchoring(true)}>
                {t('products.configureCard')}
              </Button>
            )}
            {summary && (
              <Button size="sm" variant="ghost" onClick={() => setAnchoring(true)}>
                {t('products.matchStatement')}
              </Button>
            )}
            {!summary && (
              <Button size="sm" variant="ghost" onClick={payCard}>
                {t('products.payCard')}
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => openAccount(account.id)}>
              {t('products.configure')}
            </Button>
          </>
        ) : (
          <>
            <Button size="sm" variant="ghost" onClick={() => setAnchoring(true)}>
              {t('products.matchBank')}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => openAccount(account.id)}>
              {t('products.edit')}
            </Button>
          </>
        )}
      </div>
      {kind === 'card' && <CardPlans card={account} plans={plans} />}
      {anchoring && <StatementAnchorModal account={account} onClose={() => setAnchoring(false)} />}
    </li>
  )
}
