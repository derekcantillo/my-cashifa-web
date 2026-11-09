import type { ReactNode } from 'react'

import { Card, Eyebrow } from '@/components/ui'
import { ApiKeyCheckAlert } from '@/features/auth/components/ApiKeyCheckAlert'
import { ApiKeyField } from '@/features/auth/components/ApiKeyField'
import { BudgetCategoryRow } from '@/features/budget/components/BudgetCategoryRow'
import type { BudgetRow } from '@/features/budget/lib/budgetView'
import { cn } from '@/lib/cn'
import type { BudgetLine, RecurringExpense } from '@/types'

const line = (category: BudgetLine['category'], limitAmount: number, spentAmount: number) => ({
  id: category,
  periodId: 'demo',
  category,
  limitAmount,
  spentAmount,
  // As the backend sends it: spent / limit × 100, one decimal; 0 when the limit is 0.
  percentage: limitAmount > 0 ? Math.round((spentAmount / limitAmount) * 1000) / 10 : 0,
})

const rent: RecurringExpense = {
  id: 'rent',
  name: 'Arriendo',
  category: 'HOUSING',
  estimatedAmount: 1_850_000,
  isAmountFixed: true,
  dayOfMonth: 5,
  active: true,
  createdAt: '',
  updatedAt: '',
}

const BUDGET_ROWS: { title: string; row: BudgetRow; compact?: boolean }[] = [
  {
    title: 'fixed',
    row: {
      category: 'HOUSING',
      line: line('HOUSING', 1_850_000, 1_850_000),
      source: { kind: 'fixed', expenses: [rent] },
    },
  },
  {
    title: 'rule',
    row: {
      category: 'FOOD',
      line: line('FOOD', 900_000, 412_300),
      source: { kind: 'rule', percentage: 17.5 },
    },
  },
  {
    title: 'rule · over',
    row: {
      category: 'ENTERTAINMENT',
      line: line('ENTERTAINMENT', 250_000, 318_000),
      source: { kind: 'rule', percentage: 5 },
    },
  },
  {
    title: 'manual',
    row: {
      category: 'PERSONAL',
      line: line('PERSONAL', 300_000, 45_000),
      source: { kind: 'manual' },
    },
  },
  {
    title: 'rule · not calculated',
    row: { category: 'EDUCATION', line: null, source: { kind: 'rule', percentage: 0 } },
  },
  {
    title: 'compact · no budget',
    row: { category: 'TAXES', line: null, source: { kind: 'manual' } },
    compact: true,
  },
]

/** The pieces added with the Ajustes, API key and budget screens, over mock data. */
export function SettingsShowcase() {
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <Demo title="ApiKeyField">
        <Card className="space-y-4">
          <ApiKeyField id="demo-key" label="API Key" error={null} />
          <ApiKeyField
            id="demo-key-error"
            label="API Key"
            error="Pega la API Key"
            defaultValue=""
          />
        </Card>
      </Demo>

      <Demo title="ApiKeyCheckAlert">
        <div className="space-y-3">
          <ApiKeyCheckAlert failure={{ kind: 'invalidKey', status: 401 }} />
          <ApiKeyCheckAlert failure={{ kind: 'unreachable', status: null }} />
          <ApiKeyCheckAlert failure={{ kind: 'serverError', status: 502 }} />
          <ApiKeyCheckAlert failure={{ kind: 'unexpected', status: 404 }} />
        </div>
      </Demo>

      <Demo title="BudgetCategoryRow" className="lg:col-span-2">
        <Card padding="none" className="divide-y divide-line px-6 py-2">
          {BUDGET_ROWS.map(({ title, row, compact }) => (
            <div key={title} className="pt-3">
              <p className="font-mono text-body-sm text-ink-subtle">{title}</p>
              <ul>
                <BudgetCategoryRow row={row} compact={compact} onEdit={() => undefined} />
              </ul>
            </div>
          ))}
        </Card>
      </Demo>
    </div>
  )
}

function Demo({
  title,
  className,
  children,
}: {
  title: string
  className?: string
  children: ReactNode
}) {
  return (
    <div className={cn('space-y-4', className)}>
      <Eyebrow as="h3">{title}</Eyebrow>
      {children}
    </div>
  )
}
