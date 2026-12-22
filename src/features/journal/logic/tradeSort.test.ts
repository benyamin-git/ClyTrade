import { describe, expect, it } from 'vitest'
import type { Trade } from '@/data/models/trade'
import type { ProviderPrice } from '@/market/types'
import { toTradeRows, type TradeRow } from './tradeRows'
import {
  DEFAULT_TRADE_SORT,
  TRADE_SORT_FIELDS,
  sortTradeRows,
  tradeSortDirection,
  type TradeSort,
} from './tradeSort'

function trade(overrides: Partial<Trade> = {}): Trade {
  return {
    id: 'trade-1',
    symbol: 'AAA',
    market: 'crypto',
    direction: 'long',
    status: 'open',
    entryPrice: 100,
    exitPrice: null,
    size: 1,
    leverage: 10,
    stopPrice: 95,
    targetPrice: 120,
    fees: 0,
    openedAt: 1,
    closedAt: null,
    strategy: null,
    notes: null,
    tags: [],
    autoClose: false,
    binanceSymbol: null,
    coingeckoId: null,
    createdAt: 0,
    updatedAt: 0,
    ...overrides,
  }
}

function closed(
  id: string,
  symbol: string,
  exitPrice: number,
  overrides: Partial<Trade> = {},
): Trade {
  return trade({
    id,
    symbol,
    status: 'closed',
    exitPrice,
    closedAt: 2,
    ...overrides,
  })
}

function rowsOf(trades: readonly Trade[], includeFees = false): TradeRow[] {
  return toTradeRows(trades, includeFees)
}

function ids(rows: readonly TradeRow[]): string[] {
  return rows.map((row) => row.trade.id)
}

function quote(key: string, price: number): ProviderPrice {
  return {
    key,
    symbol: key.split(':')[1] ?? key,
    provider: 'binance',
    price,
    fetchedAt: 1,
    sourceTimestamp: null,
  }
}

function sorted(rows: readonly TradeRow[], sort: TradeSort, prices = new Map()): string[] {
  return ids(sortTradeRows(rows, sort, prices, 1_000))
}

describe('tradeSort', () => {
  it('defines defaults for every field', () => {
    expect(TRADE_SORT_FIELDS).toEqual([
      'opened',
      'closed',
      'netPnl',
      'rMultiple',
      'duration',
      'fees',
      'symbol',
      'strategy',
    ])
    expect(DEFAULT_TRADE_SORT).toEqual({ field: 'opened', direction: 'desc' })
    expect(tradeSortDirection('opened')).toBe('desc')
    expect(tradeSortDirection('netPnl')).toBe('desc')
    expect(tradeSortDirection('symbol')).toBe('asc')
    expect(tradeSortDirection('strategy')).toBe('asc')
  })

  it('sorts by opened date with symbol and id tie-breaks', () => {
    const rows = rowsOf([
      trade({ id: 'older', symbol: 'AAA', openedAt: 100 }),
      trade({ id: 'b', symbol: 'BBB', openedAt: 300 }),
      trade({ id: 'a', symbol: 'AAA', openedAt: 300 }),
      trade({ id: 'middle', symbol: 'MMM', openedAt: 200 }),
    ])

    expect(sorted(rows, DEFAULT_TRADE_SORT)).toEqual(['a', 'b', 'middle', 'older'])
    expect(sorted(rows, { field: 'opened', direction: 'asc' })).toEqual([
      'older',
      'middle',
      'a',
      'b',
    ])
  })

  it('keeps trades without a closed date last in both directions', () => {
    const rows = rowsOf([
      trade({ id: 'open-b', symbol: 'BBB', openedAt: 1 }),
      closed('early', 'EEE', 110, { closedAt: 100 }),
      trade({ id: 'missing', symbol: 'AAA', status: 'closed', exitPrice: 100, closedAt: null }),
      closed('late', 'LLL', 90, { closedAt: 300 }),
    ])

    expect(sorted(rows, { field: 'closed', direction: 'desc' })).toEqual([
      'late',
      'early',
      'missing',
      'open-b',
    ])
    expect(sorted(rows, { field: 'closed', direction: 'asc' })).toEqual([
      'early',
      'late',
      'missing',
      'open-b',
    ])
  })

  it('sorts by displayed net PnL and R multiple with live open values and missing last', () => {
    const rows = rowsOf([
      closed('win', 'WIN', 110),
      closed('loss', 'LOSS', 90),
      trade({
        id: 'live',
        symbol: 'LIVE',
        binanceSymbol: 'LIVEUSDT',
        entryPrice: 100,
        stopPrice: 95,
      }),
      trade({ id: 'noquote', symbol: 'NOQUOTE', stopPrice: 95 }),
    ])
    const prices = new Map([['binance:LIVEUSDT', quote('binance:LIVEUSDT', 105)]])

    expect(sorted(rows, { field: 'netPnl', direction: 'desc' }, prices)).toEqual([
      'win',
      'live',
      'loss',
      'noquote',
    ])
    expect(sorted(rows, { field: 'netPnl', direction: 'asc' }, prices)).toEqual([
      'loss',
      'live',
      'win',
      'noquote',
    ])
    expect(sorted(rows, { field: 'rMultiple', direction: 'desc' }, prices)).toEqual([
      'win',
      'live',
      'loss',
      'noquote',
    ])
    expect(sorted(rows, { field: 'rMultiple', direction: 'asc' }, prices)).toEqual([
      'loss',
      'live',
      'win',
      'noquote',
    ])
  })

  it('sorts closed durations with open trades last', () => {
    const rows = rowsOf([
      closed('long', 'LONG', 110, { openedAt: 100, closedAt: 400 }),
      closed('short', 'SHORT', 110, { openedAt: 100, closedAt: 150 }),
      trade({ id: 'open', symbol: 'OPEN', openedAt: 1 }),
    ])

    expect(sorted(rows, { field: 'duration', direction: 'desc' })).toEqual([
      'long',
      'short',
      'open',
    ])
    expect(sorted(rows, { field: 'duration', direction: 'asc' })).toEqual(['short', 'long', 'open'])
  })

  it('sorts fees, symbol and strategy with blanks last', () => {
    const rows = rowsOf([
      trade({ id: 'fee-high', symbol: 'BBB', fees: 12, strategy: 'Zeta' }),
      trade({ id: 'fee-low', symbol: 'AAA', fees: 2, strategy: 'Alpha' }),
      trade({ id: 'blank', symbol: 'CCC', fees: 5, strategy: '   ' }),
      trade({ id: 'no-strategy', symbol: 'DDD', fees: 5, strategy: null }),
    ])

    expect(sorted(rows, { field: 'fees', direction: 'desc' })).toEqual([
      'fee-high',
      'blank',
      'no-strategy',
      'fee-low',
    ])
    expect(sorted(rows, { field: 'symbol', direction: 'asc' })).toEqual([
      'fee-low',
      'fee-high',
      'blank',
      'no-strategy',
    ])
    expect(sorted(rows, { field: 'symbol', direction: 'desc' })).toEqual([
      'no-strategy',
      'blank',
      'fee-high',
      'fee-low',
    ])
    expect(sorted(rows, { field: 'strategy', direction: 'asc' })).toEqual([
      'fee-low',
      'fee-high',
      'blank',
      'no-strategy',
    ])
    expect(sorted(rows, { field: 'strategy', direction: 'desc' })).toEqual([
      'fee-high',
      'fee-low',
      'blank',
      'no-strategy',
    ])
  })
})
