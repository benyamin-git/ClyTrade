import { beforeEach, describe, expect, it, vi } from 'vitest'
import { en } from '@/i18n/en'
import { fa } from '@/i18n/fa'
import { createTranslator } from '@/i18n/translate'
import { assetSchema } from './models/asset'
import { tradeSchema } from './models/trade'
import { db } from './db'
import {
  clearAssets,
  createAsset,
  getAsset,
  listAssets,
  updateAsset,
} from './repositories/assets.repo'
import {
  clearTrades,
  createTrade,
  getTrade,
  listTrades,
  updateTrade,
} from './repositories/trades.repo'
import { buildSampleData, hasSampleData, loadSampleData, removeSampleData } from './sampleData'

const NOW = Date.UTC(2026, 8, 23, 12)
const DAY = 86_400_000
const t = createTranslator(en)

describe('buildSampleData', () => {
  const { trades, assets } = buildSampleData(NOW, t)

  it('produces records that pass their schemas', () => {
    for (const trade of trades) {
      expect(tradeSchema.safeParse(trade).success).toBe(true)
    }
    for (const asset of assets) {
      expect(assetSchema.safeParse(asset).success).toBe(true)
    }
  })

  it('uses unique sample ids', () => {
    const ids = [...trades.map((trade) => trade.id), ...assets.map((asset) => asset.id)]
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('keeps status consistent with exit and close timestamps', () => {
    for (const trade of trades) {
      if (trade.status === 'open') {
        expect(trade.exitPrice).toBeNull()
        expect(trade.closedAt).toBeNull()
      } else {
        expect(trade.exitPrice).not.toBeNull()
        expect(trade.closedAt).not.toBeNull()
      }
    }
  })

  it('covers both directions, open and closed trades, and recent dates', () => {
    expect(trades.some((trade) => trade.direction === 'long')).toBe(true)
    expect(trades.some((trade) => trade.direction === 'short')).toBe(true)
    expect(trades.some((trade) => trade.closedAt === null)).toBe(true)
    const closed = trades.filter((trade) => trade.closedAt !== null)
    expect(closed.length).toBeGreaterThan(0)
    expect(closed.every((trade) => trade.stopPrice !== null)).toBe(true)
    expect(closed.some((trade) => NOW - trade.openedAt <= 7 * DAY)).toBe(true)
    expect(closed.some((trade) => NOW - trade.openedAt >= 90 * DAY)).toBe(true)
  })

  it('includes assets with and without a current price', () => {
    expect(assets.some((asset) => asset.currentPrice === null)).toBe(true)
    expect(assets.some((asset) => asset.currentPrice !== null)).toBe(true)
  })

  it('seeds live prices for mapped crypto records and a static crypto example', () => {
    expect(trades.every((trade) => trade.autoClose === false)).toBe(true)
    expect(trades.every((trade) => trade.isSample === true)).toBe(true)
    expect(assets.every((asset) => asset.isSample === true)).toBe(true)
    const openCrypto = trades.filter(
      (trade) => trade.market === 'crypto' && trade.status === 'open',
    )
    expect(openCrypto.length).toBeGreaterThan(0)
    expect(openCrypto.every((trade) => trade.binanceSymbol !== null)).toBe(true)

    const cryptoAssets = assets.filter((asset) => asset.market === 'crypto')
    expect(cryptoAssets.length).toBeGreaterThan(0)
    expect(
      cryptoAssets.some(
        (asset) =>
          asset.isSample === true &&
          asset.autoPrice &&
          asset.binanceSymbol !== null &&
          asset.coingeckoId !== null &&
          asset.currentPrice !== null,
      ),
    ).toBe(true)
    expect(
      cryptoAssets.every(
        (asset) =>
          asset.currentPrice === null ||
          (asset.autoPrice && asset.binanceSymbol !== null && asset.coingeckoId !== null),
      ),
    ).toBe(true)
    expect(
      cryptoAssets
        .filter((asset) => asset.autoPrice)
        .every((asset) => asset.binanceSymbol !== null && asset.coingeckoId !== null),
    ).toBe(true)
    expect(assets.find((asset) => asset.symbol === 'USDT')).toMatchObject({
      market: 'crypto',
      autoPrice: false,
      currentPrice: null,
      binanceSymbol: null,
      coingeckoId: null,
    })
  })

  it('spreads sample trades across markets', () => {
    expect(new Set(trades.map((trade) => trade.market)).size).toBeGreaterThanOrEqual(2)
  })

  it('localizes strategies, notes and asset names', () => {
    const persian = buildSampleData(NOW, createTranslator(fa))

    expect(persian.trades[0]?.strategy).toBe('شکست')
    expect(persian.trades[0]?.notes).toBe('بسته شدن روزانه بالای سقف رِنج.')
    expect(persian.assets[0]?.name).toBe('بیت‌کوین')
    expect(persian.assets[0]?.notes).toBe('دارایی اصلی؛ در افت‌ها اضافه شد.')
    expect(trades[0]?.strategy).toBe('Breakout')
    expect(assets[0]?.name).toBe('Bitcoin')
  })
})

describe('loadSampleData', () => {
  beforeEach(async () => {
    await clearTrades()
    await clearAssets()
  })

  it('loads sample data and is idempotent', async () => {
    await loadSampleData(t, NOW)
    const firstTrades = await listTrades()
    const firstAssets = await listAssets()
    await loadSampleData(t, NOW)
    expect((await listTrades()).length).toBe(firstTrades.length)
    expect((await listAssets()).length).toBe(firstAssets.length)
    expect(firstTrades.length).toBeGreaterThan(0)
    expect(firstAssets.length).toBeGreaterThan(0)
  })
})

describe('sample data lifecycle', () => {
  beforeEach(async () => {
    await clearTrades()
    await clearAssets()
  })

  it('replaces only samples, preserves real rows and removes only samples', async () => {
    const realTrade = await createTrade({
      symbol: 'REAL',
      market: 'crypto',
      direction: 'long',
      status: 'open',
      entryPrice: 100,
      exitPrice: null,
      size: 1,
      leverage: 1,
      stopPrice: 90,
      targetPrice: 120,
      fees: 0,
      openedAt: 1,
      closedAt: null,
      strategy: null,
      notes: 'real note',
      tags: [],
    })
    const realAsset = await createAsset({
      symbol: 'REAL',
      market: 'crypto',
      name: null,
      quantity: 1,
      averageCost: 10,
      currentPrice: 12,
      notes: null,
    })

    await loadSampleData(t, NOW)
    expect(await hasSampleData()).toBe(true)
    const firstSamples = (await listTrades()).filter((trade) => trade.isSample === true)
    expect(firstSamples.length).toBeGreaterThan(0)

    await loadSampleData(t, NOW + 1000)
    const secondSamples = (await listTrades()).filter((trade) => trade.isSample === true)
    expect(secondSamples.length).toBe(firstSamples.length)
    expect(await getTrade(realTrade.id)).toMatchObject({ notes: 'real note' })
    expect(await getAsset(realAsset.id)).toMatchObject({ symbol: 'REAL' })

    await updateTrade(firstSamples[0]!.id, { notes: 'edited sample' })
    const sampleAsset = (await listAssets()).find((asset) => asset.isSample === true)!
    await updateAsset(sampleAsset.id, { quantity: 2 })
    expect(await getTrade(firstSamples[0]!.id)).toMatchObject({
      isSample: true,
      notes: 'edited sample',
    })
    expect(await getAsset(sampleAsset.id)).toMatchObject({ isSample: true, quantity: 2 })

    const removed = await removeSampleData()
    expect(removed.trades).toBeGreaterThan(0)
    expect(removed.assets).toBeGreaterThan(0)
    expect(await hasSampleData()).toBe(false)
    expect(await getTrade(realTrade.id)).toBeDefined()
    expect(await getAsset(realAsset.id)).toBeDefined()
  })

  it('rolls back sample loading when a table write fails', async () => {
    await loadSampleData(t, NOW)
    const beforeTrades = await listTrades()
    const beforeAssets = await listAssets()
    const spy = vi.spyOn(db.assets, 'bulkPut').mockRejectedValueOnce(new Error('boom'))
    await expect(loadSampleData(t, NOW + 1000)).rejects.toThrow('boom')
    spy.mockRestore()
    expect(await listTrades()).toEqual(beforeTrades)
    expect(await listAssets()).toEqual(beforeAssets)
  })
})
