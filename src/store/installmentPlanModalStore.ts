import { create } from 'zustand'

import type { InstallmentPlanKind } from '@/types'

/**
 * The installment plan modal: a plan's detail (schedule and actions, from Mis productos,
 * a plan movement in Gastos…) or a new plan of a card (`create`: a purchase already in
 * the statement or a term extension).
 */
interface InstallmentPlanModalState {
  isOpen: boolean
  mode: 'detail' | 'create'
  planId?: string
  /** Create mode: the card. */
  accountId?: string
  kind?: Exclude<InstallmentPlanKind, 'PURCHASE'>
  open: (planId: string) => void
  openCreate: (accountId: string, kind?: Exclude<InstallmentPlanKind, 'PURCHASE'>) => void
  close: () => void
}

const CLOSED = { planId: undefined, accountId: undefined, kind: undefined }

export const useInstallmentPlanModalStore = create<InstallmentPlanModalState>()(set => ({
  isOpen: false,
  mode: 'detail',
  ...CLOSED,
  open: planId => set({ ...CLOSED, isOpen: true, mode: 'detail', planId }),
  openCreate: (accountId, kind = 'LEGACY') =>
    set({ ...CLOSED, isOpen: true, mode: 'create', accountId, kind }),
  close: () => set({ ...CLOSED, isOpen: false }),
}))
