import axios from 'axios'

import { API_KEY_HEADER_NAME } from './client'

/** Long enough for a cold server; past it the check counts as "sin conexión". */
const CHECK_TIMEOUT_MS = 15_000

/**
 * Resolves if the backend accepts `apiKey`; rejects with the axios error otherwise.
 *
 * A bare request, not `apiClient`: checking a candidate key must neither send the stored
 * one nor trigger the app-wide 401 handling (which forgets the stored key). Uses
 * GET /settings rather than /health: /health is public on purpose (Docker/Cloudflare
 * healthcheck), so it returns 200 even with a wrong key.
 */
export async function checkApiKey(apiKey: string): Promise<void> {
  await axios.get('/settings', {
    baseURL: import.meta.env.VITE_API_BASE_URL,
    headers: { [API_KEY_HEADER_NAME]: apiKey },
    timeout: CHECK_TIMEOUT_MS,
  })
}

/** Host of the configured backend, to tell the user where the app is trying to connect. */
export function apiHost(): string {
  const base = import.meta.env.VITE_API_BASE_URL ?? ''
  try {
    return new URL(base, window.location.origin).host
  } catch {
    return base
  }
}
