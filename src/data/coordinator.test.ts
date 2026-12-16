import { describe, expect, it } from 'vitest'
import { db } from './db'
import { DATA_GENERATION_KEY } from './models/settings'
import { setSetting } from './repositories/settings.repo'
import { createAsset, getAsset, updateAsset } from './repositories/assets.repo'
import { createTrade, getTrade, updateTrade } from './repositories/trades.repo'
import {
  bumpDataGeneration,
  getDataGeneration,
  isDataGenerationCurrent,
  setDataGeneration,
} from './coordinator'

describe('data generation coordinator', () => {
  it('defaults to 1 and increments from the stored value', async () => {
    expect(await getDataGeneration()).toBe(1)
    await setSetting(DATA_GENERATION_KEY, 5)
    expect(await getDataGeneration()).toBe(5)
    expect(await bumpDataGeneration()).toBe(6)
    expect(await db.settings.get(DATA_GENERATION_KEY)).toMatchObject({ value: 6 })
    expect(await isDataGenerationCurrent(6)).toBe(true)
    expect(await isDataGenerationCurrent(5)).toBe(false)
  })

  it('rejects non-positive or fractional generations', async () => {
    await expect(setDataGeneration(0)).rejects.toThrow()
    await expect(setDataGeneration(1.5)).rejects.toThrow()
  })

  it('blocks stale guarded asset and trade writes inside the transaction', async () => {
    await setDataGeneration(5)
    const asset = await createAsset({
      symbol: 'BTC',
      market: 'crypto',
      name: null,
      quantity: 1,
      averageCost: 100,
      currentPrice: null,
      notes: null,
      autoPrice: true,
      binanceSymbol: 'BTCUSDT',
      coingeckoId: null,
    })
    const trade = await createTrade({
      symbol: 'BTC',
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
      notes: null,
      tags: [],
      binanceSymbol: 'BTCUSDT',
      coingeckoId: null,
    })
    await bumpDataGeneration()
    await expect(
      updateAsset(asset.id, { currentPrice: 101 }, { generation: 5, expectedMarket: 'crypto' }),
    ).rejects.toThrow('stale data generation')
    await expect(
      updateTrade(trade.id, { notes: 'stale' }, { generation: 5, expectedStatus: 'open' }),
    ).rejects.toThrow('stale data generation')
    expect(await getAsset(asset.id)).toMatchObject({ currentPrice: null })
    expect(await getTrade(trade.id)).toMatchObject({ notes: null })
  })
})
