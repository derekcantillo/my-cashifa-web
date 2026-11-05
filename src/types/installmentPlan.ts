import type { Category } from './category'

// Mirrors the backend installment-plans module (IInstallmentPlanResponse,
// IInstallmentPlanDetail, IPendingInstallment). The schedule is computed by the backend:
// the web never rebuilds it.

/**
 * - `PURCHASE`: a new purchase in installments; the backend writes a FINANCED_PURCHASE
 *   for the full amount on the card.
 * - `LEGACY`: a purchase already in the statement (before the card's anchor): no movement.
 * - `REFINANCE`: a term extension of existing debt: no movement.
 */
export const INSTALLMENT_PLAN_KINDS = ['PURCHASE', 'LEGACY', 'REFINANCE'] as const
export type InstallmentPlanKind = (typeof INSTALLMENT_PLAN_KINDS)[number]

/** `FINISHED` is computed: every installment billed and none pending. */
export type InstallmentPlanStatus = 'ACTIVE' | 'FINISHED' | 'SETTLED'

export const INSTALLMENT_STATES = [
  /** Paid before the app knew the plan ("va en la 9/24" → 1 to 8). */
  'BILLED_BEFORE_TRACKING',
  /** Has its EXPENSE (or went into the settlement). */
  'RECOGNIZED',
  /** Billed and not recognized: shows in "Fijos por registrar". */
  'PENDING',
  /** Not billed yet. */
  'FUTURE',
  /** The plan doesn't count its installments as expenses. */
  'NOT_RECOGNIZED',
  /** Covered by the plan's settlement. */
  'SETTLED',
] as const
export type InstallmentState = (typeof INSTALLMENT_STATES)[number]

/** Same bounds as the backend DTO. */
export const MIN_INSTALLMENTS = 2
export const MAX_INSTALLMENTS = 48
/** `@MaxLength(120)` on `description`. */
export const PLAN_DESCRIPTION_MAX_LENGTH = 120

export interface InstallmentPlan {
  id: string
  /** The CREDIT_CARD account. */
  accountId: string
  account: { id: string; name: string }
  kind: InstallmentPlanKind
  description: string
  /** What was bought; also each recognized installment's category. `null` only when the
   * installments don't count as expenses. */
  category: Category | null
  principal: number
  installmentCount: number
  /** % per month, fixed for the plan (only estimates interest). */
  monthlyRate: number
  /** % effective per year, computed by the backend. */
  effectiveAnnualRate: number
  /** `YYYY-MM-DD`. */
  startDate: string
  /** `YYYY-MM-DD`: the cut that bills installment 1. */
  firstStatementDate: string
  billedBeforeTracking: number
  recognizeInstallments: boolean
  status: InstallmentPlanStatus
  /** `YYYY-MM-DD`. */
  settledAt: string | null
  /** Principal of each installment (the last one may differ by the rounding). */
  installmentAmount: number
  /** Installments billed up to today: "va en la 9/24". */
  currentInstallment: number
  /** Principal not billed yet (0 once settled). */
  remainingPrincipal: number
  estimatedRemainingInterest: number
  /** The FINANCED_PURCHASE of a PURCHASE; `null` on LEGACY and REFINANCE. */
  financedPurchaseTransactionId: string | null
  createdAt: string
  updatedAt: string
}

export interface InstallmentScheduleItem {
  number: number
  /** `YYYY-MM-DD`: the cut that bills it. */
  statementDate: string
  /** `YYYY-MM-DD`: the payment day after that cut; when it counts as an expense. */
  dueDate: string
  principal: number
  /** On the principal still financed before it: an estimate, the statement has the real one. */
  estimatedInterest: number
  state: InstallmentState
  transactionId: string | null
  /** What was recognized as expense (the settlement: all the remaining principal). */
  recognizedAmount: number | null
}

export interface InstallmentPlanDetail extends InstallmentPlan {
  schedule: InstallmentScheduleItem[]
}

/** A billed, unrecognized installment due in the period ("Fijos por registrar"). */
export interface PendingInstallment {
  planId: string
  kind: InstallmentPlanKind
  number: number
  installmentCount: number
  description: string
  category: Category | null
  accountId: string
  accountName: string
  /** `YYYY-MM-DD`. */
  statementDate: string
  /** `YYYY-MM-DD`. */
  dueDate: string
  principal: number
  estimatedInterest: number
}

/** POST /installment-plans/pending/register: each installment with its new expense. */
export interface RegisteredInstallment extends PendingInstallment {
  transactionId: string
}

/** Matches CreateInstallmentPlanDto exactly (the backend rejects unknown fields). */
export interface CreateInstallmentPlanInput {
  accountId: string
  kind: InstallmentPlanKind
  description: string
  category?: Category
  principal: number
  installmentCount: number
  /** Defaults to the card's `defaultMonthlyRate` (400 if the card has none). */
  monthlyRate?: number
  /** `YYYY-MM-DD`, not in the future. */
  startDate: string
  /** `YYYY-MM-DD`; only its month counts. Defaults to the first cut since `startDate`. */
  firstStatementDate?: string
  /** Installments paid before tracking: 8 when the statement says "9/24". */
  billedBeforeTracking?: number
  /** Defaults to true on PURCHASE and LEGACY, false on REFINANCE. */
  recognizeInstallments?: boolean
}

/**
 * Matches UpdateInstallmentPlanDto. With recognized installments only `description`,
 * `category` and `monthlyRate` can change (400 otherwise); a settled plan can't change
 * its structure (409). `category: null` clears it (only when nothing is recognized as
 * expense).
 */
export interface UpdateInstallmentPlanInput {
  description?: string
  category?: Category | null
  monthlyRate?: number
  principal?: number
  installmentCount?: number
  startDate?: string
  firstStatementDate?: string
  billedBeforeTracking?: number
  recognizeInstallments?: boolean
}

export interface InstallmentPlanFilter {
  accountId?: string
  status?: InstallmentPlanStatus
}
