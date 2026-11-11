import { create } from 'zustand'

import type { ReplyStatus } from '@/types'

export interface AssistantMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  status?: ReplyStatus
  unverifiedFigures?: string[]
  /** The batch this reply added proposals to (reviewed in the panel). */
  batchId?: string
}

interface AssistantPanelState {
  open: boolean
  /** `null` until the first message (the conversation is created then). */
  conversationId: string | null
  messages: AssistantMessage[]
  toggle: () => void
  close: () => void
  /** Returns the new message's id. */
  addMessage: (message: Omit<AssistantMessage, 'id'>) => string
  /** A message the backend never answered (it failed): taken back to the composer. */
  removeMessage: (id: string) => void
  setConversationId: (id: string | null) => void
  /** "Nueva conversación". */
  reset: () => void
}

let nextId = 0

/** The CashifAI panel and its conversation, kept for the session (not persisted). */
export const useAssistantPanelStore = create<AssistantPanelState>()(set => ({
  open: false,
  conversationId: null,
  messages: [],
  toggle: () => set(state => ({ open: !state.open })),
  close: () => set({ open: false }),
  addMessage: message => {
    const id = `m${++nextId}`
    set(state => ({ messages: [...state.messages, { ...message, id }] }))
    return id
  },
  removeMessage: id =>
    set(state => ({ messages: state.messages.filter(message => message.id !== id) })),
  setConversationId: conversationId => set({ conversationId }),
  reset: () => set({ conversationId: null, messages: [] }),
}))
