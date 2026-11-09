import { test as base, expect } from '@playwright/test'

import { copyApiFromEnv, isAllowedRequest, type CopyApi } from './copyApi'
import { APP_URL } from './appUrl'

/** zustand `persist` entry of `api/apiKeyStore.ts`. */
const API_KEY_STORAGE = 'cashifa-api-key'

interface Fixtures {
  copyApi: CopyApi
  /** Starts the page with the copy's key already stored (skips /setup). */
  signedIn: void
}

/**
 * Every test: requests that aren't the dev server or the copy are aborted, and the test
 * fails listing them. Spanish UI, Bogotá time.
 */
export const test = base.extend<Fixtures>({
  copyApi: async ({}, use) => {
    await use(copyApiFromEnv(process.env))
  },
  context: async ({ context }, use) => {
    const { url } = copyApiFromEnv(process.env)
    const allowed = [APP_URL, url]
    const blocked: string[] = []
    await context.route('**/*', route => {
      const requested = route.request().url()
      if (isAllowedRequest(requested, allowed)) return route.continue()
      blocked.push(requested)
      return route.abort('blockedbyclient')
    })
    await use(context)
    expect(blocked, 'requests outside the dev server and the copy').toEqual([])
  },
  signedIn: async ({ context, copyApi }, use) => {
    await context.addInitScript(
      ([storageKey, apiKey]) => {
        window.localStorage.setItem(storageKey, JSON.stringify({ state: { apiKey }, version: 0 }))
      },
      [API_KEY_STORAGE, copyApi.key] as const,
    )
    await use()
  },
})

export { expect }
