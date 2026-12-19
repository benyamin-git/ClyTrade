import { describe, expect, it, vi } from 'vitest'
import { getDataGeneration, setDataGeneration } from './coordinator'
import { db } from './db'
import { factoryReset } from './factoryReset'
import { setSetting } from './repositories/settings.repo'
import { createTrade } from './repositories/trades.repo'
import { createAsset } from './repositories/assets.repo'
import { claimAlertDedupeRow } from './repositories/alerts.repo'

describe('factoryReset', () => {
  it('clears every app store, increments generation from the previous value and runs env hooks', async () => {
    await setDataGeneration(5)
    await setSetting('lastExportAt', 999)
    await setSetting('marketApiKey', 'secret')
    await setSetting('marketUsage', { month: '2026-12', coingeckoRequests: 4 })
    await createTrade({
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
    })
    await createAsset({
      symbol: 'BTC',
      market: 'crypto',
      name: null,
      quantity: 1,
      averageCost: 10,
      currentPrice: 12,
      notes: null,
    })
    await claimAlertDedupeRow({
      key: 'dedupe',
      kind: 'target',
      ownerId: 'x',
      createdAt: 1,
      updatedAt: 1,
      configKey: null,
    })
    await db.priceCache.put({
      key: 'binance:BTCUSDT',
      symbol: 'BTCUSDT',
      provider: 'binance',
      price: 1,
      fetchedAt: 1,
      sourceTimestamp: null,
    })
    await db.marketSymbols.put({
      id: 'binance:BTCUSDT',
      provider: 'binance',
      priceId: 'BTCUSDT',
      symbol: 'BTCUSDT',
      name: null,
      quote: 'USDT',
      rank: 1,
      updatedAt: 1,
    })
    await db.priceAlerts.put({
      id: 'alert',
      kind: 'price',
      symbol: 'BTC',
      binanceSymbol: null,
      coingeckoId: null,
      priceMode: 'above',
      level: 100,
      rangeLow: null,
      rangeHigh: null,
      percent: null,
      percentDirection: null,
      repeat: 'once',
      cooldownMinutes: 60,
      referencePrice: null,
      lastPrice: null,
      armed: true,
      enabled: true,
      note: null,
      lastFiredAt: null,
      createdAt: 1,
      updatedAt: 1,
    })
    await db.alertEvents.put({
      id: 'event',
      kind: 'level',
      tradeId: null,
      ruleId: null,
      symbol: 'BTC',
      price: 100,
      level: 100,
      targetPrice: null,
      stopPrice: null,
      at: 1,
      provider: 'binance',
      status: 'unread',
      resolution: null,
      readAt: null,
      createdAt: 1,
    })

    const env = {
      resetAppearance: vi.fn(),
      resetLanguage: vi.fn(),
      resetOnboarding: vi.fn(),
      resetSampleNotice: vi.fn(),
      resetCalculatorInputs: vi.fn(),
      resetNativeBackground: vi.fn(async () => undefined),
    }
    await expect(factoryReset(env)).resolves.toEqual({ nativeResetFailed: false })

    for (const table of [
      db.trades,
      db.assets,
      db.priceCache,
      db.marketSymbols,
      db.priceAlerts,
      db.alertEvents,
      db.alertDedupe,
    ]) {
      expect(await table.count()).toBe(0)
    }
    expect(await db.settings.toArray()).toEqual([
      expect.objectContaining({ key: 'dataGeneration', value: 6 }),
    ])
    expect(await getDataGeneration()).toBe(6)
    expect(env.resetAppearance).toHaveBeenCalledOnce()
    expect(env.resetLanguage).toHaveBeenCalledOnce()
    expect(env.resetOnboarding).toHaveBeenCalledOnce()
    expect(env.resetSampleNotice).toHaveBeenCalledOnce()
    expect(env.resetCalculatorInputs).toHaveBeenCalledOnce()
    expect(env.resetNativeBackground).toHaveBeenCalledOnce()
  })

  it('always runs UI resets after commit and reports native reset failure separately', async () => {
    await setSetting('lastExportAt', 999)
    const order: string[] = []
    const env = {
      resetAppearance: vi.fn(() => {
        order.push('appearance')
      }),
      resetLanguage: vi.fn(() => {
        order.push('language')
      }),
      resetOnboarding: vi.fn(() => {
        order.push('onboarding')
      }),
      resetSampleNotice: vi.fn(() => {
        order.push('sampleNotice')
      }),
      resetCalculatorInputs: vi.fn(() => {
        order.push('calculator')
      }),
      resetNativeBackground: vi.fn(async () => {
        order.push('native')
        throw new Error('native reset failed')
      }),
    }

    await expect(factoryReset(env)).resolves.toEqual({ nativeResetFailed: true })

    expect(env.resetAppearance).toHaveBeenCalledOnce()
    expect(env.resetLanguage).toHaveBeenCalledOnce()
    expect(env.resetOnboarding).toHaveBeenCalledOnce()
    expect(env.resetSampleNotice).toHaveBeenCalledOnce()
    expect(env.resetCalculatorInputs).toHaveBeenCalledOnce()
    expect(env.resetNativeBackground).toHaveBeenCalledOnce()
    expect(order).toEqual([
      'appearance',
      'language',
      'sampleNotice',
      'calculator',
      'onboarding',
      'native',
    ])
    expect(await db.settings.toArray()).toEqual([
      expect.objectContaining({ key: 'dataGeneration', value: 2 }),
    ])
  })

  it('does not run UI or native resets when the database transaction fails', async () => {
    const clearSpy = vi.spyOn(db.settings, 'clear').mockRejectedValueOnce(new Error('disk full'))
    const env = {
      resetAppearance: vi.fn(),
      resetLanguage: vi.fn(),
      resetOnboarding: vi.fn(),
      resetSampleNotice: vi.fn(),
      resetCalculatorInputs: vi.fn(),
      resetNativeBackground: vi.fn(async () => undefined),
    }
    try {
      await expect(factoryReset(env)).rejects.toThrow('disk full')
      expect(env.resetAppearance).not.toHaveBeenCalled()
      expect(env.resetLanguage).not.toHaveBeenCalled()
      expect(env.resetOnboarding).not.toHaveBeenCalled()
      expect(env.resetSampleNotice).not.toHaveBeenCalled()
      expect(env.resetCalculatorInputs).not.toHaveBeenCalled()
      expect(env.resetNativeBackground).not.toHaveBeenCalled()
    } finally {
      clearSpy.mockRestore()
    }
  })
})
