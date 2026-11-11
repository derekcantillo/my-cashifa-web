import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { assistantBatchesRepository } from '@/api/assistantBatches'
import { queryKeys } from '@/lib/queryKeys'
import type { AssistantBatch, ProposalDecision } from '@/types'

import { invalidateFinancialState } from './invalidation'
import { skipUnless } from './skipUnless'

// /assistant allows 10 requests a minute: no refetch on focus, a single retry.
const QUIET = { refetchOnWindowFocus: false, retry: 1 } as const

export function useAssistantBatches(limit = 50) {
  return useQuery({
    queryKey: queryKeys.assistant.batchList(limit),
    queryFn: () => assistantBatchesRepository.list(limit),
    ...QUIET,
  })
}

export function useAssistantBatch(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.assistant.batch(id),
    queryFn: skipUnless(id, batchId => assistantBatchesRepository.get(batchId)),
    ...QUIET,
  })
}

/** Approve or reject one row; the batch is read again (its status and counts change). */
export function useDecideProposal() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ proposalId, status }: { proposalId: string; status: ProposalDecision }) =>
      assistantBatchesRepository.decide(proposalId, status),
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.assistant.batches }),
  })
}

/** "Aprobar todo": one request for the whole batch. */
export function useApproveAll() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (batchId: string) => assistantBatchesRepository.approveAll(batchId),
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.assistant.batches }),
  })
}

function useBatchWrite(write: (id: string) => Promise<AssistantBatch>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: write,
    onSuccess: async batch => {
      queryClient.setQueryData(queryKeys.assistant.batch(batch.id), batch)
      // Movements were created, changed or deleted: everything financial moves.
      await invalidateFinancialState(queryClient)
      // A CREATE_MEMORY proposal becomes an active entry when applied.
      void queryClient.invalidateQueries({ queryKey: queryKeys.assistant.memory })
    },
    // On failure the batch may have changed too (stale rows, expired, partial).
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.assistant.batches }),
  })
}

export const useApplyBatch = () => useBatchWrite(id => assistantBatchesRepository.apply(id))
export const useRollbackBatch = () => useBatchWrite(id => assistantBatchesRepository.rollback(id))
