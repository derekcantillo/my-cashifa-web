import enAlerts from './locales/en/alerts.json'
import enAssistant from './locales/en/assistant.json'
import enAuth from './locales/en/auth.json'
import enBudget from './locales/en/budget.json'
import enCategories from './locales/en/categories.json'
import enCommon from './locales/en/common.json'
import enHome from './locales/en/home.json'
import enGoals from './locales/en/goals.json'
import enLoans from './locales/en/loans.json'
import enNetWorth from './locales/en/netWorth.json'
import enReports from './locales/en/reports.json'
import enSettings from './locales/en/settings.json'
import enTransactions from './locales/en/transactions.json'
import esAlerts from './locales/es/alerts.json'
import esAssistant from './locales/es/assistant.json'
import esAuth from './locales/es/auth.json'
import esBudget from './locales/es/budget.json'
import esCategories from './locales/es/categories.json'
import esCommon from './locales/es/common.json'
import esHome from './locales/es/home.json'
import esGoals from './locales/es/goals.json'
import esLoans from './locales/es/loans.json'
import esNetWorth from './locales/es/netWorth.json'
import esReports from './locales/es/reports.json'
import esSettings from './locales/es/settings.json'
import esTransactions from './locales/es/transactions.json'

export const SUPPORTED_LANGUAGES = ['es', 'en'] as const
export type Language = (typeof SUPPORTED_LANGUAGES)[number]

export const DEFAULT_LANGUAGE: Language = 'es'
export const DEFAULT_NAMESPACE = 'common'

export const resources = {
  es: {
    common: esCommon,
    auth: esAuth,
    assistant: esAssistant,
    budget: esBudget,
    categories: esCategories,
    home: esHome,
    transactions: esTransactions,
    goals: esGoals,
    reports: esReports,
    loans: esLoans,
    alerts: esAlerts,
    netWorth: esNetWorth,
    settings: esSettings,
  },
  en: {
    common: enCommon,
    auth: enAuth,
    assistant: enAssistant,
    budget: enBudget,
    categories: enCategories,
    home: enHome,
    transactions: enTransactions,
    goals: enGoals,
    reports: enReports,
    loans: enLoans,
    alerts: enAlerts,
    netWorth: enNetWorth,
    settings: enSettings,
  },
} as const
