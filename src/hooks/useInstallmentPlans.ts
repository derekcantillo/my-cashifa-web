import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query'

import { installmentPlansRepository } from '@/api/installmentPlans'
import { queryKeys } from '@/lib/queryKeys'
import type {
  CreateInstallmentPlanInput,
  InstallmentPlanDetail,
  InstallmentPlanFilter,
  UpdateInstallmentPlanInput,
} from '@/types'

import { invalidateAfterPlanDeleted, invalidateFinancialState } from './invalidation'
import { skipUnless } from './skipUnless'

export function useInstallmentPlans(filter: InstallmentPlanFilter = {}) {
  return useQuery({
    queryKey: queryKeys.installmentPlans.list(filter),
    queryFn: () => installmentPlansRepository.list(filter),
  })
}

export function useInstallmentPlan(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.installmentPlans.detail(id),
    queryFn: skipUnless(id, planId => installmentPlansRepository.getById(planId)),
  })
}

/**
 * Details (with the backend's schedule) of several plans, e.g. a card's running plans to
 * show each one's next installment. Shares the cache with `useInstallmentPlan`, so
 * opening a plan afterwards is instant.
 */
export function useInstallmentPlanDetails(ids: readonly string[]) {
  return useQueries({
    queries: ids.map(id => ({
      queryKey: queryKeys.installmentPlans.detail(id),
      queryFn: () => installmentPlansRepository.getById(id),
    })),
  })
}

export function usePendingInstallments(periodId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.installmentPlans.pending(periodId),
    queryFn: skipUnless(periodId, id => installmentPlansRepository.listPending(id)),
  })
}

// Every plan write can move money on the backend: a PURCHASE writes its FINANCED_PURCHASE
// (the card's balance and net worth), each recognized installment is an EXPENSE in its
// period (ledger, budgets, alerts, reports), and the budget base of every period where an
// installment is due changes. So they refresh the whole financial state, like a
// transaction. The refetch isn't awaited: the modal can move on right away.

/** Writes the plan the backend answered with and refreshes the rest. */
function applyPlanDetail(queryClient: QueryClient, plan: InstallmentPlanDetail): void {
  queryClient.setQueryData(queryKeys.installmentPlans.detail(plan.id), plan)
  void invalidateFinancialState(queryClient)
}

export function useCreateInstallmentPlan() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateInstallmentPlanInput) => installmentPlansRepository.create(input),
    onSuccess: plan => applyPlanDetail(queryClient, plan),
  })
}

export function useUpdateInstallmentPlan() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateInstallmentPlanInput }) =>
      installmentPlansRepository.update(id, input),
    onSuccess: plan => applyPlanDetail(queryClient, plan),
  })
}

/** Takes its FINANCED_PURCHASE with it (the card's debt goes down). */
export function useDeleteInstallmentPlan() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => installmentPlansRepository.remove(id),
    onSuccess: (_, id) => {
      void invalidateAfterPlanDeleted(queryClient, id)
    },
  })
}

export function useRecognizeInstallment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, number }: { id: string; number: number }) =>
      installmentPlansRepository.recognize(id, number),
    onSuccess: plan => applyPlanDetail(queryClient, plan),
  })
}

export function useUnrecognizeInstallment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, number }: { id: string; number: number }) =>
      installmentPlansRepository.unrecognize(id, number),
    onSuccess: plan => applyPlanDetail(queryClient, plan),
  })
}

/** "Registrar todas": every pending installment of the period. */
export function useRegisterPendingInstallments() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (periodId: string) => installmentPlansRepository.registerPending(periodId),
    onSuccess: () => {
      void invalidateFinancialState(queryClient)
    },
  })
}

export function useSettleInstallmentPlan() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, settledAt }: { id: string; settledAt?: string }) =>
      installmentPlansRepository.settle(id, settledAt),
    onSuccess: plan => applyPlanDetail(queryClient, plan),
  })
}

export function useUnsettleInstallmentPlan() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => installmentPlansRepository.unsettle(id),
    onSuccess: plan => applyPlanDetail(queryClient, plan),
  })
}
