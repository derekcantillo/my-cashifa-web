import { useTranslation } from 'react-i18next'

import { errorProps, Field, Input, Switch } from '@/components/ui'

import type { InstallmentToggleValues, ToggleErrorCode, ToggleField } from '../lib/purchaseToggle'

interface InstallmentToggleFieldsProps {
  /** `needsCycle`: a card without cut or payment day can't have plans yet. */
  state: 'available' | 'needsCycle'
  enabled: boolean
  onEnabledChange: (enabled: boolean) => void
  values: InstallmentToggleValues
  onChange: (patch: Partial<InstallmentToggleValues>) => void
  errors: Partial<Record<ToggleField, ToggleErrorCode>>
  rateRequired: boolean
}

/**
 * "A cuotas" in a new card expense: number of installments and rate (the card's by
 * default). "Compra anterior" makes it a purchase already in the statement, with its
 * current installment and whether its installments count as expenses.
 */
export function InstallmentToggleFields({
  state,
  enabled,
  onEnabledChange,
  values,
  onChange,
  errors,
  rateRequired,
}: InstallmentToggleFieldsProps) {
  const { t } = useTranslation(['transactions', 'settings'])
  const errorText = (code: ToggleErrorCode | undefined) =>
    code === undefined
      ? null
      : code === 'beforeAnchor'
        ? t('installments.beforeAnchor')
        : t(`settings:plans.errors.form.${code}`)
  const countError = errorText(errors.installmentCount)
  const rateError = errorText(errors.monthlyRate)
  const currentError = errorText(errors.currentInstallment)
  const legacyError = errorText(errors.legacy)

  return (
    <fieldset className="space-y-4 rounded-sm bg-surface-sunken/60 p-4">
      <legend className="sr-only">{t('installments.legend')}</legend>
      <div className="space-y-1">
        <Switch
          checked={enabled}
          onChange={onEnabledChange}
          disabled={state === 'needsCycle'}
          label={t('installments.toggle')}
        />
        <p className="text-body-sm text-ink-muted">
          {t(
            state === 'needsCycle'
              ? 'installments.needsCycle'
              : enabled
                ? 'installments.explainOn'
                : 'installments.explainOff',
          )}
        </p>
      </div>

      {enabled && (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="installments-count" label={t('installments.count')} error={countError}>
              <Input
                id="installments-count"
                inputMode="numeric"
                autoComplete="off"
                placeholder="12"
                value={values.installmentCount}
                onChange={event => onChange({ installmentCount: event.target.value })}
                invalid={Boolean(countError)}
                {...errorProps('installments-count', countError)}
              />
            </Field>
            <Field
              id="installments-rate"
              label={t('installments.rate')}
              hint={rateRequired ? undefined : t('installments.rateHint')}
              error={rateError}
            >
              <Input
                id="installments-rate"
                inputMode="decimal"
                autoComplete="off"
                placeholder="2,1155"
                value={values.monthlyRate}
                onChange={event => onChange({ monthlyRate: event.target.value })}
                invalid={Boolean(rateError)}
                {...errorProps('installments-rate', rateError)}
              />
            </Field>
          </div>

          <div className="space-y-1">
            <Switch
              checked={values.legacy}
              onChange={legacy => onChange({ legacy })}
              label={t('installments.legacy')}
            />
            <p className="text-body-sm text-ink-muted">{t('installments.legacyHint')}</p>
            {legacyError && (
              <p role="alert" className="text-body-sm text-negative">
                {legacyError}
              </p>
            )}
          </div>

          {values.legacy && (
            <div className="grid items-start gap-4 sm:grid-cols-2">
              <Field
                id="installments-current"
                label={t('installments.current')}
                hint={t('installments.optional')}
                error={currentError}
              >
                <Input
                  id="installments-current"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="1"
                  value={values.currentInstallment}
                  onChange={event => onChange({ currentInstallment: event.target.value })}
                  invalid={Boolean(currentError)}
                  {...errorProps('installments-current', currentError)}
                />
              </Field>
              <div className="space-y-1 sm:pt-7">
                <Switch
                  checked={values.recognizeInstallments}
                  onChange={recognizeInstallments => onChange({ recognizeInstallments })}
                  label={t('installments.recognize')}
                />
                <p className="text-body-sm text-ink-muted">{t('installments.recognizeHint')}</p>
              </div>
            </div>
          )}
        </>
      )}
    </fieldset>
  )
}
