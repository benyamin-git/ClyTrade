import type { PriceProviderId } from '@/data/models/price'
import { COINGECKO_MONTHLY_LIMIT, monthKey } from '@/data/models/settings'
import { getMarketUsage, recordMarketUsage } from '@/data/repositories/settings.repo'
import { createTokenBucket, type BudgetConfig, type TokenBucket } from './budget'

export interface SymbolRefreshAccounting {
  reserve(
    provider: PriceProviderId,
    requests: number,
    weight: number,
    now: number,
  ): Promise<boolean>
}

const BUDGETS: Record<PriceProviderId, BudgetConfig> = {
  binance: { maxRequestsPerMinute: 60, maxWeightPerMinute: 1200, minSpacingMs: 1_000 },
  coingecko: { maxRequestsPerMinute: 6, maxWeightPerMinute: 6, minSpacingMs: 0 },
}

let buckets: Record<PriceProviderId, TokenBucket> = {
  binance: createTokenBucket(BUDGETS.binance),
  coingecko: createTokenBucket(BUDGETS.coingecko),
}

export function resetSymbolRefreshAccounting(): void {
  buckets = {
    binance: createTokenBucket(BUDGETS.binance),
    coingecko: createTokenBucket(BUDGETS.coingecko),
  }
}

export const defaultSymbolRefreshAccounting: SymbolRefreshAccounting = {
  async reserve(provider, requests, weight, now) {
    const bucket = buckets[provider]
    const effectiveWeight = provider === 'binance' ? weight : requests
    if (provider === 'coingecko') {
      const usage = await getMarketUsage(now)
      if (
        usage.month === monthKey(now) &&
        usage.coingeckoRequests + usage.nativeCoingeckoRequests + requests > COINGECKO_MONTHLY_LIMIT
      ) {
        return false
      }
    }
    if (!bucket.canSpend(effectiveWeight, now)) return false
    bucket.spend(effectiveWeight, now)
    if (provider === 'coingecko') {
      await recordMarketUsage(requests, now)
    }
    return true
  },
}
