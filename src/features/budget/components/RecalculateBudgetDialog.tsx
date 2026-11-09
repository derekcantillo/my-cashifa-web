import { useTranslation } from 'react-i18next'

import { Button, Modal } from '@/components/ui'
import { useApiErrorMessages, useRecalculateBudget } from '@/hooks'
import { apiErrorMessage } from '@/lib/apiError'
import { useToastStore } from '@/store/toastStore'

import { RecalculateExplanation } from './RecalculateExplanation'

/** "Recalcular" only after this confirmation: it rewrites limits and recounts spending. */
export function RecalculateBudgetDialog({
  periodId,
  periodLabel,
  onClose,
}: {
  periodId: string
  periodLabel: string
  onClose: () => void
}) {
  const { t } = useTranslation(['budget', 'common'])
  const recalculate = useRecalculateBudget()
  const apiErrorMessages = useApiErrorMessages()
  const pushToast = useToastStore(state => state.push)

  return (
    <Modal
      size="sm"
      title={t('recalculate.title')}
      onClose={() => !recalculate.isPending && onClose()}
      footer={
        <>
          <Button
            variant="ghost"
            className="ml-auto"
            onClick={onClose}
            disabled={recalculate.isPending}
          >
            {t('common:common.cancel')}
          </Button>
          <Button
            loading={recalculate.isPending}
            onClick={() =>
              recalculate.mutate(periodId, {
                onSuccess: () => {
                  pushToast(t('recalculate.done'))
                  onClose()
                },
              })
            }
          >
            {t('recalculate.confirm')}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <RecalculateExplanation periodLabel={periodLabel} />
        {recalculate.isError && (
          <p role="alert" className="text-body-sm text-negative">
            {apiErrorMessage(recalculate.error, apiErrorMessages)}
          </p>
        )}
      </div>
    </Modal>
  )
}
