import { describe, expect, it } from 'vitest'
import { assetDraftSchema, assetSchema } from './asset'

function asset(overrides: Record<string, unknown> = {}) {
  return {
    id: 'asset-1',
    symbol: 'BTC',
    market: 'crypto',
    name: 'Bitcoin',
    quantity: 1,
    averageCost: 100,
    currentPrice: 110,
    notes: null,
    autoPrice: true,
    binanceSymbol: 'BTCUSDT',
    coingeckoId: 'bitcoin',
    createdAt: 1000,
    updatedAt: 1000,
    ...overrides,
  }
}

describe('asset schema validation', () => {
  it('accepts a valid asset and optional price timestamp/sample flag', () => {
    expect(assetSchema.safeParse(asset()).success).toBe(true)
    expect(assetSchema.safeParse(asset({ priceUpdatedAt: 123, isSample: true })).success).toBe(true)
    expect(assetSchema.safeParse(asset({ priceUpdatedAt: null, isSample: false })).success).toBe(
      true,
    )
  })

  it.each([
    ['zero quantity', { quantity: 0 }],
    ['negative quantity', { quantity: -1 }],
    ['non-finite quantity', { quantity: Number.POSITIVE_INFINITY }],
    ['negative average cost', { averageCost: -1 }],
    ['zero price', { currentPrice: 0 }],
    ['negative price', { currentPrice: -2 }],
    ['empty id', { id: '' }],
    ['oversized symbol', { symbol: 'x'.repeat(65) }],
    ['overflowing cost', { quantity: 1e308, averageCost: 1e308, currentPrice: null }],
    ['overflowing value', { quantity: 1e308, averageCost: 0, currentPrice: 1e308 }],
  ])('rejects %s', (_name, overrides) => {
    expect(assetSchema.safeParse(asset(overrides)).success).toBe(false)
  })

  it('allows a null current price', () => {
    expect(assetSchema.safeParse(asset({ currentPrice: null })).success).toBe(true)
  })

  it('rejects timestamps outside the valid Date range', () => {
    for (const overrides of [
      { priceUpdatedAt: 1e20 },
      { createdAt: 8_640_000_000_000_001 },
      { updatedAt: -8_640_000_000_000_001 },
    ]) {
      expect(assetSchema.safeParse(asset(overrides)).success).toBe(false)
    }
    expect(assetSchema.safeParse(asset({ createdAt: 8_640_000_000_000_000 })).success).toBe(true)
  })

  it('validates drafts with the same constraints', () => {
    const { id, createdAt, updatedAt, ...draft } = asset()
    expect([id, createdAt, updatedAt]).toEqual(['asset-1', 1000, 1000])
    expect(assetDraftSchema.safeParse(draft).success).toBe(true)
    expect(assetDraftSchema.safeParse({ ...draft, quantity: 0 }).success).toBe(false)
    expect(
      assetDraftSchema.safeParse({
        ...draft,
        quantity: 1e308,
        averageCost: 1e308,
        currentPrice: null,
      }).success,
    ).toBe(false)
  })
})
