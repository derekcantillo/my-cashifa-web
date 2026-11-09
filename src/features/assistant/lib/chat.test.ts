import { AxiosError, AxiosHeaders } from 'axios'
import { describe, expect, it } from 'vitest'

import type { AssistantUsage } from '@/types'

import {
  chatErrorKind,
  endsConversation,
  replyBody,
  replyNotice,
  screenOf,
  splitByFigures,
  usageState,
} from './chat'

const USAGE: AssistantUsage = {
  month: { spentUsd: 1, budgetUsd: 5, pct: 20 },
  day: { spentUsd: 0.2, budgetUsd: 1, pct: 20 },
  warning: false,
  blocked: false,
  monthResetsOn: '2026-12-01',
  monthCalls: 12,
  llm: 'anthropic',
}

function httpError(status: number) {
  const config = { headers: new AxiosHeaders() }
  return new AxiosError(
    'failed',
    'ERR_BAD_RESPONSE',
    config,
    {},
    {
      status,
      statusText: '',
      headers: {},
      config,
      data: { statusCode: status },
    },
  )
}

describe('splitByFigures', () => {
  it('marks every occurrence of the unverified figures', () => {
    expect(splitByFigures('Gastaste $ 120.000 y luego $ 120.000 más 30 %', ['$ 120.000'])).toEqual([
      { text: 'Gastaste ', unverified: false },
      { text: '$ 120.000', unverified: true },
      { text: ' y luego ', unverified: false },
      { text: '$ 120.000', unverified: true },
      { text: ' más 30 %', unverified: false },
    ])
  })

  it('a longer figure wins over one it contains; regex characters are literal', () => {
    expect(splitByFigures('Total $1.200.000 (1.200)', ['1.200', '$1.200.000'])).toEqual([
      { text: 'Total ', unverified: false },
      { text: '$1.200.000', unverified: true },
      { text: ' (', unverified: false },
      { text: '1.200', unverified: true },
      { text: ')', unverified: false },
    ])
    expect(splitByFigures('Sube 1x2', ['1.2'])).toEqual([{ text: 'Sube 1x2', unverified: false }])
  })

  it('nothing flagged, one plain segment', () => {
    expect(splitByFigures('Hola', [])).toEqual([{ text: 'Hola', unverified: false }])
  })
})

describe('replyNotice', () => {
  it('a note for every status but OK', () => {
    expect(replyNotice('OK')).toBeNull()
    expect(replyNotice('UNVERIFIED_FIGURES')).toBe('unverified')
    expect(replyNotice('REFUSED')).toBe('refused')
    expect(replyNotice('TRUNCATED')).toBe('truncated')
    expect(replyNotice('TOOL_LIMIT')).toBe('toolLimit')
  })
})

describe('chatErrorKind', () => {
  it('429: a cap when usage is blocked (month or day), else the per-minute limit', () => {
    expect(chatErrorKind(httpError(429), USAGE)).toBe('rateLimit')
    expect(chatErrorKind(httpError(429), undefined)).toBe('rateLimit')
    const month = { ...USAGE, blocked: true, month: { ...USAGE.month, pct: 100 } }
    expect(chatErrorKind(httpError(429), month)).toBe('monthCap')
    const day = { ...USAGE, blocked: true, day: { ...USAGE.day, pct: 100 } }
    expect(chatErrorKind(httpError(429), day)).toBe('dayCap')
  })

  it('503: not configured when the model is off, else unavailable', () => {
    expect(chatErrorKind(httpError(503), { ...USAGE, llm: 'off' })).toBe('notConfigured')
    expect(chatErrorKind(httpError(503), USAGE)).toBe('unavailable')
  })

  it('409 too long, 404 expired (both end the conversation), no answer offline', () => {
    expect(chatErrorKind(httpError(409), USAGE)).toBe('tooLong')
    expect(chatErrorKind(httpError(404), USAGE)).toBe('expired')
    expect(endsConversation('tooLong')).toBe(true)
    expect(endsConversation('expired')).toBe(true)
    expect(endsConversation('rateLimit')).toBe(false)
    const offline = new AxiosError('Network Error', 'ERR_NETWORK', { headers: new AxiosHeaders() })
    expect(chatErrorKind(offline, USAGE)).toBe('offline')
    expect(chatErrorKind(httpError(500), USAGE)).toBe('unknown')
  })
})

describe('screenOf', () => {
  it('the first route segment, cleaned to what the backend accepts', () => {
    expect(screenOf('/')).toBe('inicio')
    expect(screenOf('/gastos')).toBe('gastos')
    expect(screenOf('/patrimonio-neto')).toBe('patrimonio-neto')
    expect(screenOf('/metas/abc')).toBe('metas')
    expect(screenOf('/%3Cscript%3E')).toBe('script')
  })
})

describe('usageState', () => {
  it('off and blocked first, then the warning, then fake or ok', () => {
    expect(usageState(USAGE)).toBe('ok')
    expect(usageState({ ...USAGE, llm: 'fake' })).toBe('fake')
    expect(usageState({ ...USAGE, warning: true })).toBe('warning')
    expect(usageState({ ...USAGE, warning: true, blocked: true })).toBe('blocked')
    expect(usageState({ ...USAGE, llm: 'off', blocked: true })).toBe('off')
  })
})

describe('replyBody', () => {
  it("drops the backend's Spanish fallback sentence; the panel shows its own notice", () => {
    expect(replyBody('No pude responder esto. Prueba a reformular la pregunta.', 'REFUSED')).toBe(
      '',
    )
    expect(replyBody('Vas en $ 1.000\n\n(La respuesta quedó incompleta.)', 'TRUNCATED')).toBe(
      'Vas en $ 1.000',
    )
    expect(replyBody('Texto normal', 'OK')).toBe('Texto normal')
    expect(replyBody('Otra cosa', 'TOOL_LIMIT')).toBe('Otra cosa')
  })
})
