import { Brain, ChevronDown, Inbox, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import {
  Badge,
  Button,
  buttonClassName,
  Card,
  EmptyState,
  Enter,
  PageHeader,
  SectionError,
  Skeleton,
} from '@/components/ui'
import { useAssistantBatches, useFormatters } from '@/hooks'
import { cn } from '@/lib/cn'
import { ROUTES } from '@/lib/routes'
import { useAssistantPanelStore } from '@/store/assistantPanelStore'

import { BatchCard } from './components/BatchCard'
import { batchErrorKind, batchTone } from './lib/batch'

/**
 * /asistente: every batch of proposals, newest first. Opening one shows its review table
 * with "Aplicar" (in review) or "Deshacer lote" (applied).
 */
export function AssistantPage() {
  const { t } = useTranslation('assistant')
  const { locale } = useFormatters()
  const batches = useAssistantBatches()
  const toggleAssistant = useAssistantPanelStore(state => state.toggle)
  const [openId, setOpenId] = useState<string | null>(null)
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' })

  return (
    <div className="mx-auto max-w-4xl space-y-10">
      <Enter order={0}>
        <PageHeader
          title={t('page.title')}
          description={t('page.description')}
          actions={
            <>
              <Link to={ROUTES.assistantMemory} className={buttonClassName({ variant: 'ghost' })}>
                <Brain aria-hidden className="size-4" />
                {t('page.memory')}
              </Link>
              <Button variant="secondary" icon={Sparkles} onClick={toggleAssistant}>
                {t('page.openChat')}
              </Button>
            </>
          }
        />
      </Enter>

      <Enter order={1}>
        {batches.isError ? (
          <Card>
            <SectionError
              onRetry={() => void batches.refetch()}
              message={t(`batch.errors.${batchErrorKind('load', batches.error, undefined)}`)}
            />
          </Card>
        ) : batches.isPending ? (
          <Card className="space-y-4" aria-busy="true">
            {Array.from({ length: 3 }, (_, index) => (
              <Skeleton key={index} className="h-12 w-full" />
            ))}
          </Card>
        ) : batches.data.length === 0 ? (
          <Card>
            <EmptyState
              icon={Inbox}
              title={t('page.emptyTitle')}
              description={t('page.emptyBody')}
            />
          </Card>
        ) : (
          <ul className="space-y-3" aria-label={t('page.listLabel')}>
            {batches.data.map(batch => {
              const open = openId === batch.id
              return (
                <li key={batch.id} className="space-y-3">
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setOpenId(open ? null : batch.id)}
                    className="flex w-full items-center gap-4 rounded-card bg-surface-raised px-5 py-4 text-left shadow-raised transition-tactile hover:bg-surface"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-body font-medium text-ink">
                        {batch.title}
                      </span>
                      <span className="block text-body-sm text-ink-muted">
                        {date.format(new Date(batch.createdAt))} ·{' '}
                        {t('page.rows', { count: batch.counts.total })}
                      </span>
                    </span>
                    <Badge tone={batchTone(batch.status)}>
                      {t(`batch.status.${batch.status}`)}
                    </Badge>
                    <ChevronDown
                      aria-hidden
                      className={cn(
                        'size-4 shrink-0 text-ink-muted transition-tactile',
                        open && 'rotate-180',
                      )}
                    />
                  </button>
                  {open && <BatchCard batchId={batch.id} />}
                </li>
              )
            })}
          </ul>
        )}
      </Enter>
    </div>
  )
}
