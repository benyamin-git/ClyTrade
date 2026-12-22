import { describe, expect, it } from 'vitest'
import type { Trade } from '@/data/models/trade'
import { toTradeRows, tradeCardMetrics } from './tradeRows'

const baseTrade: Trade = {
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
  targetPrice: 120,
  fees: 2,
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
}

function cardMetrics(trade: Trade, currentPrice: number | null) {
  const row = toTradeRows([trade], true)[0]!
  return tradeCardMetrics(trade, row.metrics, currentPrice)
}

describe('tradeCardMetrics', () => {
  it('uses realized metrics for closed trades', () => {
    const closed: Trade = {
      ...baseTrade,
      status: 'closed',
      exitPrice: 110,
      closedAt: 1_700_000_100_000,
    }
    const result = cardMetrics(closed, 130)
    expect(result.netPnl).toBeCloseTo(8)
    expect(result.rMultiple).toBeCloseTo(8 / 7)
  })

  it('computes unrealized metrics from the current price for open trades', () => {
    const result = cardMetrics(baseTrade, 110)
    expect(result.netPnl).toBeCloseTo(8)
    expect(result.rMultiple).toBeCloseTo(8 / 7)
  })

  it('direction-adjusts open short trades', () => {
    const result = cardMetrics({ ...baseTrade, direction: 'short' }, 90)
    expect(result.netPnl).toBeCloseTo(8)
    expect(result.rMultiple).toBeCloseTo(8 / 7)
  })

  it('returns nulls for open trades without a price or stop', () => {
    expect(cardMetrics(baseTrade, null)).toEqual({ netPnl: null, rMultiple: null })
    expect(cardMetrics({ ...baseTrade, stopPrice: null }, 110)).toEqual({
      netPnl: 8,
      rMultiple: null,
    })
  })
})
