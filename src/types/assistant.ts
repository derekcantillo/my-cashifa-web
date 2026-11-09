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
  /** The caps right after this turn. */
  budget: Omit<AssistantUsage, 'monthCalls' | 'llm'>
}

/** What the panel tells the backend about where Derek is looking. */
export interface AssistantContext {
  screen?: string
  periodId?: string
}
