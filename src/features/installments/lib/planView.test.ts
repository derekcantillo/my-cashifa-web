import { AxiosError, AxiosHeaders } from 'axios'
import { describe, expect, it } from 'vitest'

import { apiErrorMessage, type ApiErrorMessages } from '@/lib/apiError'
import {
  INSTALLMENT_STATES,
  type InstallmentPlanDetail,
  type InstallmentScheduleItem,
  type InstallmentState,
} from '@/types'

import {
  billedBeforeFromCurrent,
  currentFromBilledBefore,
  installmentAction,
  nextInstallment,
  pendingInstallments,
  planErrorMessages,
  planLocks,
  planProgress,
  plansByAccount,
  settlementPreview,
  splitPlans,
  STATE_TONES,
} from './planView'

function item(
  number: number,
  state: InstallmentState,
  principal = 100_000,
): InstallmentScheduleItem {
  return {
    number,
    statementDate: `2026-${String(number).padStart(2, '0')}-30`,
    dueDate: `2026-${String(number + 1).padStart(2, '0')}-17`,
    principal,
    estimatedInterest: 1_000,
    state,
    transactionId: state === 'RECOGNIZED' ? `tx_${number}` : null,
    recognizedAmount: state === 'RECOGNIZED' ? principal : null,
  }
}

/** A 6-installment plan: 1 paid before tracking, 2 recognized, 3–4 pending, 5–6 future. */
function plan(overrides: Partial<InstallmentPlanDetail> = {}): InstallmentPlanDetail {
  return {
    id: 'plan_1',
    accountId: 'card',
    account: { id: 'card', name: 'TC VISA' },
    kind: 'PURCHASE',
    description: 'Portátil',
    category: 'PERSONAL',
    principal: 600_000,
    installmentCount: 6,
    monthlyRate: 2.1155,
    effectiveAnnualRate: 28.56,
    startDate: '2026-01-10',
    firstStatementDate: '2026-01-30',
    billedBeforeTracking: 1,
    recognizeInstallments: true,
    status: 'ACTIVE',
    settledAt: null,
    installmentAmount: 100_000,
    currentInstallment: 4,
    remainingPrincipal: 200_000,
    estimatedRemainingInterest: 2_000,
    financedPurchaseTransactionId: 'tx_purchase',
    createdAt: '2026-01-10T17:00:00.000Z',
    updatedAt: '2026-01-10T17:00:00.000Z',
    schedule: [
      item(1, 'BILLED_BEFORE_TRACKING'),
      item(2, 'RECOGNIZED'),
      item(3, 'PENDING'),
      item(4, 'PENDING'),
      item(5, 'FUTURE'),
      item(6, 'FUTURE', 100_000.04),
    ],
    ...overrides,
  }
}

describe('schedule states', () => {
  it('only a pending installment (action) and a recognized one (done) get a color', () => {
    const colored = INSTALLMENT_STATES.filter(state => STATE_TONES[state] !== 'neutral')
    expect(colored).toEqual(['RECOGNIZED', 'PENDING'])
    expect(STATE_TONES.PENDING).toBe('warning')
  })

  it('pending installments can be registered and recognized ones undone', () => {
    const running = plan()
    expect(running.schedule.map(row => installmentAction(running, row))).toEqual([
      null,
      'undo',
      'register',
      'register',
      null,
      null,
    ])
    expect(pendingInstallments(running).map(row => row.number)).toEqual([3, 4])
  })

  it('a settled plan offers nothing per installment: its settlement is undone as a whole', () => {
    const settled = plan({ status: 'SETTLED' })
    expect(settled.schedule.every(row => installmentAction(settled, row) === null)).toBe(true)
  })
})

describe('progress and next installment', () => {
  it('reads "4/6" from the backend\'s billed count', () => {
    expect(planProgress(plan())).toEqual({ current: 4, total: 6, percent: (4 / 6) * 100 })
  })

  it('the next one is the first not billed yet, straight from the schedule', () => {
    expect(nextInstallment(plan())?.number).toBe(5)
    // The last one keeps its own principal (it absorbs the rounding).
    expect(nextInstallment(plan({ currentInstallment: 5 }))?.principal).toBe(100_000.04)
  })

  it('there is none once every installment is billed or the plan is settled', () => {
    expect(nextInstallment(plan({ currentInstallment: 6 }))).toBeNull()
    expect(nextInstallment(plan({ status: 'SETTLED' }))).toBeNull()
  })

  it('"cuota actual según el extracto" 9 means 8 paid before tracking', () => {
    expect(billedBeforeFromCurrent(9)).toBe(8)
    expect(billedBeforeFromCurrent(1)).toBe(0)
    expect(currentFromBilledBefore(8)).toBe(9)
  })
})

describe('locks', () => {
  it('with a recognized installment only description, category and rate change, and it cannot be deleted', () => {
    expect(planLocks(plan())).toEqual({
      hasRecognized: true,
      canEditStructure: false,
      canDelete: false,
      canSettle: true,
      canUnsettle: false,
    })
  })

  it('without recognized installments everything can change and it can be deleted', () => {
    const fresh = plan({
      schedule: [item(1, 'PENDING'), item(2, 'FUTURE')],
    })
    expect(planLocks(fresh)).toMatchObject({ canEditStructure: true, canDelete: true })
  })

  it('a settled plan keeps its structure and can only undo the settlement', () => {
    const settled = plan({
      status: 'SETTLED',
      schedule: [item(1, 'BILLED_BEFORE_TRACKING'), item(2, 'SETTLED')],
    })
    expect(planLocks(settled)).toMatchObject({
      canEditStructure: false,
      canDelete: true,
      canSettle: false,
      canUnsettle: true,
    })
  })

  it('a finished plan has nothing left to settle', () => {
    expect(planLocks(plan({ status: 'FINISHED' })).canSettle).toBe(false)
  })
})

describe('settlement preview', () => {
  it('registers every tracked installment not recognized yet, billed or not', () => {
    expect(settlementPreview(plan())).toEqual({ count: 4, amount: 400_000.04, from: 3 })
  })

  it('registers nothing when the installments do not count as expenses', () => {
    expect(
      settlementPreview(
        plan({
          recognizeInstallments: false,
          schedule: [item(1, 'NOT_RECOGNIZED'), item(2, 'NOT_RECOGNIZED')],
        }),
      ),
    ).toEqual({ count: 0, amount: 0, from: null })
  })
})

describe('lists', () => {
  it('running plans first, finished and settled apart', () => {
    const plans = [
      plan({ id: 'a', status: 'FINISHED' }),
      plan({ id: 'b' }),
      plan({ id: 'c', status: 'SETTLED' }),
    ]
    const { active, closed } = splitPlans(plans)
    expect(active.map(p => p.id)).toEqual(['b'])
    expect(closed.map(p => p.id)).toEqual(['a', 'c'])
  })

  it('groups plans by card', () => {
    const grouped = plansByAccount([
      plan({ id: 'a', accountId: 'visa' }),
      plan({ id: 'b', accountId: 'davivienda' }),
      plan({ id: 'c', accountId: 'visa' }),
    ])
    expect(grouped.get('visa')?.map(p => p.id)).toEqual(['a', 'c'])
    expect(grouped.get('davivienda')?.map(p => p.id)).toEqual(['b'])
  })
})

function httpError(status: number) {
  const config = { headers: new AxiosHeaders() }
  return new AxiosError('Request failed', 'ERR_BAD_REQUEST', config, null, {
    status,
    statusText: '',
    headers: {},
    config,
    data: { statusCode: status },
  })
}

describe('error messages by action and status', () => {
  const generic: ApiErrorMessages = {
    conflict: 'generic 409',
    validation: 'generic 400',
    notFound: 'generic 404',
    unknown: 'generic',
  }
  const message = (action: Parameters<typeof planErrorMessages>[0], status: number) =>
    apiErrorMessage(
      httpError(status),
      planErrorMessages(action, generic, key => key),
    )

  it('a 400 on delete means it still has recognized installments', () => {
    expect(message('remove', 400)).toBe('deleteRecognized')
  })

  it('register: 409 already recognized or settled, 400 not billed yet', () => {
    expect(message('register', 409)).toBe('registerConflict')
    expect(message('register', 400)).toBe('registerValidation')
  })

  it('undo: 404 not recognized anymore, 409 it holds the settlement', () => {
    expect(message('undo', 404)).toBe('undoGone')
    expect(message('undo', 409)).toBe('undoSettlement')
  })

  it('update: 400 structure with recognized installments, 409 settled', () => {
    expect(message('update', 400)).toBe('updateValidation')
    expect(message('update', 409)).toBe('updateSettled')
  })

  it('settle and unsettle explain their 409; anything unmapped stays generic', () => {
    expect(message('settle', 409)).toBe('settleConflict')
    expect(message('unsettle', 409)).toBe('unsettleConflict')
    expect(message('create', 404)).toBe('generic 404')
    expect(message('create', 500)).toBe('actionFailed')
  })
})
