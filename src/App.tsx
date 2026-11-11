import type { ComponentType } from 'react'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom'

import { AppShell, RequireApiKey } from '@/components/layout'
import { ROUTES } from '@/lib/routes'

/** Lazy route loader: each screen ships in its own chunk. */
function lazyScreen<TModule>(
  load: () => Promise<TModule>,
  pick: (module: TModule) => ComponentType,
) {
  return async () => ({ Component: pick(await load()) })
}

const router = createBrowserRouter([
  {
    // Rendered while the first matched route's chunk loads.
    hydrateFallbackElement: <div className="min-h-screen bg-canvas" />,
    children: [
      {
        path: ROUTES.setup,
        lazy: lazyScreen(
          () => import('@/features/auth'),
          m => m.ApiKeySetupScreen,
        ),
      },
      {
        element: <RequireApiKey />,
        children: [
          {
            element: <AppShell />,
            children: [
              {
                path: ROUTES.dashboard,
                lazy: lazyScreen(
                  () => import('@/features/home'),
                  m => m.HomePage,
                ),
              },
              {
                path: ROUTES.transactions,
                lazy: lazyScreen(
                  () => import('@/features/transactions'),
                  m => m.TransactionsPage,
                ),
              },
              {
                path: ROUTES.assistantMemory,
                lazy: lazyScreen(
                  () => import('@/features/assistant'),
                  m => m.MemoryPage,
                ),
              },
              {
                path: ROUTES.assistant,
                lazy: lazyScreen(
                  () => import('@/features/assistant'),
                  m => m.AssistantPage,
                ),
              },
              {
                path: ROUTES.budget,
                lazy: lazyScreen(
                  () => import('@/features/budget'),
                  m => m.BudgetPage,
                ),
              },
              {
                path: ROUTES.goals,
                lazy: lazyScreen(
                  () => import('@/features/goals'),
                  m => m.GoalsPage,
                ),
              },
              {
                path: ROUTES.goalDetail,
                // Detail moved into the goals screen (`?goal=`); keeps old links working.
                lazy: lazyScreen(
                  () => import('@/features/goals'),
                  m => m.GoalDetailRedirect,
                ),
              },
              {
                path: ROUTES.reports,
                lazy: lazyScreen(
                  () => import('@/features/reports'),
                  m => m.ReportsPage,
                ),
              },
              {
                path: ROUTES.loans,
                lazy: lazyScreen(
                  () => import('@/features/loans'),
                  m => m.LoansPage,
                ),
              },
              {
                path: ROUTES.loanDetail,
                // Detail moved into the loans screen (`?loan=`); keeps old links working.
                lazy: lazyScreen(
                  () => import('@/features/loans'),
                  m => m.LoanDetailRedirect,
                ),
              },
              {
                path: ROUTES.alerts,
                lazy: lazyScreen(
                  () => import('@/features/alerts'),
                  m => m.AlertsPage,
                ),
              },
              {
                path: ROUTES.netWorth,
                lazy: lazyScreen(
                  () => import('@/features/net-worth'),
                  m => m.NetWorthPage,
                ),
              },
              {
                path: ROUTES.settings,
                lazy: lazyScreen(
                  () => import('@/features/settings'),
                  m => m.SettingsPage,
                ),
              },
            ],
          },
        ],
      },
      // Design-system QA page; the branch is dropped from production builds.
      ...(import.meta.env.DEV
        ? [
            {
              path: ROUTES.designShowcase,
              lazy: lazyScreen(
                () => import('@/features/design-showcase'),
                m => m.DesignShowcasePage,
              ),
            },
          ]
        : []),
      { path: '*', element: <Navigate to={ROUTES.dashboard} replace /> },
    ],
  },
])

function App() {
  return <RouterProvider router={router} />
}

export default App
