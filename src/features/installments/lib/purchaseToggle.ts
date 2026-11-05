import { MAX_MONTHLY_RATE, parseRateInput } from '@/features/settings/lib/accountForm'
import {
  PLAN_DESCRIPTION_MAX_LENGTH,
  type Account,
  type Category,
  type CreateInstallmentPlanInput,
} from '@/types'

import { cardRateInput, isWhole, parseInstallmentCount, type PlanFormErrorCode } from './planForm'
import { billedBeforeFromCurrent } from './planView'

/** The fields "A cuotas" adds to a new card expense. */
export interface InstallmentToggleValues {
  installmentCount: string
  monthlyRate: string
  /** "Compra anterior": already in the statement → LEGACY. */
  legacy: boolean
  /** LEGACY only: "Cuota actual según el extracto" ('' = 1). */
  currentInstallment: string
  /** LEGACY only: off when the purchase is already registered as an expense. */
  recognizeInstallments: boolean
}

/** Off, with the card's rate ready (the plan's rate defaults to it). */
export function installmentToggleDefaults(
  card: Pick<Account, 'creditCard'> | undefined,
  locale: string,
): InstallmentToggleValues {
  return {
    installmentCount: '',
    monthlyRate: cardRateInput(card, locale),
    legacy: false,
    currentInstallment: '',
    recognizeInstallments: true,
  }
}

/**
 * A card expense with "A cuotas" on becomes a plan instead of a movement: a PURCHASE
 * (the backend writes the FINANCED_PURCHASE: card debt, not spending) or, for
 * "Compra anterior", a LEGACY (no movement: it's already in the statement). The note
 * names the plan; without one, the category's name does.
 */
export function toPurchasePlanInput(
  movement: {
    accountId: string
    amount: number
    category: Category
    date: string
    note: string
  },
  toggle: InstallmentToggleValues,
  categoryName: string,
): CreateInstallmentPlanInput {
  const current = toggle.currentInstallment.trim()
  const description = (movement.note.trim() || categoryName).slice(0, PLAN_DESCRIPTION_MAX_LENGTH)
  return {
    accountId: movement.accountId,
    kind: toggle.legacy ? 'LEGACY' : 'PURCHASE',
    description,
    category: movement.category,
    principal: movement.amount,
    installmentCount: parseInstallmentCount(toggle.installmentCount),
    ...(toggle.monthlyRate.trim() ? { monthlyRate: parseRateInput(toggle.monthlyRate) } : {}),
    startDate: movement.date,
    ...(toggle.legacy && current
      ? { billedBeforeTracking: billedBeforeFromCurrent(+current) }
      : {}),
    ...(toggle.legacy ? { recognizeInstallments: toggle.recognizeInstallments } : {}),
  }
}

export type ToggleField = 'installmentCount' | 'monthlyRate' | 'currentInstallment' | 'legacy'
export type ToggleErrorCode = PlanFormErrorCode | 'beforeAnchor'

/**
 * Errors of the "A cuotas" fields (none: `{}`). A new purchase dated before the card's
 * anchor is already inside its debt: it has to be a "Compra anterior" (the backend
 * answers 400 otherwise).
 */
export function validateInstallmentToggle(
  toggle: InstallmentToggleValues,
  { rateRequired, beforeAnchor }: { rateRequired: boolean; beforeAnchor: boolean },
): Partial<Record<ToggleField, ToggleErrorCode>> {
  const errors: Partial<Record<ToggleField, ToggleErrorCode>> = {}
  const count = parseInstallmentCount(toggle.installmentCount)
  if (Number.isNaN(count)) errors.installmentCount = 'countInvalid'
  const rate = toggle.monthlyRate.trim()
  if (!rate && rateRequired) errors.monthlyRate = 'rateRequired'
  else if (rate && (Number.isNaN(parseRateInput(rate)) || parseRateInput(rate) > MAX_MONTHLY_RATE))
    errors.monthlyRate = 'rateInvalid'
  const current = toggle.currentInstallment.trim()
  if (
    toggle.legacy &&
    current &&
    (!isWhole(current) || +current < 1 || (!Number.isNaN(count) && +current > count))
  )
    errors.currentInstallment = 'currentInvalid'
  if (!toggle.legacy && beforeAnchor) errors.legacy = 'beforeAnchor'
  return errors
}

/**
 * Whether a new expense with this account can go "A cuotas": only a credit card, and
 * only once it has its cut and payment days (they set every installment's dates).
 */
export function installmentToggleState(
  account: Pick<Account, 'type' | 'creditCard'> | undefined,
): 'available' | 'needsCycle' | 'none' {
  if (account?.type !== 'CREDIT_CARD') return 'none'
  const card = account.creditCard
  return (card?.statementDay ?? null) !== null && (card?.paymentDueDay ?? null) !== null
    ? 'available'
    : 'needsCycle'
}
