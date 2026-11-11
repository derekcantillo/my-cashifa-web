import {
  MEMORY_KINDS,
  MEMORY_STATUSES,
  type MemoryEntry,
  type MemoryInput,
  type MemoryKind,
  type MemoryStatus,
} from '@/types'

import { apiClient } from './client'

interface RawMemory {
  id: string
  kind: string
  text: string
  status: string
  origin: string
  createdAt: string
  updatedAt: string
}

/** Entries of a kind the web doesn't know yet are left out rather than mislabeled. */
export function toMemoryEntry(raw: RawMemory): MemoryEntry | null {
  if (!(MEMORY_KINDS as readonly string[]).includes(raw.kind)) return null
  const status = (MEMORY_STATUSES as readonly string[]).includes(raw.status)
    ? (raw.status as MemoryStatus)
    : 'ARCHIVED'
  return { ...raw, kind: raw.kind as MemoryKind, status }
}

export interface AssistantMemoryRepository {
  list(status?: MemoryStatus): Promise<MemoryEntry[]>
  create(input: MemoryInput): Promise<MemoryEntry | null>
  update(id: string, input: Partial<MemoryInput>): Promise<MemoryEntry | null>
  remove(id: string): Promise<void>
}

const httpRepository: AssistantMemoryRepository = {
  async list(status) {
    const { data } = await apiClient.get<RawMemory[]>('/assistant/memory', {
      params: status ? { status } : undefined,
    })
    return data.flatMap(raw => toMemoryEntry(raw) ?? [])
  },
  async create(input) {
    const { data } = await apiClient.post<RawMemory>('/assistant/memory', input)
    return toMemoryEntry(data)
  },
  async update(id, input) {
    const { data } = await apiClient.patch<RawMemory>(
      `/assistant/memory/${encodeURIComponent(id)}`,
      input,
    )
    return toMemoryEntry(data)
  },
  async remove(id) {
    await apiClient.delete(`/assistant/memory/${encodeURIComponent(id)}`)
  },
}

export const assistantMemoryRepository: AssistantMemoryRepository = httpRepository
