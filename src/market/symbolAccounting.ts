import type { PriceProviderId } from '@/data/models/price'
import { COINGECKO_MONTHLY_LIMIT, monthKey } from '@/data/models/settings'
import {
  getMarketApiKey,
  getMarketUsage,
  recordMarketUsage,
} from '@/data/repositories/settings.repo'
import { resetSharedProviderBudgets, sharedProviderBucket } from './providerBudget'

export interface SymbolRefreshAccounting {
  reserve(
    provider: PriceProviderId,
    requests: number,
    weight: number,
    now: number,
  ): Promise<boolean>
}

export function resetSymbolRefreshAccounting(): void {
  resetSharedProviderBudgets()
}

export const defaultSymbolRefreshAccounting: SymbolRefreshAccounting = {
  async reserve(provider, requests, weight, now) {
    const apiKey = provider === 'coingecko' ? await getMarketApiKey() : null
    if (provider === 'coingecko') {
      const usage = await getMarketUsage(now)
      if (
        usage.month === monthKey(now) &&
        usage.coingeckoRequests + usage.nativeCoingeckoRequests + requests > COINGECKO_MONTHLY_LIMIT
      ) {
        return false
      }
    }
    const bucket = sharedProviderBucket(provider, apiKey)
    const effectiveWeight = provider === 'binance' ? weight : requests
    if (!bucket.canSpend(effectiveWeight, now, requests)) return false
    bucket.spend(effectiveWeight, now, requests)
    if (provider === 'coingecko') {
      await recordMarketUsage(requests, now)
    }
    return true
  },
}
