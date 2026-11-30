import { describe, expect, it } from 'vitest'
import type { Trade } from '@/data/models/trade'
import { calculateJournalSnapshot } from './journalSnapshot'
import { toTradeRows } from './tradeRows'

const OPENED_AT = Date.UTC(2026, 0, 1)

function trade(overrides: Partial<Trade> = {}): Trade {
  return {
    id: 'trade-1',
    symbol: 'BTCUSDT',
    market: 'crypto',
    direction: 'long',
    status: 'open',
    entryPrice: 100,
    exitPrice: null,
    size: 1,
    leverage: 10,
    stopPrice: null,
    targetPrice: null,
    fees: 0,
    openedAt: OPENED_AT,
    closedAt: null,
    strategy: null,
    notes: null,
    tags: [],
    autoClose: false,
    binanceSymbol: null,
    coingeckoId: null,
    createdAt: OPENED_AT,
    updatedAt: OPENED_AT,
    ...overrides,
  }
}

describe('calculateJournalSnapshot', () => {
  it('aggregates closed stats and open risk from mixed rows', () => {
    const rows = toTradeRows(
      [
        trade({
          id: 'win',
          status: 'closed',
          exitPrice: 110,
          stopPrice: 95,
          closedAt: OPENED_AT + 1,
        }),
        trade({
          id: 'loss',
          status: 'closed',
          exitPrice: 90,
          stopPrice: 95,
          closedAt: OPENED_AT + 2,
        }),
        trade({ id: 'open-stop', size: 2, stopPrice: 90, fees: 10 }),
        trade({ id: 'open-stopless', fees: 5 }),
      ],
      true,
    )

    const snapshot = calculateJournalSnapshot(rows)

    expect(snapshot.stats.trades).toBe(4)
    expect(snapshot.stats.closed).toBe(2)
    expect(snapshot.stats.open).toBe(2)
    expect(snapshot.stats.wins).toBe(1)
    expect(snapshot.stats.losses).toBe(1)
    expect(snapshot.stats.netPnl).toBe(0)
    expect(snapshot.stats.winRatePercent).toBe(50)
    expect(snapshot.stats.averageR).toBe(0)
    expect(snapshot.openRisk).toBe(30)
    expect(snapshot.openPositions).toBe(1)
    expect(snapshot.openWithoutStop).toBe(1)
  })

  it('includes fees in open risk when includeFees is true', () => {
    const rows = toTradeRows([trade({ size: 2, stopPrice: 90, fees: 10 })], true)

    expect(calculateJournalSnapshot(rows).openRisk).toBe(30)
  })

  it('excludes fees from open risk when includeFees is false', () => {
    const rows = toTradeRows([trade({ size: 2, stopPrice: 90, fees: 10 })], false)

    expect(calculateJournalSnapshot(rows).openRisk).toBe(20)
  })

  it('excludes stopless opens from the risk sum and counts them separately', () => {
    const rows = toTradeRows(
      [trade({ id: 'stop', size: 2, stopPrice: 90 }), trade({ id: 'stopless', fees: 5 })],
      true,
    )

    const snapshot = calculateJournalSnapshot(rows)

    expect(snapshot.openRisk).toBe(20)
    expect(snapshot.openPositions).toBe(1)
    expect(snapshot.openWithoutStop).toBe(1)
  })

  it('returns zero open risk when there are no open trades', () => {
    const rows = toTradeRows(
      [
        trade({
          status: 'closed',
          exitPrice: 110,
          stopPrice: 95,
          closedAt: OPENED_AT + 1,
        }),
      ],
      true,
    )

    const snapshot = calculateJournalSnapshot(rows)

    expect(snapshot.stats.closed).toBe(1)
    expect(snapshot.openRisk).toBe(0)
    expect(snapshot.openPositions).toBe(0)
    expect(snapshot.openWithoutStop).toBe(0)
  })

  it('returns an empty snapshot for no rows', () => {
    const snapshot = calculateJournalSnapshot([])

    expect(snapshot.stats.trades).toBe(0)
    expect(snapshot.stats.closed).toBe(0)
    expect(snapshot.stats.open).toBe(0)
    expect(snapshot.stats.netPnl).toBe(0)
    expect(snapshot.stats.winRatePercent).toBeNull()
    expect(snapshot.stats.averageR).toBeNull()
    expect(snapshot.openRisk).toBe(0)
    expect(snapshot.openPositions).toBe(0)
    expect(snapshot.openWithoutStop).toBe(0)
  })
})
