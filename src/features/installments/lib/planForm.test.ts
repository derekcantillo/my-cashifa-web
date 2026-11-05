import { describe, expect, it, vi } from 'vitest'

import type { InstallmentPlan } from '@/types'

import {
  createPlanSchema,
  isBeforeCardAnchor,
  newPlanDefaults,
  planFormValuesOf,
  toCreatePlanInput,
  toUpdatePlanInput,
  type PlanFormValues,
} from './planForm'

vi.mock('@/i18n', () => ({ default: { resolvedLanguage: 'es' } }))

const LOCALE = 'es-CO'
const TODAY = '2026-11-05'
const CARD = { creditCard: { defaultMonthlyRate: 2.1155 } } as const

function errorsOf(values: PlanFormValues, rateRequired = false) {
  const result = createPlanSchema(LOCALE, TODAY, rateRequired).safeParse(values)
  return result.success
    ? {}
    : Object.fromEntries(result.error.issues.map(issue => [issue.path[0], issue.message]))
}

const LEGACY: PlanFormValues = {
  ...newPlanDefaults('LEGACY', CARD as never, LOCALE),
  description: 'Celular',
  category: 'PERSONAL',
  principal: '2.400.000',
  installmentCount: '24',
  currentInstallment: '9',
  startDate: '2026-02-12',
}

describe('plan form defaults', () => {
  it("a new plan starts with the card's rate; a term extension isn't spending by default", () => {
    expect(newPlanDefaults('LEGACY', CARD as never, LOCALE)).toMatchObject({
      monthlyRate: '2,1155',
      recognizeInstallments: true,
    })
    expect(newPlanDefaults('REFINANCE', undefined, LOCALE)).toMatchObject({
      monthlyRate: '',
      recognizeInstallments: false,
    })
  })
})

describe('plan form validation', () => {
  it('accepts a purchase already in the statement', () => {
    expect(errorsOf(LEGACY)).toEqual({})
  })

  it('needs a category when installments count as expenses, not otherwise', () => {
    expect(errorsOf({ ...LEGACY, category: '' })).toEqual({ category: 'categoryRequired' })
    expect(
      errorsOf({ ...LEGACY, kind: 'REFINANCE', category: '', recognizeInstallments: false }),
    ).toEqual({})
  })

  it('checks the count (2–48) and the current installment against it', () => {
    expect(errorsOf({ ...LEGACY, installmentCount: '1' })).toEqual({
      installmentCount: 'countInvalid',
    })
    expect(errorsOf({ ...LEGACY, installmentCount: '49' })).toEqual({
      installmentCount: 'countInvalid',
    })
    expect(errorsOf({ ...LEGACY, currentInstallment: '25' })).toEqual({
      currentInstallment: 'currentInvalid',
    })
    expect(errorsOf({ ...LEGACY, currentInstallment: '0' })).toEqual({
      currentInstallment: 'currentInvalid',
    })
  })

  it('asks for a rate only when the card has none', () => {
    expect(errorsOf({ ...LEGACY, monthlyRate: '' })).toEqual({})
    expect(errorsOf({ ...LEGACY, monthlyRate: '' }, true)).toEqual({
      monthlyRate: 'rateRequired',
    })
    expect(errorsOf({ ...LEGACY, monthlyRate: '2,12345' })).toEqual({
      monthlyRate: 'rateInvalid',
    })
  })

  it('rejects a future start date', () => {
    expect(errorsOf({ ...LEGACY, startDate: '2026-11-06' })).toEqual({ startDate: 'dateFuture' })
  })
})

describe('plan requests', () => {
  it('"9/24" sends 8 installments paid before tracking, and leaves the rest to the backend', () => {
    expect(toCreatePlanInput({ ...LEGACY, monthlyRate: '' }, 'card', LOCALE)).toEqual({
      accountId: 'card',
      kind: 'LEGACY',
      description: 'Celular',
      category: 'PERSONAL',
      principal: 2_400_000,
      installmentCount: 24,
      startDate: '2026-02-12',
      billedBeforeTracking: 8,
      recognizeInstallments: true,
    })
  })

  const PLAN: InstallmentPlan = {
    id: 'plan_1',
    accountId: 'card',
    account: { id: 'card', name: 'TC VISA' },
    kind: 'REFINANCE',
    description: 'Ampliación de plazo',
    category: null,
    principal: 2_016_132.08,
    installmentCount: 12,
    monthlyRate: 1.9,
    effectiveAnnualRate: 25.34,
    startDate: '2026-04-30',
    firstStatementDate: '2026-04-30',
    billedBeforeTracking: 6,
    recognizeInstallments: false,
    status: 'ACTIVE',
    settledAt: null,
    installmentAmount: 168_011.01,
    currentInstallment: 7,
    remainingPrincipal: 840_055.05,
    estimatedRemainingInterest: 50_000,
    financedPurchaseTransactionId: null,
    createdAt: '2026-11-04T00:00:00.000Z',
    updatedAt: '2026-11-04T00:00:00.000Z',
  }

  it('an existing plan reads back as the form showed it ("cuota actual" 7)', () => {
    expect(planFormValuesOf(PLAN, LOCALE)).toMatchObject({
      principal: '2.016.132,08',
      currentInstallment: '7',
      monthlyRate: '1,9',
      category: '',
    })
  })

  it('PATCH sends only what changed', () => {
    const values = { ...planFormValuesOf(PLAN, LOCALE), description: 'Ampliación VISA' }
    expect(toUpdatePlanInput(values, { description: true }, LOCALE, true)).toEqual({
      description: 'Ampliación VISA',
    })
  })

  it('with recognized installments the structure never goes, even if the form changed it', () => {
    const values = {
      ...planFormValuesOf(PLAN, LOCALE),
      installmentCount: '24',
      monthlyRate: '2',
      category: 'DEBT' as const,
    }
    expect(
      toUpdatePlanInput(
        values,
        { installmentCount: true, monthlyRate: true, category: true },
        LOCALE,
        false,
      ),
    ).toEqual({ monthlyRate: 2, category: 'DEBT' })
  })

  it('clearing the category sends null; clearing "cuota actual" sends 0', () => {
    const values = {
      ...planFormValuesOf(PLAN, LOCALE),
      category: '' as const,
      currentInstallment: '',
    }
    expect(
      toUpdatePlanInput(values, { category: true, currentInstallment: true }, LOCALE, true),
    ).toEqual({ category: null, billedBeforeTracking: 0 })
  })
})

describe('purchase before the card anchor', () => {
  // Anchored to the 31/10 statement: the anchor is 00:00 Bogotá of 1/11.
  const card = { initialBalanceDate: '2026-11-01T05:00:00.000Z' }

  it('anything up to the cut day is already inside the anchored debt', () => {
    expect(isBeforeCardAnchor('2026-10-31', card)).toBe(true)
    expect(isBeforeCardAnchor('2026-11-01', card)).toBe(false)
  })

  it('a card without an anchor takes any purchase', () => {
    expect(isBeforeCardAnchor('2020-01-01', { initialBalanceDate: null })).toBe(false)
  })
})
