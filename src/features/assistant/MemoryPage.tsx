import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Brain,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import {
  Badge,
  Button,
  buttonClassName,
  Card,
  ConfirmDeleteDialog,
  EmptyState,
  Enter,
  IconButton,
  PageHeader,
  SectionError,
  Skeleton,
  Switch,
  type Tone,
} from '@/components/ui'
import { useAssistantMemory, useDeleteMemory, useUpdateMemory } from '@/hooks'
import { ROUTES } from '@/lib/routes'
import { useToastStore } from '@/store/toastStore'
import type { MemoryEntry, MemoryStatus } from '@/types'

import { MemoryFormModal } from './components/MemoryFormModal'
import {
  activeCount,
  groupMemory,
  isOverActiveLimit,
  MEMORY_ACTIVE_LIMIT,
  memoryErrorKind,
} from './lib/memory'

const STATUS_TONES: Record<MemoryStatus, Tone> = {
  PROPOSED: 'warning',
  ACTIVE: 'positive',
  ARCHIVED: 'neutral',
}

/**
 * /asistente/memoria: what CashifAI remembers between conversations. Derek creates,
 * edits, archives and deletes; entries the assistant proposes (PROPOSED) are approved
 * in their batch, like any other proposal.
 */
export function MemoryPage() {
  const { t } = useTranslation('assistant')
  const memory = useAssistantMemory()
  const [showArchived, setShowArchived] = useState(false)
  const [editing, setEditing] = useState<MemoryEntry | 'new' | null>(null)
  const entries = memory.data ?? []

  return (
    <div className="mx-auto max-w-3xl space-y-10">
      <Enter order={0}>
        <PageHeader
          title={t('memory.title')}
          description={t('memory.description')}
          actions={
            <>
              <Link to={ROUTES.assistant} className={buttonClassName({ variant: 'ghost' })}>
                <ArrowLeft aria-hidden className="size-4" />
                {t('memory.back')}
              </Link>
              <Button icon={Plus} onClick={() => setEditing('new')}>
                {t('memory.add')}
              </Button>
            </>
          }
        />
      </Enter>

      <Enter order={1} className="space-y-6">
        <Card variant="inset" padding="md" as="aside" className="flex gap-3">
          <ShieldCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-accent" />
          <div className="space-y-1 text-body-sm text-ink-muted text-pretty">
            <p className="text-body font-medium text-ink">{t('memory.privacyTitle')}</p>
            <p>{t('memory.privacy', { limit: MEMORY_ACTIVE_LIMIT })}</p>
            {memory.data && (
              <p className={isOverActiveLimit(entries) ? 'text-warning' : undefined}>
                {t('memory.activeCount', {
                  count: activeCount(entries),
                  limit: MEMORY_ACTIVE_LIMIT,
                })}
                {isOverActiveLimit(entries) && ` ${t('memory.overLimit')}`}
              </p>
            )}
          </div>
        </Card>

        {memory.isError ? (
          <Card>
            <SectionError
              onRetry={() => void memory.refetch()}
              message={t(`memory.errors.${memoryErrorKind(memory.error)}`)}
            />
          </Card>
        ) : memory.isPending ? (
          <Card className="space-y-4" aria-busy="true">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-10 w-full" />
            ))}
          </Card>
        ) : entries.length === 0 ? (
          <Card>
            <EmptyState
              icon={Brain}
              title={t('memory.emptyTitle')}
              description={t('memory.emptyBody')}
            />
          </Card>
        ) : (
          <>
            <Switch
              checked={showArchived}
              onChange={setShowArchived}
              label={t('memory.showArchived')}
            />
            {groupMemory(entries, showArchived).map(group => (
              <Card
                key={group.kind}
                as="section"
                padding="none"
                aria-labelledby={`memory-${group.kind}`}
                className="px-6 py-4"
              >
                <h2 id={`memory-${group.kind}`} className="text-body font-semibold text-ink">
                  {t(`memory.groups.${group.kind}`)}
                </h2>
                {group.entries.length === 0 ? (
                  <p className="py-3 text-body-sm text-ink-subtle">{t('memory.groupEmpty')}</p>
                ) : (
                  <ul className="divide-y divide-line">
                    {group.entries.map(entry => (
                      <MemoryRow key={entry.id} entry={entry} onEdit={() => setEditing(entry)} />
                    ))}
                  </ul>
                )}
              </Card>
            ))}
          </>
        )}
      </Enter>

      {editing && (
        <MemoryFormModal
          entry={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  )
}

function MemoryRow({ entry, onEdit }: { entry: MemoryEntry; onEdit: () => void }) {
  const { t } = useTranslation('assistant')
  const update = useUpdateMemory()
  const remove = useDeleteMemory()
  const pushToast = useToastStore(state => state.push)
  const [deleting, setDeleting] = useState(false)
  const proposed = entry.status === 'PROPOSED'
  const archived = entry.status === 'ARCHIVED'

  const setStatus = (status: MemoryStatus) =>
    update.mutate(
      { id: entry.id, input: { status } },
      {
        onSuccess: () =>
          pushToast(t(status === 'ARCHIVED' ? 'memory.archived' : 'memory.restored')),
        onError: error => pushToast(t(`memory.errors.${memoryErrorKind(error)}`), 'error'),
      },
    )

  return (
    <li className="flex items-start gap-3 py-3">
      <div className="min-w-0 flex-1 space-y-1">
        <p className={archived ? 'text-body text-ink-muted' : 'text-body text-ink'}>{entry.text}</p>
        <div className="flex flex-wrap items-center gap-2 text-body-sm text-ink-muted">
          <Badge tone={STATUS_TONES[entry.status]}>{t(`memory.status.${entry.status}`)}</Badge>
          {entry.origin !== 'DEREK' && <span>{t('memory.byAssistant')}</span>}
          {proposed && (
            <Link to={ROUTES.assistant} className="text-accent underline-offset-4 hover:underline">
              {t('memory.approveInBatch')}
            </Link>
          )}
        </div>
      </div>
      {!proposed && (
        <div className="flex shrink-0 items-center">
          <IconButton size="sm" label={t('memory.edit')} icon={Pencil} onClick={onEdit} />
          <IconButton
            size="sm"
            label={t(archived ? 'memory.restore' : 'memory.archive')}
            icon={archived ? ArchiveRestore : Archive}
            disabled={update.isPending}
            onClick={() => setStatus(archived ? 'ACTIVE' : 'ARCHIVED')}
          />
          <IconButton
            size="sm"
            label={t('memory.delete')}
            icon={Trash2}
            onClick={() => setDeleting(true)}
          />
        </div>
      )}
      {proposed && (
        <IconButton
          size="sm"
          label={t('memory.delete')}
          icon={Trash2}
          onClick={() => setDeleting(true)}
        />
      )}
      {deleting && (
        <ConfirmDeleteDialog
          title={t('memory.deleteTitle')}
          confirmLabel={t('memory.delete')}
          isPending={remove.isPending}
          error={remove.isError ? t(`memory.errors.${memoryErrorKind(remove.error)}`) : null}
          onConfirm={() =>
            remove.mutate(entry.id, {
              onSuccess: () => {
                pushToast(t('memory.deleted'))
                setDeleting(false)
              },
            })
          }
          onCancel={() => setDeleting(false)}
        >
          <p>{t('memory.deleteBody', { text: entry.text })}</p>
        </ConfirmDeleteDialog>
      )}
    </li>
  )
}
