import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router-dom'

import { PageHeader } from '@/components/ui'

import { ApiKeySection } from './components/ApiKeySection'
import { BudgetRulesSection } from './components/BudgetRulesSection'
import { ProductsSection } from './components/ProductsSection'
import { RecurringExpensesSection } from './components/RecurringExpensesSection'
import { SavingsTargetSection } from './components/SavingsTargetSection'

export function SettingsPage() {
  const { t } = useTranslation('settings')
  const { hash } = useLocation()

  // Client-side navigation doesn't scroll to a `#section` by itself.
  useEffect(() => {
    if (!hash) return
    document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ block: 'start' })
  }, [hash])

  return (
    <div className="mx-auto max-w-3xl space-y-12">
      <PageHeader title={t('title')} description={t('description')} />
      <ProductsSection />
      <RecurringExpensesSection />
      <BudgetRulesSection />
      <SavingsTargetSection />
      <ApiKeySection />
    </div>
  )
}
