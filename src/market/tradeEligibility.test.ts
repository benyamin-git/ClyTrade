import { describe, expect, it } from 'vitest'
import type { Trade } from '@/data/models/trade'
import { isWatchableTrade } from './tradeEligibility'

function trade(overrides: Partial<Trade> = {}): Trade {
  return {
    id: 'trade-1',
    symbol: 'BTC',
    market: 'crypto',
    direction: 'long',
    status: 'open',
    entryPrice: 100,
    exitPrice: null,
    size: 1,
    leverage: 1,
    stopPrice: 90,
    targetPrice: 120,
    fees: 0,
    openedAt: 1_700_000_000_000,
    closedAt: null,
    strategy: null,
    notes: null,
    tags: [],
    autoClose: false,
    binanceSymbol: 'BTCUSDT',
    coingeckoId: null,
    createdAt: 1_700_000_000_000,
    updatedAt: 1_700_000_000_000,
    ...overrides,
  }
}

describe('isWatchableTrade', () => {
  it('accepts an open mapped crypto trade with levels', () => {
    expect(isWatchableTrade(trade())).toBe(true)
    expect(isWatchableTrade(trade({ stopPrice: null }))).toBe(true)
    expect(isWatchableTrade(trade({ targetPrice: null }))).toBe(true)
    expect(isWatchableTrade(trade({ binanceSymbol: null, coingeckoId: 'bitcoin' }))).toBe(true)
  })

  it('rejects samples, closed, non-crypto, level-less and unmapped trades', () => {
    expect(isWatchableTrade(trade({ isSample: true }))).toBe(false)
    expect(
      isWatchableTrade(trade({ status: 'closed', exitPrice: 110, closedAt: 1_700_000_500_000 })),
    ).toBe(false)
    expect(isWatchableTrade(trade({ market: 'forex' }))).toBe(false)
    expect(isWatchableTrade(trade({ targetPrice: null, stopPrice: null }))).toBe(false)
    expect(isWatchableTrade(trade({ binanceSymbol: null, coingeckoId: null }))).toBe(false)
  })
})
