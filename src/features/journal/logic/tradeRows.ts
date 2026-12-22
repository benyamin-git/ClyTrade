import { calculateTradeMetrics, type TradeMetricsResult } from '@/calculations/tradeMetrics'
import type { Trade } from '@/data/models/trade'
import { STALE_MS, priceKeyFor, type ProviderPrice } from '@/market/types'

export interface TradeRow {
  trade: Trade
  metrics: TradeMetricsResult | null
}

export interface TradeQuoteState {
  currentPrice: number | null
  stale: boolean
}

export function tradeQuoteState(
  trade: Trade,
  prices: ReadonlyMap<string, ProviderPrice>,
  now: number,
): TradeQuoteState {
  if (trade.exitPrice !== null || trade.market !== 'crypto') {
    return { currentPrice: null, stale: false }
  }
  if (trade.binanceSymbol === null && trade.coingeckoId === null) {
    return { currentPrice: null, stale: false }
  }
  const quote = prices.get(priceKeyFor(trade))
  if (quote === undefined) return { currentPrice: null, stale: false }
  const currentPrice = Number.isFinite(quote.price) && quote.price > 0 ? quote.price : null
  return {
    currentPrice,
    stale: currentPrice !== null && now - quote.fetchedAt >= STALE_MS,
  }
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

export interface TradeCardMetrics {
  netPnl: number | null
  rMultiple: number | null
}

export function tradeCardMetrics(
  trade: Trade,
  metrics: TradeMetricsResult | null,
  currentPrice: number | null,
): TradeCardMetrics {
  if (trade.exitPrice !== null) {
    return { netPnl: metrics?.netPnl ?? null, rMultiple: metrics?.rMultiple ?? null }
  }
  if (
    metrics === null ||
    currentPrice === null ||
    !Number.isFinite(currentPrice) ||
    currentPrice <= 0
  ) {
    return { netPnl: null, rMultiple: null }
  }
  const directionSign = trade.direction === 'long' ? 1 : -1
  const netPnl = (currentPrice - trade.entryPrice) * trade.size * directionSign - trade.fees
  return {
    netPnl,
    rMultiple:
      metrics.riskAmount === null || metrics.riskAmount === 0 ? null : netPnl / metrics.riskAmount,
  }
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
