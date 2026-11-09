import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'

import { Button, InlineError, Input, Skeleton } from '@/components/ui'
import { useBudgetRules, useFormatters, useUpdateBudgetRules } from '@/hooks'
import { CATEGORY_META } from '@/lib/categoryMeta'
import { cn } from '@/lib/cn'
import { useToastStore } from '@/store/toastStore'
import { CATEGORIES, type BudgetRule, type Category } from '@/types'

import { SettingsSection } from './SettingsSection'

type Draft = Record<Category, string>

function parsePercentage(value: string): number {
  const normalized = value.trim().replace(',', '.')
  return normalized === '' ? 0 : Number(normalized)
}

function isValidPercentage(value: string): boolean {
  const n = parsePercentage(value)
  return Number.isFinite(n) && n >= 0 && n <= 100 && /^\d*([.,]\d{0,2})?$/.test(value.trim())
}

export function BudgetRulesSection() {
  const { t } = useTranslation('settings')
  const { data, isPending, isError, refetch } = useBudgetRules()

  return (
    <SettingsSection id="rules-title" title={t('rules.title')} description={t('rules.description')}>
      {isError ? (
        <div className="py-4">
          <InlineError onRetry={() => void refetch()} />
        </div>
      ) : isPending ? (
        <div className="space-y-4 py-4" aria-busy="true">
          {Array.from({ length: 5 }, (_, index) => (
            <Skeleton key={index} className="h-5 w-full" />
          ))}
        </div>
      ) : (
        <BudgetRulesForm rules={data} />
      )}
    </SettingsSection>
  )
}

/** Local draft for every category; saved all together with one request. */
function BudgetRulesForm({ rules }: { rules: BudgetRule[] }) {
  const { t } = useTranslation(['settings', 'categories', 'common'])
  const { locale } = useFormatters()
  const updateRules = useUpdateBudgetRules()
  const pushToast = useToastStore(state => state.push)

  // Every category, not only those with a rule; missing ones start at 0.
  const [draft, setDraft] = useState<Draft>(() => {
    const byCategory = new Map(rules.map(rule => [rule.category, rule.targetPercentage]))
    return Object.fromEntries(
      CATEGORIES.map(category => [category, String(byCategory.get(category) ?? 0)]),
    ) as Draft
  })

  const allValid = CATEGORIES.every(category => isValidPercentage(draft[category]))
  const total = CATEGORIES.reduce(
    (sum, category) => sum + (parsePercentage(draft[category]) || 0),
    0,
  )
  const overLimit = total > 100
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 2 })

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!allValid) return
    // Not blocked above 100%: that's only a warning; the backend applies its own rules.
    updateRules.mutate(
      CATEGORIES.map(category => ({
        category,
        targetPercentage: parsePercentage(draft[category]),
      })),
      { onSuccess: () => pushToast(t('settings:rules.saved')) },
    )
  }

  return (
    <form noValidate onSubmit={onSubmit}>
      <ul className="divide-y divide-line">
        {CATEGORIES.map(category => {
          const meta = CATEGORY_META[category]
          const Icon = meta.icon
          const inputId = `rule-${category}`
          const invalid = !isValidPercentage(draft[category])
          return (
            <li key={category} className="flex items-center gap-3 py-2.5">
              <Icon className="size-[18px] shrink-0 text-ink-muted" aria-hidden />
              <label htmlFor={inputId} className="flex-1 text-body text-ink">
                {t(meta.translationKey)}
              </label>
              {invalid && (
                <span id={`${inputId}-error`} className="text-body-sm text-negative">
                  {t('settings:rules.invalid')}
                </span>
              )}
              <div className="flex items-center gap-1.5">
                <Input
                  id={inputId}
                  inputMode="decimal"
                  autoComplete="off"
                  value={draft[category]}
                  onChange={event =>
                    setDraft(current => ({ ...current, [category]: event.target.value }))
                  }
                  invalid={invalid}
                  aria-describedby={invalid ? `${inputId}-error` : undefined}
                  className="h-9 w-20 text-right tabular-nums"
                />
                <span className="text-body-sm text-ink-muted" aria-hidden>
                  %
                </span>
              </div>
            </li>
          )
        })}
      </ul>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-4">
        <p
          aria-live="polite"
          className={cn(
            'text-body-sm tabular-nums',
            overLimit ? 'text-negative' : 'text-ink-muted',
          )}
        >
          {t('settings:rules.total', { total: percent.format(total / 100) })}
          {overLimit && <> · {t('settings:rules.over')}</>}
        </p>
        <Button type="submit" size="sm" disabled={!allValid} loading={updateRules.isPending}>
          {t('settings:rules.save')}
        </Button>
      </div>
      {updateRules.isError && (
        <p role="alert" className="pb-4 text-body-sm text-negative">
          {t('settings:rules.saveError')}
        </p>
      )}
    </form>
  )
}
