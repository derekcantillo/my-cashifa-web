import type {
  AssistantChatResult,
  AssistantContext,
  AssistantConversation,
  AssistantUsage,
  HealthBand,
  HealthMetric,
  HealthMetricKey,
  HealthScore,
  ReplyStatus,
} from '@/types'
import { HEALTH_BANDS, HEALTH_METRIC_KEYS, REPLY_STATUSES } from '@/types'

import { apiClient } from './client'

// The assistant answers plain JSON numbers (no Decimals): mapping only narrows the enums
// and drops what the UI doesn't use.

interface RawHealthMetric extends Omit<HealthMetric, 'key'> {
  key: string
}

interface RawHealthScore {
  score: number | null
  band: string | null
  confidencePct: number
  window: HealthScore['window']
  metrics: RawHealthMetric[]
  penalties: { key: string; applied: boolean }[]
  info: { overLimitCards: HealthScore['overLimitCards'] }
  explanation: {
    biggestDrag: { key: string; sentence: string; scoreGain: number } | null
    goingWell: string[]
    footer: string
    missing: string[]
  }
  computedAt: string
}

const isMetricKey = (key: string): key is HealthMetricKey =>
  (HEALTH_METRIC_KEYS as readonly string[]).includes(key)
const isBand = (band: string | null): band is HealthBand =>
  band !== null && (HEALTH_BANDS as readonly string[]).includes(band)

export function toHealthScore(raw: RawHealthScore): HealthScore {
  const drag = raw.explanation.biggestDrag
  return {
    score: raw.score,
    band: isBand(raw.band) ? raw.band : null,
    confidencePct: raw.confidencePct,
    window: raw.window,
    // A metric added to the backend before the web is left out rather than mislabeled.
    metrics: raw.metrics.flatMap(({ key, ...metric }) =>
      isMetricKey(key) ? [{ ...metric, key }] : [],
    ),
    latePaymentApplied: raw.penalties.some(
      penalty => penalty.key === 'LATE_PAYMENT' && penalty.applied,
    ),
    overLimitCards: raw.info.overLimitCards,
    explanation: {
      ...raw.explanation,
      biggestDrag: drag && isMetricKey(drag.key) ? { ...drag, key: drag.key } : null,
    },
    computedAt: raw.computedAt,
  }
}

type RawUsage = AssistantUsage

interface RawChatReply {
  conversationId: string
  reply: { text: string; status: string; unverifiedFigures: string[] }
  proposals?: { batchId: string; created: number } | null
  usage: { budget: Omit<AssistantUsage, 'monthCalls' | 'llm'> }
}

export function toReplyStatus(status: string): ReplyStatus {
  return (REPLY_STATUSES as readonly string[]).includes(status) ? (status as ReplyStatus) : 'OK'
}

export interface AssistantRepository {
  healthScore(periodId?: string): Promise<HealthScore>
  usage(): Promise<AssistantUsage>
  createConversation(): Promise<AssistantConversation>
  sendMessage(
    conversationId: string,
    text: string,
    context: AssistantContext,
  ): Promise<AssistantChatResult>
}

const httpAssistantRepository: AssistantRepository = {
  async healthScore(periodId) {
    const { data } = await apiClient.get<RawHealthScore>('/assistant/health-score', {
      params: periodId ? { periodId } : undefined,
    })
    return toHealthScore(data)
  },
  async usage() {
    const { data } = await apiClient.get<RawUsage>('/assistant/usage')
    return data
  },
  async createConversation() {
    const { data } = await apiClient.post<{ id: string; expiresAt: string }>(
      '/assistant/conversations',
    )
    return { id: data.id, expiresAt: data.expiresAt }
  },
  async sendMessage(conversationId, text, context) {
    const { data } = await apiClient.post<RawChatReply>(
      `/assistant/conversations/${encodeURIComponent(conversationId)}/messages`,
      { text, context },
    )
    return {
      conversationId: data.conversationId,
      reply: {
        text: data.reply.text,
        status: toReplyStatus(data.reply.status),
        unverifiedFigures: data.reply.unverifiedFigures,
      },
      // Phase 1 backends don't send it.
      proposals: data.proposals ?? null,
      budget: data.usage.budget,
    }
  },
}

export const assistantRepository: AssistantRepository = httpAssistantRepository
