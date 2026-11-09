import { Pencil } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { ProgressBar } from '@/components/ui'
import { useFormatters } from '@/hooks'
import { CATEGORY_META } from '@/lib/categoryMeta'
import { cn } from '@/lib/cn'

import { isOverBudget, type BudgetRow } from '../lib/budgetView'
import { useSourceLabel } from './useSourceLabel'

/** One category: spent of its limit (both from the backend), where the limit comes from. */
export function BudgetCategoryRow({
  row,
  onEdit,
  compact = false,
}: {
  row: BudgetRow
  onEdit: () => void
  /** Categories without a budget: name and source only. */
  compact?: boolean
}) {
  const { t } = useTranslation(['budget', 'categories'])
  const { money } = useFormatters()
  const sourceLabel = useSourceLabel()
  const meta = CATEGORY_META[row.category]
  const Icon = meta.icon
  const name = t(meta.translationKey)
  const { line } = row
  const over = isOverBudget(line)

  return (
    <li>
      <button
        type="button"
        onClick={onEdit}
        aria-label={t('row.edit', { category: name })}
        className="group -mx-3 flex w-[calc(100%+1.5rem)] items-start gap-3 rounded-md px-3 py-4 text-left transition-tactile hover:bg-surface-sunken"
      >
        <Icon aria-hidden className="mt-0.5 size-[18px] shrink-0 text-ink-muted" />
        <span className="min-w-0 flex-1 space-y-2">
          <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <span className="text-body font-medium text-ink">{name}</span>
            {!compact && (
              <span
                className={cn(
                  'text-body-sm tabular-nums',
                  over ? 'text-negative' : 'text-ink-muted',
                )}
              >
                {line
                  ? t('row.spentOf', {
                      spent: money(line.spentAmount),
                      limit: money(line.limitAmount),
                    })
                  : t('row.notCalculated')}
              </span>
            )}
          </span>
          {!compact && line && (
            <ProgressBar
              value={line.percentage}
              tone={over ? 'negative' : 'accent'}
              label={t('row.progress', { category: name })}
            />
          )}
          <span className="block text-body-sm text-ink-muted">{sourceLabel(row)}</span>
        </span>
        <Pencil
          aria-hidden
          className="mt-0.5 size-4 shrink-0 text-ink-subtle transition-tactile group-hover:text-ink"
        />
      </button>
    </li>
  )
}
