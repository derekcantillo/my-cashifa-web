import type { Tone } from '@/components/ui'
import { apiErrorStatus } from '@/lib/apiError'
import type {
  AssistantBatch,
  AssistantBatchSummary,
  AssistantProposal,
  BatchStatus,
  ProposalStatus,
} from '@/types'

const REVIEWABLE: BatchStatus[] = ['DRAFT', 'IN_REVIEW']
const DECIDABLE: ProposalStatus[] = ['PENDING', 'APPROVED', 'REJECTED']

/** Rows can still be approved or rejected (the backend also checks expiry). */
export function canReview(batch: AssistantBatchSummary, now: Date = new Date()): boolean {
  return REVIEWABLE.includes(batch.status) && new Date(batch.expiresAt) > now
}

export function isDecidable(proposal: AssistantProposal): boolean {
  return DECIDABLE.includes(proposal.status)
}

/**
 * What "Aprobar todo" (POST /approve-all) approves: the pending rows that are not stale.
 * Rejected rows keep their decision.
 */
export function toApproveAll(batch: AssistantBatch): string[] {
  return batch.proposals
    .filter(proposal => proposal.status === 'PENDING' && !proposal.stale)
    .map(proposal => proposal.id)
}

export function approvedCount(batch: AssistantBatch): number {
  return batch.proposals.filter(proposal => proposal.status === 'APPROVED').length
}

/** The backend moves a batch to IN_REVIEW once a row is approved; apply needs one. */
export function canApply(batch: AssistantBatch, now: Date = new Date()): boolean {
  return canReview(batch, now) && batch.status === 'IN_REVIEW' && approvedCount(batch) > 0
}

export function canRollback(batch: AssistantBatchSummary): boolean {
  return batch.status === 'APPLIED' || batch.status === 'PARTIALLY_APPLIED'
}

/** The written confirmation: the word, ignoring case and surrounding spaces. */
export function confirmationMatches(typed: string, word: string): boolean {
  return typed.trim().toLocaleLowerCase() === word.trim().toLocaleLowerCase()
}

export type BatchAction = 'decide' | 'apply' | 'rollback' | 'load'

export type BatchErrorKind =
  /** Apply: 409 with the batch still in review and nothing stale = today's backup is missing. */
  | 'backupMissing'
  | 'stale'
  | 'expired'
  | 'busy'
  /** 409 on a batch that is no longer in review (decide/apply) or has nothing to undo. */
  | 'closed'
  | 'nothingApproved'
  | 'notFound'
  | 'rateLimit'
  | 'offline'
  | 'unknown'

/**
 * Why a batch request failed, by status code. Every apply precondition answers 409, so
 * the batch as read again afterwards tells them apart: EXPIRED → expired; APPLYING →
 * busy; a row marked stale → stale; still IN_REVIEW → the only check left, today's
 * backup.
 */
export function batchErrorKind(
  action: BatchAction,
  error: unknown,
  batchAfter: AssistantBatch | undefined,
): BatchErrorKind {
  const status = apiErrorStatus(error)
  switch (status) {
    case undefined:
      return 'offline'
    case 404:
      return 'notFound'
    case 429:
      return 'rateLimit'
    case 400:
      return action === 'apply' ? 'nothingApproved' : 'unknown'
    case 409:
      if (batchAfter?.status === 'EXPIRED') return 'expired'
      if (batchAfter?.status === 'APPLYING' || batchAfter?.status === 'ROLLING_BACK') return 'busy'
      if (action === 'apply') {
        if (batchAfter?.proposals.some(proposal => proposal.stale)) return 'stale'
        if (batchAfter?.status === 'IN_REVIEW') return 'backupMissing'
      }
      return 'closed'
    default:
      return 'unknown'
  }
}

const BATCH_TONES: Record<BatchStatus, Tone> = {
  DRAFT: 'neutral',
  IN_REVIEW: 'warning',
  APPLYING: 'warning',
  APPLIED: 'positive',
  PARTIALLY_APPLIED: 'warning',
  FAILED: 'negative',
  ROLLING_BACK: 'warning',
  ROLLED_BACK: 'neutral',
  DISCARDED: 'neutral',
  EXPIRED: 'neutral',
}

const PROPOSAL_TONES: Record<ProposalStatus, Tone> = {
  PENDING: 'neutral',
  APPROVED: 'positive',
  REJECTED: 'neutral',
  APPLIED: 'positive',
  FAILED: 'negative',
  REVERTED: 'neutral',
  REVERT_CONFLICT: 'negative',
  SKIPPED: 'neutral',
}

export const batchTone = (status: BatchStatus): Tone => BATCH_TONES[status]
export const proposalTone = (status: ProposalStatus): Tone => PROPOSAL_TONES[status]
