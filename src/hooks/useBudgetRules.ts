import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { budgetRulesRepository } from '@/api/budgetRules'
import { queryKeys } from '@/lib/queryKeys'
import { apiErrorStatus } from '@/lib/apiError'
import type { BudgetRule, Category } from '@/types'

import { invalidateQueries } from './invalidation'

export function useBudgetRules() {
  return useQuery({
    queryKey: queryKeys.budgetRules.all,
    queryFn: () => budgetRulesRepository.get(),
  })
}

/**
 * Only saves the rules — the backend does not re-derive budget limits here.
 * Follow up with `useRecalculateBudget` to apply them to a period.
 */
export function useUpdateBudgetRules() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (rules: BudgetRule[]) => budgetRulesRepository.update(rules),
    onSuccess: () => invalidateQueries(queryClient, queryKeys.budgetRules.all),
  })
}

/**
 * Saves the rules form in one go: upserts what changed, then deletes the emptied ones
 * (DELETE /budget-rules/:category, one by one). A 404 means it was already gone.
 * Like the upsert, deleting doesn't recalculate budgets.
 */
export function useSaveBudgetRules() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ upsert, remove }: { upsert: BudgetRule[]; remove: Category[] }) => {
      if (upsert.length > 0) await budgetRulesRepository.update(upsert)
      for (const category of remove) {
        try {
          await budgetRulesRepository.remove(category)
        } catch (error) {
          if (apiErrorStatus(error) !== 404) throw error
        }
      }
    },
    onSettled: () => invalidateQueries(queryClient, queryKeys.budgetRules.all),
  })
}
