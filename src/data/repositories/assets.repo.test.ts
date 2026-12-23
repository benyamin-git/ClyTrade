import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  clearAssets,
  createAsset,
  getAsset,
  updateAsset,
  updateAssetFromForm,
} from './assets.repo'
import { assetSchema, type Asset, type AssetDraft } from '../models/asset'

function makeDraft(overrides: Partial<AssetDraft> = {}): AssetDraft {
  return {
    symbol: 'BTC',
    market: 'crypto',
    name: 'Bitcoin',
    quantity: 1,
    averageCost: 30000,
    currentPrice: 50000,
    notes: null,
    ...overrides,
  }
}

function draftFromAsset(asset: Asset, overrides: Partial<AssetDraft> = {}): AssetDraft {
  return {
    symbol: asset.symbol,
    market: asset.market,
    name: asset.name,
    quantity: asset.quantity,
    averageCost: asset.averageCost,
    currentPrice: asset.currentPrice,
    notes: asset.notes,
    autoPrice: asset.autoPrice,
    binanceSymbol: asset.binanceSymbol,
    coingeckoId: asset.coingeckoId,
    mappingOptOut: asset.mappingOptOut,
    priceUpdatedAt: asset.priceUpdatedAt ?? null,
    ...overrides,
  }
}

describe('updateAsset', () => {
  beforeEach(async () => {
    await clearAssets()
  })

  afterEach(async () => {
    await clearAssets()
  })

  it('rejects a zero currentPrice and leaves the stored row unchanged', async () => {
    const asset = await createAsset(makeDraft())

    await expect(updateAsset(asset.id, { currentPrice: 0 })).rejects.toThrow()

    const stored = await getAsset(asset.id)
    expect(stored?.currentPrice).toBe(50000)
  })

  it('rejects an undefined market without persisting it', async () => {
    const asset = await createAsset(makeDraft())

    await expect(
      updateAsset(asset.id, { market: undefined } as unknown as Partial<AssetDraft>),
    ).rejects.toThrow()

    const stored = await getAsset(asset.id)
    expect(stored?.market).toBe('crypto')
  })

  it('persists a valid partial patch', async () => {
    const asset = await createAsset(makeDraft())

    await updateAsset(asset.id, { quantity: 2, currentPrice: 55000 })

    const stored = await getAsset(asset.id)
    expect(stored?.quantity).toBe(2)
    expect(stored?.currentPrice).toBe(55000)
    expect(stored?.symbol).toBe('BTC')
  })

  it('parses legacy records without mappingOptOut', () => {
    const parsed = assetSchema.parse({
      ...makeDraft(),
      id: 'legacy',
      createdAt: 1,
      updatedAt: 1,
    })
    expect(parsed.mappingOptOut).toBeUndefined()
  })
})

describe('updateAssetFromForm', () => {
  beforeEach(async () => {
    await clearAssets()
  })

  afterEach(async () => {
    await clearAssets()
  })

  it('preserves fresh pricing and mapping while saving non-pricing edits', async () => {
    const original = await createAsset(
      makeDraft({
        autoPrice: true,
        binanceSymbol: null,
        coingeckoId: null,
        currentPrice: 50000,
        priceUpdatedAt: 1000,
      }),
    )
    await updateAsset(original.id, {
      binanceSymbol: 'BTCUSDT',
      coingeckoId: null,
      currentPrice: 68000,
      priceUpdatedAt: 2000,
      mappingOptOut: false,
    })

    const saved = await updateAssetFromForm(
      original.id,
      draftFromAsset(original, { name: 'Cold storage', quantity: 2, notes: 'edited' }),
      original,
    )

    expect(saved).toMatchObject({
      name: 'Cold storage',
      quantity: 2,
      notes: 'edited',
      binanceSymbol: 'BTCUSDT',
      coingeckoId: null,
      autoPrice: true,
      currentPrice: 68000,
      priceUpdatedAt: 2000,
      mappingOptOut: false,
    })
  })

  it('applies draft pricing when only the live quote changed while editing', async () => {
    const original = await createAsset(
      makeDraft({
        autoPrice: true,
        binanceSymbol: 'BTCUSDT',
        coingeckoId: null,
        currentPrice: 50000,
        priceUpdatedAt: 1000,
      }),
    )
    await updateAsset(original.id, { currentPrice: 69000, priceUpdatedAt: 3000 })

    const saved = await updateAssetFromForm(
      original.id,
      draftFromAsset(original, {
        autoPrice: false,
        currentPrice: null,
        priceUpdatedAt: null,
      }),
      original,
    )

    expect(saved).toMatchObject({
      autoPrice: false,
      binanceSymbol: 'BTCUSDT',
      coingeckoId: null,
      currentPrice: null,
      priceUpdatedAt: null,
    })
  })

  it('rejects conflicting pricing or mapping edits and leaves the stored row unchanged', async () => {
    const original = await createAsset(
      makeDraft({
        autoPrice: true,
        binanceSymbol: 'BTCUSDT',
        coingeckoId: null,
        currentPrice: 50000,
        priceUpdatedAt: 1000,
      }),
    )
    await updateAsset(original.id, {
      binanceSymbol: 'ETHUSDT',
      coingeckoId: null,
      currentPrice: 69000,
      priceUpdatedAt: 3000,
    })

    await expect(
      updateAssetFromForm(
        original.id,
        draftFromAsset(original, {
          autoPrice: false,
          currentPrice: null,
          priceUpdatedAt: null,
        }),
        original,
      ),
    ).rejects.toThrow('asset changed during edit')

    expect(await getAsset(original.id)).toMatchObject({
      autoPrice: true,
      binanceSymbol: 'ETHUSDT',
      coingeckoId: null,
      currentPrice: 69000,
      priceUpdatedAt: 3000,
    })
  })

  it('applies draft pricing when the stored pricing still matches the original', async () => {
    const original = await createAsset(
      makeDraft({
        autoPrice: true,
        binanceSymbol: 'BTCUSDT',
        coingeckoId: null,
        currentPrice: 50000,
        priceUpdatedAt: 1000,
        mappingOptOut: false,
      }),
    )

    const saved = await updateAssetFromForm(
      original.id,
      draftFromAsset(original, {
        binanceSymbol: null,
        coingeckoId: null,
        mappingOptOut: true,
        currentPrice: null,
        priceUpdatedAt: null,
      }),
      original,
    )

    expect(saved).toMatchObject({
      autoPrice: true,
      binanceSymbol: null,
      coingeckoId: null,
      mappingOptOut: true,
      currentPrice: null,
      priceUpdatedAt: null,
    })
  })

  it('preserves a fresher stored quote when only mappingOptOut changes', async () => {
    const original = await createAsset(
      makeDraft({
        autoPrice: true,
        binanceSymbol: 'BTCUSDT',
        coingeckoId: null,
        currentPrice: 50000,
        priceUpdatedAt: 1000,
        mappingOptOut: true,
      }),
    )
    await updateAsset(original.id, { currentPrice: 69000, priceUpdatedAt: 3000 })

    const saved = await updateAssetFromForm(
      original.id,
      draftFromAsset(original, { mappingOptOut: false }),
      original,
    )

    expect(saved).toMatchObject({
      autoPrice: true,
      binanceSymbol: 'BTCUSDT',
      coingeckoId: null,
      mappingOptOut: false,
      currentPrice: 69000,
      priceUpdatedAt: 3000,
    })
  })
})
