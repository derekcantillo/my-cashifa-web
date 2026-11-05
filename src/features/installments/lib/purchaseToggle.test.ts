import { describe, expect, it, vi } from 'vitest'

import type { CreditCardState } from '@/types'

import {
  installmentToggleDefaults,
  installmentToggleState,
  toPurchasePlanInput,
  validateInstallmentToggle,
  type InstallmentToggleValues,
} from './purchaseToggle'

vi.mock('@/i18n', () => ({ default: { resolvedLanguage: 'es' } }))

const CARD: CreditCardState = {
  configured: true,
  creditLimit: 4_300_000,
  statementDay: 31,
  paymentDueDay: 17,
  defaultMonthlyRate: 2.1155,
  defaultEffectiveAnnualRate: 28.56,
  debt: 0,
  available: 4_300_000,
  overLimit: 0,
  nextStatementDate: '2026-11-30',
  nextPaymentDate: '2026-12-17',
  activePlans: 0,
  remainingInstallmentPrincipal: 0,
}
const card = (creditCard: Partial<CreditCardState> = {}) => ({
  type: 'CREDIT_CARD' as const,
  creditCard: { ...CARD, ...creditCard },
})

const MOVEMENT = {
  accountId: 'visa',
  amount: 3_600_000,
  category: 'PERSONAL' as const,
  date: '2026-11-05',
  note: 'Portátil',
}
const ON: InstallmentToggleValues = {
  ...installmentToggleDefaults(card(), 'es-CO'),
  installmentCount: '36',
}

describe('"A cuotas" availability', () => {
  it('only a card, and only once it has cut and payment days', () => {
    expect(installmentToggleState(card())).toBe('available')
    expect(installmentToggleState(card({ paymentDueDay: null }))).toBe('needsCycle')
    expect(installmentToggleState({ type: 'SAVINGS_ACCOUNT', creditCard: null })).toBe('none')
    expect(installmentToggleState(undefined)).toBe('none')
  })

  it("starts off with the card's rate", () => {
    expect(installmentToggleDefaults(card(), 'es-CO')).toMatchObject({
      monthlyRate: '2,1155',
      legacy: false,
      recognizeInstallments: true,
    })
    expect(installmentToggleDefaults(card({ defaultMonthlyRate: null }), 'es-CO').monthlyRate).toBe(
      '',
    )
  })
})

describe('"A cuotas" requests', () => {
  it('a new purchase is a PURCHASE named by the note, with the rate typed', () => {
    expect(toPurchasePlanInput(MOVEMENT, ON, 'Personal')).toEqual({
      accountId: 'visa',
      kind: 'PURCHASE',
      description: 'Portátil',
      category: 'PERSONAL',
      principal: 3_600_000,
      installmentCount: 36,
      monthlyRate: 2.1155,
      startDate: '2026-11-05',
    })
  })

  it('without a note, the category names it; without a rate, the card decides', () => {
    expect(
      toPurchasePlanInput({ ...MOVEMENT, note: ' ' }, { ...ON, monthlyRate: '' }, 'Personal'),
    ).toMatchObject({ description: 'Personal' })
    expect(
      toPurchasePlanInput(MOVEMENT, { ...ON, monthlyRate: '' }, 'Personal'),
    ).not.toHaveProperty('monthlyRate')
  })

  it('"Compra anterior" is a LEGACY with its current installment and whether it counts', () => {
    expect(
      toPurchasePlanInput(
        MOVEMENT,
        { ...ON, legacy: true, currentInstallment: '9', recognizeInstallments: false },
        'Personal',
      ),
    ).toMatchObject({ kind: 'LEGACY', billedBeforeTracking: 8, recognizeInstallments: false })
  })
})

describe('"A cuotas" validation', () => {
  const check = (values: InstallmentToggleValues, beforeAnchor = false, rateRequired = false) =>
    validateInstallmentToggle(values, { rateRequired, beforeAnchor })

  it('needs 2 to 48 installments', () => {
    expect(check(ON)).toEqual({})
    expect(check({ ...ON, installmentCount: '' })).toEqual({ installmentCount: 'countInvalid' })
    expect(check({ ...ON, installmentCount: '60' })).toEqual({ installmentCount: 'countInvalid' })
  })

  it('needs a rate only when the card has none', () => {
    expect(check({ ...ON, monthlyRate: '' })).toEqual({})
    expect(check({ ...ON, monthlyRate: '' }, false, true)).toEqual({ monthlyRate: 'rateRequired' })
  })

  it('a purchase before the card anchor must be "Compra anterior"', () => {
    expect(check(ON, true)).toEqual({ legacy: 'beforeAnchor' })
    expect(check({ ...ON, legacy: true }, true)).toEqual({})
  })

  it('the current installment is between 1 and the count', () => {
    expect(check({ ...ON, legacy: true, currentInstallment: '37' })).toEqual({
      currentInstallment: 'currentInvalid',
    })
    expect(check({ ...ON, legacy: true, currentInstallment: '36' })).toEqual({})
  })
})
