import { describe, expect, it } from 'vitest'
import { ProviderError, errorFromResponse, isAbortError } from './errors'

describe('provider errors', () => {
  it.each([
    [408, 'timeout'],
    [418, 'rate-limit'],
    [429, 'rate-limit'],
    [401, 'blocked'],
    [403, 'blocked'],
    [400, 'invalid'],
    [500, 'network'],
  ] as const)('maps HTTP %s to %s', (status, kind) => {
    expect(errorFromResponse('binance', status)).toBeInstanceOf(ProviderError)
    expect(errorFromResponse('binance', status).kind).toBe(kind)
  })

  it('recognises abort errors', () => {
    expect(isAbortError(new DOMException('aborted', 'AbortError'))).toBe(true)
  })
})
