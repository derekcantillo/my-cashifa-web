import { useTranslation } from 'react-i18next'

/** What "Recalcular" does, shown before every recalculation. */
export function RecalculateExplanation({ periodLabel }: { periodLabel: string }) {
  const { t } = useTranslation('budget')
  return (
    <div className="space-y-2 text-body text-ink-muted text-pretty">
      <p>{t('recalculate.what', { period: periodLabel })}</p>
      <ul className="list-disc space-y-1 pl-5">
        <li>{t('recalculate.limits')}</li>
        <li>{t('recalculate.spent')}</li>
        <li>{t('recalculate.manual')}</li>
      </ul>
    </div>
  )
}
