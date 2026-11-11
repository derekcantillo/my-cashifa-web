import { apiErrorStatus } from '@/lib/apiError'
import { MEMORY_KINDS, type MemoryEntry, type MemoryKind } from '@/types'

/** Only the newest active entries go to the model (backend `MAX_ACTIVE_IN_PROMPT`). */
export const MEMORY_ACTIVE_LIMIT = 50
/** `MEMORY_TEXT_MAX` of the backend DTO. */
export const MEMORY_TEXT_MAX = 500

export interface MemoryGroup {
  kind: MemoryKind
  entries: MemoryEntry[]
}

/**
 * One group per kind (perfil, hechos, preferencias), always in that order. Within a
 * group: proposed first (waiting for Derek), then active, then archived; newest first.
 * Archived entries only with `showArchived`.
 */
export function groupMemory(entries: readonly MemoryEntry[], showArchived: boolean): MemoryGroup[] {
  const rank = { PROPOSED: 0, ACTIVE: 1, ARCHIVED: 2 } as const
  return MEMORY_KINDS.map(kind => ({
    kind,
    entries: entries
      .filter(entry => entry.kind === kind && (showArchived || entry.status !== 'ARCHIVED'))
      .sort((a, b) => rank[a.status] - rank[b.status] || b.updatedAt.localeCompare(a.updatedAt)),
  }))
}

export function activeCount(entries: readonly MemoryEntry[]): number {
  return entries.filter(entry => entry.status === 'ACTIVE').length
}

/** Past the limit, the oldest active entries (by last update) don't reach the model. */
export function isOverActiveLimit(entries: readonly MemoryEntry[]): boolean {
  return activeCount(entries) > MEMORY_ACTIVE_LIMIT
}

export type MemoryTextError = 'required' | 'tooLong'

export function memoryTextError(text: string): MemoryTextError | null {
  if (text.trim() === '') return 'required'
  return text.trim().length > MEMORY_TEXT_MAX ? 'tooLong' : null
}

export type MemoryErrorKind = 'validation' | 'notFound' | 'rateLimit' | 'offline' | 'unknown'

export function memoryErrorKind(error: unknown): MemoryErrorKind {
  switch (apiErrorStatus(error)) {
    case 400:
      return 'validation'
    case 404:
      return 'notFound'
    case 429:
      return 'rateLimit'
    case undefined:
      return 'offline'
    default:
      return 'unknown'
  }
}
