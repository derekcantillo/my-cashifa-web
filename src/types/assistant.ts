// Mirrors the assistant module of the backend (phase 1, read-only):
// IHealthScoreResponse, IUsageResponse, IConversationResponse and IChatReply.

export const HEALTH_METRIC_KEYS = [
  'SAVINGS_RATE',
  'DEBT_TO_INCOME',
  'CREDIT_USE',
  'CUSHION_MONTHS',
  'BUDGET_COMPLIANCE',
  'FEES_AND_INTEREST',
] as const
export type HealthMetricKey = (typeof HEALTH_METRIC_KEYS)[number]

export const HEALTH_BANDS = ['SOLID', 'STABLE', 'FRAGILE', 'AT_RISK'] as const
export type HealthBand = (typeof HEALTH_BANDS)[number]

export type HealthMetricStatus = 'OK' | 'INSUFFICIENT_DATA'

export interface HealthMetric {
  key: HealthMetricKey
  /** Spanish label from the backend; the UI translates by `key`. */
  label: string
  weight: number
  status: HealthMetricStatus
  /** Why there is no score (`INSUFFICIENT_DATA`); Spanish only. */
  reason: string | null
  /** % for every metric except `CUSHION_MONTHS` (months). */
  value: number | null
  unit: 'PCT' | 'MONTHS'
  /** 0–100. */
  score: number | null
  /** Sentence with the figures already formatted; Spanish only. */
  sentence: string | null
  /** The next threshold and how many points of the total score it is worth. */
  nextStep: { targetValue: number; scoreGain: number } | null
}

export interface HealthScore {
  /** 0–100; `null` when no metric has data. */
  score: number | null
  band: HealthBand | null
  /** % of the total weight that had data. */
  confidencePct: number
  window: {
    periods: { id: string; label: string; hasData: boolean }[]
    periodsWithData: number
  }
  metrics: HealthMetric[]
  latePaymentApplied: boolean
  overLimitCards: { id: string; name: string; overLimit: number }[]
  explanation: {
    biggestDrag: { key: HealthMetricKey; sentence: string; scoreGain: number } | null
    goingWell: string[]
    footer: string
    missing: string[]
  }
  /** ISO instant the snapshot figures were read. */
  computedAt: string
}

/** Spending caps of the assistant, in US$, from the audit log. */
export interface AssistantUsage {
  month: { spentUsd: number; budgetUsd: number; pct: number }
  day: { spentUsd: number; budgetUsd: number; pct: number }
  /** ≥ 80 % of the monthly or the daily cap. */
  warning: boolean
  /** A cap is reached: no model call goes out until it resets. */
  blocked: boolean
  /** `YYYY-MM-DD`, first day of next month (Bogotá). */
  monthResetsOn: string
  /** Model calls this month. */
  monthCalls: number
  /** `fake`: canned answers, no cost. `off`: the server has no model key. */
  llm: 'anthropic' | 'fake' | 'off'
}

export const REPLY_STATUSES = [
  'OK',
  'UNVERIFIED_FIGURES',
  'REFUSED',
  'TRUNCATED',
  'TOOL_LIMIT',
] as const
export type ReplyStatus = (typeof REPLY_STATUSES)[number]

export interface AssistantReply {
  text: string
  status: ReplyStatus
  /** Figures of `text` (as written) that match no data the model read. */
  unverifiedFigures: string[]
}

export interface AssistantConversation {
  id: string
  expiresAt: string
}

export interface AssistantChatResult {
  conversationId: string
  reply: AssistantReply
  /** The draft batch the assistant added proposals to this turn (nothing applied). */
  proposals: { batchId: string; created: number } | null
  /** The caps right after this turn. */
  budget: Omit<AssistantUsage, 'monthCalls' | 'llm'>
}

/** What the panel tells the backend about where Derek is looking. */
export interface AssistantContext {
  screen?: string
  periodId?: string
}

// ---- Phase 2a: proposals Derek reviews, applies and undoes by batch ----

export const BATCH_STATUSES = [
  'DRAFT',
  'IN_REVIEW',
  'APPLYING',
  'APPLIED',
  'PARTIALLY_APPLIED',
  'FAILED',
  'ROLLING_BACK',
  'ROLLED_BACK',
  'DISCARDED',
  'EXPIRED',
] as const
export type BatchStatus = (typeof BATCH_STATUSES)[number]

export const PROPOSAL_STATUSES = [
  'PENDING',
  'APPROVED',
  'REJECTED',
  'APPLIED',
  'FAILED',
  'REVERTED',
  'REVERT_CONFLICT',
  'SKIPPED',
] as const
export type ProposalStatus = (typeof PROPOSAL_STATUSES)[number]

export const PROPOSAL_KINDS = [
  'CREATE_TRANSACTION',
  'CREATE_TRANSFER',
  'UPDATE_TRANSACTION',
  'DELETE_TRANSACTION',
  'CREATE_MEMORY',
] as const
export type ProposalKind = (typeof PROPOSAL_KINDS)[number]

/** A movement as the proposal sees it (create payload, or the target before/after). */
export interface ProposalMovement {
  type: string | null
  amount: number | null
  category: string | null
  description: string | null
  accountId: string | null
  toAccountId: string | null
  /** `YYYY-MM-DD` (or ISO). */
  transactionDate: string | null
}

/** The effect the backend computed (never the web). */
export interface ProposalPreview {
  accounts: {
    id: string
    name: string
    balanceBefore: number
    balanceAfter: number
    delta: number
    /** `false`: dated before the account's anchor, already inside its bank balance. */
    movesBalance: boolean
  }[]
  budgets: {
    periodLabel: string
    category: string
    limit: number
    spent: number
    spentAfter: number
    overLimitAfter: boolean
  }[]
  /** Spanish only. */
  warnings: string[]
}

export interface AssistantProposal {
  id: string
  seq: number
  kind: ProposalKind
  status: ProposalStatus
  /** What the row will be: the create payload, or the target with its changes applied. */
  movement: ProposalMovement
  /** The target before the change (update/delete). */
  before: ProposalMovement | null
  /** Fields the update changes. */
  changes: (keyof ProposalMovement)[]
  preview: ProposalPreview | null
  /** Why the model proposed it (Spanish). */
  reason: string | null
  /** The target changed since it was proposed: review it again. */
  stale: boolean
  /** HTTP status of the failure when applying it, if any. */
  errorStatus: number | null
  /** CREATE_MEMORY: what CashifAI wants to remember. */
  memory: { kind: MemoryKind | null; text: string } | null
}

export interface AssistantBatchSummary {
  id: string
  status: BatchStatus
  title: string
  appliedAt: string | null
  rolledBackAt: string | null
  expiresAt: string
  createdAt: string
  counts: Partial<Record<ProposalStatus, number>> & { total: number }
}

export interface AssistantBatch extends AssistantBatchSummary {
  proposals: AssistantProposal[]
}

export type ProposalDecision = 'APPROVED' | 'REJECTED'

// ---- CashifAI's memory: Derek manages it; the assistant only proposes (CREATE_MEMORY) ----

export const MEMORY_KINDS = ['PROFILE', 'FACT', 'PREFERENCE'] as const
export type MemoryKind = (typeof MEMORY_KINDS)[number]

export const MEMORY_STATUSES = ['PROPOSED', 'ACTIVE', 'ARCHIVED'] as const
export type MemoryStatus = (typeof MEMORY_STATUSES)[number]

export interface MemoryEntry {
  id: string
  kind: MemoryKind
  text: string
  status: MemoryStatus
  /** Who wrote it (`DEREK`, or the assistant through a batch). */
  origin: string
  createdAt: string
  updatedAt: string
}

export interface MemoryInput {
  kind: MemoryKind
  text: string
  status?: MemoryStatus
}
