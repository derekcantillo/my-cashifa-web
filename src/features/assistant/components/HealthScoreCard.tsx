import { Thermometer, TriangleAlert } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Card, CardHeader, EmptyState, ProgressBar, SectionError, Skeleton } from '@/components/ui'
import { useFormatters, useHealthScore } from '@/hooks'
import { apiErrorStatus } from '@/lib/apiError'
import { cn } from '@/lib/cn'
import { formatPercent } from '@/lib/format'
import type { HealthMetric, HealthScore } from '@/types'

import { bandTone, hasScore, improvements, orderedMetrics, type BandTone } from '../lib/healthScore'

const BAND_CHIP: Record<BandTone, string> = {
  positive: 'bg-positive-soft text-positive',
  accent: 'bg-accent-soft text-accent',
  warning: 'bg-warning-soft text-warning',
  negative: 'bg-negative-soft text-negative',
}

/**
 * "Termómetro": the financial health score the backend computes from the last closed
 * periods (GET /assistant/health-score). The web only shows it; its sentences arrive
 * in Spanish only.
 */
export function HealthScoreCard({
  periodId,
  className,
}: {
  periodId: string | undefined
  className?: string
}) {
  const { t } = useTranslation('assistant')
  const query = useHealthScore(periodId)

  return (
    <Card as="section" aria-labelledby="health-title" className={cn('space-y-6', className)}>
      <CardHeader
        title={t('health.title')}
        titleId="health-title"
        action={
          query.data && (
            <span className="text-body-sm text-ink-muted tabular-nums">
              {t('health.confidence', {
                pct: formatPercent(query.data.confidencePct / 100),
              })}
            </span>
          )
        }
      />
      {query.isError ? (
        <SectionError
          onRetry={() => void query.refetch()}
          message={apiErrorStatus(query.error) === 404 ? t('health.unavailable') : undefined}
        />
      ) : query.isPending ? (
        <div className="space-y-4" aria-busy="true">
          <Skeleton className="h-10 w-32" />
          <Skeleton className="h-2 w-full" />
          <div className="grid gap-4 sm:grid-cols-2">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-16 w-full" />
            ))}
          </div>
        </div>
      ) : hasScore(query.data) ? (
        <HealthScoreBody score={query.data} />
      ) : (
        <NoData score={query.data} />
      )}
    </Card>
  )
}

function HealthScoreBody({ score }: { score: HealthScore & { score: number } }) {
  const { t } = useTranslation(['assistant', 'common'])
  const { money } = useFormatters()
  const tone = bandTone(score.band) ?? 'accent'
  const steps = improvements(score)
  const valueText = useMetricValueText()

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-2">
          <p className="text-figure-lg text-ink tabular-nums">
            {score.score}
            <span className="text-title font-normal text-ink-muted">/100</span>
          </p>
          {score.band && (
            <span
              className={cn(
                'inline-flex h-7 items-center rounded-full px-3 text-body-sm font-medium',
                BAND_CHIP[tone],
              )}
            >
              {t(`assistant:health.bands.${score.band}`)}
            </span>
          )}
        </div>
        <ProgressBar
          value={score.score}
          tone={tone}
          size="md"
          label={t('assistant:health.title')}
        />
        <p className="text-body-sm text-ink-muted">
          {t('assistant:health.window', {
            count: score.window.periods.length,
            withData: score.window.periodsWithData,
          })}
        </p>
      </div>

      {(score.latePaymentApplied || score.overLimitCards.length > 0) && (
        <ul className="space-y-2">
          {score.latePaymentApplied && <Warning>{t('assistant:health.latePayment')}</Warning>}
          {score.overLimitCards.map(card => (
            <Warning key={card.id}>
              {t('assistant:health.overLimit', { name: card.name, amount: money(card.overLimit) })}
            </Warning>
          ))}
        </ul>
      )}

      <ul className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
        {orderedMetrics(score.metrics).map(metric => (
          <MetricItem key={metric.key} metric={metric} />
        ))}
      </ul>

      {steps.length > 0 && (
        <div className="space-y-3 rounded-md bg-surface-sunken px-4 py-4">
          <h3 className="text-body font-semibold text-ink">{t('assistant:health.raise')}</h3>
          <ul className="space-y-2">
            {steps.map(step => (
              <li key={step.key} className="flex items-baseline justify-between gap-4 text-body-sm">
                <span className="text-ink text-pretty">
                  {step.sentence ??
                    t('assistant:health.nextStep', {
                      metric: t(`assistant:health.metrics.${step.key}`),
                      target: valueText(step.unit, step.targetValue),
                    })}
                </span>
                <span className="shrink-0 font-medium text-positive tabular-nums">
                  {t('assistant:health.points', { count: step.scoreGain })}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {score.explanation.footer && (
        <p className="text-body-sm text-ink-subtle text-pretty">{score.explanation.footer}</p>
      )}
    </div>
  )
}

function MetricItem({ metric }: { metric: HealthMetric }) {
  const { t } = useTranslation('assistant')
  const valueText = useMetricValueText()
  const scored = metric.status === 'OK' && metric.score !== null
  return (
    <li className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-body font-medium text-ink">{t(`health.metrics.${metric.key}`)}</span>
        <span className="text-body-sm text-ink-muted tabular-nums">
          {scored ? valueText(metric.unit, metric.value) : t('health.noData')}
        </span>
      </div>
      {scored && (
        <ProgressBar
          value={metric.score ?? 0}
          tone="neutral"
          label={t('health.metricScore', { metric: t(`health.metrics.${metric.key}`) })}
        />
      )}
      <p className="text-body-sm text-ink-muted text-pretty">
        {scored ? metric.sentence : metric.reason}
      </p>
    </li>
  )
}

/** PCT with one decimal, months as "2,4 meses"; the value comes from the backend. */
function useMetricValueText() {
  const { t } = useTranslation('assistant')
  const { locale } = useFormatters()
  return (unit: HealthMetric['unit'], value: number | null): string => {
    if (value === null) return ''
    if (unit === 'PCT') return formatPercent(value / 100, { locale, maximumFractionDigits: 1 })
    const months = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value)
    return t('health.months', { count: value, months })
  }
}

function Warning({ children }: { children: string }) {
  return (
    <li className="flex gap-2 rounded-md bg-warning-soft px-3 py-2.5 text-body-sm text-ink">
      <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />
      <span className="text-pretty">{children}</span>
    </li>
  )
}

function NoData({ score }: { score: HealthScore }) {
  const { t } = useTranslation('assistant')
  return (
    <EmptyState
      size="sm"
      icon={Thermometer}
      title={t('health.emptyTitle')}
      description={
        <div className="space-y-2">
          <p>{t('health.emptyBody')}</p>
          {score.explanation.missing.length > 0 && (
            <ul className="list-disc space-y-1 pl-5 text-left">
              {score.explanation.missing.map(item => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
        </div>
      }
    />
  )
}
