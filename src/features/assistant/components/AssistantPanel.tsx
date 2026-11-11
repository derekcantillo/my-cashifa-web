import { CircleAlert, Info, MessageSquarePlus, SendHorizontal, Sparkles, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router-dom'

import { Button, Eyebrow, IconButton, Spinner, Textarea } from '@/components/ui'
import {
  useAssistantUsage,
  useFormatters,
  useSelectedPeriod,
  useSendAssistantMessage,
} from '@/hooks'
import { cn } from '@/lib/cn'
import { dateKeyToDate, formatDayMonth } from '@/lib/format'
import { useAssistantPanelStore, type AssistantMessage } from '@/store/assistantPanelStore'
import type { AssistantUsage } from '@/types'

import { BatchCard } from './BatchCard'
import {
  chatErrorKind,
  endsConversation,
  MESSAGE_MAX_LENGTH,
  replyBody,
  replyNotice,
  screenOf,
  splitByFigures,
  usageState,
} from '../lib/chat'

export const ASSISTANT_PANEL_ID = 'assistant-panel'
export const ASSISTANT_TOGGLE_ID = 'assistant-toggle'

const SUGGESTIONS = ['spending', 'budget', 'health'] as const

/**
 * CashifAI, read-only: it reads Derek's data through the backend's tools and never
 * writes. Side panel over the page (not modal), kept open across screens; the
 * conversation lives for the session.
 */
export function AssistantPanel() {
  const { t } = useTranslation('assistant')
  const { pathname } = useLocation()
  const { periodId } = useSelectedPeriod()
  const { conversationId, messages, close, addMessage, removeMessage, setConversationId, reset } =
    useAssistantPanelStore()
  const usage = useAssistantUsage()
  const send = useSendAssistantMessage()
  const [draft, setDraft] = useState('')
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLElement>(null)

  const resetDate = useResetDate(usage.data)
  const state = usage.data ? usageState(usage.data) : null
  const locked = state === 'off' || state === 'blocked'
  const errorKind = send.isError ? chatErrorKind(send.error, usage.data) : null

  useEffect(() => {
    inputRef.current?.focus()
  }, [])
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [messages.length, send.isPending])

  const closePanel = useCallback(() => {
    close()
    document.getElementById(ASSISTANT_TOGGLE_ID)?.focus()
  }, [close])

  // Esc closes the panel while focus is inside it (dialogs handle their own Esc).
  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape' && panelRef.current?.contains(document.activeElement)) {
        closePanel()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [closePanel])

  const submit = (text: string) => {
    const question = text.trim()
    if (!question || send.isPending || locked) return
    const pendingId = addMessage({ role: 'user', text: question })
    setDraft('')
    send.mutate(
      { conversationId, text: question, context: { screen: screenOf(pathname), periodId } },
      {
        onSuccess: ({ conversationId: id, reply, proposals }) => {
          setConversationId(id)
          addMessage({
            role: 'assistant',
            text: reply.text,
            status: reply.status,
            unverifiedFigures: reply.unverifiedFigures,
            batchId: proposals?.batchId,
          })
        },
        onError: error => {
          // Not answered: the question goes back to the composer.
          removeMessage(pendingId)
          setDraft(question)
          if (endsConversation(chatErrorKind(error, usage.data))) setConversationId(null)
        },
      },
    )
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    submit(draft)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      submit(draft)
    }
  }

  return (
    <aside
      id={ASSISTANT_PANEL_ID}
      ref={panelRef}
      aria-labelledby="assistant-title"
      className="fixed inset-y-0 right-0 z-40 flex w-full flex-col border-l border-line bg-canvas shadow-floating sm:w-[420px]"
    >
      <header className="flex items-start gap-2 border-b border-line px-5 pt-5 pb-4">
        <Sparkles aria-hidden className="mt-1 size-5 shrink-0 text-accent" />
        <div className="min-w-0 flex-1">
          <h2 id="assistant-title" className="text-title text-ink">
            CashifAI
          </h2>
          <Eyebrow as="p">{t('chat.readOnly')}</Eyebrow>
        </div>
        <IconButton
          label={t('chat.new')}
          icon={MessageSquarePlus}
          size="sm"
          disabled={messages.length === 0 || send.isPending}
          onClick={() => {
            reset()
            send.reset()
            inputRef.current?.focus()
          }}
        />
        <IconButton label={t('chat.close')} icon={X} size="sm" onClick={closePanel} />
      </header>

      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-5 py-5">
        {messages.length === 0 ? (
          <div className="space-y-4">
            <p className="text-body text-ink-muted text-pretty">{t('chat.intro')}</p>
            <div className="flex flex-col items-start gap-2">
              {SUGGESTIONS.map(key => (
                <Button
                  key={key}
                  variant="secondary"
                  size="sm"
                  disabled={locked || send.isPending}
                  onClick={() => submit(t(`chat.suggestions.${key}`))}
                  className="h-auto min-h-9 py-2 text-left whitespace-normal"
                >
                  {t(`chat.suggestions.${key}`)}
                </Button>
              ))}
            </div>
          </div>
        ) : (
          <ol aria-live="polite" className="space-y-4">
            {messages.map(message => (
              <MessageItem key={message.id} message={message} />
            ))}
          </ol>
        )}
        {send.isPending && (
          <p className="mt-4 flex items-center gap-2 text-body-sm text-ink-muted" role="status">
            <Spinner />
            {t('chat.thinking')}
          </p>
        )}
        <div ref={endRef} />
      </div>

      <div className="space-y-3 border-t border-line px-5 pt-4 pb-5">
        {errorKind && (
          <p
            role="alert"
            className="flex gap-2 rounded-md bg-negative-soft px-3 py-2.5 text-body-sm text-ink"
          >
            <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-negative" />
            <span className="text-pretty">
              {t(`chat.errors.${errorKind}`, { date: resetDate })}
            </span>
          </p>
        )}
        <form onSubmit={onSubmit} className="flex items-end gap-2">
          <label htmlFor="assistant-input" className="sr-only">
            {t('chat.inputLabel')}
          </label>
          <Textarea
            ref={inputRef}
            id="assistant-input"
            rows={2}
            maxLength={MESSAGE_MAX_LENGTH}
            value={draft}
            disabled={locked}
            placeholder={t('chat.placeholder')}
            onChange={event => setDraft(event.target.value)}
            onKeyDown={onKeyDown}
            className="max-h-40"
          />
          <IconButton
            type="submit"
            variant="secondary"
            label={t('chat.send')}
            icon={SendHorizontal}
            disabled={locked || send.isPending || draft.trim() === ''}
          />
        </form>
        <UsageLine usage={usage.data} isError={usage.isError} />
      </div>
    </aside>
  )
}

function MessageItem({ message }: { message: AssistantMessage }) {
  const { t } = useTranslation('assistant')
  if (message.role === 'user') {
    return (
      <li className="flex justify-end">
        <p className="max-w-[85%] rounded-card rounded-br-sm bg-accent-soft px-4 py-2.5 text-body whitespace-pre-wrap text-ink">
          {message.text}
        </p>
      </li>
    )
  }
  const status = message.status ?? 'OK'
  const notice = replyNotice(status)
  const body = replyBody(message.text, status)
  const figures = message.unverifiedFigures ?? []

  return (
    <li className="space-y-2">
      {body && (
        <p className="text-body whitespace-pre-wrap text-ink text-pretty">
          {splitByFigures(body, figures).map((segment, index) =>
            segment.unverified ? (
              <mark
                key={index}
                title={t('chat.unverifiedFigure')}
                className="rounded-sm bg-warning-soft px-0.5 text-ink underline decoration-warning decoration-dotted underline-offset-4"
              >
                {segment.text}
                <span className="sr-only"> ({t('chat.unverifiedFigure')})</span>
              </mark>
            ) : (
              <span key={index}>{segment.text}</span>
            ),
          )}
        </p>
      )}
      {(notice || figures.length > 0) && (
        <p
          className={cn(
            'flex gap-2 rounded-md px-3 py-2 text-body-sm text-ink',
            notice === 'refused' ? 'bg-surface-sunken' : 'bg-warning-soft',
          )}
        >
          <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-ink-muted" />
          <span className="text-pretty">
            {t(`chat.notices.${notice ?? 'unverified'}`, { count: figures.length })}
          </span>
        </p>
      )}
      {message.batchId && <BatchCard batchId={message.batchId} compact />}
    </li>
  )
}

/** "Este mes: US$ 0,12 de US$ 5,00 · 12 consultas", plus what limits the assistant. */
function UsageLine({ usage, isError }: { usage: AssistantUsage | undefined; isError: boolean }) {
  const { t, i18n } = useTranslation('assistant')
  const resetDate = useResetDate(usage)
  if (isError) return <p className="text-body-sm text-ink-subtle">{t('usage.error')}</p>
  if (!usage) return <p className="h-5" aria-hidden />
  const state = usageState(usage)
  const usd = new Intl.NumberFormat(i18n.resolvedLanguage === 'en' ? 'en-US' : 'es-CO', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  })
  return (
    <div className="space-y-1 text-body-sm">
      <p className="text-ink-muted tabular-nums">
        {t('usage.month', {
          spent: usd.format(usage.month.spentUsd),
          budget: usd.format(usage.month.budgetUsd),
          count: usage.monthCalls,
        })}
      </p>
      {state !== 'ok' && (
        <p className={state === 'fake' ? 'text-ink-subtle' : 'text-warning'}>
          {t(`usage.states.${state}`, { date: resetDate })}
        </p>
      )}
    </div>
  )
}

/** "1 dic": when the monthly cap resets. */
function useResetDate(usage: AssistantUsage | undefined): string {
  const { locale } = useFormatters()
  return usage ? formatDayMonth(dateKeyToDate(usage.monthResetsOn), locale) : ''
}
