import { describe, expect, it } from 'vitest'
import { alertDedupeRowSchema } from './alertDedupe'

const validRow = {
  key: 'trade:trade-1:target:long:long|120|90',
  kind: 'target',
  ownerId: 'trade-1',
  createdAt: 1,
  updatedAt: 1,
  configKey: 'long|120|90',
}

describe('alertDedupeRowSchema', () => {
  it('accepts a valid dedupe row', () => {
    expect(alertDedupeRowSchema.safeParse(validRow).success).toBe(true)
  })

  it('accepts null owner and config keys', () => {
    expect(
      alertDedupeRowSchema.safeParse({ ...validRow, ownerId: null, configKey: null }).success,
    ).toBe(true)
  })

  it.each([
    ['empty key', { key: '' }],
    ['oversized key', { key: 'x'.repeat(513) }],
    ['unknown kind', { kind: 'bogus' }],
    ['non-finite timestamp', { createdAt: Number.NaN }],
    ['oversized config key', { configKey: 'x'.repeat(513) }],
  ])('rejects %s', (_name, overrides) => {
    expect(alertDedupeRowSchema.safeParse({ ...validRow, ...overrides }).success).toBe(false)
  })
})
