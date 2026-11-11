import { describe, expect, it } from 'vitest'

import type { BudgetRule } from '@/types'

import { draftTotal, ruleDraft, ruleDraftError, rulesToRemove, rulesToSave } from './budgetRules'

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

  it('empty is valid (no rule); anything else must be 0–100', () => {
    expect(ruleDraftError('')).toBeNull()
    expect(ruleDraftError('101')).toBe('invalid')
    expect(ruleDraftError('12,5')).toBeNull()
  })

  it('emptying a category with a rule removes it; empty without a rule removes nothing', () => {
    const draft = { ...ruleDraft(RULES), TAXES: ' ', PERSONAL: '' }
    expect(rulesToRemove(RULES, draft)).toEqual(['TAXES'])
    expect(rulesToRemove(RULES, ruleDraft(RULES))).toEqual([])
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
