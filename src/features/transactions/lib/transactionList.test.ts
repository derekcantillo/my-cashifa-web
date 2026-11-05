import { describe, expect, it, vi } from 'vitest'

import type { Transaction, TransactionType } from '@/types'

import {
  categoriesOf,
  countByDirection,
  groupByDay,
  matchesDirection,
  matchesSearchAndCategory,
} from './transactionList'

vi.mock('@/i18n', () => ({ default: { resolvedLanguage: 'es' } }))

const STAMP = '2026-10-04T17:00:00.000Z'

function tx(id: string, type: TransactionType, amount: number): Transaction {
  return {
    id,
    type,
    category: type === 'TRANSFER' ? 'OTHER' : 'FOOD',
    amount,
    transactionDate: STAMP,
    description: null,
    tags: [],
    accountId: 'acc_savings',
    account: {
      id: 'acc_savings',
      name: 'Ahorros Bancolombia',
      type: 'DEBIT_CARD',
      createdAt: STAMP,
      updatedAt: STAMP,
    },
    toAccountId: type === 'TRANSFER' ? 'acc_card' : null,
    toAccount:
      type === 'TRANSFER'
        ? {
            id: 'acc_card',
            name: 'TC VISA Clásica',
            type: 'CREDIT_CARD',
            createdAt: STAMP,
            updatedAt: STAMP,
          }
        : null,
    recurringExpenseId: null,
    loanId: null,
    installmentPlanId: null,
    installmentNumber: null,
    periodId: 'period_1',
    createdAt: STAMP,
    updatedAt: STAMP,
  }
}

const DAY = [
  tx('expense', 'EXPENSE', 104_900),
  tx('income', 'INCOME', 500_000),
  tx('transfer', 'TRANSFER', 838_675),
]

describe('transfers in the movements list', () => {
  it('are left out of the day subtotals', () => {
    expect(groupByDay(DAY)).toMatchObject([{ spent: 104_900, earned: 500_000 }])
  })

  it('show under "all" and "transfers", never under income or expense', () => {
    expect(countByDirection(DAY)).toEqual({
      all: 3,
      income: 1,
      expense: 1,
      transfer: 1,
      financed: 0,
    })
    const transfer = DAY[2]
    expect(matchesDirection(transfer, 'all')).toBe(true)
    expect(matchesDirection(transfer, 'transfer')).toBe(true)
    expect(matchesDirection(transfer, 'income')).toBe(false)
    expect(matchesDirection(transfer, 'expense')).toBe(false)
    expect(DAY.filter(item => matchesDirection(item, 'transfer'))).toEqual([transfer])
  })
})

describe('transfers and the search / category filters', () => {
  const label = (category: string) => (category === 'OTHER' ? 'Otros' : 'Comida')
  const transfer = DAY[2]

  it('never match a category filter, not even OTHER', () => {
    expect(matchesSearchAndCategory(transfer, { query: '', category: 'OTHER' }, label)).toBe(false)
    expect(categoriesOf(DAY)).toEqual(['FOOD'])
  })

  it('are found by their label and account names, not by "Otros"', () => {
    const search = (query: string) =>
      matchesSearchAndCategory(transfer, { query, category: '' }, label, {
        transfer: 'Transferencia',
        financed: 'Compra a cuotas',
      })
    expect(search('transfer')).toBe(true)
    expect(search('visa')).toBe(true)
    expect(search('bancolombia')).toBe(true)
    expect(search('otros')).toBe(false)
  })
})

describe('purchases in installments in the movements list', () => {
  const financed: Transaction = {
    ...tx('financed', 'FINANCED_PURCHASE', 3_600_000),
    description: 'Portátil',
    category: 'PERSONAL',
    accountId: 'acc_card',
    account: {
      id: 'acc_card',
      name: 'TC VISA Clásica',
      type: 'CREDIT_CARD',
      createdAt: STAMP,
      updatedAt: STAMP,
    },
    installmentPlanId: 'plan_1',
  }
  // A recognized installment: a real expense of the plan's category, without account.
  const installment: Transaction = {
    ...tx('installment', 'EXPENSE', 100_000),
    description: 'Portátil · cuota 1/36',
    category: 'PERSONAL',
    accountId: null,
    account: null,
    installmentPlanId: 'plan_1',
    installmentNumber: 1,
  }
  const list = [...DAY, financed, installment]
  const label = (category: string) => (category === 'PERSONAL' ? 'Personal' : 'Comida')
  const kinds = { transfer: 'Transferencia', financed: 'Compra a cuotas' }

  it('the purchase is not spending; the installment is', () => {
    expect(groupByDay(list)).toMatchObject([{ spent: 104_900 + 100_000, earned: 500_000 }])
    expect(countByDirection(list)).toMatchObject({ all: 5, expense: 2, financed: 1 })
    expect(matchesDirection(financed, 'expense')).toBe(false)
    expect(matchesDirection(financed, 'financed')).toBe(true)
    expect(matchesDirection(installment, 'expense')).toBe(true)
  })

  it('the purchase never matches a category filter; its installments do', () => {
    const byCategory = (item: Transaction) =>
      matchesSearchAndCategory(item, { query: '', category: 'PERSONAL' }, label, kinds)
    expect(byCategory(financed)).toBe(false)
    expect(byCategory(installment)).toBe(true)
    expect(categoriesOf([financed])).toEqual([])
  })

  it('the purchase is found by its label, card and what was bought', () => {
    const search = (query: string) =>
      matchesSearchAndCategory(financed, { query, category: '' }, label, kinds)
    expect(search('cuotas')).toBe(true)
    expect(search('visa')).toBe(true)
    expect(search('personal')).toBe(true)
    expect(search('portatil')).toBe(true)
  })
})
