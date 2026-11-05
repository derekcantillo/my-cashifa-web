import { useState } from 'react'

import { Button } from '@/components/ui'
import { NetWorthView, type NetWorthViewProps } from '@/features/net-worth'
import { assetAccounts } from '@/features/net-worth/lib/netWorthView'
import type { Account, AccountType, Goal, Loan, NetWorth } from '@/types'

const STAMP = '2026-09-18T10:00:00.000Z'

function account(
  id: string,
  name: string,
  type: AccountType,
  currentBalance: number,
  withInitialBalance = true,
): Account {
  return {
    id,
    name,
    type,
    createdAt: STAMP,
    updatedAt: STAMP,
    initialBalance: withInitialBalance ? currentBalance : 0,
    initialBalanceDate: withInitialBalance ? STAMP : null,
    currentBalance,
    institution: null,
    hasDebitCard: false,
    cardLast4: null,
    creditCard: null,
  }
}

/**
 * A credit card with the backend's figures: configured (with a limit) its balance is
 * ≤ 0 when owed, `debt = max(0, −balance)`, `available = max(0, limit − debt)`,
 * `overLimit = max(0, debt − limit)`; without a limit only the balance is known.
 */
function card(
  id: string,
  name: string,
  currentBalance: number,
  creditLimit: number | null,
  installments: { activePlans: number; remainingInstallmentPrincipal: number } = {
    activePlans: 0,
    remainingInstallmentPrincipal: 0,
  },
): Account {
  const debt = Math.max(0, -currentBalance)
  const configured = creditLimit !== null
  return {
    ...account(id, name, 'CREDIT_CARD', currentBalance),
    creditCard: {
      configured,
      creditLimit,
      statementDay: 31,
      paymentDueDay: 17,
      defaultMonthlyRate: 2.1155,
      defaultEffectiveAnnualRate: 28.56,
      debt: configured ? debt : null,
      available: configured ? Math.max(0, creditLimit - debt) : null,
      overLimit: configured ? Math.max(0, debt - creditLimit) : null,
      nextStatementDate: '2026-11-30',
      nextPaymentDate: '2026-12-17',
      ...installments,
    },
  }
}

function loan(id: string, borrowerName: string, amount: number, amountRepaid: number): Loan {
  return {
    id,
    borrowerName,
    amount,
    amountRepaid,
    remainingAmount: amount - amountRepaid,
    status: amountRepaid >= amount ? 'PAID' : amountRepaid > 0 ? 'PARTIALLY_PAID' : 'ACTIVE',
    loanDate: STAMP,
    dueDate: null,
    note: null,
    accountId: null,
    createdAt: STAMP,
    updatedAt: STAMP,
  }
}

function goal(id: string, name: string, currentAmount: number): Goal {
  return {
    id,
    name,
    targetAmount: 10_000_000,
    currentAmount,
    percentage: currentAmount / 100_000,
    targetDate: '2027-06-01T17:00:00.000Z',
    phase: 'PHASE_2_OPTIMIZATION',
    status: 'ACTIVE',
    plan: null,
    contributions: [],
    createdAt: STAMP,
    updatedAt: STAMP,
  }
}

/** /net-worth computed from the rows with the backend's formulas, so subtotals reconcile. */
function netWorthOf(accounts: Account[], loans: Loan[], goals: Goal[]): NetWorth {
  const cards = accounts.filter(item => item.type === 'CREDIT_CARD')
  const configured = cards.filter(item => item.creditCard?.configured)
  const creditCardsDebt = configured.reduce((sum, item) => sum + (item.creditCard?.debt ?? 0), 0)
  const creditCardsAvailable = configured.reduce(
    (sum, item) => sum + (item.creditCard?.available ?? 0),
    0,
  )
  const accountsBalance = assetAccounts(accounts).reduce(
    (sum, item) => sum + item.currentBalance,
    0,
  )
  const receivables = loans
    .filter(item => item.status !== 'PAID')
    .reduce((sum, item) => sum + item.remainingAmount, 0)
  const goalsSavings = goals.reduce((sum, item) => sum + item.currentAmount, 0)
  return {
    assets: { accountsBalance, receivables },
    liabilities: { debts: 0, creditCardsDebt },
    info: {
      goalsSavings,
      creditCardsAvailable,
      unconfiguredCards: cards
        .filter(item => !item.creditCard?.configured)
        .map(({ id, name, currentBalance }) => ({ id, name, currentBalance })),
    },
    totals: { assets: accountsBalance + receivables, liabilities: creditCardsDebt },
    netWorth: accountsBalance + receivables - creditCardsDebt,
  }
}

const noop = () => undefined
const ok = <T,>(data: T) => ({ data, isPending: false, isError: false, refetch: noop })
const failed = { data: undefined, isPending: false, isError: true, refetch: noop }
const pending = { data: undefined, isPending: true, isError: false, refetch: noop }

function scenario(accounts: Account[], loans: Loan[], goals: Goal[]): NetWorthViewProps {
  return {
    netWorth: ok(netWorthOf(accounts, loans, goals)),
    accounts: ok(accounts),
    loans: ok(loans),
    goals: ok(goals),
  }
}

const TYPICAL = scenario(
  [
    account('a1', 'Ahorros Bancolombia', 'SAVINGS_ACCOUNT', 14_810_463.22),
    account('a2', 'Nequi', 'SAVINGS_ACCOUNT', 1_968.34),
    account('a3', 'Efectivo', 'CASH', 0),
  ],
  [loan('l1', 'Yeison Soto', 4_000_000, 1_500_000), loan('l2', 'Ana', 300_000, 300_000)],
  [goal('g1', 'Viaje internacional', 1_200_000), goal('g2', 'Carro', 0)],
)

const MANY = scenario(
  [
    account('m1', 'Ahorros Bancolombia', 'SAVINGS_ACCOUNT', 6_400_000),
    account(
      'm2',
      'Cuenta de ahorros Davivienda con un nombre bastante largo',
      'SAVINGS_ACCOUNT',
      2_150_000,
    ),
    account('m3', 'Nequi', 'SAVINGS_ACCOUNT', 380_500),
    account('m4', 'Daviplata', 'SAVINGS_ACCOUNT', 92_000, false),
    account('m5', 'Efectivo', 'CASH', 145_000),
    account('m6', 'Bolsillo viajes', 'SAVINGS_ACCOUNT', 1_000_000),
    account('m7', 'Caja menor', 'CASH', 25_000, false),
    account('m8', 'TC VISA Clásica', 'CREDIT_CARD', 1_007_408),
  ],
  [loan('n1', 'Yeison Soto', 4_000_000, 1_500_000), loan('n2', 'Laura', 25_000, 0)],
  [goal('h1', 'Viaje internacional', 3_000_000), goal('h2', 'Carro', 1_000_000)],
)

const NEGATIVE = scenario(
  [
    account('x1', 'Ahorros Bancolombia', 'SAVINGS_ACCOUNT', -1_850_000),
    account('x2', 'Efectivo', 'CASH', 120_000, false),
  ],
  [loan('y1', 'Yeison Soto', 400_000, 100_000)],
  [],
)

/** Configured cards: one with installments, one over its limit, one with money in favour; one without a limit. */
const CARDS = scenario(
  [
    account('c1', 'Ahorros Bancolombia', 'SAVINGS_ACCOUNT', 14_810_463.22),
    account('c2', 'Nequi', 'DIGITAL_WALLET', 1_968.34),
    card('c3', 'TC Davivienda', -4_670_990, 11_500_000, {
      activePlans: 2,
      remainingInstallmentPrincipal: 1_250_400,
    }),
    card('c4', 'TC VISA Clásica', -4_539_024, 4_300_000, {
      activePlans: 1,
      remainingInstallmentPrincipal: 840_055.05,
    }),
    card('c5', 'TC Nu', 35_000, 2_000_000),
    card('c6', 'TC Falabella', -120_000, null),
  ],
  [loan('d1', 'Yeison Soto', 4_000_000, 1_500_000)],
  [goal('d2', 'Viaje internacional', 1_200_000)],
)

const EMPTY = scenario([], [], [])

const SCENARIOS = {
  typical: TYPICAL,
  many: MANY,
  negative: NEGATIVE,
  cards: CARDS,
  empty: EMPTY,
  netWorthFailed: { ...TYPICAL, netWorth: failed },
  listsFailed: { ...TYPICAL, accounts: failed, loans: failed, goals: failed },
  loading: { netWorth: pending, accounts: pending, loans: pending, goals: pending },
} satisfies Record<string, NetWorthViewProps>

export type NetWorthScenario = keyof typeof SCENARIOS

/** The real net worth screen over mock states; picking a scenario sends no request. */
export function NetWorthShowcase({ labels }: { labels: Record<NetWorthScenario, string> }) {
  const [current, setCurrent] = useState<NetWorthScenario>('typical')

  return (
    <div className="space-y-6">
      <div role="group" aria-label="scenario" className="flex flex-wrap gap-2">
        {(Object.keys(SCENARIOS) as NetWorthScenario[]).map(key => (
          <Button
            key={key}
            size="sm"
            variant={key === current ? 'secondary' : 'ghost'}
            aria-pressed={key === current}
            onClick={() => setCurrent(key)}
          >
            {labels[key]}
          </Button>
        ))}
      </div>
      <div className="rounded-card border border-dashed border-line p-4 sm:p-6">
        <NetWorthView key={current} {...SCENARIOS[current]} />
      </div>
    </div>
  )
}
