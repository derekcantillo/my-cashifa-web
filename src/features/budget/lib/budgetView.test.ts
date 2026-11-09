import { describe, expect, it } from 'vitest'

import type { BudgetLine, BudgetRule, RecurringExpense } from '@/types'

import {
  budgetRows,
  budgetSource,
  isOverBudget,
  limitChange,
  parseRulePercentage,
} from './budgetView'

const expense = (
  name: string,
  category: RecurringExpense['category'],
  active = true,
): RecurringExpense => ({
  id: name,
  name,
  category,
  estimatedAmount: 1_000_000,
  isAmountFixed: true,
  dayOfMonth: 5,
  active,
  createdAt: '',
  updatedAt: '',
})

const line = (
  category: BudgetLine['category'],
  limitAmount: number,
  spentAmount = 0,
): BudgetLine => ({
  id: category,
  periodId: 'p',
  category,
  limitAmount,
  spentAmount,
  percentage: 0,
})

const RULES: BudgetRule[] = [
  { category: 'FOOD', targetPercentage: 20 },
  { category: 'HOUSING', targetPercentage: 30 },
  { category: 'TAXES', targetPercentage: 0 },
]

describe('budgetSource (the backend precedence)', () => {
  it('an active recurring expense wins over a rule', () => {
    const source = budgetSource('HOUSING', [expense('Arriendo', 'HOUSING')], RULES)
    expect(source).toMatchObject({ kind: 'fixed' })
    expect(source.kind === 'fixed' && source.expenses.map(item => item.name)).toEqual(['Arriendo'])
  })

  it('a paused recurring expense does not count', () => {
    expect(budgetSource('HOUSING', [expense('Arriendo', 'HOUSING', false)], RULES)).toEqual({
      kind: 'rule',
      percentage: 30,
    })
  })

  it('a rule at 0 % is still a rule (the backend sets the limit to 0)', () => {
    expect(budgetSource('TAXES', [], RULES)).toEqual({ kind: 'rule', percentage: 0 })
  })

  it('without either, the limit is manual', () => {
    expect(budgetSource('PERSONAL', [], RULES)).toEqual({ kind: 'manual' })
  })
})

describe('budgetRows', () => {
  it('budgeted categories first, largest limit first (ties in category order); the rest after', () => {
    const { budgeted, rest } = budgetRows(
      [line('FOOD', 500_000, 120_000), line('PERSONAL', 0, 40_000), line('HEALTH', 0)],
      [expense('Arriendo', 'HOUSING')],
      RULES,
    )
    expect(budgeted.map(row => row.category)).toEqual(['FOOD', 'HOUSING', 'TAXES', 'PERSONAL'])
    expect(budgeted.find(row => row.category === 'HOUSING')?.line).toBeNull()
    expect(rest.map(row => row.category)).toContain('HEALTH')
    expect(rest.map(row => row.category)).not.toContain('FOOD')
  })
})

describe('isOverBudget', () => {
  it('compares the backend figures', () => {
    expect(isOverBudget(line('FOOD', 100, 101))).toBe(true)
    expect(isOverBudget(line('FOOD', 100, 100))).toBe(false)
    expect(isOverBudget(line('FOOD', 0, 1))).toBe(true)
    expect(isOverBudget(null)).toBe(false)
  })
})

describe('limitChange', () => {
  it('reads the limit before and after from the backend lists', () => {
    expect(limitChange('FOOD', [line('FOOD', 100)], [line('FOOD', 250)])).toEqual({
      before: 100,
      after: 250,
    })
    expect(limitChange('FOOD', undefined, [])).toEqual({ before: null, after: 0 })
  })
})

describe('parseRulePercentage', () => {
  it('0 to 100 with up to two decimals, comma or dot', () => {
    expect(parseRulePercentage('15')).toBe(15)
    expect(parseRulePercentage('12,5')).toBe(12.5)
    expect(parseRulePercentage(' 0 ')).toBe(0)
    expect(parseRulePercentage('100')).toBe(100)
    expect(parseRulePercentage('100.01')).toBeNull()
    expect(parseRulePercentage('1.234')).toBeNull()
    expect(parseRulePercentage('')).toBeNull()
    expect(parseRulePercentage('-3')).toBeNull()
  })
})
