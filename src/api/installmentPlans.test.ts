import { describe, expect, it } from 'vitest'

import { toInstallmentPlanDetail, toPendingInstallment } from './installmentPlans'

describe('installment plan mappers', () => {
  it('turns Decimal strings into numbers and keeps the schedule as the backend sent it', () => {
    const plan = toInstallmentPlanDetail({
      id: 'plan_1',
      accountId: 'card',
      account: { id: 'card', name: 'TC VISA' },
      kind: 'REFINANCE',
      description: 'Ampliación de plazo',
      category: null,
      principal: '2016132.08',
      installmentCount: 12,
      monthlyRate: 1.9,
      effectiveAnnualRate: 25.34,
      startDate: '2026-04-30',
      firstStatementDate: '2026-04-30',
      billedBeforeTracking: 6,
      recognizeInstallments: false,
      status: 'ACTIVE',
      settledAt: null,
      installmentAmount: '168011.01',
      currentInstallment: 7,
      remainingPrincipal: 840055.05,
      estimatedRemainingInterest: '50000',
      financedPurchaseTransactionId: null,
      createdAt: '2026-11-04T00:00:00.000Z',
      updatedAt: '2026-11-04T00:00:00.000Z',
      schedule: [
        {
          number: 7,
          statementDate: '2026-10-31',
          dueDate: '2026-11-17',
          principal: '168011.01',
          estimatedInterest: '19152.25',
          state: 'NOT_RECOGNIZED',
          transactionId: null,
          recognizedAmount: null,
        },
      ],
    })
    expect(plan).toMatchObject({
      category: null,
      principal: 2_016_132.08,
      installmentAmount: 168_011.01,
      estimatedRemainingInterest: 50_000,
      schedule: [{ number: 7, principal: 168_011.01, estimatedInterest: 19_152.25 }],
    })
  })

  it('a pending installment keeps its card and dates; an unknown category falls back to OTHER', () => {
    expect(
      toPendingInstallment({
        planId: 'plan_1',
        kind: 'PURCHASE',
        number: 3,
        installmentCount: 36,
        description: 'Portátil',
        category: 'SOMETHING_NEW',
        accountId: 'card',
        accountName: 'TC VISA',
        statementDate: '2026-10-31',
        dueDate: '2026-11-17',
        principal: '100000',
        estimatedInterest: 1986.45,
      }),
    ).toEqual({
      planId: 'plan_1',
      kind: 'PURCHASE',
      number: 3,
      installmentCount: 36,
      description: 'Portátil',
      category: 'OTHER',
      accountId: 'card',
      accountName: 'TC VISA',
      statementDate: '2026-10-31',
      dueDate: '2026-11-17',
      principal: 100_000,
      estimatedInterest: 1_986.45,
    })
  })
})
