import { apiErrorStatus } from '@/lib/apiError'
import type { AssistantUsage, ReplyStatus } from '@/types'

export interface TextSegment {
  text: string
  /** A figure the backend could not trace to the data the model read. */
  unverified: boolean
}

/**
 * Splits a reply so the figures the backend flagged ("cifras no verificadas") can be
 * marked. Every occurrence is marked; longer figures win over ones they contain.
 */
export function splitByFigures(text: string, figures: readonly string[]): TextSegment[] {
  const wanted = [...new Set(figures.filter(figure => figure.trim() !== ''))].sort(
    (a, b) => b.length - a.length,
  )
  if (wanted.length === 0) return [{ text, unverified: false }]
  const escaped = wanted.map(figure => figure.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const pattern = new RegExp(`(${escaped.join('|')})`, 'g')
  return text
    .split(pattern)
    .filter(part => part !== '')
    .map(part => ({ text: part, unverified: wanted.includes(part) }))
}

/**
 * The backend appends a Spanish fallback sentence to REFUSED, TRUNCATED and TOOL_LIMIT
 * replies (chat.service.ts `FALLBACK_TEXT`). The panel shows its own translated notice
 * instead, so the sentence is dropped from the text (a REFUSED reply has nothing else).
 */
const FALLBACK_TEXT: Partial<Record<ReplyStatus, string>> = {
  REFUSED: 'No pude responder esto. Prueba a reformular la pregunta.',
  TRUNCATED: '(La respuesta quedó incompleta.)',
  TOOL_LIMIT:
    'Necesité demasiadas consultas para responder esto. Prueba con una pregunta más concreta (una cuenta, un período).',
}

export function replyBody(text: string, status: ReplyStatus): string {
  const fallback = FALLBACK_TEXT[status]
  if (!fallback) return text
  const trimmed = text.trimEnd()
  return trimmed.endsWith(fallback) ? trimmed.slice(0, -fallback.length).trimEnd() : text
}

export type ReplyNotice = 'unverified' | 'refused' | 'truncated' | 'toolLimit'

/** The note under a reply that isn't a plain OK. */
export function replyNotice(status: ReplyStatus): ReplyNotice | null {
  switch (status) {
    case 'UNVERIFIED_FIGURES':
      return 'unverified'
    case 'REFUSED':
      return 'refused'
    case 'TRUNCATED':
      return 'truncated'
    case 'TOOL_LIMIT':
      return 'toolLimit'
    default:
      return null
  }
}

export type ChatErrorKind =
  /** 429 from a spending cap: the month's or the day's. */
  | 'monthCap'
  | 'dayCap'
  /** 429 from the 10-requests-a-minute limit. */
  | 'rateLimit'
  /** 503: the server has no model key. */
  | 'notConfigured'
  /** 503: the model call failed; the rest of the app works. */
  | 'unavailable'
  /** 409: the conversation reached its message limit. */
  | 'tooLong'
  /** 404: the conversation expired (they're deleted after a while). */
  | 'expired'
  | 'offline'
  | 'unknown'

/**
 * Why a message failed, by status code (the backend's texts are not shown). A 429 is
 * a cap when usage says `blocked`, else the per-minute limit; a 503 is "not configured"
 * when usage says the model is off.
 */
export function chatErrorKind(error: unknown, usage: AssistantUsage | undefined): ChatErrorKind {
  const status = apiErrorStatus(error)
  switch (status) {
    case 429:
      if (usage?.blocked) return usage.month.pct >= 100 ? 'monthCap' : 'dayCap'
      return 'rateLimit'
    case 503:
      return usage?.llm === 'off' ? 'notConfigured' : 'unavailable'
    case 409:
      return 'tooLong'
    case 404:
      return 'expired'
    case undefined:
      return 'offline'
    default:
      return 'unknown'
  }
}

/** Errors after which the conversation can't go on: the next message opens a new one. */
export function endsConversation(kind: ChatErrorKind): boolean {
  return kind === 'tooLong' || kind === 'expired'
}

/** `screen` for the backend (1–60 letters, digits, spaces, _ / -): the route's first segment. */
export function screenOf(pathname: string): string {
  const first = pathname.split('/').find(part => part !== '') ?? 'inicio'
  const clean = decodeURIComponent(first)
    .replace(/[^\p{L}\p{N} _/-]/gu, '')
    .slice(0, 60)
  return clean === '' ? 'inicio' : clean
}

export type UsageState = 'ok' | 'warning' | 'blocked' | 'off' | 'fake'

/** What the panel footer says about the assistant's spending and availability. */
export function usageState(usage: AssistantUsage): UsageState {
  if (usage.llm === 'off') return 'off'
  if (usage.blocked) return 'blocked'
  if (usage.warning) return 'warning'
  return usage.llm === 'fake' ? 'fake' : 'ok'
}

/** Messages are capped at 2000 characters (SendMessageDto). */
export const MESSAGE_MAX_LENGTH = 2000
