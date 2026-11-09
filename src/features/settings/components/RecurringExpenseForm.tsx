import { zodResolver } from '@hookform/resolvers/zod'
import { useMemo, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'

import {
  AmountField,
  Button,
  CategoryPicker,
  ConfirmDeleteDialog,
  errorProps,
  Field,
  Input,
  ModalFooter,
  useModalClose,
  useModalUnsavedChanges,
} from '@/components/ui'
import {
  useCreateRecurringExpense,
  useDeleteRecurringExpense,
  useFormatters,
  useUpdateRecurringExpense,
} from '@/hooks'
import { formatAmountInput, parseAmountInput } from '@/lib/format'
import { useToastStore } from '@/store/toastStore'
import {
  CATEGORIES,
  type CreateRecurringExpenseInput,
  type RecurringExpense,
  type UpdateRecurringExpenseInput,
} from '@/types'

type ErrorCode =
  | 'nameRequired'
  | 'nameTooLong'
  | 'categoryRequired'
  | 'amountRequired'
  | 'amountInvalid'
  | 'amountPositive'
  | 'dayInvalid'

function createSchema(locale: string) {
  return z.object({
    name: z.string().trim().min(1, { error: 'nameRequired' }).max(120, { error: 'nameTooLong' }),
    category: z.enum(CATEGORIES, { error: 'categoryRequired' }),
    estimatedAmount: z
      .string()
      .trim()
      .min(1, { error: 'amountRequired' })
      .refine(value => !Number.isNaN(parseAmountInput(value, locale)), { error: 'amountInvalid' })
      .refine(value => parseAmountInput(value, locale) > 0, { error: 'amountPositive' }),
    // Required by the backend (CreateRecurringExpenseDto: integer 1–31).
    dayOfMonth: z
      .string()
      .trim()
      .refine(value => /^\d{1,2}$/.test(value) && Number(value) >= 1 && Number(value) <= 31, {
        error: 'dayInvalid',
      }),
  })
}

type FormValues = z.infer<ReturnType<typeof createSchema>>

const RECURRING_FORM_ID = 'recurring-expense-form'

interface RecurringExpenseFormProps {
  expense?: RecurringExpense
  onDone: () => void
}

export function RecurringExpenseForm({ expense, onDone }: RecurringExpenseFormProps) {
  const { t } = useTranslation(['settings', 'common'])
  const { locale } = useFormatters()
  const create = useCreateRecurringExpense()
  const update = useUpdateRecurringExpense()
  const remove = useDeleteRecurringExpense()
  const pushToast = useToastStore(state => state.push)
  const requestClose = useModalClose()
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const schema = useMemo(() => createSchema(locale), [locale])

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, dirtyFields, isDirty, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: expense
      ? {
          name: expense.name,
          category: expense.category,
          estimatedAmount: formatAmountInput(expense.estimatedAmount, locale),
          dayOfMonth: String(expense.dayOfMonth),
        }
      : { name: '', estimatedAmount: '', dayOfMonth: '' },
  })
  useModalUnsavedChanges(isDirty && !isSubmitting)

  const onSubmit = async (values: FormValues) => {
    const estimatedAmount = parseAmountInput(values.estimatedAmount, locale)
    const dayOfMonth = Number(values.dayOfMonth)
    if (!expense) {
      const input: CreateRecurringExpenseInput = {
        name: values.name,
        category: values.category,
        estimatedAmount,
        dayOfMonth,
      }
      await create.mutateAsync(input)
      pushToast(t('recurring.saved'))
    } else {
      const input: UpdateRecurringExpenseInput = {
        ...(dirtyFields.name ? { name: values.name } : {}),
        ...(dirtyFields.category ? { category: values.category } : {}),
        ...(dirtyFields.estimatedAmount ? { estimatedAmount } : {}),
        ...(dirtyFields.dayOfMonth ? { dayOfMonth } : {}),
      }
      if (Object.keys(input).length > 0) {
        await update.mutateAsync({ id: expense.id, input })
        pushToast(t('recurring.saved'))
      }
    }
    onDone()
  }

  const onDelete = async () => {
    if (!expense) return
    await remove.mutateAsync(expense.id)
    pushToast(t('recurring.deleted'))
    onDone()
  }

  const errorText = (code: string | undefined) =>
    code ? t(`recurring.errors.${code as ErrorCode}`) : null
  const nameError = errorText(errors.name?.message)
  const categoryError = errorText(errors.category?.message)
  const amountError = errorText(errors.estimatedAmount?.message)
  const dayError = errorText(errors.dayOfMonth?.message)
  const mutation = expense ? update : create
  const isBusy = isSubmitting || remove.isPending

  return (
    <>
      <form
        id={RECURRING_FORM_ID}
        noValidate
        onSubmit={event => void handleSubmit(onSubmit)(event).catch(() => undefined)}
        className="space-y-5"
      >
        <Field id="recurring-name" label={t('recurring.name')} error={nameError}>
          <Input
            id="recurring-name"
            autoComplete="off"
            placeholder={t('recurring.namePlaceholder')}
            invalid={Boolean(nameError)}
            {...errorProps('recurring-name', nameError)}
            {...register('name')}
          />
        </Field>

        <CategoryPicker
          id="recurring-category"
          legend={t('recurring.category')}
          registration={register('category')}
          error={categoryError}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="recurring-amount" label={t('recurring.estimatedAmount')} error={amountError}>
            <Controller
              control={control}
              name="estimatedAmount"
              render={({ field }) => (
                <AmountField
                  id="recurring-amount"
                  ref={field.ref}
                  name={field.name}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  placeholder="0"
                  invalid={Boolean(amountError)}
                  {...errorProps('recurring-amount', amountError)}
                />
              )}
            />
          </Field>
          <Field id="recurring-day" label={t('recurring.dayOfMonth')} error={dayError}>
            <Input
              id="recurring-day"
              type="number"
              min={1}
              max={31}
              step={1}
              inputMode="numeric"
              invalid={Boolean(dayError)}
              {...errorProps('recurring-day', dayError)}
              {...register('dayOfMonth')}
            />
          </Field>
        </div>

        {mutation.isError && (
          <p
            role="alert"
            className="rounded-sm bg-negative-soft px-3 py-2.5 text-body-sm text-negative"
          >
            {t('recurring.saveError')}
          </p>
        )}
      </form>

      <ModalFooter>
        {expense && (
          <Button
            variant="danger-ghost"
            className="-ml-2"
            onClick={() => setConfirmingDelete(true)}
            disabled={isBusy}
          >
            {t('common:common.delete')}
          </Button>
        )}
        <Button variant="ghost" className="ml-auto" onClick={requestClose} disabled={isBusy}>
          {t('common:common.cancel')}
        </Button>
        <Button type="submit" form={RECURRING_FORM_ID} loading={isSubmitting}>
          {t('common:common.save')}
        </Button>
      </ModalFooter>

      {confirmingDelete && expense && (
        <ConfirmDeleteDialog
          title={t('recurring.deleteConfirm')}
          confirmLabel={t('common:common.delete')}
          isPending={remove.isPending}
          error={remove.isError ? t('recurring.deleteError') : null}
          onConfirm={() => void onDelete().catch(() => undefined)}
          onCancel={() => setConfirmingDelete(false)}
        >
          <p>{t('recurring.deleteHint', { name: expense.name })}</p>
        </ConfirmDeleteDialog>
      )}
    </>
  )
}
