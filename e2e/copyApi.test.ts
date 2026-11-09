import { describe, expect, it } from 'vitest'

import { assertDisposableApi, copyApiFromEnv, isAllowedRequest, NotTheCopyError } from './copyApi'

const COPY = 'http://127.0.0.1:3001/api/v1'

describe('assertDisposableApi', () => {
  it('accepts the copy started by test-migration-on-copy.sh', () => {
    expect(assertDisposableApi(COPY).port).toBe('3001')
    expect(() => assertDisposableApi('http://localhost:4100/api/v1')).not.toThrow()
  })

  it('refuses production, the production port and anything not local', () => {
    for (const url of [
      'https://api.derekcantillo.com/api/v1',
      'http://derekcantillo.com:3001/api/v1',
      'http://127.0.0.1:3000/api/v1',
      'http://localhost:3000/api/v1',
      'http://127.0.0.1/api/v1',
      'http://192.168.1.20:3001/api/v1',
      'not a url',
    ]) {
      expect(() => assertDisposableApi(url), url).toThrow(NotTheCopyError)
    }
  })
})

describe('copyApiFromEnv', () => {
  it('needs both the copy URL and its key', () => {
    expect(() => copyApiFromEnv({})).toThrow(NotTheCopyError)
    expect(() => copyApiFromEnv({ COPY_API_URL: COPY })).toThrow(NotTheCopyError)
    expect(copyApiFromEnv({ COPY_API_URL: COPY, COPY_API_KEY: 'k' })).toEqual({
      url: COPY,
      key: 'k',
    })
  })
})

describe('isAllowedRequest', () => {
  const ALLOWED = ['http://127.0.0.1:5199', COPY]

  it('lets through the dev server and the copy, nothing else', () => {
    expect(isAllowedRequest('http://127.0.0.1:5199/src/main.tsx', ALLOWED)).toBe(true)
    expect(isAllowedRequest(`${COPY}/accounts`, ALLOWED)).toBe(true)
    expect(isAllowedRequest('data:image/png;base64,AAAA', ALLOWED)).toBe(true)
    expect(isAllowedRequest('https://api.derekcantillo.com/api/v1/accounts', ALLOWED)).toBe(false)
    expect(isAllowedRequest('http://127.0.0.1:3000/api/v1/accounts', ALLOWED)).toBe(false)
    expect(isAllowedRequest('http://localhost:5199/', ALLOWED)).toBe(false)
    expect(isAllowedRequest('https://fonts.googleapis.com/css2', ALLOWED)).toBe(false)
  })
})
