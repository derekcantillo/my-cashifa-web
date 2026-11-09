import { useTranslation } from 'react-i18next'

import { useFormatters } from '@/hooks'
import { formatPercent } from '@/lib/format'

import type { BudgetRow } from '../lib/budgetView'

/** "Gasto fijo: Arriendo, Internet" · "Regla: 20 % de la base" · "Límite manual". */
export function useSourceLabel() {
  const { t } = useTranslation('budget')
  const { locale } = useFormatters()
  return (row: BudgetRow): string => {
    switch (row.source.kind) {
      case 'fixed':
        return t('source.fixed', {
          names: row.source.expenses.map(expense => expense.name).join(', '),
        })
      case 'rule':
        return t('source.rule', {
          percentage: formatPercent(row.source.percentage / 100, {
            locale,
            maximumFractionDigits: 2,
          }),
        })
      case 'manual':
        return row.line && row.line.limitAmount > 0 ? t('source.manual') : t('source.none')
    }
  }
}
