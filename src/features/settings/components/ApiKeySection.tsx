import { KeyRound } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { apiHost } from '@/api'
import { Button } from '@/components/ui'

import { SettingsSection } from './SettingsSection'

const ChangeApiKeyModal = lazy(() =>
  import('@/features/auth/components/ChangeApiKeyModal').then(m => ({
    default: m.ChangeApiKeyModal,
  })),
)

/** Where the app connects and "Cambiar clave". The key itself is never shown. */
export function ApiKeySection() {
  const { t } = useTranslation('settings')
  const [changing, setChanging] = useState(false)

  return (
    <SettingsSection
      id="api-key-title"
      title={t('apiKey.title')}
      description={t('apiKey.description')}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-3 py-4">
        <KeyRound aria-hidden className="size-[18px] shrink-0 text-ink-muted" />
        <div className="min-w-0 flex-1">
          <p className="text-body font-medium text-ink">{t('apiKey.stored')}</p>
          <p className="truncate text-body-sm text-ink-muted">
            {t('apiKey.server', { host: apiHost() })}
          </p>
        </div>
        <Button size="sm" variant="secondary" onClick={() => setChanging(true)}>
          {t('apiKey.change')}
        </Button>
      </div>
      {changing && (
        <Suspense fallback={null}>
          <ChangeApiKeyModal onClose={() => setChanging(false)} />
        </Suspense>
      )}
    </SettingsSection>
  )
}
