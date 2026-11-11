import { parseAmount } from '@/lib/parseAmount'
import type { BudgetRule, BudgetRulesUpdateResult, Category } from '@/types'

import { apiClient } from './client'
import { toCategory, type RawAmount } from './mappers'

interface RawBudgetRule {
  category: string
  targetPercentage: RawAmount
}

interface RawBudgetRulesUpdateResult {
  rules: RawBudgetRule[]
  totalPercentage: RawAmount
  warning: string | null
}

function toBudgetRule(raw: RawBudgetRule): BudgetRule {
  return { category: toCategory(raw.category), targetPercentage: parseAmount(raw.targetPercentage) }
}

export interface BudgetRulesRepository {
  get(): Promise<BudgetRule[]>
  /** Upserts the given rules; categories not sent keep their current rule. */
  update(rules: BudgetRule[]): Promise<BudgetRulesUpdateResult>
  /** Deletes a category's rule (404 if it has none). Budgets are not recalculated. */
  remove(category: Category): Promise<void>
}

const httpBudgetRulesRepository: BudgetRulesRepository = {
  async remove(category) {
    await apiClient.delete(`/budget-rules/${encodeURIComponent(category)}`)
  },
  async get() {
    const { data } = await apiClient.get<RawBudgetRule[]>('/budget-rules')
    return data.map(toBudgetRule)
  },
  async update(rules) {
    const { data } = await apiClient.put<RawBudgetRulesUpdateResult>('/budget-rules', { rules })
    return {
      rules: data.rules.map(toBudgetRule),
      totalPercentage: parseAmount(data.totalPercentage),
      warning: data.warning,
    }
  },
}

export const budgetRulesRepository: BudgetRulesRepository = httpBudgetRulesRepository
