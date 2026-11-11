import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { assistantMemoryRepository } from '@/api/assistantMemory'
import { queryKeys } from '@/lib/queryKeys'
import type { MemoryInput } from '@/types'

/** Every entry (proposed, active and archived); the page groups and filters them. */
export function useAssistantMemory() {
  return useQuery({
    queryKey: queryKeys.assistant.memory,
    queryFn: () => assistantMemoryRepository.list(),
    // /assistant is rate limited: no refetch on focus.
    refetchOnWindowFocus: false,
    retry: 1,
  })
}

function useMemoryWrite<TVariables>(write: (variables: TVariables) => Promise<unknown>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: write,
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.assistant.memory }),
  })
}

export const useCreateMemory = () =>
  useMemoryWrite((input: MemoryInput) => assistantMemoryRepository.create(input))

export const useUpdateMemory = () =>
  useMemoryWrite(({ id, input }: { id: string; input: Partial<MemoryInput> }) =>
    assistantMemoryRepository.update(id, input),
  )

export const useDeleteMemory = () =>
  useMemoryWrite((id: string) => assistantMemoryRepository.remove(id))
