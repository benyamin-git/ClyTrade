import type { PriceProviderId } from '@/data/models/price'
import { createTokenBucket, type BudgetConfig, type TokenBucket } from './budget'

export const DEFAULT_PROVIDER_BUDGETS: Record<PriceProviderId, BudgetConfig> = {
  binance: { maxRequestsPerMinute: 60, maxWeightPerMinute: 1200, minSpacingMs: 1_000 },
  coingecko: { maxRequestsPerMinute: 6, maxWeightPerMinute: 6, minSpacingMs: 10_000 },
}

export function defaultProviderBudget(
  id: PriceProviderId,
  coingeckoKey: string | null | undefined,
): BudgetConfig {
  if (id === 'binance') return DEFAULT_PROVIDER_BUDGETS.binance
  if (coingeckoKey) {
    return { maxRequestsPerMinute: 30, maxWeightPerMinute: 30, minSpacingMs: 2_000 }
  }
  return DEFAULT_PROVIDER_BUDGETS.coingecko
}

function sharedKey(id: PriceProviderId, coingeckoKey: string | null | undefined): string {
  if (id !== 'coingecko') return id
  return coingeckoKey ? `coingecko:key:${coingeckoKey}` : 'coingecko:keyless'
}

let sharedBuckets = new Map<string, TokenBucket>()

export function sharedProviderBucket(
  id: PriceProviderId,
  coingeckoKey: string | null | undefined,
): TokenBucket {
  const key = sharedKey(id, coingeckoKey)
  let bucket = sharedBuckets.get(key)
  if (!bucket) {
    bucket = createTokenBucket(defaultProviderBudget(id, coingeckoKey))
    sharedBuckets.set(key, bucket)
  }
  return bucket
}

export function resetSharedProviderBudgets(): void {
  sharedBuckets = new Map()
}
