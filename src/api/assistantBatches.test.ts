import { describe, expect, it } from 'vitest'

import { toProposal } from './assistantBatches'

const base = { id: 'p', seq: 1, reason: null, error: null, preview: null, before: null }
const BEFORE = {
  id: 't',
  type: 'EXPENSE',
  amount: '48000.00',
  category: 'FOOD',
  description: 'Mercado',
  accountId: 'a',
  toAccountId: null,
  transactionDate: '2026-11-02',
}

describe('toProposal', () => {
  it('a create shows its payload', () => {
    const row = toProposal({
      ...base,
      kind: 'CREATE_TRANSACTION',
      status: 'PENDING',
      payload: { type: 'EXPENSE', amount: 12000, category: 'FOOD', accountId: 'a' },
    })
    expect(row.movement).toMatchObject({ type: 'EXPENSE', amount: 12000, category: 'FOOD' })
    expect(row.changes).toEqual([])
  })

  it('an update shows the target with its changes, and which fields change', () => {
    const row = toProposal({
      ...base,
      kind: 'UPDATE_TRANSACTION',
      status: 'APPROVED',
      before: BEFORE,
      payload: { targetId: 't', changes: { amount: 50000, category: null } },
    })
    expect(row.movement).toMatchObject({ amount: 50000, category: 'FOOD', description: 'Mercado' })
    expect(row.before?.amount).toBe(48000)
    expect(row.changes).toEqual(['amount'])
  })

  it('a delete shows the target; a transfer gets its type; stale and unknown values', () => {
    expect(
      toProposal({
        ...base,
        kind: 'DELETE_TRANSACTION',
        status: 'PENDING',
        before: BEFORE,
        payload: {},
      }).movement.description,
    ).toBe('Mercado')
    expect(
      toProposal({
        ...base,
        kind: 'CREATE_TRANSFER',
        status: 'PENDING',
        payload: { amount: 'x', accountId: 'a', toAccountId: 'b' },
      }).movement,
    ).toMatchObject({ type: 'TRANSFER', amount: null, toAccountId: 'b' })
    const stale = toProposal({
      ...base,
      kind: 'WHATEVER',
      status: 'NEW',
      payload: {},
      error: { stale: true, status: 409 },
    })
    expect(stale).toMatchObject({ stale: true, errorStatus: 409, status: 'FAILED' })
  })
})
