import { parseRulePercentage } from '@/features/budget/lib/budgetView'
import { CATEGORIES, type BudgetRule, type Category } from '@/types'

export type RuleDraft = Record<Category, string>

export type RuleDraftError = 'invalid' | 'cannotRemove'

/** One field per category: its percentage, or empty when it has no rule. */
export function ruleDraft(rules: readonly BudgetRule[]): RuleDraft {
  const byCategory = new Map(rules.map(rule => [rule.category, rule.targetPercentage]))
  return Object.fromEntries(
    CATEGORIES.map(category => {
      const percentage = byCategory.get(category)
      return [category, percentage === undefined ? '' : String(percentage)]
    }),
  ) as RuleDraft
}

/**
 * Empty is "no rule", which only a category without one can stay: the backend has no way
 * to delete a rule (PUT /budget-rules only upserts), so an existing one goes to 0 % instead.
 */
export function ruleDraftError(value: string, hasRule: boolean): RuleDraftError | null {
  if (value.trim() === '') return hasRule ? 'cannotRemove' : null
  return parseRulePercentage(value) === null ? 'invalid' : null
}

/**
 * Only what changed: a new rule or a different percentage. Untouched categories are not
 * sent, so saving never creates rules at 0 % (a rule at 0 % sets the limit to 0 on every
 * recalculation and replaces a manual limit).
 */
export function rulesToSave(rules: readonly BudgetRule[], draft: RuleDraft): BudgetRule[] {
  const byCategory = new Map(rules.map(rule => [rule.category, rule.targetPercentage]))
  return CATEGORIES.flatMap(category => {
    const percentage = parseRulePercentage(draft[category])
    if (percentage === null || byCategory.get(category) === percentage) return []
    return [{ category, targetPercentage: percentage }]
  })
}

/** Sum of the percentages as typed (empty and invalid count as 0), for the "Total" line. */
export function draftTotal(draft: RuleDraft): number {
  return CATEGORIES.reduce((sum, category) => sum + (parseRulePercentage(draft[category]) ?? 0), 0)
}
