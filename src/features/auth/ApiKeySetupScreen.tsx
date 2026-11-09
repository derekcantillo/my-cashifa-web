import { useQueryClient } from '@tanstack/react-query'
import { TriangleAlert } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router-dom'

import { apiHost, useApiKeyStore } from '@/api'
import { LanguageSwitcher, ThemeSwitcher } from '@/components/layout'
import { Button, Card, Eyebrow } from '@/components/ui'
import { ROUTES, SETUP_REASON_PARAM, SETUP_REASON_REJECTED } from '@/lib/routes'

import { ApiKeyCheckAlert } from './components/ApiKeyCheckAlert'
import { ApiKeyField } from './components/ApiKeyField'
import { useApiKeyForm } from './components/useApiKeyForm'

const FORM_ID = 'api-key-setup'

/**
 * First screen without a stored key (and where a rejected key sends the user). The key
 * is checked against the server before it is stored.
 */
export function ApiKeySetupScreen() {
  const { t } = useTranslation(['auth', 'common'])
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const setApiKey = useApiKeyStore(state => state.setApiKey)
  const [searchParams] = useSearchParams()
  const rejected = searchParams.get(SETUP_REASON_PARAM) === SETUP_REASON_REJECTED

  const { register, submit, isSubmitting, required, failure } = useApiKeyForm(apiKey => {
    setApiKey(apiKey)
    // Nothing cached under a previous key survives.
    queryClient.clear()
    navigate(ROUTES.dashboard, { replace: true })
  })

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-12">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center">
          <p className="font-serif text-[34px] leading-none text-ink">{t('common:app.name')}</p>
          <Eyebrow as="p" className="mt-2">
            {t('common:app.tagline')}
          </Eyebrow>
        </div>

        <Card variant="floating" padding="lg" className="space-y-6 max-sm:p-6">
          <header className="space-y-2">
            <h1 className="font-serif text-display-md text-ink">{t('setup.title')}</h1>
            <p className="text-body text-ink-muted text-pretty">{t('setup.description')}</p>
          </header>

          {rejected && !failure && (
            <div className="flex gap-3 rounded-md bg-warning-soft px-4 py-3">
              <TriangleAlert aria-hidden className="mt-0.5 size-[18px] shrink-0 text-warning" />
              <p className="text-body-sm text-ink text-pretty">{t('setup.rejected')}</p>
            </div>
          )}

          <form
            id={FORM_ID}
            noValidate
            onSubmit={event => void submit(event)}
            className="space-y-4"
          >
            <ApiKeyField
              id="api-key"
              label={t('setup.apiKeyLabel')}
              error={required ? t('setup.errors.required') : null}
              {...register('apiKey')}
            />
            {failure && <ApiKeyCheckAlert failure={failure} />}
            <Button type="submit" loading={isSubmitting} className="w-full">
              {isSubmitting ? t('setup.checking') : t('setup.connect')}
            </Button>
          </form>
        </Card>

        <div className="space-y-4 text-center">
          <p className="text-body-sm text-ink-muted">
            {t('setup.server', { host: apiHost() })} · {t('setup.storedHere')}
          </p>
          <div className="flex items-center justify-center gap-2">
            <ThemeSwitcher />
            <LanguageSwitcher />
          </div>
        </div>
      </div>
    </main>
  )
}
