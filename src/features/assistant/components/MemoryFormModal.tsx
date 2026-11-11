import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'

import { Button, errorProps, Field, Modal, Select, Textarea } from '@/components/ui'
import { useCreateMemory, useUpdateMemory } from '@/hooks'
import { MEMORY_KINDS, type MemoryEntry, type MemoryKind } from '@/types'

import { MEMORY_TEXT_MAX, memoryErrorKind, memoryTextError } from '../lib/memory'

const FORM_ID = 'memory-form'

/** Create (always ACTIVE: Derek wrote it) or edit an entry's kind and text. */
export function MemoryFormModal({
  entry,
  onClose,
}: {
  entry: MemoryEntry | null
  onClose: () => void
}) {
  const { t } = useTranslation('assistant')
  const create = useCreateMemory()
  const update = useUpdateMemory()
  const [kind, setKind] = useState<MemoryKind>(entry?.kind ?? 'FACT')
  const [text, setText] = useState(entry?.text ?? '')
  const [showErrors, setShowErrors] = useState(false)
  const mutation = entry ? update : create
  const textError = showErrors ? memoryTextError(text) : null
  const dirty = entry ? kind !== entry.kind || text.trim() !== entry.text : text.trim() !== ''

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setShowErrors(true)
    if (memoryTextError(text)) return
    const input = { kind, text: text.trim() }
    if (entry) {
      update.mutate({ id: entry.id, input }, { onSuccess: onClose })
    } else {
      create.mutate(input, { onSuccess: onClose })
    }
  }

  return (
    <Modal
      title={t(entry ? 'memory.editTitle' : 'memory.createTitle')}
      onClose={onClose}
      confirmClose={dirty && !mutation.isPending}
      footer={
        <>
          <Button
            variant="ghost"
            className="ml-auto"
            onClick={onClose}
            disabled={mutation.isPending}
          >
            {t('batch.cancel')}
          </Button>
          <Button type="submit" form={FORM_ID} loading={mutation.isPending} disabled={!dirty}>
            {t('memory.save')}
          </Button>
        </>
      }
    >
      <form id={FORM_ID} noValidate onSubmit={submit} className="space-y-4">
        <Field id="memory-kind" label={t('memory.kindLabel')}>
          <Select
            id="memory-kind"
            value={kind}
            onChange={event => setKind(event.target.value as MemoryKind)}
          >
            {MEMORY_KINDS.map(item => (
              <option key={item} value={item}>
                {t(`memory.kinds.${item}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          id="memory-text"
          label={t('memory.textLabel')}
          error={textError ? t(`memory.textErrors.${textError}`, { max: MEMORY_TEXT_MAX }) : null}
          help={t('memory.textHelp', { count: text.trim().length, max: MEMORY_TEXT_MAX })}
        >
          <Textarea
            id="memory-text"
            rows={4}
            value={text}
            onChange={event => setText(event.target.value)}
            invalid={Boolean(textError)}
            placeholder={t('memory.textPlaceholder')}
            {...errorProps('memory-text', textError, true)}
          />
        </Field>
        {mutation.isError && (
          <p
            role="alert"
            className="rounded-sm bg-negative-soft px-3 py-2.5 text-body-sm text-negative"
          >
            {t(`memory.errors.${memoryErrorKind(mutation.error)}`)}
          </p>
        )}
      </form>
    </Modal>
  )
}
