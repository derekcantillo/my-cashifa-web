import type { HealthBand, HealthMetric, HealthMetricKey, HealthScore } from '@/types'

/** Color of each band: the meaning tokens, plus the accent for "Estable". */
export type BandTone = 'positive' | 'accent' | 'warning' | 'negative'

const BAND_TONES: Record<HealthBand, BandTone> = {
  SOLID: 'positive',
  STABLE: 'accent',
  FRAGILE: 'warning',
  AT_RISK: 'negative',
}

export function bandTone(band: HealthBand | null): BandTone | null {
  return band ? BAND_TONES[band] : null
}

/** "Sin datos": no metric could be scored (the backend sends `score: null`). */
export function hasScore(score: HealthScore): score is HealthScore & { score: number } {
  return score.score !== null
}

/** Heaviest first; with data before without (same weight keeps the backend order). */
export function orderedMetrics(metrics: readonly HealthMetric[]): HealthMetric[] {
  const rank = (metric: HealthMetric) => (metric.status === 'OK' ? 0 : 1)
  return [...metrics].sort((a, b) => rank(a) - rank(b) || b.weight - a.weight)
}

export interface Improvement {
  key: HealthMetricKey
  /** The backend's sentence for the biggest drag; `null` for the other steps. */
  sentence: string | null
  targetValue: number | null
  unit: HealthMetric['unit']
  scoreGain: number
}

/**
 * "Qué sube tu nota": the backend's biggest drag first, then the other metrics' next
 * step, most points first. Only points the backend computed; at most `limit`.
 */
export function improvements(score: HealthScore, limit = 3): Improvement[] {
  const drag = score.explanation.biggestDrag
  const unitOf = (key: HealthMetricKey) =>
    score.metrics.find(metric => metric.key === key)?.unit ?? 'PCT'
  const first: Improvement[] = drag
    ? [
        {
          key: drag.key,
          sentence: drag.sentence,
          targetValue: null,
          unit: unitOf(drag.key),
          scoreGain: drag.scoreGain,
        },
      ]
    : []
  const rest = score.metrics
    .filter(metric => metric.nextStep && metric.nextStep.scoreGain > 0 && metric.key !== drag?.key)
    .map(metric => ({
      key: metric.key,
      sentence: null,
      targetValue: metric.nextStep!.targetValue,
      unit: metric.unit,
      scoreGain: metric.nextStep!.scoreGain,
    }))
    .sort((a, b) => b.scoreGain - a.scoreGain)
  return [...first, ...rest].slice(0, limit)
}
