import { zodResolver } from '@hookform/resolvers/zod'
import { useMemo } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import {
  AmountField,
  Button,
  DateInput,
  errorProps,
  Field,
  Input,
  ModalFooter,
  SegmentedControl,
  Select,
  Switch,
  useModalUnsavedChanges,
} from '@/components/ui'
import { EXPENSE_CATEGORIES } from '@/features/transactions/lib/categoriesByType'
import {
  useApiErrorMessages,
  useCreateInstallmentPlan,
  useFormatters,
  useUpdateInstallmentPlan,
} from '@/hooks'
import { apiErrorMessage } from '@/lib/apiError'
import { CATEGORY_META } from '@/lib/categoryMeta'
import { toDateInputValue } from '@/lib/format'
import { useToastStore } from '@/store/toastStore'
import {
  MAX_INSTALLMENTS,
  MIN_INSTALLMENTS,
  PLAN_DESCRIPTION_MAX_LENGTH,
  type Account,
  type Category,
  type InstallmentPlanDetail,
  type InstallmentPlanKind,
} from '@/types'

import {
  createPlanSchema,
  newPlanDefaults,
  planFormValuesOf,
  toCreatePlanInput,
  toUpdatePlanInput,
  type PlanFormErrorCode,
  type PlanFormValues,
} from '../lib/planForm'
import { planErrorMessages, planLocks } from '../lib/planView'

const PLAN_FORM_ID = 'installment-plan-form'
const NEW_KINDS = ['LEGACY', 'REFINANCE'] as const

type PlanFormProps =
  | {
      mode: 'create'
      card: Account
      kind: Exclude<InstallmentPlanKind, 'PURCHASE'>
      onDone: (plan: InstallmentPlanDetail) => void
      onCancel: () => void
    }
  | {
      mode: 'edit'
      plan: InstallmentPlanDetail
      card: Account | undefined
      onDone: (plan: InstallmentPlanDetail) => void
      onCancel: () => void
    }

/**
 * Create (from Mis productos: a purchase already in the statement, or a term extension)
 * or edit a plan. With recognized installments, or settled, only the description, the
 * category and the rate can change: the rest is shown but disabled, with the reason.
 */
export function PlanForm(props: PlanFormProps) {
  const { t } = useTranslation(['settings', 'categories'])
  const { locale } = useFormatters()
  const create = useCreateInstallmentPlan()
  const update = useUpdateInstallmentPlan()
  const generic = useApiErrorMessages()
  const pushToast = useToastStore(state => state.push)
  const today = toDateInputValue()
  const plan = props.mode === 'edit' ? props.plan : undefined
  const locks = plan ? planLocks(plan) : undefined
  const structureLocked = locks ? !locks.canEditStructure : false
  // Without a card default, the plan needs its own rate (the backend answers 400).
  const rateRequired = !plan && (props.card?.creditCard?.defaultMonthlyRate ?? null) === null
  const schema = useMemo(
    () => createPlanSchema(locale, today, rateRequired),
    [locale, today, rateRequired],
  )

  const {
    control,
    register,
    handleSubmit,
    setValue,
    formState: { errors, dirtyFields, isDirty, isSubmitting },
  } = useForm<PlanFormValues>({
    resolver: zodResolver(schema),
    defaultValues: plan
      ? planFormValuesOf(plan, locale)
      : newPlanDefaults(props.mode === 'create' ? props.kind : 'LEGACY', props.card, locale),
  })
  useModalUnsavedChanges(isDirty && !isSubmitting)
  const [kind, recognize, category] = useWatch({
    control,
    name: ['kind', 'recognizeInstallments', 'category'],
  })

  const onSubmit = async (values: PlanFormValues) => {
    if (props.mode === 'create') {
      const created = await create.mutateAsync(toCreatePlanInput(values, props.card.id, locale))
      pushToast(t('settings:plans.saved'))
      props.onDone(created)
      return
    }
    const input = toUpdatePlanInput(values, dirtyFields, locale, !structureLocked)
    if (Object.keys(input).length === 0) {
      props.onDone(props.plan)
      return
    }
    const updated = await update.mutateAsync({ id: props.plan.id, input })
    pushToast(t('settings:plans.saved'))
    props.onDone(updated)
  }

  const errorText = (code: string | undefined) =>
    code ? t(`settings:plans.errors.form.${code as PlanFormErrorCode}`) : null
  const fieldError = {
    description: errorText(errors.description?.message),
    category: errorText(errors.category?.message),
    principal: errorText(errors.principal?.message),
    installmentCount: errorText(errors.installmentCount?.message),
    currentInstallment: errorText(errors.currentInstallment?.message),
    monthlyRate: errorText(errors.monthlyRate?.message),
    startDate: errorText(errors.startDate?.message),
  }
  const saveError = apiErrorMessage(
    create.error ?? update.error,
    planErrorMessages(plan ? 'update' : 'create', generic, key =>
      t(`settings:plans.errors.${key}`),
    ),
  )
  const categories: readonly Category[] =
    category && !EXPENSE_CATEGORIES.includes(category)
      ? [...EXPENSE_CATEGORIES, category]
      : EXPENSE_CATEGORIES
  const categoryOptional = !recognize && kind !== 'PURCHASE'

  return (
    <>
      <form
        id={PLAN_FORM_ID}
        noValidate
        className="space-y-6"
        onSubmit={event => void handleSubmit(onSubmit)(event).catch(() => undefined)}
      >
        {props.mode === 'create' ? (
          <div className="space-y-2">
            <SegmentedControl
              label={t('settings:plans.kind')}
              value={kind as (typeof NEW_KINDS)[number]}
              onChange={next => {
                setValue('kind', next, { shouldDirty: true })
                // A term extension isn't new spending by default; a purchase is.
                setValue('recognizeInstallments', next !== 'REFINANCE', { shouldDirty: true })
              }}
              options={NEW_KINDS.map(value => ({
                value,
                label: t(`settings:plans.kinds.${value}`),
              }))}
            />
            <p className="text-body-sm text-ink-muted">
              {t(`settings:plans.kindHints.${kind as (typeof NEW_KINDS)[number]}`)}
            </p>
          </div>
        ) : (
          <p className="text-body-sm text-ink-muted">
            {t('settings:plans.kindFixed', { kind: t(`settings:plans.kinds.${kind}`) })}
          </p>
        )}

        {structureLocked && (
          <p className="rounded-sm bg-surface-sunken px-3 py-2.5 text-body-sm text-ink-muted">
            {t(
              plan?.status === 'SETTLED'
                ? 'settings:plans.lockedSettled'
                : 'settings:plans.lockedRecognized',
            )}
          </p>
        )}

        <Field
          id="plan-description"
          label={t('settings:plans.description')}
          error={fieldError.description}
        >
          <Input
            id="plan-description"
            autoComplete="off"
            maxLength={PLAN_DESCRIPTION_MAX_LENGTH}
            placeholder={t('settings:plans.descriptionPlaceholder')}
            invalid={Boolean(fieldError.description)}
            data-autofocus
            {...errorProps('plan-description', fieldError.description)}
            {...register('description')}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            id="plan-principal"
            label={t(
              kind === 'REFINANCE'
                ? 'settings:plans.principalRefinance'
                : 'settings:plans.principal',
            )}
            error={fieldError.principal}
          >
            <Controller
              control={control}
              name="principal"
              render={({ field }) => (
                <AmountField
                  id="plan-principal"
                  ref={field.ref}
                  name={field.name}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  placeholder="0"
                  disabled={structureLocked}
                  invalid={Boolean(fieldError.principal)}
                  {...errorProps('plan-principal', fieldError.principal)}
                />
              )}
            />
          </Field>
          <Field
            id="plan-category"
            label={t('settings:plans.category')}
            hint={categoryOptional ? t('settings:accounts.optional') : undefined}
            error={fieldError.category}
          >
            <Select
              id="plan-category"
              invalid={Boolean(fieldError.category)}
              {...errorProps('plan-category', fieldError.category)}
              {...register('category')}
            >
              <option value="">{t('settings:plans.pickCategory')}</option>
              {categories.map(value => (
                <option key={value} value={value}>
                  {t(CATEGORY_META[value].translationKey)}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field
            id="plan-count"
            label={t('settings:plans.installmentCount')}
            error={fieldError.installmentCount}
          >
            <Input
              id="plan-count"
              inputMode="numeric"
              autoComplete="off"
              placeholder="12"
              disabled={structureLocked}
              invalid={Boolean(fieldError.installmentCount)}
              {...errorProps('plan-count', fieldError.installmentCount)}
              {...register('installmentCount')}
            />
          </Field>
          {kind !== 'PURCHASE' && (
            <Field
              id="plan-current"
              label={t('settings:plans.currentInstallment')}
              hint={t('settings:accounts.optional')}
              error={fieldError.currentInstallment}
            >
              <Input
                id="plan-current"
                inputMode="numeric"
                autoComplete="off"
                placeholder="1"
                disabled={structureLocked}
                invalid={Boolean(fieldError.currentInstallment)}
                {...errorProps('plan-current', fieldError.currentInstallment)}
                {...register('currentInstallment')}
              />
            </Field>
          )}
          <Field
            id="plan-rate"
            label={t('settings:plans.monthlyRateInput')}
            hint={rateRequired ? undefined : t('settings:accounts.optional')}
            error={fieldError.monthlyRate}
          >
            <Input
              id="plan-rate"
              inputMode="decimal"
              autoComplete="off"
              placeholder="2,1155"
              invalid={Boolean(fieldError.monthlyRate)}
              {...errorProps('plan-rate', fieldError.monthlyRate)}
              {...register('monthlyRate')}
            />
          </Field>
        </div>
        <p className="text-body-sm text-ink-muted">
          {t('settings:plans.countHint', { min: MIN_INSTALLMENTS, max: MAX_INSTALLMENTS })}
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            id="plan-start"
            label={t(
              kind === 'REFINANCE' ? 'settings:plans.startRefinance' : 'settings:plans.startDate',
            )}
            error={fieldError.startDate}
          >
            <DateInput
              id="plan-start"
              max={today}
              disabled={structureLocked}
              invalid={Boolean(fieldError.startDate)}
              {...errorProps('plan-start', fieldError.startDate)}
              {...register('startDate')}
            />
          </Field>
          <Field
            id="plan-first-cut"
            label={t('settings:plans.firstStatement')}
            hint={t('settings:accounts.optional')}
          >
            <DateInput
              id="plan-first-cut"
              disabled={structureLocked}
              {...register('firstStatementDate')}
            />
          </Field>
        </div>
        <p className="text-body-sm text-ink-muted">{t('settings:plans.firstStatementHint')}</p>

        <div className="space-y-1">
          <Controller
            control={control}
            name="recognizeInstallments"
            render={({ field }) => (
              <Switch
                checked={field.value}
                onChange={field.onChange}
                disabled={structureLocked}
                label={t('settings:plans.recognize')}
              />
            )}
          />
          <p className="text-body-sm text-ink-muted">
            {t(
              kind === 'REFINANCE'
                ? 'settings:plans.recognizeHintRefinance'
                : 'settings:plans.recognizeHint',
            )}
          </p>
        </div>

        {saveError && (
          <p
            role="alert"
            className="rounded-sm bg-negative-soft px-3 py-2.5 text-body-sm text-negative"
          >
            {saveError}
          </p>
        )}
      </form>
      <ModalFooter>
        <Button
          variant="ghost"
          className="ml-auto"
          onClick={props.onCancel}
          disabled={isSubmitting}
        >
          {t('settings:plans.cancel')}
        </Button>
        <Button type="submit" form={PLAN_FORM_ID} loading={isSubmitting}>
          {t('settings:plans.save')}
        </Button>
      </ModalFooter>
    </>
  )
}
