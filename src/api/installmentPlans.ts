import { parseAmount } from '@/lib/parseAmount'
import type {
  CreateInstallmentPlanInput,
  InstallmentPlan,
  InstallmentPlanDetail,
  InstallmentPlanFilter,
  InstallmentScheduleItem,
  PendingInstallment,
  RegisteredInstallment,
  UpdateInstallmentPlanInput,
} from '@/types'

import { apiClient } from './client'
import { toCategory, type RawAmount } from './mappers'

type Money = 'principal' | 'installmentAmount' | 'remainingPrincipal' | 'estimatedRemainingInterest'

interface RawInstallmentPlan extends Omit<InstallmentPlan, Money | 'category'> {
  category: string | null
  principal: RawAmount
  installmentAmount: RawAmount
  remainingPrincipal: RawAmount
  estimatedRemainingInterest: RawAmount
}

interface RawScheduleItem extends Omit<
  InstallmentScheduleItem,
  'principal' | 'estimatedInterest' | 'recognizedAmount'
> {
  principal: RawAmount
  estimatedInterest: RawAmount
  recognizedAmount: RawAmount | null
}

interface RawInstallmentPlanDetail extends RawInstallmentPlan {
  schedule: RawScheduleItem[]
}

interface RawPendingInstallment extends Omit<
  PendingInstallment,
  'principal' | 'estimatedInterest' | 'category'
> {
  category: string | null
  principal: RawAmount
  estimatedInterest: RawAmount
}

interface RawRegisteredInstallment extends RawPendingInstallment {
  transactionId: string
}

const toNullableCategory = (raw: string | null) => (raw === null ? null : toCategory(raw))

export function toInstallmentPlan(raw: RawInstallmentPlan): InstallmentPlan {
  return {
    ...raw,
    category: toNullableCategory(raw.category),
    principal: parseAmount(raw.principal),
    installmentAmount: parseAmount(raw.installmentAmount),
    remainingPrincipal: parseAmount(raw.remainingPrincipal),
    estimatedRemainingInterest: parseAmount(raw.estimatedRemainingInterest),
  }
}

function toScheduleItem(raw: RawScheduleItem): InstallmentScheduleItem {
  return {
    ...raw,
    principal: parseAmount(raw.principal),
    estimatedInterest: parseAmount(raw.estimatedInterest),
    recognizedAmount: raw.recognizedAmount === null ? null : parseAmount(raw.recognizedAmount),
  }
}

export function toInstallmentPlanDetail(raw: RawInstallmentPlanDetail): InstallmentPlanDetail {
  return { ...toInstallmentPlan(raw), schedule: raw.schedule.map(toScheduleItem) }
}

export function toPendingInstallment(raw: RawPendingInstallment): PendingInstallment {
  return {
    ...raw,
    category: toNullableCategory(raw.category),
    principal: parseAmount(raw.principal),
    estimatedInterest: parseAmount(raw.estimatedInterest),
  }
}

export interface InstallmentPlansRepository {
  list(filter?: InstallmentPlanFilter): Promise<InstallmentPlan[]>
  getById(id: string): Promise<InstallmentPlanDetail>
  create(input: CreateInstallmentPlanInput): Promise<InstallmentPlanDetail>
  update(id: string, input: UpdateInstallmentPlanInput): Promise<InstallmentPlanDetail>
  remove(id: string): Promise<void>
  listPending(periodId: string): Promise<PendingInstallment[]>
  /** "Registrar todas": every pending installment of the period. */
  registerPending(periodId: string): Promise<RegisteredInstallment[]>
  /** "Registrar" one installment: an EXPENSE without account on its due date. */
  recognize(id: string, number: number): Promise<InstallmentPlanDetail>
  unrecognize(id: string, number: number): Promise<InstallmentPlanDetail>
  /** `settledAt`: `YYYY-MM-DD`, today (Bogotá) when omitted. */
  settle(id: string, settledAt?: string): Promise<InstallmentPlanDetail>
  unsettle(id: string): Promise<InstallmentPlanDetail>
}

const httpInstallmentPlansRepository: InstallmentPlansRepository = {
  async list(filter = {}) {
    const { data } = await apiClient.get<RawInstallmentPlan[]>('/installment-plans', {
      params: filter,
    })
    return data.map(toInstallmentPlan)
  },
  async getById(id) {
    const { data } = await apiClient.get<RawInstallmentPlanDetail>(`/installment-plans/${id}`)
    return toInstallmentPlanDetail(data)
  },
  async create(input) {
    const { data } = await apiClient.post<RawInstallmentPlanDetail>('/installment-plans', input)
    return toInstallmentPlanDetail(data)
  },
  async update(id, input) {
    const { data } = await apiClient.patch<RawInstallmentPlanDetail>(
      `/installment-plans/${id}`,
      input,
    )
    return toInstallmentPlanDetail(data)
  },
  async remove(id) {
    await apiClient.delete(`/installment-plans/${id}`)
  },
  async listPending(periodId) {
    const { data } = await apiClient.get<RawPendingInstallment[]>('/installment-plans/pending', {
      params: { periodId },
    })
    return data.map(toPendingInstallment)
  },
  async registerPending(periodId) {
    const { data } = await apiClient.post<RawRegisteredInstallment[]>(
      '/installment-plans/pending/register',
      { periodId },
    )
    return data.map(raw => ({ ...toPendingInstallment(raw), transactionId: raw.transactionId }))
  },
  async recognize(id, number) {
    const { data } = await apiClient.post<RawInstallmentPlanDetail>(
      `/installment-plans/${id}/installments/${number}`,
    )
    return toInstallmentPlanDetail(data)
  },
  async unrecognize(id, number) {
    const { data } = await apiClient.delete<RawInstallmentPlanDetail>(
      `/installment-plans/${id}/installments/${number}`,
    )
    return toInstallmentPlanDetail(data)
  },
  async settle(id, settledAt) {
    const { data } = await apiClient.post<RawInstallmentPlanDetail>(
      `/installment-plans/${id}/settle`,
      settledAt ? { settledAt } : {},
    )
    return toInstallmentPlanDetail(data)
  },
  async unsettle(id) {
    const { data } = await apiClient.delete<RawInstallmentPlanDetail>(
      `/installment-plans/${id}/settle`,
    )
    return toInstallmentPlanDetail(data)
  },
}

export const installmentPlansRepository: InstallmentPlansRepository = httpInstallmentPlansRepository
