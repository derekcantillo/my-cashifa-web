import axios from 'axios'

/**
 * Why a key check failed, decided by what came back (never by the message):
 * - `invalidKey`: the server answered 401/403, so it's up and rejected the key.
 * - `unreachable`: no answer at all (offline, wrong URL, CORS, timeout).
 * - `serverError`: the server answered 5xx; the key may be fine.
 * - `unexpected`: any other answer (e.g. 404 from a base URL that isn't the API).
 */
export type ApiKeyCheckError = 'invalidKey' | 'unreachable' | 'serverError' | 'unexpected'

export interface ApiKeyCheckFailure {
  kind: ApiKeyCheckError
  /** HTTP status when there was an answer. */
  status: number | null
}

export function apiKeyCheckFailure(error: unknown): ApiKeyCheckFailure {
  if (!axios.isAxiosError(error)) return { kind: 'unexpected', status: null }
  const status = error.response?.status
  if (status === undefined) return { kind: 'unreachable', status: null }
  if (status === 401 || status === 403) return { kind: 'invalidKey', status }
  if (status >= 500) return { kind: 'serverError', status }
  return { kind: 'unexpected', status }
}
