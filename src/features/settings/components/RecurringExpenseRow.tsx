import { useTranslation } from 'react-i18next'

import { Amount, Switch } from '@/components/ui'
import { useUpdateRecurringExpense } from '@/hooks'
import { CATEGORY_META } from '@/lib/categoryMeta'
import { cn } from '@/lib/cn'
import { useRecurringExpenseModalStore } from '@/store/recurringExpenseModalStore'
import { useToastStore } from '@/store/toastStore'
import type { RecurringExpense } from '@/types'

/** The row opens the edit modal; the switch (a sibling, not nested) toggles `active` directly. */
export function RecurringExpenseRow({ expense }: { expense: RecurringExpense }) {
  const { t } = useTranslation(['settings', 'categories'])
  const openModal = useRecurringExpenseModalStore(state => state.open)
  const update = useUpdateRecurringExpense()
  const pushToast = useToastStore(state => state.push)
  const meta = CATEGORY_META[expense.category]
  const Icon = meta.icon

  const toggle = () =>
    update.mutate(
      { id: expense.id, input: { active: !expense.active } },
      { onError: () => pushToast(t('settings:recurring.toggleError'), 'error') },
    )

  return (
    <li className="flex items-center gap-3">
      <button
        type="button"
        onClick={() => openModal('edit', expense.id)}
        className={cn(
          '-ml-3 flex min-w-0 flex-1 items-center gap-3 rounded-md px-3 py-4 text-left transition-tactile hover:bg-surface-sunken',
          !expense.active && 'text-ink-muted',
        )}
      >
        <Icon aria-hidden className="size-[18px] shrink-0 text-ink-muted" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-body font-medium">{expense.name}</span>
          <span className="block truncate text-body-sm text-ink-muted">
            {[
              t(meta.translationKey),
              t('settings:recurring.dayLabel', { day: expense.dayOfMonth }),
              !expense.active && t('settings:recurring.inactive'),
            ]
              .filter(Boolean)
              .join(' · ')}
          </span>
        </span>
        <Amount
          value={expense.estimatedAmount}
          className={cn(
            'shrink-0 text-body font-medium',
            expense.active ? 'text-ink' : 'text-ink-muted',
          )}
        />
      </button>
      <Switch
        checked={expense.active}
        onChange={toggle}
        label={t('settings:recurring.activeLabel', { name: expense.name })}
        hideLabel
        disabled={update.isPending}
      />
    </li>
  )
}
