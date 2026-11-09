import { describe, expect, it } from 'vitest'

import { toHealthScore, toReplyStatus } from './assistant'

const RAW = {
  score: 55,
  band: 'FRAGILE',
  confidencePct: 80,
  window: { periods: [{ id: 'p', label: 'oct', hasData: true }], periodsWithData: 1 },
  metrics: [
    {
      key: 'SAVINGS_RATE',
      label: 'Tasa de ahorro',
      weight: 25,
      status: 'OK' as const,
      reason: null,
      value: 12.5,
      unit: 'PCT' as const,
      score: 40,
      sentence: 'Ahorraste 12,5 %.',
      nextStep: { targetValue: 15, scoreGain: 3 },
    },
    {
      key: 'NEW_METRIC',
      label: '?',
      weight: 5,
      status: 'OK' as const,
      reason: null,
      value: 1,
      unit: 'PCT' as const,
      score: 1,
      sentence: null,
      nextStep: null,
    },
  ],
  penalties: [{ key: 'LATE_PAYMENT', applied: true }],
  info: { overLimitCards: [] },
  explanation: {
    biggestDrag: { key: 'SAVINGS_RATE', sentence: 'Ahorra más', scoreGain: 3 },
    goingWell: [],
    footer: 'Pie',
    missing: [],
  },
  computedAt: '2026-11-09T00:00:00Z',
}

describe('toHealthScore', () => {
  it('keeps known metrics and bands, reads the late-payment penalty', () => {
    const score = toHealthScore(RAW)
    expect(score.metrics.map(metric => metric.key)).toEqual(['SAVINGS_RATE'])
    expect(score.band).toBe('FRAGILE')
    expect(score.latePaymentApplied).toBe(true)
    expect(score.explanation.biggestDrag?.key).toBe('SAVINGS_RATE')
  })

  it('an unknown band or drag is dropped, not guessed', () => {
    const score = toHealthScore({
      ...RAW,
      band: 'GREAT',
      penalties: [],
      explanation: { ...RAW.explanation, biggestDrag: { key: 'X', sentence: '', scoreGain: 1 } },
    })
    expect(score.band).toBeNull()
    expect(score.latePaymentApplied).toBe(false)
    expect(score.explanation.biggestDrag).toBeNull()
  })
})

describe('toReplyStatus', () => {
  it('known statuses pass, unknown ones read as OK', () => {
    expect(toReplyStatus('TOOL_LIMIT')).toBe('TOOL_LIMIT')
    expect(toReplyStatus('SOMETHING_NEW')).toBe('OK')
  })
})
