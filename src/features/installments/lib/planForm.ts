import { z } from 'zod'

import {
  formatRateInput,
  MAX_MONTHLY_RATE,
  parseRateInput,
} from '@/features/settings/lib/accountForm'
import { formatAmountInput, parseAmountInput, toDateInputValue } from '@/lib/format'
import {
  CATEGORIES,
  MAX_INSTALLMENTS,
  MIN_INSTALLMENTS,
  PLAN_DESCRIPTION_MAX_LENGTH,
  type Account,
  type CreateInstallmentPlanInput,
  type InstallmentPlan,
  type InstallmentPlanKind,
  type UpdateInstallmentPlanInput,
} from '@/types'

import { billedBeforeFromCurrent, currentFromBilledBefore } from './planView'

export type PlanFormErrorCode =
  | 'descriptionRequired'
  | 'descriptionTooLong'
  | 'categoryRequired'
  | 'amountRequired'
  | 'amountInvalid'
  | 'amountPositive'
  | 'countInvalid'
  | 'currentInvalid'
  | 'rateRequired'
  | 'rateInvalid'
  | 'dateRequired'
  | 'dateFuture'

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/

export const isWhole = (value: string) => /^\d+$/.test(value.trim())

/** "36" between 2 and 48. */
export function parseInstallmentCount(value: string): number {
  return isWhole(value) && +value >= MIN_INSTALLMENTS && +value <= MAX_INSTALLMENTS ? +value : NaN
}

export const rateField = (required: boolean) =>
  z
    .string()
    .trim()
    .refine(value => !required || value !== '', { error: 'rateRequired' })
    .refine(
      value =>
        value === '' ||
        (!Number.isNaN(parseRateInput(value)) && parseRateInput(value) <= MAX_MONTHLY_RATE),
      { error: 'rateInvalid' },
    )

const amountField = (locale: string) =>
  z
    .string()
    .trim()
    .min(1, { error: 'amountRequired' })
    .refine(value => !Number.isNaN(parseAmountInput(value, locale)), { error: 'amountInvalid' })
    .refine(value => parseAmountInput(value, locale) > 0, { error: 'amountPositive' })

const pastDate = (today: string) =>
  z
    .string()
    .regex(DATE_KEY, { error: 'dateRequired' })
    .refine(value => value <= today, { error: 'dateFuture' })

/**
 * Create (from Mis productos: a purchase already in the statement or a term extension)
 * and edit (any plan). Error messages are codes (`PlanFormErrorCode`). The rate is
 * required only when the card has no default one. Each recognized installment takes the
 * plan's category, so it's required when they count as expenses (and on a PURCHASE).
 */
export function createPlanSchema(locale: string, today: string, rateRequired: boolean) {
  return z
    .object({
      kind: z.enum(['PURCHASE', 'LEGACY', 'REFINANCE']),
      description: z
        .string()
        .trim()
        .min(1, { error: 'descriptionRequired' })
        .max(PLAN_DESCRIPTION_MAX_LENGTH, { error: 'descriptionTooLong' }),
      category: z.union([z.enum(CATEGORIES), z.literal('')]),
      principal: amountField(locale),
      installmentCount: z
        .string()
        .refine(value => !Number.isNaN(parseInstallmentCount(value)), { error: 'countInvalid' }),
      /** "Cuota actual según el extracto"; '' = none paid before. */
      currentInstallment: z
        .string()
        .refine(value => value.trim() === '' || (isWhole(value) && +value >= 1), {
          error: 'currentInvalid',
        }),
      monthlyRate: rateField(rateRequired),
      startDate: pastDate(today),
      /** '' = the backend's default (the first cut since the purchase). */
      firstStatementDate: z.union([z.literal(''), z.string().regex(DATE_KEY)]),
      recognizeInstallments: z.boolean(),
    })
    .refine(
      values =>
        values.category !== '' || (!values.recognizeInstallments && values.kind !== 'PURCHASE'),
      {
        path: ['category'],
        error: 'categoryRequired',
      },
    )
    .refine(
      values =>
        values.currentInstallment.trim() === '' ||
        Number.isNaN(parseInstallmentCount(values.installmentCount)) ||
        +values.currentInstallment <= parseInstallmentCount(values.installmentCount),
      { path: ['currentInstallment'], error: 'currentInvalid' },
    )
}

export type PlanFormValues = z.input<ReturnType<typeof createPlanSchema>>

/** The card's default rate, for a new plan ('' when it has none). */
export function cardRateInput(card: Pick<Account, 'creditCard'> | undefined, locale: string) {
  const rate = card?.creditCard?.defaultMonthlyRate
  return rate === null || rate === undefined ? '' : formatRateInput(rate, locale)
}

/** A new plan from Mis productos. A term extension isn't new spending by default. */
export function newPlanDefaults(
  kind: Exclude<InstallmentPlanKind, 'PURCHASE'>,
  card: Pick<Account, 'creditCard'> | undefined,
  locale: string,
): PlanFormValues {
  return {
    kind,
    description: '',
    category: '',
    principal: '',
    installmentCount: '',
    currentInstallment: '',
    monthlyRate: cardRateInput(card, locale),
    startDate: '',
    firstStatementDate: '',
    recognizeInstallments: kind !== 'REFINANCE',
  }
}

export function planFormValuesOf(plan: InstallmentPlan, locale: string): PlanFormValues {
  return {
    kind: plan.kind,
    description: plan.description,
    category: plan.category ?? '',
    principal: formatAmountInput(plan.principal, locale),
    installmentCount: String(plan.installmentCount),
    currentInstallment:
      plan.billedBeforeTracking > 0
        ? String(currentFromBilledBefore(plan.billedBeforeTracking))
        : '',
    monthlyRate: formatRateInput(plan.monthlyRate, locale),
    startDate: plan.startDate,
    firstStatementDate: plan.firstStatementDate,
    recognizeInstallments: plan.recognizeInstallments,
  }
}

/** POST body from validated values; the backend fills what's left empty. */
export function toCreatePlanInput(
  values: PlanFormValues,
  accountId: string,
  locale: string,
): CreateInstallmentPlanInput {
  const current = values.currentInstallment.trim()
  return {
    accountId,
    kind: values.kind,
    description: values.description.trim(),
    ...(values.category ? { category: values.category } : {}),
    principal: parseAmountInput(values.principal, locale),
    installmentCount: parseInstallmentCount(values.installmentCount),
    ...(values.monthlyRate.trim() ? { monthlyRate: parseRateInput(values.monthlyRate) } : {}),
    startDate: values.startDate,
    ...(values.firstStatementDate ? { firstStatementDate: values.firstStatementDate } : {}),
    ...(current ? { billedBeforeTracking: billedBeforeFromCurrent(+current) } : {}),
    recognizeInstallments: values.recognizeInstallments,
  }
}

type Dirty = Partial<Record<keyof PlanFormValues, boolean | undefined>>

/**
 * PATCH body with only what changed. With recognized installments (or settled) only
 * description, category and rate can go: the structure stays as it is (the form
 * disables those fields; this is the safety net).
 */
export function toUpdatePlanInput(
  values: PlanFormValues,
  dirty: Dirty,
  locale: string,
  canEditStructure: boolean,
): UpdateInstallmentPlanInput {
  const input: UpdateInstallmentPlanInput = {
    ...(dirty.description ? { description: values.description.trim() } : {}),
    ...(dirty.category ? { category: values.category === '' ? null : values.category } : {}),
    ...(dirty.monthlyRate && values.monthlyRate.trim()
      ? { monthlyRate: parseRateInput(values.monthlyRate) }
      : {}),
  }
  if (!canEditStructure) return input
  return {
    ...input,
    ...(dirty.principal ? { principal: parseAmountInput(values.principal, locale) } : {}),
    ...(dirty.installmentCount
      ? { installmentCount: parseInstallmentCount(values.installmentCount) }
      : {}),
    ...(dirty.startDate ? { startDate: values.startDate } : {}),
    ...(dirty.firstStatementDate && values.firstStatementDate
      ? { firstStatementDate: values.firstStatementDate }
      : {}),
    ...(dirty.currentInstallment
      ? {
          billedBeforeTracking: values.currentInstallment.trim()
            ? billedBeforeFromCurrent(+values.currentInstallment)
            : 0,
        }
      : {}),
    ...(dirty.recognizeInstallments ? { recognizeInstallments: values.recognizeInstallments } : {}),
  }
}

/**
 * A purchase dated before the card's anchor is already inside the anchored balance:
 * as a PURCHASE it would count twice (the backend answers 400). The anchor sits at
 * 00:00 Bogotá of the day after the statement, so any day before that one is inside.
 */
export function isBeforeCardAnchor(
  startDate: string,
  card: Pick<Account, 'initialBalanceDate'> | undefined,
): boolean {
  if (!card?.initialBalanceDate || !DATE_KEY.test(startDate)) return false
  return startDate < toDateInputValue(card.initialBalanceDate)
}
