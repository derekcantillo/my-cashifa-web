import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { assistantRepository } from '@/api/assistant'
import { queryKeys } from '@/lib/queryKeys'

import { skipUnless } from './skipUnless'
import type { AssistantContext, AssistantUsage } from '@/types'

/** The thermometer of the window ending with `periodId` (computed by the backend). */
export function useHealthScore(periodId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.assistant.healthScore(periodId),
    // Waits for the period: one request, not one without it and another with it.
    queryFn: skipUnless(periodId, id => assistantRepository.healthScore(id)),
    // /assistant allows 10 requests a minute: no refetch on every focus.
    refetchOnWindowFocus: false,
    retry: 1,
  })
}

export function useAssistantUsage(enabled = true) {
  return useQuery({
    queryKey: queryKeys.assistant.usage,
    queryFn: () => assistantRepository.usage(),
    enabled,
    refetchOnWindowFocus: false,
    retry: 1,
  })
}

/**
 * Sends one message, opening a conversation first when there is none. Read-only on the
 * backend side: the assistant only reads data. Each reply carries the caps, which
 * replace the cached usage (calls this month + 1).
 */
export function useSendAssistantMessage() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      conversationId,
      text,
      context,
    }: {
      conversationId: string | null
      text: string
      context: AssistantContext
    }) => {
      const id = conversationId ?? (await assistantRepository.createConversation()).id
      return assistantRepository.sendMessage(id, text, context)
    },
    onSuccess: ({ budget, proposals }) => {
      queryClient.setQueryData<AssistantUsage>(queryKeys.assistant.usage, usage =>
        usage ? { ...usage, ...budget, monthCalls: usage.monthCalls + 1 } : usage,
      )
      // New rows in the draft batch (it may already be on screen).
      if (proposals) void queryClient.invalidateQueries({ queryKey: queryKeys.assistant.batches })
    },
    // A cap or a model outage changes what usage says.
    onError: () => void queryClient.invalidateQueries({ queryKey: queryKeys.assistant.usage }),
  })
}
