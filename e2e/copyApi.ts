/**
 * The end-to-end tests only ever talk to the disposable copy that
 * `my-cachifa-backend/scripts/test-migration-on-copy.sh` starts (it exports COPY_API_URL
 * and a random COPY_API_KEY). Anything else aborts before a browser opens.
 */

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]'])
/** Production API: through Cloudflare, or the container on this laptop. */
const PRODUCTION_DOMAIN = 'derekcantillo.com'
const PRODUCTION_LOCAL_PORT = '3000'

export class NotTheCopyError extends Error {
  constructor(reason: string) {
    super(
      `E2E aborted: ${reason}. Run the tests with \`pnpm e2e:copy\`, which starts a ` +
        'disposable copy of the API (scripts/test-migration-on-copy.sh); never production.',
    )
    this.name = 'NotTheCopyError'
  }
}

/** Throws unless `raw` is the copy's URL: loopback, an explicit port, never 3000. */
export function assertDisposableApi(raw: string): URL {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new NotTheCopyError(`"${raw}" is not a URL`)
  }
  if (url.hostname === PRODUCTION_DOMAIN || url.hostname.endsWith(`.${PRODUCTION_DOMAIN}`)) {
    throw new NotTheCopyError(`${url.host} is the production API`)
  }
  if (!LOOPBACK_HOSTS.has(url.hostname)) {
    throw new NotTheCopyError(`${url.host} is not the local copy`)
  }
  if (url.port === '') throw new NotTheCopyError(`${url.host} has no explicit port`)
  if (url.port === PRODUCTION_LOCAL_PORT) {
    throw new NotTheCopyError(`port ${PRODUCTION_LOCAL_PORT} is the production API`)
  }
  return url
}

export interface CopyApi {
  url: string
  key: string
}

export function copyApiFromEnv(env: Record<string, string | undefined>): CopyApi {
  const url = env.COPY_API_URL
  const key = env.COPY_API_KEY
  if (!url || !key) throw new NotTheCopyError('COPY_API_URL / COPY_API_KEY are not set')
  assertDisposableApi(url)
  return { url, key }
}

/**
 * Requests the browser may make: only the dev server and the copy. Every other request is
 * aborted (see `fixtures.ts`), so nothing can reach production.
 */
export function isAllowedRequest(raw: string, allowedOrigins: readonly string[]): boolean {
  const url = new URL(raw)
  if (url.protocol === 'data:' || url.protocol === 'blob:') return true
  return allowedOrigins.some(origin => new URL(origin).origin === url.origin)
}
