import { AxiosError, AxiosHeaders } from 'axios'
import { describe, expect, it } from 'vitest'

import { apiKeyCheckFailure } from './apiKeyCheck'

const config = { headers: new AxiosHeaders() }

function answered(status: number) {
  return new AxiosError(
    'Request failed',
    'ERR_BAD_RESPONSE',
    config,
    {},
    {
      status,
      statusText: '',
      headers: {},
      config,
      data: { statusCode: status },
    },
  )
}

describe('apiKeyCheckFailure', () => {
  it('401 and 403: the server is up and rejected the key', () => {
    expect(apiKeyCheckFailure(answered(401))).toEqual({ kind: 'invalidKey', status: 401 })
    expect(apiKeyCheckFailure(answered(403))).toEqual({ kind: 'invalidKey', status: 403 })
  })

  it('no answer at all is "sin conexión"', () => {
    const offline = new AxiosError('Network Error', 'ERR_NETWORK', config, {})
    expect(apiKeyCheckFailure(offline)).toEqual({ kind: 'unreachable', status: null })
    const timeout = new AxiosError('timeout', 'ECONNABORTED', config, {})
    expect(apiKeyCheckFailure(timeout).kind).toBe('unreachable')
  })

  it('5xx is a server error, not "sin conexión"', () => {
    expect(apiKeyCheckFailure(answered(500))).toEqual({ kind: 'serverError', status: 500 })
    expect(apiKeyCheckFailure(answered(502))).toEqual({ kind: 'serverError', status: 502 })
  })

  it('anything else is unexpected, with its status', () => {
    expect(apiKeyCheckFailure(answered(404))).toEqual({ kind: 'unexpected', status: 404 })
    expect(apiKeyCheckFailure(new Error('bug'))).toEqual({ kind: 'unexpected', status: null })
  })
})
