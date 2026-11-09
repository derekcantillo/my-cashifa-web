import { defineConfig, devices } from '@playwright/test'

import { APP_PORT, APP_URL } from './e2e/appUrl'
import { copyApiFromEnv } from './e2e/copyApi'

// Aborts here, before any server or browser starts, unless the API is the disposable copy.
const copyApi = copyApiFromEnv(process.env)

/**
 * Smoke tests against a disposable copy of the API. Run them with `pnpm e2e:copy`.
 * Results, traces and screenshots go to e2e/.results and e2e/.report (gitignored).
 */
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.ts',
  outputDir: './e2e/.results',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: true,
  reporter: [['list'], ['html', { outputFolder: './e2e/.report', open: 'never' }]],
  use: {
    baseURL: APP_URL,
    locale: 'es-CO',
    timezoneId: 'America/Bogota',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    // Its own port, never an already running `pnpm dev` (which may point at production).
    command: `pnpm exec vite --host 127.0.0.1 --port ${APP_PORT} --strictPort`,
    url: APP_URL,
    reuseExistingServer: false,
    timeout: 60_000,
    // Variables in the environment win over .env, so the app talks to the copy.
    env: { VITE_API_BASE_URL: copyApi.url },
  },
})
