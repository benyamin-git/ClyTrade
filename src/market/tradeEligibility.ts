import type { Trade } from '@/data/models/trade'

export function isWatchableTrade(trade: Trade): boolean {
  return (
    trade.status === 'open' &&
    trade.market === 'crypto' &&
    trade.isSample !== true &&
    (trade.targetPrice !== null || trade.stopPrice !== null) &&
    (trade.binanceSymbol !== null || trade.coingeckoId !== null)
  )
}
