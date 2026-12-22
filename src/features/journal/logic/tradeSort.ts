import { compareNullable, compareNumber, compareText, type SortDirection } from '@/lib/sort'
import type { ProviderPrice } from '@/market/types'
import { tradeQuoteState, tradeCardMetrics, type TradeRow } from './tradeRows'

export type TradeSortField =
  'opened' | 'closed' | 'netPnl' | 'rMultiple' | 'duration' | 'fees' | 'symbol' | 'strategy'

export interface TradeSort {
  field: TradeSortField
  direction: SortDirection
}

export const TRADE_SORT_FIELDS: readonly TradeSortField[] = [
  'opened',
  'closed',
  'netPnl',
  'rMultiple',
  'duration',
  'fees',
  'symbol',
  'strategy',
]

export function tradeSortDirection(field: TradeSortField): SortDirection {
  return field === 'symbol' || field === 'strategy' ? 'asc' : 'desc'
}

export const DEFAULT_TRADE_SORT: TradeSort = {
  field: 'opened',
  direction: tradeSortDirection('opened'),
}

export function sortTradeRows(
  rows: readonly TradeRow[],
  sort: TradeSort,
  prices: ReadonlyMap<string, ProviderPrice>,
  now: number,
): TradeRow[] {
  const keyed = rows.map((row) => {
    const { trade, metrics } = row
    const { currentPrice } = tradeQuoteState(trade, prices, now)
    const card = tradeCardMetrics(trade, metrics, currentPrice)
    const strategy = trade.strategy !== null && trade.strategy.trim() !== '' ? trade.strategy : null
    return {
      row,
      opened: trade.openedAt,
      closed: trade.closedAt,
      netPnl: card.netPnl,
      rMultiple: card.rMultiple,
      duration: trade.closedAt === null ? null : Math.max(0, trade.closedAt - trade.openedAt),
      fees: trade.fees,
      symbol: trade.symbol,
      strategy,
    }
  })

  keyed.sort((a, b) => {
    let primary = 0
    switch (sort.field) {
      case 'opened':
        primary = compareNullable(a.opened, b.opened, sort.direction, compareNumber)
        break
      case 'closed':
        primary = compareNullable(a.closed, b.closed, sort.direction, compareNumber)
        break
      case 'netPnl':
        primary = compareNullable(a.netPnl, b.netPnl, sort.direction, compareNumber)
        break
      case 'rMultiple':
        primary = compareNullable(a.rMultiple, b.rMultiple, sort.direction, compareNumber)
        break
      case 'duration':
        primary = compareNullable(a.duration, b.duration, sort.direction, compareNumber)
        break
      case 'fees':
        primary = compareNullable(a.fees, b.fees, sort.direction, compareNumber)
        break
      case 'symbol':
        primary = compareNullable(a.symbol, b.symbol, sort.direction, compareText)
        break
      case 'strategy':
        primary = compareNullable(a.strategy, b.strategy, sort.direction, compareText)
        break
    }
    return primary || compareText(a.symbol, b.symbol) || compareText(a.row.trade.id, b.row.trade.id)
  })

  return keyed.map((entry) => entry.row)
}
