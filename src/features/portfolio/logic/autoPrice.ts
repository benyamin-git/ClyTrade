import type { Asset } from '@/data/models/asset'
import type { ProviderPrice } from '@/market/types'

export function shouldWriteAutoPrice(
  asset: Asset,
  price: ProviderPrice | undefined,
  now: number,
  staleMs: number,
): boolean {
  if (asset.isSample === true) return false
  if (asset.market !== 'crypto' || !asset.autoPrice) return false
  if (price === undefined) return false
  if (now - price.fetchedAt >= staleMs) return false
  const timestamp = price.sourceTimestamp ?? price.fetchedAt
  if (
    price.price === asset.currentPrice &&
    asset.priceUpdatedAt !== undefined &&
    asset.priceUpdatedAt !== null &&
    asset.priceUpdatedAt >= timestamp
  ) {
    return false
  }
  return true
}
