import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'

import { queryKeys } from '@/lib/queryKeys'

import {
  invalidateAccountState,
  invalidateAfterPlanDeleted,
  invalidateFinancialState,
} from './invalidation'

describe('invalidateFinancialState', () => {
  it('refreshes what a transfer changes: movements, balances, net worth and reports', async () => {
    const queryClient = new QueryClient()
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')

    await invalidateFinancialState(queryClient)

    const keys = invalidate.mock.calls.map(([filters]) => filters?.queryKey)
    expect(keys).toEqual(
      expect.arrayContaining([
        queryKeys.transactions.all,
        queryKeys.accounts.all,
        queryKeys.netWorth,
        queryKeys.reports.all,
      ]),
    )
  })

  it('refreshes the installment plans too: a new period changes which installments are pending', async () => {
    const queryClient = new QueryClient()
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')

    await invalidateFinancialState(queryClient)

    const keys = invalidate.mock.calls.map(([filters]) => filters?.queryKey)
    expect(keys).toContainEqual(queryKeys.installmentPlans.all)
    expect(queryKeys.installmentPlans.pending('p1').slice(0, 1)).toEqual(
      queryKeys.installmentPlans.all,
    )
  })
})

describe('invalidateAfterPlanDeleted', () => {
  it("refreshes the financial state and every plan query but the deleted plan's detail", async () => {
    const queryClient = new QueryClient()
    const seed = (key: readonly unknown[]) =>
      queryClient.getQueryCache().build(queryClient, { queryKey: key, queryFn: () => null })
    seed(queryKeys.installmentPlans.detail('plan_1'))
    seed(queryKeys.installmentPlans.detail('plan_2'))
    seed(queryKeys.installmentPlans.list({ accountId: 'card' }))
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')

    await invalidateAfterPlanDeleted(queryClient, 'plan_1')

    const stale = queryClient
      .getQueryCache()
      .getAll()
      .filter(query => query.isStale() && query.state.isInvalidated)
      .map(query => JSON.stringify(query.queryKey))
    expect(stale).toEqual([
      JSON.stringify(queryKeys.installmentPlans.detail('plan_2')),
      JSON.stringify(queryKeys.installmentPlans.list({ accountId: 'card' })),
    ])
    const keys = invalidate.mock.calls.map(([filters]) => filters?.queryKey)
    expect(keys).toEqual(expect.arrayContaining([queryKeys.transactions.all, queryKeys.netWorth]))
  })
})

describe('invalidateAccountState', () => {
  it('refreshes accounts (and their adjustment history), institutions, net worth, movements and plans', async () => {
    const queryClient = new QueryClient()
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')

    await invalidateAccountState(queryClient)

    const keys = invalidate.mock.calls.map(([filters]) => filters?.queryKey)
    expect(keys).toEqual([
      queryKeys.accounts.all,
      queryKeys.institutions.all,
      queryKeys.netWorth,
      queryKeys.transactions.all,
      queryKeys.installmentPlans.all,
    ])
    // The history lives under the accounts prefix, so it goes stale with them.
    expect(queryKeys.accounts.adjustments('acc_1').slice(0, 1)).toEqual(queryKeys.accounts.all)
  })
})
