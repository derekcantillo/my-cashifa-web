import { ChevronDown, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button, Card, Enter, PageHeader, SectionError, Skeleton } from '@/components/ui'
import {
  useBudgetRules,
  useBudgets,
  usePeriodLabel,
  useRecurringExpenses,
  useSelectedPeriod,
} from '@/hooks'
import { cn } from '@/lib/cn'
import type { Category } from '@/types'

import { BudgetCategoryModal } from './components/BudgetCategoryModal'
import { BudgetCategoryRow } from './components/BudgetCategoryRow'
import { RecalculateBudgetDialog } from './components/RecalculateBudgetDialog'
import { budgetRows } from './lib/budgetView'

/**
 * The selected period's budget, category by category: spent of the limit and where the
 * limit comes from. Editing changes the inputs (rule, manual limit); the backend computes.
 */
export function BudgetPage() {
  const { t } = useTranslation('budget')
  const { period, periodId } = useSelectedPeriod()
  const periodLabel = usePeriodLabel(period)
  const budgets = useBudgets(periodId)
  const rules = useBudgetRules()
  const recurring = useRecurringExpenses()
  const [editing, setEditing] = useState<Category | null>(null)
  const [recalculating, setRecalculating] = useState(false)
  const [showRest, setShowRest] = useState(false)

  const isError = budgets.isError || rules.isError || recurring.isError
  const ready = budgets.data && rules.data && recurring.data
  const rows = ready ? budgetRows(budgets.data, recurring.data, rules.data) : null
  const editingRow =
    rows && editing
      ? [...rows.budgeted, ...rows.rest].find(row => row.category === editing)
      : undefined

  return (
    <div className="mx-auto max-w-3xl space-y-10">
      <Enter order={0}>
        <PageHeader
          eyebrow={periodLabel ?? t('eyebrowLoading')}
          title={t('title')}
          description={t('description')}
          actions={
            <Button
              variant="secondary"
              icon={RefreshCw}
              disabled={!periodId}
              onClick={() => setRecalculating(true)}
            >
              {t('recalculate.action')}
            </Button>
          }
        />
      </Enter>

      <Enter order={1}>
        {isError ? (
          <Card>
            <SectionError
              onRetry={() => {
                void budgets.refetch()
                void rules.refetch()
                void recurring.refetch()
              }}
            />
          </Card>
        ) : !rows ? (
          <Card padding="none" className="space-y-6 px-6 py-6" aria-busy="true">
            {Array.from({ length: 5 }, (_, index) => (
              <div key={index} className="space-y-2">
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-2 w-full" />
              </div>
            ))}
          </Card>
        ) : (
          <div className="space-y-6">
            <Card as="section" padding="none" className="px-6 py-2" aria-label={t('listLabel')}>
              {rows.budgeted.length === 0 ? (
                <p className="py-6 text-body text-ink-muted">{t('empty')}</p>
              ) : (
                <ul className="divide-y divide-line">
                  {rows.budgeted.map(row => (
                    <BudgetCategoryRow
                      key={row.category}
                      row={row}
                      onEdit={() => setEditing(row.category)}
                    />
                  ))}
                </ul>
              )}
            </Card>

            {rows.rest.length > 0 && (
              <section className="space-y-3">
                <Button
                  variant="ghost"
                  size="sm"
                  aria-expanded={showRest}
                  aria-controls="budget-rest"
                  onClick={() => setShowRest(current => !current)}
                  className="-ml-3.5"
                >
                  {t('rest.toggle', { count: rows.rest.length })}
                  <ChevronDown
                    aria-hidden
                    className={cn('size-4 transition-tactile', showRest && 'rotate-180')}
                  />
                </Button>
                {showRest && (
                  <Card id="budget-rest" variant="flat" padding="none" className="px-6 py-2">
                    <ul className="divide-y divide-line">
                      {rows.rest.map(row => (
                        <BudgetCategoryRow
                          key={row.category}
                          row={row}
                          compact
                          onEdit={() => setEditing(row.category)}
                        />
                      ))}
                    </ul>
                  </Card>
                )}
              </section>
            )}

            <Card variant="inset" padding="md" as="aside" className="space-y-2">
              <h2 className="text-body font-semibold text-ink">{t('how.title')}</h2>
              <ul className="list-disc space-y-1 pl-5 text-body-sm text-ink-muted text-pretty">
                <li>{t('how.base')}</li>
                <li>{t('how.fixed')}</li>
                <li>{t('how.rule')}</li>
                <li>{t('how.installments')}</li>
                <li>{t('how.manual')}</li>
              </ul>
            </Card>
          </div>
        )}
      </Enter>

      {editingRow && periodId && (
        <BudgetCategoryModal
          row={editingRow}
          periodId={periodId}
          periodLabel={periodLabel ?? ''}
          lines={budgets.data}
          onClose={() => setEditing(null)}
        />
      )}
      {recalculating && periodId && (
        <RecalculateBudgetDialog
          periodId={periodId}
          periodLabel={periodLabel ?? ''}
          onClose={() => setRecalculating(false)}
        />
      )}
    </div>
  )
}
