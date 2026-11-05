import { useTranslation } from 'react-i18next'

import { useFormatters } from '@/hooks'
import { dateKeyToDate, formatPercent, formatShortDate } from '@/lib/format'

/** Formatters for plan data: `YYYY-MM-DD` days and % rates, in the active language. */
export function usePlanFormat() {
  const { t } = useTranslation('settings')
  const { locale, money } = useFormatters()
  const day = (dateKey: string) => formatShortDate(dateKeyToDate(dateKey).toISOString(), locale)
  const percent = (value: number) =>
    formatPercent(value / 100, { locale, maximumFractionDigits: 4 })
  /** "2,1155 % mensual · 28,6 % EA". */
  const rate = (monthly: number, annual: number) =>
    t('plans.rate', {
      monthly: percent(monthly),
      annual: formatPercent(annual / 100, { locale, maximumFractionDigits: 1 }),
    })
  return { locale, money, day, rate }
}
