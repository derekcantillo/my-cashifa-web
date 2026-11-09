import { useState, type FormEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import {
  AmountField,
  Button,
  buttonClassName,
  errorProps,
  Field,
  Input,
  Modal,
} from '@/components/ui'
import {
  useApiErrorMessages,
  useFormatters,
  useRecalculateBudget,
  useSetBudgets,
  useUpdateBudgetRules,
} from '@/hooks'
import { apiErrorMessage } from '@/lib/apiError'
import { CATEGORY_META } from '@/lib/categoryMeta'
import { formatAmountInput, formatPercent, parseAmountInput } from '@/lib/format'
import { ROUTES } from '@/lib/routes'
import { useToastStore } from '@/store/toastStore'
import type { BudgetLine } from '@/types'

import {
  limitChange,
  parseRulePercentage,
  type BudgetRow,
  type LimitChange,
} from '../lib/budgetView'
import { RecalculateExplanation } from './RecalculateExplanation'

const FORM_ID = 'budget-category-form'

type Mode = 'fixed' | 'rule' | 'manual'
type Step = { name: 'edit' } | { name: 'apply' } | { name: 'result'; change: LimitChange }

interface BudgetCategoryModalProps {
  row: BudgetRow
  periodId: string
  periodLabel: string
  /** The period's lines before any change (to show "antes → ahora"). */
  lines: readonly BudgetLine[] | undefined
  onClose: () => void
}

/**
 * Changes what a category's limit comes from; the backend computes the limit:
 * - with recurring expenses: explained only (they're edited in Ajustes → Gastos fijos);
 * - with a rule: change its percentage, then (after confirming) recalculate the period;
 * - otherwise: a manual limit for this period, or start a rule.
 * Every figure shown after a change is what the backend answered.
 */
export function BudgetCategoryModal({
  row,
  periodId,
  periodLabel,
  lines,
  onClose,
}: BudgetCategoryModalProps) {
  const { t } = useTranslation(['budget', 'categories', 'common'])
  const { money, locale } = useFormatters()
  const apiErrorMessages = useApiErrorMessages()
  const pushToast = useToastStore(state => state.push)
  const updateRules = useUpdateBudgetRules()
  const setBudgets = useSetBudgets()
  const recalculate = useRecalculateBudget()

  const { source, line, category } = row
  const [mode, setMode] = useState<Mode>(source.kind)
  const [step, setStep] = useState<Step>({ name: 'edit' })
  const savedPercentage = source.kind === 'rule' ? source.percentage : null
  const [percentage, setPercentage] = useState(
    savedPercentage === null
      ? ''
      : String(savedPercentage).replace('.', locale.startsWith('es') ? ',' : '.'),
  )
  const [limit, setLimit] = useState(line ? formatAmountInput(line.limitAmount, locale) : '')
  const [showErrors, setShowErrors] = useState(false)

  const name = t(CATEGORY_META[category].translationKey)
  const percent = (value: number) =>
    formatPercent(value / 100, { locale, maximumFractionDigits: 2 })
  const parsedPercentage = parseRulePercentage(percentage)
  const parsedLimit = parseAmountInput(limit, locale)
  const percentageError =
    showErrors && parsedPercentage === null ? t('edit.errors.percentage') : null
  const limitError =
    showErrors && (limit.trim() === '' || Number.isNaN(parsedLimit)) ? t('edit.errors.limit') : null
  const busy = updateRules.isPending || setBudgets.isPending || recalculate.isPending
  const failed = updateRules.error ?? setBudgets.error ?? recalculate.error
  const errorText = apiErrorMessage(failed, apiErrorMessages)

  const saveRule = (event: FormEvent) => {
    event.preventDefault()
    setShowErrors(true)
    if (parsedPercentage === null) return
    updateRules.mutate([{ category, targetPercentage: parsedPercentage }], {
      onSuccess: () => {
        recalculate.reset()
        setStep({ name: 'apply' })
      },
    })
  }

  const saveLimit = (event: FormEvent) => {
    event.preventDefault()
    setShowErrors(true)
    if (limit.trim() === '' || Number.isNaN(parsedLimit)) return
    setBudgets.mutate(
      { periodId, items: [{ category, limitAmount: parsedLimit }] },
      {
        onSuccess: result =>
          setStep({ name: 'result', change: limitChange(category, lines, result) }),
      },
    )
  }

  const applyNow = () =>
    recalculate.mutate(periodId, {
      onSuccess: result =>
        setStep({ name: 'result', change: limitChange(category, lines, result) }),
    })

  const later = () => {
    pushToast(t('edit.appliesLater'))
    onClose()
  }

  const ruleUnchanged = parsedPercentage !== null && parsedPercentage === savedPercentage

  let body: ReactNode
  let footer: ReactNode

  if (step.name === 'result') {
    body = (
      <div className="space-y-4">
        <div className="rounded-md bg-surface-sunken px-4 py-3">
          <p className="text-body-sm text-ink-muted">
            {t('edit.result.newLimit', { category: name })}
          </p>
          <p className="text-figure text-ink tabular-nums">{money(step.change.after)}</p>
          {step.change.before !== null && step.change.before !== step.change.after && (
            <p className="text-body-sm text-ink-muted tabular-nums">
              {t('edit.result.before', { amount: money(step.change.before) })}
            </p>
          )}
          {step.change.before === step.change.after && (
            <p className="text-body-sm text-ink-muted">{t('edit.result.same')}</p>
          )}
        </div>
        <p className="text-body-sm text-ink-muted text-pretty">
          {mode === 'manual' ? t('edit.result.manualNote') : t('edit.result.ruleNote')}
        </p>
      </div>
    )
    footer = (
      // Keyed per step: a fresh button, not the previous step's one fading in from disabled.
      <Button key="done" className="ml-auto" onClick={onClose}>
        {t('edit.done')}
      </Button>
    )
  } else if (step.name === 'apply') {
    body = (
      <div className="space-y-4">
        <p className="text-body text-ink">
          {t('edit.apply.saved', {
            category: name,
            percentage: parsedPercentage === null ? '' : percent(parsedPercentage),
          })}
        </p>
        <RecalculateExplanation periodLabel={periodLabel} />
        <p className="text-body-sm text-ink-muted text-pretty">{t('edit.apply.laterHint')}</p>
        {errorText && (
          <p role="alert" className="text-body-sm text-negative">
            {errorText}
          </p>
        )}
      </div>
    )
    footer = (
      <>
        <Button variant="ghost" className="ml-auto" onClick={later} disabled={busy}>
          {t('edit.apply.later')}
        </Button>
        <Button key="apply" onClick={applyNow} loading={recalculate.isPending}>
          {t('edit.apply.now')}
        </Button>
      </>
    )
  } else if (mode === 'fixed' && source.kind === 'fixed') {
    body = (
      <div className="space-y-4">
        <p className="text-body text-ink-muted text-pretty">{t('edit.fixed.explain')}</p>
        <ul className="divide-y divide-line rounded-md bg-surface-sunken px-4">
          {source.expenses.map(expense => (
            <li key={expense.id} className="flex justify-between gap-3 py-2.5 text-body">
              <span className="truncate text-ink">{expense.name}</span>
              <span className="shrink-0 text-ink-muted tabular-nums">
                {money(expense.estimatedAmount)}
              </span>
            </li>
          ))}
        </ul>
        <p className="text-body-sm text-ink-muted text-pretty">{t('edit.installmentsNote')}</p>
      </div>
    )
    footer = (
      <>
        <Button variant="ghost" className="ml-auto" onClick={onClose}>
          {t('common:common.close')}
        </Button>
        <Link
          to={`${ROUTES.settings}#recurring-title`}
          onClick={onClose}
          className={buttonClassName({ variant: 'primary' })}
        >
          {t('edit.fixed.goToRecurring')}
        </Link>
      </>
    )
  } else if (mode === 'rule') {
    body = (
      <form id={FORM_ID} noValidate onSubmit={saveRule} className="space-y-4">
        <p className="text-body text-ink-muted text-pretty">
          {source.kind === 'rule' ? t('edit.rule.explain') : t('edit.rule.explainNew')}
        </p>
        <Field
          id="budget-rule"
          label={t('edit.rule.label')}
          error={percentageError}
          help={
            line
              ? t('edit.rule.current', { limit: money(line.limitAmount), period: periodLabel })
              : undefined
          }
        >
          <div className="flex items-center gap-2">
            <Input
              id="budget-rule"
              inputMode="decimal"
              autoComplete="off"
              value={percentage}
              onChange={event => setPercentage(event.target.value)}
              invalid={Boolean(percentageError)}
              className="w-28 text-right tabular-nums"
              {...errorProps('budget-rule', percentageError, Boolean(line))}
            />
            <span aria-hidden className="text-body text-ink-muted">
              %
            </span>
          </div>
        </Field>
        {source.kind === 'rule' && (
          <p className="text-body-sm text-ink-muted text-pretty">{t('edit.rule.cannotRemove')}</p>
        )}
        <p className="text-body-sm text-ink-muted text-pretty">{t('edit.installmentsNote')}</p>
        {errorText && (
          <p role="alert" className="text-body-sm text-negative">
            {errorText}
          </p>
        )}
      </form>
    )
    footer = (
      <>
        {source.kind === 'manual' && (
          <Button variant="link" onClick={() => setMode('manual')} disabled={busy}>
            {t('edit.rule.backToManual')}
          </Button>
        )}
        <Button variant="ghost" className="ml-auto" onClick={onClose} disabled={busy}>
          {t('common:common.cancel')}
        </Button>
        <Button
          type="submit"
          form={FORM_ID}
          loading={updateRules.isPending}
          disabled={ruleUnchanged}
        >
          {t('edit.rule.save')}
        </Button>
      </>
    )
  } else {
    body = (
      <form id={FORM_ID} noValidate onSubmit={saveLimit} className="space-y-4">
        <p className="text-body text-ink-muted text-pretty">
          {t('edit.manual.explain', { period: periodLabel })}
        </p>
        <Field
          id="budget-limit"
          label={t('edit.manual.label', { period: periodLabel })}
          error={limitError}
        >
          <AmountField
            id="budget-limit"
            value={limit}
            onChange={setLimit}
            placeholder="0"
            invalid={Boolean(limitError)}
            {...errorProps('budget-limit', limitError)}
          />
        </Field>
        <p className="text-body-sm text-ink-muted text-pretty">{t('edit.manual.keeps')}</p>
        {errorText && (
          <p role="alert" className="text-body-sm text-negative">
            {errorText}
          </p>
        )}
      </form>
    )
    footer = (
      <>
        <Button variant="link" onClick={() => setMode('rule')} disabled={busy}>
          {t('edit.manual.useRule')}
        </Button>
        <Button variant="ghost" className="ml-auto" onClick={onClose} disabled={busy}>
          {t('common:common.cancel')}
        </Button>
        <Button type="submit" form={FORM_ID} loading={setBudgets.isPending}>
          {t('edit.manual.save')}
        </Button>
      </>
    )
  }

  return (
    <Modal
      title={t('edit.title', { category: name })}
      onClose={() => !busy && onClose()}
      footer={footer}
    >
      {body}
    </Modal>
  )
}
