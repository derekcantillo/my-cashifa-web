import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Modal, SectionError, Skeleton } from '@/components/ui'
import { useAccounts, useInstallmentPlan } from '@/hooks'
import { useInstallmentPlanModalStore } from '@/store/installmentPlanModalStore'

import { PlanDetail } from './PlanDetail'
import { PlanForm } from './PlanForm'
import { SettlePlan } from './SettlePlan'

type View = 'detail' | 'edit' | 'settle'

/**
 * Mounted once in AppShell while its store says it's open. Create mode adds a plan to a
 * card; detail mode shows one plan, with its edit form and the settle step in place.
 */
export function InstallmentPlanModal() {
  const { t } = useTranslation('settings')
  const { mode, planId, accountId, kind, open, close } = useInstallmentPlanModalStore()
  const accounts = useAccounts()
  const plan = useInstallmentPlan(mode === 'detail' ? planId : undefined)
  const [view, setView] = useState<View>('detail')
  const card = accounts.data?.find(
    account => account.id === (mode === 'create' ? accountId : plan.data?.accountId),
  )

  if (mode === 'create') {
    return (
      <Modal title={t('plans.createTitle', { name: card?.name ?? '' })} onClose={close}>
        {accounts.isError ? (
          <SectionError onRetry={() => void accounts.refetch()} />
        ) : !card ? (
          <Skeleton className="h-52 w-full" />
        ) : (
          <PlanForm
            mode="create"
            card={card}
            kind={kind ?? 'LEGACY'}
            onDone={created => {
              setView('detail')
              open(created.id)
            }}
            onCancel={close}
          />
        )}
      </Modal>
    )
  }

  const title =
    view === 'edit'
      ? t('plans.editTitle')
      : view === 'settle'
        ? t('plans.settleTitle', { name: plan.data?.description ?? '' })
        : plan.data
          ? t('plans.detailTitle', { name: plan.data.description, card: plan.data.account.name })
          : t('plans.title')

  return (
    <Modal title={title} onClose={close}>
      {plan.isError ? (
        <SectionError message={t('plans.loadError')} onRetry={() => void plan.refetch()} />
      ) : plan.isPending ? (
        <div className="space-y-4" aria-busy="true">
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-52 w-full" />
        </div>
      ) : view === 'edit' ? (
        <PlanForm
          mode="edit"
          plan={plan.data}
          card={card}
          onDone={() => setView('detail')}
          onCancel={() => setView('detail')}
        />
      ) : view === 'settle' ? (
        <SettlePlan
          plan={plan.data}
          onBack={() => setView('detail')}
          onDone={() => setView('detail')}
        />
      ) : (
        <PlanDetail
          plan={plan.data}
          onEdit={() => setView('edit')}
          onSettle={() => setView('settle')}
          onDeleted={close}
        />
      )}
    </Modal>
  )
}
