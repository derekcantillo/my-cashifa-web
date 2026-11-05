import { describe, expect, it } from 'vitest'

import { TRANSACTION_TYPES } from '@/types'

import { isFinancedPurchase, isPlanMovement } from './installments'

describe('installment plan movements', () => {
  it('only FINANCED_PURCHASE is a purchase in installments', () => {
    expect(TRANSACTION_TYPES.filter(type => isFinancedPurchase({ type }))).toEqual([
      'FINANCED_PURCHASE',
    ])
  })

  it('the plan owns its financed purchase and every recognized installment', () => {
    expect(isPlanMovement({ type: 'FINANCED_PURCHASE', installmentPlanId: 'plan_1' })).toBe(true)
    // A recognized installment is an EXPENSE linked to the plan.
    expect(isPlanMovement({ type: 'EXPENSE', installmentPlanId: 'plan_1' })).toBe(true)
    // Locked even if an old backend didn't send the plan id.
    expect(isPlanMovement({ type: 'FINANCED_PURCHASE', installmentPlanId: null })).toBe(true)
  })

  it('a plain expense paid with the card stays editable', () => {
    expect(isPlanMovement({ type: 'EXPENSE', installmentPlanId: null })).toBe(false)
    expect(isPlanMovement({ type: 'TRANSFER', installmentPlanId: null })).toBe(false)
  })
})
