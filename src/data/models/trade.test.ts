import { describe, expect, it } from 'vitest'
import { tradeDraftSchema, tradeSchema } from './trade'

function trade(overrides: Record<string, unknown> = {}) {
  return {
    id: 'trade-1',
    symbol: 'BTCUSDT',
    market: 'crypto',
    direction: 'long',
    status: 'open',
    entryPrice: 100,
    exitPrice: null,
    size: 1,
    leverage: 5,
    stopPrice: 95,
    targetPrice: 110,
    fees: 0,
    openedAt: 1000,
    closedAt: null,
    strategy: null,
    notes: null,
    tags: [],
    createdAt: 1000,
    updatedAt: 1000,
    ...overrides,
  }
}

describe('trade schema validation', () => {
  it('accepts direction-aware long and short geometry', () => {
    expect(tradeSchema.safeParse(trade()).success).toBe(true)
    expect(
      tradeSchema.safeParse(trade({ direction: 'short', stopPrice: 105, targetPrice: 90 })).success,
    ).toBe(true)
  })

  it.each([
    ['long stop above entry', { direction: 'long', stopPrice: 105 }],
    ['long stop equal entry', { direction: 'long', stopPrice: 100 }],
    ['long target below entry', { direction: 'long', targetPrice: 90 }],
    ['long target equal entry', { direction: 'long', targetPrice: 100 }],
    ['short stop below entry', { direction: 'short', stopPrice: 95, targetPrice: 90 }],
    ['short stop equal entry', { direction: 'short', stopPrice: 100, targetPrice: 90 }],
    ['short target above entry', { direction: 'short', stopPrice: 105, targetPrice: 110 }],
    ['short target equal entry', { direction: 'short', stopPrice: 105, targetPrice: 100 }],
  ])('rejects %s', (_name, overrides) => {
    expect(tradeSchema.safeParse(trade(overrides)).success).toBe(false)
  })

  it('rejects inconsistent status, exit and closed timestamps', () => {
    expect(tradeSchema.safeParse(trade({ exitPrice: 101 })).success).toBe(false)
    expect(tradeSchema.safeParse(trade({ closedAt: 1001 })).success).toBe(false)
    expect(
      tradeSchema.safeParse(trade({ status: 'closed', exitPrice: null, closedAt: 1001 })).success,
    ).toBe(false)
    expect(
      tradeSchema.safeParse(trade({ status: 'closed', exitPrice: 101, closedAt: null })).success,
    ).toBe(false)
    expect(
      tradeSchema.safeParse(trade({ status: 'closed', exitPrice: 101, closedAt: 999 })).success,
    ).toBe(false)
  })

  it('accepts a consistent closed trade', () => {
    expect(
      tradeSchema.safeParse(trade({ status: 'closed', exitPrice: 105, closedAt: 2000 })).success,
    ).toBe(true)
  })

  it('rejects overflowed derived values and accepts normal extreme-scale inputs', () => {
    expect(
      tradeSchema.safeParse(
        trade({ entryPrice: 1e308, size: 1e308, stopPrice: null, targetPrice: null }),
      ).success,
    ).toBe(false)
    expect(
      tradeSchema.safeParse(
        trade({ entryPrice: 1e308, size: 1, fees: 1e308, stopPrice: null, targetPrice: null }),
      ).success,
    ).toBe(false)
    expect(
      tradeSchema.safeParse(
        trade({
          status: 'closed',
          exitPrice: 1e308,
          closedAt: 2000,
          entryPrice: 1,
          size: 1e308,
          stopPrice: null,
          targetPrice: null,
        }),
      ).success,
    ).toBe(false)
    expect(
      tradeSchema.safeParse(
        trade({ entryPrice: 1e308, size: 1, stopPrice: null, targetPrice: null }),
      ).success,
    ).toBe(true)
    expect(
      tradeSchema.safeParse(
        trade({ status: 'closed', exitPrice: 101, closedAt: 2000, size: 10, fees: 5 }),
      ).success,
    ).toBe(true)
  })

  it('rejects empty ids and oversized strings', () => {
    expect(tradeSchema.safeParse(trade({ id: '' })).success).toBe(false)
    expect(tradeSchema.safeParse(trade({ notes: 'x'.repeat(10_001) })).success).toBe(false)
    expect(tradeSchema.safeParse(trade({ tags: ['x'.repeat(65)] })).success).toBe(false)
  })

  it('rejects timestamps outside the valid Date range', () => {
    expect(tradeSchema.safeParse(trade({ openedAt: 1e20 })).success).toBe(false)
    expect(
      tradeSchema.safeParse(trade({ closedAt: 1e20, status: 'closed', exitPrice: 105 })).success,
    ).toBe(false)
    expect(tradeSchema.safeParse(trade({ createdAt: -8_640_000_000_000_001 })).success).toBe(false)
  })

  it('trims and dedupes tags case-insensitively preserving the first spelling', () => {
    const parsed = tradeSchema.parse(trade({ tags: [' swing ', 'Swing', 'btc', '', '  '] }))
    expect(parsed.tags).toEqual(['swing', 'btc'])
  })

  it('applies the geometry refinement to drafts too', () => {
    const { id, createdAt, updatedAt, ...draft } = trade()
    expect([id, createdAt, updatedAt]).toEqual(['trade-1', 1000, 1000])
    expect(tradeDraftSchema.safeParse(draft).success).toBe(true)
    expect(tradeDraftSchema.safeParse({ ...draft, stopPrice: 120 }).success).toBe(false)
    expect(
      tradeDraftSchema.safeParse({
        ...draft,
        entryPrice: 1e308,
        size: 1e308,
        stopPrice: null,
        targetPrice: null,
      }).success,
    ).toBe(false)
  })
})
