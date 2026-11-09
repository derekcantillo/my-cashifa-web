import { describe, expect, it } from 'vitest'

import type { HealthMetric, HealthScore } from '@/types'

import { bandTone, hasScore, improvements, orderedMetrics } from './healthScore'

const metric = (
  key: HealthMetric['key'],
  weight: number,
  overrides: Partial<HealthMetric> = {},
): HealthMetric => ({
  key,
  label: key,
  weight,
  status: 'OK',
  reason: null,
  value: 10,
  unit: key === 'CUSHION_MONTHS' ? 'MONTHS' : 'PCT',
  score: 50,
  sentence: `${key} sentence`,
  nextStep: null,
  ...overrides,
})

const SCORE: HealthScore = {
  score: 62,
  band: 'STABLE',
  confidencePct: 90,
  window: { periods: [], periodsWithData: 3 },
  metrics: [
    metric('SAVINGS_RATE', 25, { nextStep: { targetValue: 20, scoreGain: 6 } }),
    metric('CREDIT_USE', 15, { nextStep: { targetValue: 30, scoreGain: 3 } }),
    metric('FEES_AND_INTEREST', 10, { status: 'INSUFFICIENT_DATA', score: null, value: null }),
    metric('CUSHION_MONTHS', 20, { nextStep: { targetValue: 3, scoreGain: 4 } }),
    metric('BUDGET_COMPLIANCE', 10, { nextStep: { targetValue: 90, scoreGain: 0 } }),
  ],
  latePaymentApplied: false,
  overLimitCards: [],
  explanation: {
    biggestDrag: { key: 'SAVINGS_RATE', sentence: 'Ahorra más', scoreGain: 6 },
    goingWell: [],
    footer: '',
    missing: [],
  },
  computedAt: '2026-11-09T00:00:00Z',
}

describe('bandTone', () => {
  it('one color per band; none without a score', () => {
    expect(bandTone('SOLID')).toBe('positive')
    expect(bandTone('STABLE')).toBe('accent')
    expect(bandTone('FRAGILE')).toBe('warning')
    expect(bandTone('AT_RISK')).toBe('negative')
    expect(bandTone(null)).toBeNull()
  })
})

describe('hasScore', () => {
  it('"sin datos" is a null score, not a 0', () => {
    expect(hasScore(SCORE)).toBe(true)
    expect(hasScore({ ...SCORE, score: null, band: null })).toBe(false)
    expect(hasScore({ ...SCORE, score: 0, band: 'AT_RISK' })).toBe(true)
  })
})

describe('orderedMetrics', () => {
  it('scored metrics first, heaviest first', () => {
    expect(orderedMetrics(SCORE.metrics).map(item => item.key)).toEqual([
      'SAVINGS_RATE',
      'CUSHION_MONTHS',
      'CREDIT_USE',
      'BUDGET_COMPLIANCE',
      'FEES_AND_INTEREST',
    ])
  })
})

describe('improvements', () => {
  it('the biggest drag first, then the next steps by points; no zero-point steps', () => {
    expect(improvements(SCORE)).toEqual([
      {
        key: 'SAVINGS_RATE',
        sentence: 'Ahorra más',
        targetValue: null,
        unit: 'PCT',
        scoreGain: 6,
      },
      { key: 'CUSHION_MONTHS', sentence: null, targetValue: 3, unit: 'MONTHS', scoreGain: 4 },
      { key: 'CREDIT_USE', sentence: null, targetValue: 30, unit: 'PCT', scoreGain: 3 },
    ])
  })

  it('without a biggest drag, only the next steps', () => {
    const score = { ...SCORE, explanation: { ...SCORE.explanation, biggestDrag: null } }
    expect(improvements(score, 2).map(item => item.key)).toEqual(['SAVINGS_RATE', 'CUSHION_MONTHS'])
  })
})
