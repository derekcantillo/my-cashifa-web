import { AxiosError, AxiosHeaders } from 'axios'
import { describe, expect, it } from 'vitest'

import type { MemoryEntry } from '@/types'

import {
  activeCount,
  groupMemory,
  isOverActiveLimit,
  memoryErrorKind,
  memoryTextError,
} from './memory'

const entry = (
  id: string,
  kind: MemoryEntry['kind'],
  status: MemoryEntry['status'],
  updatedAt = '2026-11-01T00:00:00Z',
): MemoryEntry => ({
  id,
  kind,
  text: id,
  status,
  origin: 'DEREK',
  createdAt: updatedAt,
  updatedAt,
})

describe('groupMemory', () => {
  const entries = [
    entry('a', 'FACT', 'ACTIVE', '2026-11-01T00:00:00Z'),
    entry('b', 'FACT', 'PROPOSED'),
    entry('c', 'FACT', 'ARCHIVED'),
    entry('d', 'FACT', 'ACTIVE', '2026-11-05T00:00:00Z'),
    entry('e', 'PROFILE', 'ACTIVE'),
  ]

  it('profile, facts, preferences; proposed first, then active newest first', () => {
    const groups = groupMemory(entries, false)
    expect(groups.map(group => group.kind)).toEqual(['PROFILE', 'FACT', 'PREFERENCE'])
    expect(groups[1].entries.map(item => item.id)).toEqual(['b', 'd', 'a'])
    expect(groups[2].entries).toEqual([])
  })

  it('archived only when asked, last', () => {
    expect(groupMemory(entries, true)[1].entries.map(item => item.id)).toEqual(['b', 'd', 'a', 'c'])
  })
})

describe('active limit', () => {
  it('counts active entries only; over 50 the oldest stop reaching the model', () => {
    const many = Array.from({ length: 51 }, (_, index) => entry(`m${index}`, 'FACT', 'ACTIVE'))
    expect(activeCount([...many, entry('p', 'FACT', 'PROPOSED')])).toBe(51)
    expect(isOverActiveLimit(many)).toBe(true)
    expect(isOverActiveLimit(many.slice(0, 50))).toBe(false)
  })
})

describe('memoryTextError', () => {
  it('required and at most 500 characters', () => {
    expect(memoryTextError('  ')).toBe('required')
    expect(memoryTextError('x'.repeat(501))).toBe('tooLong')
    expect(memoryTextError('Cobro el 30')).toBeNull()
  })
})

describe('memoryErrorKind', () => {
  const httpError = (status: number) => {
    const config = { headers: new AxiosHeaders() }
    return new AxiosError(
      'failed',
      'ERR',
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
  it('by status code', () => {
    expect(memoryErrorKind(httpError(400))).toBe('validation')
    expect(memoryErrorKind(httpError(404))).toBe('notFound')
    expect(memoryErrorKind(httpError(429))).toBe('rateLimit')
    expect(memoryErrorKind(new AxiosError('Network Error'))).toBe('offline')
    expect(memoryErrorKind(httpError(500))).toBe('unknown')
  })
})
