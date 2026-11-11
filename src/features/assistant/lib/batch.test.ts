import { AxiosError, AxiosHeaders } from 'axios'
import { describe, expect, it } from 'vitest'

import type { AssistantBatch, AssistantProposal, ProposalStatus } from '@/types'

import {
  approvedCount,
  batchErrorKind,
  canApply,
  canReview,
  canRollback,
  confirmationMatches,
  isDecidable,
  toApproveAll,
} from './batch'

const NOW = new Date('2026-11-11T12:00:00Z')

const proposal = (id: string, status: ProposalStatus, stale = false): AssistantProposal => ({
  id,
  seq: Number(id.slice(1)),
  kind: 'CREATE_TRANSACTION',
  status,
  movement: {
    type: 'EXPENSE',
    amount: 1000,
    category: 'FOOD',
    description: null,
    accountId: 'a',
    toAccountId: null,
    transactionDate: '2026-11-10',
  },
  before: null,
  changes: [],
  preview: null,
  reason: null,
  stale,
  errorStatus: null,
  memory: null,
})

const batch = (
  status: AssistantBatch['status'],
  proposals: AssistantProposal[],
  expiresAt = '2026-11-20T00:00:00Z',
): AssistantBatch => ({
  id: 'b',
  status,
  title: 'Lote',
  appliedAt: null,
  rolledBackAt: null,
  expiresAt,
  createdAt: '2026-11-10T00:00:00Z',
  counts: { total: proposals.length },
  proposals,
})

function httpError(status: number) {
  const config = { headers: new AxiosHeaders() }
  return new AxiosError(
    'failed',
    'ERR',
    config,
    {},
    {
      status,
      statusText: '',
      headers: {},
      config,
      data: { statusCode: status },
    },
  )
}

describe('review and apply locks', () => {
  const reviewing = batch('IN_REVIEW', [proposal('p1', 'APPROVED'), proposal('p2', 'PENDING')])

  it('draft or in review, and not expired, can be reviewed', () => {
    expect(canReview(reviewing, NOW)).toBe(true)
    expect(canReview(batch('DRAFT', []), NOW)).toBe(true)
    expect(canReview(batch('IN_REVIEW', [], '2026-11-11T00:00:00Z'), NOW)).toBe(false)
    expect(canReview(batch('APPLIED', []), NOW)).toBe(false)
  })

  it('apply needs IN_REVIEW and at least one approved row', () => {
    expect(canApply(reviewing, NOW)).toBe(true)
    expect(approvedCount(reviewing)).toBe(1)
    expect(canApply(batch('DRAFT', [proposal('p1', 'PENDING')]), NOW)).toBe(false)
    expect(canApply(batch('IN_REVIEW', [proposal('p1', 'REJECTED')]), NOW)).toBe(false)
  })

  it('only applied or partially applied batches can be undone', () => {
    expect(canRollback(batch('APPLIED', []))).toBe(true)
    expect(canRollback(batch('PARTIALLY_APPLIED', []))).toBe(true)
    expect(canRollback(batch('ROLLED_BACK', []))).toBe(false)
    expect(canRollback(batch('IN_REVIEW', []))).toBe(false)
  })

  it('"Aprobar todo" approves pending rows that are not stale; rejected keep their decision', () => {
    const mixed = batch('IN_REVIEW', [
      proposal('p1', 'APPROVED'),
      proposal('p2', 'PENDING'),
      proposal('p3', 'REJECTED'),
      proposal('p4', 'PENDING', true),
    ])
    expect(toApproveAll(mixed)).toEqual(['p2'])
    expect(isDecidable(proposal('p1', 'APPLIED'))).toBe(false)
    expect(isDecidable(proposal('p1', 'REJECTED'))).toBe(true)
  })

  it('the written confirmation ignores case and spaces', () => {
    expect(confirmationMatches(' aplicar ', 'APLICAR')).toBe(true)
    expect(confirmationMatches('aplica', 'APLICAR')).toBe(false)
  })
})

describe('batchErrorKind', () => {
  const inReview = batch('IN_REVIEW', [proposal('p1', 'APPROVED')])

  it('apply 409: the batch read again tells the causes apart', () => {
    expect(batchErrorKind('apply', httpError(409), inReview)).toBe('backupMissing')
    expect(
      batchErrorKind(
        'apply',
        httpError(409),
        batch('IN_REVIEW', [proposal('p1', 'PENDING', true)]),
      ),
    ).toBe('stale')
    expect(batchErrorKind('apply', httpError(409), batch('EXPIRED', []))).toBe('expired')
    expect(batchErrorKind('apply', httpError(409), batch('APPLYING', []))).toBe('busy')
    expect(batchErrorKind('apply', httpError(409), batch('APPLIED', []))).toBe('closed')
    expect(batchErrorKind('apply', httpError(409), undefined)).toBe('closed')
  })

  it('other codes', () => {
    expect(batchErrorKind('apply', httpError(400), inReview)).toBe('nothingApproved')
    expect(batchErrorKind('decide', httpError(409), batch('APPLIED', []))).toBe('closed')
    expect(batchErrorKind('rollback', httpError(409), batch('ROLLED_BACK', []))).toBe('closed')
    expect(batchErrorKind('rollback', httpError(409), batch('ROLLING_BACK', []))).toBe('busy')
    expect(batchErrorKind('load', httpError(404), undefined)).toBe('notFound')
    expect(batchErrorKind('decide', httpError(429), inReview)).toBe('rateLimit')
    expect(batchErrorKind('apply', new AxiosError('Network Error'), inReview)).toBe('offline')
    expect(batchErrorKind('apply', httpError(500), inReview)).toBe('unknown')
  })
})
