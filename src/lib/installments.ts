import type { Transaction } from '@/types'

/**
 * A purchase in installments: the full amount goes up as card debt the day of the
 * purchase, but it isn't spending (each installment is, when it's due). Shown neutral,
 * as "Compra a cuotas".
 */
export function isFinancedPurchase(transaction: Pick<Transaction, 'type'>): boolean {
  return transaction.type === 'FINANCED_PURCHASE'
}

/**
 * Rows an installment plan owns: its FINANCED_PURCHASE and every recognized installment.
 * They're read-only in Gastos: `/transactions` answers 409 on edit or delete, and the
 * plan (Ajustes → Mis productos) is where they change.
 */
export function isPlanMovement(
  transaction: Pick<Transaction, 'type' | 'installmentPlanId'>,
): boolean {
  return transaction.installmentPlanId !== null || isFinancedPurchase(transaction)
}
