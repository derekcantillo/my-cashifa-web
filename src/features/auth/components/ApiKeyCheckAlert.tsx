import { CircleAlert, KeyRound, ServerCrash, WifiOff, type LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { apiHost } from '@/api'

import type { ApiKeyCheckError, ApiKeyCheckFailure } from '../lib/apiKeyCheck'

const ICONS: Record<ApiKeyCheckError, LucideIcon> = {
  invalidKey: KeyRound,
  unreachable: WifiOff,
  serverError: ServerCrash,
  unexpected: CircleAlert,
}

/** Why the server didn't take the key, and what to do about it. */
export function ApiKeyCheckAlert({ failure }: { failure: ApiKeyCheckFailure }) {
  const { t } = useTranslation('auth')
  const Icon = ICONS[failure.kind]
  const values = { host: apiHost(), status: failure.status ?? '' }

  return (
    <div role="alert" className="flex gap-3 rounded-md bg-negative-soft px-4 py-3">
      <Icon aria-hidden className="mt-0.5 size-[18px] shrink-0 text-negative" />
      <div className="min-w-0 space-y-0.5">
        <p className="text-body font-medium text-ink">{t(`setup.errors.${failure.kind}.title`)}</p>
        <p className="text-body-sm text-ink-muted text-pretty">
          {t(`setup.errors.${failure.kind}.body`, values)}
        </p>
      </div>
    </div>
  )
}
