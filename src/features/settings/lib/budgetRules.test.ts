import { describe, expect, it } from 'vitest'

import type { BudgetRule } from '@/types'

import { draftTotal, ruleDraft, ruleDraftError, rulesToSave } from './budgetRules'

const RULES: BudgetRule[] = [
  { category: 'FOOD', targetPercentage: 20 },
  { category: 'TAXES', targetPercentage: 0 },
]

describe('rule draft', () => {
  it('categories without a rule start empty, not at 0', () => {
    const draft = ruleDraft(RULES)
    expect(draft.FOOD).toBe('20')
    expect(draft.TAXES).toBe('0')
    expect(draft.PERSONAL).toBe('')
  })

  it('an existing rule cannot be emptied (the backend cannot delete it)', () => {
    expect(ruleDraftError('', true)).toBe('cannotRemove')
    expect(ruleDraftError('', false)).toBeNull()
    expect(ruleDraftError('101', false)).toBe('invalid')
    expect(ruleDraftError('12,5', true)).toBeNull()
  })
})

describe('rulesToSave', () => {
  it('sends only new or changed rules, never untouched empty categories', () => {
    const draft = { ...ruleDraft(RULES), FOOD: '25', PERSONAL: '5' }
    expect(rulesToSave(RULES, draft)).toEqual([
      { category: 'FOOD', targetPercentage: 25 },
      { category: 'PERSONAL', targetPercentage: 5 },
    ])
  })

  it('nothing changed, nothing to send', () => {
    expect(rulesToSave(RULES, { ...ruleDraft(RULES), FOOD: '20,0' })).toEqual([])
  })
})

describe('draftTotal', () => {
  it('adds what is typed', () => {
    expect(draftTotal({ ...ruleDraft(RULES), PERSONAL: '7,5' })).toBe(27.5)
  })
})
