import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import { Button, buttonClassName, InlineError, Input, Skeleton } from '@/components/ui'
import { useBudgetRules, useFormatters, useUpdateBudgetRules } from '@/hooks'
import { CATEGORY_META } from '@/lib/categoryMeta'
import { cn } from '@/lib/cn'
import { ROUTES } from '@/lib/routes'
import { useToastStore } from '@/store/toastStore'
import { CATEGORIES, type BudgetRule } from '@/types'

import {
  draftTotal,
  ruleDraft,
  ruleDraftError,
  rulesToSave,
  type RuleDraft,
} from '../lib/budgetRules'

import { SettingsSection } from './SettingsSection'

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

/**
 * Local draft for every category; saved together with one request that only carries what
 * changed. Empty = no rule (only for categories that don't have one yet).
 */
function BudgetRulesForm({ rules }: { rules: BudgetRule[] }) {
  const { t } = useTranslation(['settings', 'categories', 'common'])
  const { locale } = useFormatters()
  const updateRules = useUpdateBudgetRules()
  const pushToast = useToastStore(state => state.push)
  const [draft, setDraft] = useState<RuleDraft>(() => ruleDraft(rules))

  const ruleCategories = new Set(rules.map(rule => rule.category))
  const errorOf = (category: BudgetRule['category']) =>
    ruleDraftError(draft[category], ruleCategories.has(category))
  const allValid = CATEGORIES.every(category => errorOf(category) === null)
  const changes = rulesToSave(rules, draft)
  const total = draftTotal(draft)
  const overLimit = total > 100
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 2 })

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!allValid || changes.length === 0) return
    // Not blocked above 100%: that's only a warning; the backend applies its own rules.
    updateRules.mutate(changes, {
      onSuccess: () => pushToast(t('settings:rules.saved')),
    })
  }

  return (
    <form noValidate onSubmit={onSubmit}>
      <ul className="divide-y divide-line">
        {CATEGORIES.map(category => {
          const meta = CATEGORY_META[category]
          const Icon = meta.icon
          const inputId = `rule-${category}`
          const error = errorOf(category)
          return (
            <li key={category} className="flex items-center gap-3 py-2.5">
              <Icon className="size-[18px] shrink-0 text-ink-muted" aria-hidden />
              <label htmlFor={inputId} className="flex-1 text-body text-ink">
                {t(meta.translationKey)}
              </label>
              {error && (
                <span id={`${inputId}-error`} className="text-body-sm text-negative">
                  {t(`settings:rules.errors.${error}`)}
                </span>
              )}
              <div className="flex items-center gap-1.5">
                <Input
                  id={inputId}
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder={t('settings:rules.noRule')}
                  value={draft[category]}
                  onChange={event =>
                    setDraft(current => ({ ...current, [category]: event.target.value }))
                  }
                  invalid={error !== null}
                  aria-describedby={error ? `${inputId}-error` : undefined}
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
        <div className="flex items-center gap-2">
          <Link to={ROUTES.budget} className={buttonClassName({ variant: 'ghost', size: 'sm' })}>
            {t('settings:rules.seeBudget')}
          </Link>
          <Button
            type="submit"
            size="sm"
            disabled={!allValid || changes.length === 0}
            loading={updateRules.isPending}
          >
            {t('settings:rules.save')}
          </Button>
        </div>
      </div>
      {updateRules.isError && (
        <p role="alert" className="pb-4 text-body-sm text-negative">
          {t('settings:rules.saveError')}
        </p>
      )}
    </form>
  )
}
