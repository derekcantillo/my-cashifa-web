import type { QueryClient, QueryKey } from '@tanstack/react-query'

import { queryKeys } from '@/lib/queryKeys'

function invalidateAll(queryClient: QueryClient, keys: readonly QueryKey[]): Promise<void> {
  return Promise.all(keys.map(queryKey => queryClient.invalidateQueries({ queryKey }))).then(
    () => undefined,
  )
}

/** What money moving changes, but the installment plans. */
const FINANCIAL_KEYS: readonly QueryKey[] = [
  queryKeys.periods.all,
  queryKeys.periodLedger.all,
  queryKeys.transactions.all,
  queryKeys.budgets.all,
  queryKeys.recurringExpenses.all,
  queryKeys.reports.all,
  queryKeys.alerts.all,
  queryKeys.accounts.all,
  queryKeys.netWorth,
  queryKeys.assistant.healthScores,
]

/**
 * Everything the backend recomputes when money moves. Creating, editing or deleting a
 * transaction (and goal contributions / loans / installment plans, which write
 * transactions) triggers a cascade server-side: a SALARY income opens or merges
 * financial periods, the period ledger and budgets are recalculated, budget alerts may be
 * created, account balances, reports and net worth change. A new period also changes
 * which card installments are pending in it. Invalidating by domain prefix only refetches
 * queries that are currently mounted; the rest just go stale.
 */
export function invalidateFinancialState(queryClient: QueryClient): Promise<void> {
  return invalidateAll(queryClient, [...FINANCIAL_KEYS, queryKeys.installmentPlans.all])
}

/**
 * After a plan was deleted: the same as `invalidateFinancialState` but for that plan's
 * detail, which would refetch a 404 while its modal closes.
 */
export function invalidateAfterPlanDeleted(
  queryClient: QueryClient,
  planId: string,
): Promise<void> {
  const deleted = JSON.stringify(queryKeys.installmentPlans.detail(planId))
  return Promise.all([
    invalidateAll(queryClient, FINANCIAL_KEYS),
    queryClient.invalidateQueries({
      queryKey: queryKeys.installmentPlans.all,
      predicate: query => JSON.stringify(query.queryKey) !== deleted,
    }),
  ]).then(() => undefined)
}

export function invalidateQueries(
  queryClient: QueryClient,
  ...keys: readonly QueryKey[]
): Promise<void> {
  return invalidateAll(queryClient, keys)
}

/**
 * After an account changes: its balance and anchor feed net worth; its name, type and
 * institution show in each transaction and in the institution counts; a card's cut and
 * payment days set its installment plans' schedules.
 */
export function invalidateAccountState(queryClient: QueryClient): Promise<void> {
  return invalidateAll(queryClient, [
    queryKeys.accounts.all,
    queryKeys.institutions.all,
    queryKeys.netWorth,
    queryKeys.transactions.all,
    queryKeys.installmentPlans.all,
  ])
}
