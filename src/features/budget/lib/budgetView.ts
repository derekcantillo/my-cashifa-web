import {
  CATEGORIES,
  type BudgetLine,
  type BudgetRule,
  type Category,
  type RecurringExpense,
} from '@/types'

/**
 * Where the backend takes a category's limit from when it recalculates
 * (`BudgetRecalculationService.recalculateBudgets`), in its order of precedence:
 * - `fixed`: the category has active recurring expenses → limit = their estimated amounts.
 * - `rule`: it has a `BudgetRule` (even at 0 %) → limit = the period's base × percentage.
 * - `manual`: neither → the recalculation leaves the limit alone (set with PUT /budgets),
 *   unless the category has card installments due in the period (see `MANUAL_KEEPS`).
 * Card installments due in the period are added on top in every case. The web only reads
 * which inputs exist; the amounts come from GET /budgets.
 */
export type BudgetSource =
  | { kind: 'fixed'; expenses: RecurringExpense[] }
  | { kind: 'rule'; percentage: number }
  | { kind: 'manual' }

export function budgetSource(
  category: Category,
  recurringExpenses: readonly RecurringExpense[],
  rules: readonly BudgetRule[],
): BudgetSource {
  const expenses = recurringExpenses.filter(
    expense => expense.active && expense.category === category,
  )
  if (expenses.length > 0) return { kind: 'fixed', expenses }
  const rule = rules.find(item => item.category === category)
  if (rule) return { kind: 'rule', percentage: rule.targetPercentage }
  return { kind: 'manual' }
}

export interface BudgetRow {
  category: Category
  /** The period's budget line; `null` when the backend has none for the category yet. */
  line: BudgetLine | null
  source: BudgetSource
}

/** A row worth showing up front: it has a limit, spending, or something that sets a limit. */
export function hasBudget(row: BudgetRow): boolean {
  return (
    (row.line !== null && (row.line.limitAmount > 0 || row.line.spentAmount > 0)) ||
    row.source.kind !== 'manual'
  )
}

/**
 * Every category with its line and source. Those with a budget first, by limit (largest
 * first); the rest after, in the usual category order.
 */
export function budgetRows(
  lines: readonly BudgetLine[],
  recurringExpenses: readonly RecurringExpense[],
  rules: readonly BudgetRule[],
): { budgeted: BudgetRow[]; rest: BudgetRow[] } {
  const byCategory = new Map(lines.map(line => [line.category, line]))
  const rows = CATEGORIES.map(category => ({
    category,
    line: byCategory.get(category) ?? null,
    source: budgetSource(category, recurringExpenses, rules),
  }))
  const budgeted = rows
    .filter(hasBudget)
    .sort((a, b) => (b.line?.limitAmount ?? 0) - (a.line?.limitAmount ?? 0))
  return { budgeted, rest: rows.filter(row => !hasBudget(row)) }
}

/** Spending over the limit (both from the backend); a 0 limit with spending is over too. */
export function isOverBudget(line: BudgetLine | null): boolean {
  return line !== null && line.spentAmount > line.limitAmount
}

/** A category's limit before and after a write, both as the backend returned them. */
export interface LimitChange {
  before: number | null
  after: number
}

export function limitChange(
  category: Category,
  before: readonly BudgetLine[] | undefined,
  after: readonly BudgetLine[],
): LimitChange {
  return {
    before: before?.find(line => line.category === category)?.limitAmount ?? null,
    after: after.find(line => line.category === category)?.limitAmount ?? 0,
  }
}

/** A rule percentage as typed: 0–100 with up to two decimals (BudgetRuleItemDto). */
export function parseRulePercentage(value: string): number | null {
  const trimmed = value.trim()
  if (!/^\d{1,3}([.,]\d{1,2})?$/.test(trimmed)) return null
  const percentage = Number(trimmed.replace(',', '.'))
  return percentage <= 100 ? percentage : null
}
