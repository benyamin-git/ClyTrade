import { calculateTradeMetrics, type TradeMetricsResult } from '@/calculations/tradeMetrics'
import type { Trade } from '@/data/models/trade'

export interface TradeRow {
  trade: Trade
  metrics: TradeMetricsResult | null
}

export function tradePriceMovePercent(
  price: number | null,
  entryPrice: number,
  direction: Trade['direction'],
): number | null {
  if (
    price === null ||
    !Number.isFinite(price) ||
    !Number.isFinite(entryPrice) ||
    entryPrice <= 0
  ) {
    return null
  }
  const move = ((price - entryPrice) / entryPrice) * 100
  return direction === 'long' ? move : -move
}

export function toTradeRows(trades: readonly Trade[], includeFees: boolean): TradeRow[] {
  return trades.map((trade) => ({
    trade,
    metrics: calculateTradeMetrics({
      direction: trade.direction,
      entryPrice: trade.entryPrice,
      exitPrice: trade.exitPrice,
      size: trade.size,
      leverage: trade.leverage,
      fees: trade.fees,
      stopPrice: trade.stopPrice,
      targetPrice: trade.targetPrice,
      openedAt: trade.openedAt,
      closedAt: trade.closedAt,
      includeFees,
    }),
  }))
}
