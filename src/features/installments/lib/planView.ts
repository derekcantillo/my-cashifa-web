import type { Tone } from '@/components/ui'
import type { ApiErrorMessages } from '@/lib/apiError'
import type {
  InstallmentPlan,
  InstallmentPlanDetail,
  InstallmentScheduleItem,
  InstallmentState,
} from '@/types'

/**
 * How each state of the backend's schedule reads. Only what asks for an action (a
 * pending installment) or confirms one (recognized) gets a color; the rest stay neutral.
 */
export const STATE_TONES: Record<InstallmentState, Tone> = {
  BILLED_BEFORE_TRACKING: 'neutral',
  RECOGNIZED: 'positive',
  PENDING: 'warning',
  FUTURE: 'neutral',
  NOT_RECOGNIZED: 'neutral',
  SETTLED: 'neutral',
}

/** "3/36" progress: installments billed so far (backend's `currentInstallment`). */
export function planProgress(
  plan: Pick<InstallmentPlan, 'currentInstallment' | 'installmentCount'>,
) {
  const total = plan.installmentCount
  const current = Math.min(plan.currentInstallment, total)
  return { current, total, percent: total > 0 ? (current / total) * 100 : 0 }
}

/**
 * The next installment to be billed: the one after the `currentInstallment` billed so
 * far, straight from the backend's schedule. `null` when every one is billed or the
 * plan is settled.
 */
export function nextInstallment(
  plan: Pick<InstallmentPlanDetail, 'currentInstallment' | 'status' | 'schedule'>,
): InstallmentScheduleItem | null {
  if (plan.status === 'SETTLED') return null
  return plan.schedule.find(item => item.number === plan.currentInstallment + 1) ?? null
}

/** Billed installments waiting to be registered as expense ("Fijos por registrar"). */
export function pendingInstallments(
  plan: Pick<InstallmentPlanDetail, 'schedule'>,
): InstallmentScheduleItem[] {
  return plan.schedule.filter(item => item.state === 'PENDING')
}

export type InstallmentAction = 'register' | 'undo'

/**
 * What a schedule row offers. A settled plan offers nothing per installment: its
 * settlement is undone as a whole ("Deshacer liquidación"), which brings them back.
 */
export function installmentAction(
  plan: Pick<InstallmentPlan, 'status'>,
  item: Pick<InstallmentScheduleItem, 'state'>,
): InstallmentAction | null {
  if (plan.status === 'SETTLED') return null
  if (item.state === 'PENDING') return 'register'
  if (item.state === 'RECOGNIZED') return 'undo'
  return null
}

export interface PlanLocks {
  /** Some installment is recognized as expense (or went into the settlement). */
  hasRecognized: boolean
  /** Amount, count, dates, "cuota actual" and "cuentan como gasto": only with nothing
   * recognized and not settled (400 / 409 otherwise). Description, category and rate
   * always change. */
  canEditStructure: boolean
  /** The backend refuses (400) while something is recognized. */
  canDelete: boolean
  canSettle: boolean
  canUnsettle: boolean
}

export function planLocks(plan: Pick<InstallmentPlanDetail, 'status' | 'schedule'>): PlanLocks {
  const hasRecognized = plan.schedule.some(item => item.state === 'RECOGNIZED')
  return {
    hasRecognized,
    canEditStructure: !hasRecognized && plan.status !== 'SETTLED',
    canDelete: !hasRecognized,
    canSettle: plan.status === 'ACTIVE',
    canUnsettle: plan.status === 'SETTLED',
  }
}

/**
 * What settling registers at once: every tracked installment not recognized yet (billed
 * or not), as the backend does. Nothing when the plan doesn't count installments as
 * expenses: settling then only stops showing them.
 */
export function settlementPreview(
  plan: Pick<InstallmentPlanDetail, 'recognizeInstallments' | 'billedBeforeTracking' | 'schedule'>,
): { count: number; amount: number; from: number | null } {
  if (!plan.recognizeInstallments) return { count: 0, amount: 0, from: null }
  const remaining = plan.schedule.filter(
    item => item.number > plan.billedBeforeTracking && item.state !== 'RECOGNIZED',
  )
  return {
    count: remaining.length,
    // Cents, so adding up many installments doesn't drift.
    amount: remaining.reduce((sum, item) => sum + Math.round(item.principal * 100), 0) / 100,
    from: remaining[0]?.number ?? null,
  }
}

/** Running plans first (newest purchase first, the backend's order), then the rest. */
export function splitPlans<T extends Pick<InstallmentPlan, 'status'>>(
  plans: readonly T[],
): { active: T[]; closed: T[] } {
  return {
    active: plans.filter(plan => plan.status === 'ACTIVE'),
    closed: plans.filter(plan => plan.status !== 'ACTIVE'),
  }
}

/** A card's plans, by account id. */
export function plansByAccount<T extends Pick<InstallmentPlan, 'accountId'>>(
  plans: readonly T[],
): Map<string, T[]> {
  const map = new Map<string, T[]>()
  for (const plan of plans) map.set(plan.accountId, [...(map.get(plan.accountId) ?? []), plan])
  return map
}

/** "Cuota actual según el extracto" ↔ `billedBeforeTracking` ("va en la 9/24" → 8 paid). */
export const billedBeforeFromCurrent = (current: number) => Math.max(0, current - 1)
export const currentFromBilledBefore = (billedBefore: number) => billedBefore + 1

export type PlanAction =
  'create' | 'update' | 'remove' | 'register' | 'undo' | 'settle' | 'unsettle'

/** Translation keys (`settings:plans.errors.*`) of what each status means per action. */
export type PlanErrorKey =
  | 'createValidation'
  | 'updateValidation'
  | 'updateSettled'
  | 'deleteRecognized'
  | 'registerConflict'
  | 'registerValidation'
  | 'undoGone'
  | 'undoSettlement'
  | 'settleConflict'
  | 'settleValidation'
  | 'unsettleConflict'
  | 'actionFailed'

/**
 * What each status code means on each plan endpoint (never the backend's English text):
 * - create 400: card without cut/payment day or rate, a PURCHASE before the card's
 *   anchor, bad data.
 * - update 400: structure changed with recognized installments; 409: the plan is settled.
 * - remove 400: it still has recognized installments.
 * - register 409: already recognized or the plan is settled; 400: not billed yet, or the
 *   plan doesn't count installments as expenses.
 * - undo 404: not recognized anymore; 409: it holds the settlement.
 * - settle 409: already settled; 400: a future date or before the purchase.
 * - unsettle 409: not settled anymore.
 * Kinds left out keep the generic message.
 */
export const PLAN_ERROR_KEYS: Record<
  PlanAction,
  Partial<Record<keyof ApiErrorMessages, PlanErrorKey>>
> = {
  create: { validation: 'createValidation', unknown: 'actionFailed' },
  update: { validation: 'updateValidation', conflict: 'updateSettled', unknown: 'actionFailed' },
  remove: { validation: 'deleteRecognized', unknown: 'actionFailed' },
  register: {
    conflict: 'registerConflict',
    validation: 'registerValidation',
    unknown: 'actionFailed',
  },
  undo: { notFound: 'undoGone', conflict: 'undoSettlement', unknown: 'actionFailed' },
  settle: { conflict: 'settleConflict', validation: 'settleValidation', unknown: 'actionFailed' },
  unsettle: { conflict: 'unsettleConflict', unknown: 'actionFailed' },
}

export function planErrorMessages(
  action: PlanAction,
  generic: ApiErrorMessages,
  translate: (key: PlanErrorKey) => string,
): ApiErrorMessages {
  const own = Object.fromEntries(
    Object.entries(PLAN_ERROR_KEYS[action]).map(([kind, key]) => [kind, translate(key)]),
  )
  return { ...generic, ...own }
}
