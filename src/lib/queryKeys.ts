/**
 * Every React Query key in the app. Each domain has an `all` root so a mutation can
 * invalidate the whole domain by prefix (`invalidateQueries({ queryKey: queryKeys.x.all })`).
 */
export const queryKeys = {
  periods: {
    all: ['periods'] as const,
    current: ['periods', 'current'] as const,
  },
  periodLedger: {
    all: ['periodLedger'] as const,
    byPeriod: (periodId: string | undefined) => ['periodLedger', periodId] as const,
  },
  accounts: {
    all: ['accounts'] as const,
    /** Under `accounts`: anything that moves an anchor refreshes the history too. */
    adjustments: (accountId: string | undefined) => ['accounts', 'adjustments', accountId] as const,
  },
  institutions: {
    all: ['institutions'] as const,
  },
  transactions: {
    all: ['transactions'] as const,
    byPeriod: (periodId: string | undefined) => ['transactions', 'period', periodId] as const,
    detail: (id: string | undefined) => ['transactions', 'detail', id] as const,
  },
  budgets: {
    all: ['budgets'] as const,
    byPeriod: (periodId: string | undefined) => ['budgets', periodId] as const,
  },
  budgetRules: {
    all: ['budgetRules'] as const,
  },
  goals: {
    all: ['goals'] as const,
    detail: (id: string | undefined) => ['goals', id] as const,
  },
  reports: {
    all: ['reports'] as const,
    summary: (periodId: string | undefined) => ['reports', 'summary', periodId] as const,
    distribution: (periodId: string | undefined) => ['reports', 'distribution', periodId] as const,
    savingsProjection: ['reports', 'savingsProjection'] as const,
  },
  alerts: {
    all: ['alerts'] as const,
    list: (unreadOnly = false) => ['alerts', 'list', unreadOnly] as const,
    unreadCount: ['alerts', 'unreadCount'] as const,
  },
  recurringExpenses: {
    all: ['recurringExpenses'] as const,
    pending: (periodId: string | undefined) => ['recurringExpenses', 'pending', periodId] as const,
  },
  loans: {
    all: ['loans'] as const,
    detail: (id: string | undefined) => ['loans', id] as const,
  },
  installmentPlans: {
    all: ['installmentPlans'] as const,
    lists: ['installmentPlans', 'list'] as const,
    list: (filter: { accountId?: string; status?: string } = {}) =>
      ['installmentPlans', 'list', filter] as const,
    detail: (id: string | undefined) => ['installmentPlans', 'detail', id] as const,
    pending: (periodId: string | undefined) => ['installmentPlans', 'pending', periodId] as const,
  },
  assistant: {
    /** Only the thermometer: it follows the financial data (usage does not). */
    healthScores: ['assistant', 'healthScore'] as const,
    healthScore: (periodId: string | undefined) => ['assistant', 'healthScore', periodId] as const,
    usage: ['assistant', 'usage'] as const,
    batches: ['assistant', 'batches'] as const,
    memory: ['assistant', 'memory'] as const,
    batchList: (limit: number) => ['assistant', 'batches', 'list', limit] as const,
    batch: (id: string | undefined) => ['assistant', 'batches', 'detail', id] as const,
  },
  settings: ['settings'] as const,
  netWorth: ['netWorth'] as const,
}
