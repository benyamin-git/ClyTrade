import { newId } from '@/lib/id'
import { getDataGeneration, type WriteGuard } from '../coordinator'
import { db } from '../db'
import { assetDraftSchema, assetSchema, type Asset, type AssetDraft } from '../models/asset'

export async function listAssets(): Promise<Asset[]> {
  return db.assets.orderBy('symbol').toArray()
}

export async function getAsset(id: string): Promise<Asset | undefined> {
  return db.assets.get(id)
}

export async function createAsset(draft: AssetDraft): Promise<Asset> {
  const parsed = assetDraftSchema.parse(draft)
  const now = Date.now()
  const asset: Asset = {
    ...parsed,
    id: newId(),
    isSample: parsed.isSample === true,
    priceUpdatedAt: parsed.priceUpdatedAt ?? null,
    createdAt: now,
    updatedAt: now,
  }
  await db.assets.add(asset)
  return asset
}

export async function updateAsset(
  id: string,
  patch: Partial<AssetDraft>,
  guard?: WriteGuard,
): Promise<Asset> {
  if (Object.values(patch).some((value) => value === undefined)) {
    throw new Error('asset patch contains undefined')
  }
  return db.transaction('rw', db.assets, db.settings, async () => {
    const existing = await db.assets.get(id)
    if (!existing) throw new Error('asset not found')
    if (guard) {
      if (guard.generation !== undefined && (await getDataGeneration()) !== guard.generation) {
        throw new Error('stale data generation')
      }
      if (guard.expectedMarket !== undefined && existing.market !== guard.expectedMarket) {
        throw new Error('asset market changed')
      }
      if (guard.expectedAutoPrice !== undefined && existing.autoPrice !== guard.expectedAutoPrice) {
        throw new Error('asset auto-price changed')
      }
      if (guard.expectedSymbol !== undefined && existing.symbol !== guard.expectedSymbol) {
        throw new Error('asset symbol changed')
      }
      if (
        (guard.expectedBinanceSymbol !== undefined &&
          existing.binanceSymbol !== guard.expectedBinanceSymbol) ||
        (guard.expectedCoingeckoId !== undefined &&
          existing.coingeckoId !== guard.expectedCoingeckoId)
      ) {
        throw new Error('asset mapping changed')
      }
    }
    const updated = assetSchema.parse({
      ...existing,
      ...patch,
      isSample: existing.isSample === true,
      priceUpdatedAt:
        patch.priceUpdatedAt !== undefined
          ? patch.priceUpdatedAt
          : (existing.priceUpdatedAt ?? null),
      updatedAt: Date.now(),
    })
    await db.assets.put(updated)
    return updated
  })
}

interface AssetPricingSnapshot {
  symbol: string
  normalizedSymbol: string
  market: Asset['market']
  autoPrice: boolean
  binanceSymbol: string | null
  coingeckoId: string | null
  mappingOptOut: boolean
}

function pricingOf(record: {
  symbol: string
  market: Asset['market']
  autoPrice?: boolean
  binanceSymbol?: string | null
  coingeckoId?: string | null
  mappingOptOut?: boolean
}): AssetPricingSnapshot {
  return {
    symbol: record.symbol,
    normalizedSymbol: record.symbol.trim().toUpperCase(),
    market: record.market,
    autoPrice: record.autoPrice === true,
    binanceSymbol: record.binanceSymbol ?? null,
    coingeckoId: record.coingeckoId ?? null,
    mappingOptOut: record.mappingOptOut === true,
  }
}

function samePricing(left: AssetPricingSnapshot, right: AssetPricingSnapshot): boolean {
  return (
    left.normalizedSymbol === right.normalizedSymbol &&
    left.market === right.market &&
    left.autoPrice === right.autoPrice &&
    left.binanceSymbol === right.binanceSymbol &&
    left.coingeckoId === right.coingeckoId &&
    left.mappingOptOut === right.mappingOptOut
  )
}

function sameQuoteIdentity(left: AssetPricingSnapshot, right: AssetPricingSnapshot): boolean {
  return (
    left.normalizedSymbol === right.normalizedSymbol &&
    left.market === right.market &&
    left.autoPrice === right.autoPrice &&
    left.binanceSymbol === right.binanceSymbol &&
    left.coingeckoId === right.coingeckoId
  )
}

export async function updateAssetFromForm(
  id: string,
  draft: AssetDraft,
  original: Asset,
): Promise<Asset> {
  const parsed = assetDraftSchema.parse(draft)
  return db.transaction('rw', db.assets, async () => {
    const existing = await db.assets.get(id)
    if (!existing) throw new Error('asset not found')

    const originalPricing = pricingOf(original)
    const draftPricing = pricingOf(parsed)
    const storedPricing = pricingOf(existing)
    const draftPricingChanged = !samePricing(draftPricing, originalPricing)
    const storedPricingChanged = !samePricing(storedPricing, originalPricing)
    if (draftPricingChanged && storedPricingChanged && !samePricing(draftPricing, storedPricing)) {
      throw new Error('asset changed during edit')
    }

    const finalPricing = draftPricingChanged ? draftPricing : storedPricing
    const preserveStoredQuote =
      !draftPricingChanged || sameQuoteIdentity(draftPricing, originalPricing)
    const updated = assetSchema.parse({
      ...existing,
      ...(draftPricingChanged
        ? {
            ...parsed,
          }
        : {
            name: parsed.name,
            quantity: parsed.quantity,
            averageCost: parsed.averageCost,
            notes: parsed.notes,
          }),
      symbol: finalPricing.symbol,
      market: finalPricing.market,
      autoPrice: finalPricing.autoPrice,
      binanceSymbol: finalPricing.binanceSymbol,
      coingeckoId: finalPricing.coingeckoId,
      mappingOptOut: finalPricing.mappingOptOut,
      isSample: existing.isSample === true,
      ...(preserveStoredQuote ? { currentPrice: existing.currentPrice } : {}),
      priceUpdatedAt: preserveStoredQuote
        ? (existing.priceUpdatedAt ?? null)
        : (parsed.priceUpdatedAt ?? null),
      updatedAt: Date.now(),
    })
    await db.assets.put(updated)
    return updated
  })
}

export async function deleteAsset(id: string): Promise<void> {
  await db.assets.delete(id)
}

export async function replaceAllAssets(assets: Asset[]): Promise<void> {
  const parsed = assets.map((asset) => assetSchema.parse(asset))
  await db.transaction('rw', db.assets, async () => {
    await db.assets.clear()
    if (parsed.length > 0) await db.assets.bulkAdd(parsed)
  })
}

export async function mergeAssets(assets: Asset[]): Promise<void> {
  if (assets.length === 0) return
  const parsed = assets.map((asset) => assetSchema.parse(asset))
  await db.assets.bulkPut(parsed)
}

export async function clearAssets(): Promise<void> {
  await db.assets.clear()
}
