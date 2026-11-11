import { parseAmount } from '@/lib/parseAmount'
import {
  BATCH_STATUSES,
  MEMORY_KINDS,
  PROPOSAL_KINDS,
  PROPOSAL_STATUSES,
  type AssistantBatch,
  type AssistantBatchSummary,
  type AssistantProposal,
  type BatchStatus,
  type MemoryKind,
  type ProposalDecision,
  type ProposalKind,
  type ProposalMovement,
  type ProposalPreview,
  type ProposalStatus,
} from '@/types'

import { apiClient } from './client'

type Json = Record<string, unknown>

interface RawProposal {
  id: string
  seq: number
  kind: string
  status: string
  payload: unknown
  preview: unknown
  before: unknown
  reason: string | null
  error: unknown
}

interface RawBatchSummary {
  id: string
  status: string
  title: string
  appliedAt: string | null
  rolledBackAt: string | null
  expiresAt: string
  createdAt: string
  counts: AssistantBatchSummary['counts']
}

interface RawBatch extends RawBatchSummary {
  proposals: RawProposal[]
}

const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const str = (value: unknown): string | null => (typeof value === 'string' ? value : null)
function num(value: unknown): number | null {
  if (typeof value !== 'number' && typeof value !== 'string') return null
  try {
    return parseAmount(value)
  } catch {
    return null
  }
}

const MOVEMENT_FIELDS: (keyof ProposalMovement)[] = [
  'type',
  'amount',
  'category',
  'description',
  'accountId',
  'toAccountId',
  'transactionDate',
]

function toMovement(raw: unknown): ProposalMovement | null {
  if (!isObject(raw)) return null
  return {
    type: str(raw.type),
    amount: num(raw.amount),
    category: str(raw.category),
    description: str(raw.description),
    accountId: str(raw.accountId),
    toAccountId: str(raw.toAccountId),
    transactionDate: str(raw.transactionDate),
  }
}

const EMPTY_MOVEMENT: ProposalMovement = {
  type: null,
  amount: null,
  category: null,
  description: null,
  accountId: null,
  toAccountId: null,
  transactionDate: null,
}

function toPreview(raw: unknown): ProposalPreview | null {
  if (!isObject(raw)) return null
  const list = (value: unknown) => (Array.isArray(value) ? value.filter(isObject) : [])
  return {
    accounts: list(raw.accounts).map(account => ({
      id: str(account.id) ?? '',
      name: str(account.name) ?? '',
      balanceBefore: num(account.balanceBefore) ?? 0,
      balanceAfter: num(account.balanceAfter) ?? 0,
      delta: num(account.delta) ?? 0,
      movesBalance: account.movesBalance !== false,
    })),
    budgets: list(raw.budgets).map(budget => ({
      periodLabel: str(budget.periodLabel) ?? '',
      category: str(budget.category) ?? '',
      limit: num(budget.limit) ?? 0,
      spent: num(budget.spent) ?? 0,
      spentAfter: num(budget.spentAfter) ?? 0,
      overLimitAfter: budget.overLimitAfter === true,
    })),
    warnings: Array.isArray(raw.warnings)
      ? raw.warnings.filter((item): item is string => typeof item === 'string')
      : [],
  }
}

const oneOf =
  <T extends string>(values: readonly T[], fallback: T) =>
  (value: string): T =>
    (values as readonly string[]).includes(value) ? (value as T) : fallback

const toBatchStatus = oneOf<BatchStatus>(BATCH_STATUSES, 'FAILED')
const toProposalStatus = oneOf<ProposalStatus>(PROPOSAL_STATUSES, 'FAILED')
const toKind = oneOf<ProposalKind>(PROPOSAL_KINDS, 'CREATE_TRANSACTION')

/**
 * The payload is the API body (create), `{ targetId, changes }` (update) or
 * `{ targetId }` (delete); `before` is the target as it was. The row shows what the
 * movement will be: the payload, or the target with the changes on top.
 */
export function toProposal(raw: RawProposal): AssistantProposal {
  const kind = toKind(raw.kind)
  const payload = isObject(raw.payload) ? raw.payload : {}
  const before = toMovement(raw.before)
  let movement: ProposalMovement
  let changes: (keyof ProposalMovement)[] = []
  if (kind === 'UPDATE_TRANSACTION') {
    const rawChanges = isObject(payload.changes) ? payload.changes : {}
    const changed = toMovement(rawChanges) ?? EMPTY_MOVEMENT
    changes = MOVEMENT_FIELDS.filter(
      field => field in rawChanges && rawChanges[field] !== null && rawChanges[field] !== undefined,
    )
    movement = { ...(before ?? EMPTY_MOVEMENT) }
    for (const field of changes) Object.assign(movement, { [field]: changed[field] })
  } else if (kind === 'DELETE_TRANSACTION') {
    movement = before ?? EMPTY_MOVEMENT
  } else {
    movement = toMovement(payload) ?? EMPTY_MOVEMENT
    if (kind === 'CREATE_TRANSFER' && !movement.type) movement = { ...movement, type: 'TRANSFER' }
  }
  const memoryKind = str(payload.kind)
  const memory =
    kind === 'CREATE_MEMORY'
      ? {
          kind: (MEMORY_KINDS as readonly string[]).includes(memoryKind ?? '')
            ? (memoryKind as MemoryKind)
            : null,
          text: str(payload.text) ?? '',
        }
      : null
  if (kind === 'CREATE_MEMORY') movement = EMPTY_MOVEMENT
  const error = isObject(raw.error) ? raw.error : null
  return {
    id: raw.id,
    seq: raw.seq,
    kind,
    status: toProposalStatus(raw.status),
    movement,
    before,
    changes,
    preview: toPreview(raw.preview),
    reason: raw.reason,
    stale: error?.stale === true,
    errorStatus: typeof error?.status === 'number' ? error.status : null,
    memory,
  }
}

function toSummary(raw: RawBatchSummary): AssistantBatchSummary {
  return {
    id: raw.id,
    status: toBatchStatus(raw.status),
    title: raw.title,
    appliedAt: raw.appliedAt,
    rolledBackAt: raw.rolledBackAt,
    expiresAt: raw.expiresAt,
    createdAt: raw.createdAt,
    counts: raw.counts,
  }
}

export function toBatch(raw: RawBatch): AssistantBatch {
  return {
    ...toSummary(raw),
    proposals: [...raw.proposals].sort((a, b) => a.seq - b.seq).map(toProposal),
  }
}

export interface AssistantBatchesRepository {
  list(limit?: number): Promise<AssistantBatchSummary[]>
  get(id: string): Promise<AssistantBatch>
  decide(proposalId: string, status: ProposalDecision): Promise<void>
  /** Approves every pending proposal in one request (the backend skips stale ones). */
  approveAll(id: string): Promise<{ approved: number; skipped: number }>
  /** Applies the approved proposals; the backend requires `confirm: true` and today's backup. */
  apply(id: string): Promise<AssistantBatch>
  rollback(id: string): Promise<AssistantBatch>
}

const httpRepository: AssistantBatchesRepository = {
  async list(limit) {
    const { data } = await apiClient.get<RawBatchSummary[]>('/assistant/batches', {
      params: limit ? { limit } : undefined,
    })
    return data.map(toSummary)
  },
  async get(id) {
    const { data } = await apiClient.get<RawBatch>(`/assistant/batches/${encodeURIComponent(id)}`)
    return toBatch(data)
  },
  async decide(proposalId, status) {
    await apiClient.patch(`/assistant/proposals/${encodeURIComponent(proposalId)}`, { status })
  },
  async approveAll(id) {
    const { data } = await apiClient.post<{ approved: number; skipped: number }>(
      `/assistant/batches/${encodeURIComponent(id)}/approve-all`,
    )
    return { approved: data.approved, skipped: data.skipped }
  },
  async apply(id) {
    const { data } = await apiClient.post<RawBatch>(
      `/assistant/batches/${encodeURIComponent(id)}/apply`,
      { confirm: true },
    )
    return toBatch(data)
  },
  async rollback(id) {
    const { data } = await apiClient.post<RawBatch>(
      `/assistant/batches/${encodeURIComponent(id)}/rollback`,
    )
    return toBatch(data)
  },
}

export const assistantBatchesRepository: AssistantBatchesRepository = httpRepository
