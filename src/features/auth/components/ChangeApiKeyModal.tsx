import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'

import { useApiKeyStore } from '@/api'
import { Button, Modal, useModalClose } from '@/components/ui'
import { useToastStore } from '@/store/toastStore'

import { ApiKeyCheckAlert } from './ApiKeyCheckAlert'
import { ApiKeyField } from './ApiKeyField'
import { useApiKeyForm } from './useApiKeyForm'

const FORM_ID = 'change-api-key'

/** "Cambiar clave": the new key replaces the stored one only once the server accepts it. */
export function ChangeApiKeyModal({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation(['auth', 'common'])
  const queryClient = useQueryClient()
  const setApiKey = useApiKeyStore(state => state.setApiKey)
  const pushToast = useToastStore(state => state.push)

  const { register, submit, isSubmitting, isDirty, required, failure } = useApiKeyForm(apiKey => {
    setApiKey(apiKey)
    // Everything on screen is refetched with the new key.
    void queryClient.invalidateQueries()
    pushToast(t('change.saved'))
    onClose()
  })

  return (
    <Modal
      title={t('change.title')}
      onClose={onClose}
      confirmClose={isDirty && !isSubmitting}
      footer={
        <>
          <CancelButton disabled={isSubmitting} />
          <Button type="submit" form={FORM_ID} loading={isSubmitting}>
            {t('change.submit')}
          </Button>
        </>
      }
    >
      <form id={FORM_ID} noValidate onSubmit={event => void submit(event)} className="space-y-4">
        <p className="text-body text-ink-muted text-pretty">{t('change.intro')}</p>
        <ApiKeyField
          id="new-api-key"
          label={t('change.newKeyLabel')}
          error={required ? t('setup.errors.required') : null}
          {...register('apiKey')}
        />
        {failure && <ApiKeyCheckAlert failure={failure} />}
      </form>
    </Modal>
  )
}

/** Goes through the modal's close (asks before discarding a typed key). */
function CancelButton({ disabled }: { disabled: boolean }) {
  const { t } = useTranslation('common')
  const requestClose = useModalClose()
  return (
    <Button variant="ghost" className="ml-auto" onClick={requestClose} disabled={disabled}>
      {t('common.cancel')}
    </Button>
  )
}
