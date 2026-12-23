import { describe, expect, it } from 'vitest'
import {
  applyAutoClose,
  createTrade,
  getTrade,
  updateTrade,
  updateTradeFromForm,
} from './trades.repo'
import { createAsset, getAsset, updateAsset, updateAssetFromForm } from './assets.repo'
import { createAlert, getAlert, updateAlert, updateAlertState } from './alerts.repo'

function tradeDraft() {
  return {
    symbol: 'BTC',
    market: 'crypto' as const,
    direction: 'long' as const,
    status: 'open' as const,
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
  }
}

function alertDraft() {
  return {
    kind: 'price' as const,
    symbol: 'BTC',
    binanceSymbol: 'BTCUSDT',
    coingeckoId: null,
    priceMode: 'above' as const,
    level: 100,
    rangeLow: null,
    rangeHigh: null,
    percent: null,
    percentDirection: null,
    repeat: 'once' as const,
    cooldownMinutes: 60,
    referencePrice: null,
    lastPrice: null,
    armed: true,
    enabled: true,
    note: null,
    lastFiredAt: null,
  }
}

describe('atomic repository updates', () => {
  it('keeps concurrent user notes and auto-close notes', async () => {
    const trade = await createTrade(tradeDraft())
    await Promise.all([
      updateTrade(trade.id, { notes: 'user note' }),
      applyAutoClose(trade.id, {
        level: 120,
        at: 200,
        direction: 'long',
        targetPrice: 120,
        stopPrice: 90,
        note: 'hit target',
      }),
    ])
    expect(await getTrade(trade.id)).toMatchObject({
      status: 'closed',
      notes: 'user note\nhit target',
    })
  })

  it('rejects an auto-close when the expected snapshot changed', async () => {
    const trade = await createTrade(tradeDraft())
    expect(
      await applyAutoClose(trade.id, {
        level: 120,
        at: 200,
        direction: 'long',
        targetPrice: 121,
        stopPrice: 90,
        note: 'hit target',
      }),
    ).toBe(false)
    expect(await getTrade(trade.id)).toMatchObject({ status: 'open' })
  })

  it('keeps a form edit and a concurrent auto-close', async () => {
    const trade = await createTrade(tradeDraft())
    await Promise.all([
      updateTradeFromForm(trade.id, { ...tradeDraft(), entryPrice: 101 }, trade),
      applyAutoClose(trade.id, {
        level: 120,
        at: 200,
        direction: 'long',
        targetPrice: 120,
        stopPrice: 90,
        note: 'hit target',
      }),
    ])
    expect(await getTrade(trade.id)).toMatchObject({
      status: 'closed',
      exitPrice: 120,
      entryPrice: 101,
      tags: ['auto-closed'],
      notes: 'hit target',
    })
  })

  it('keeps quantity edits and concurrent automatic price writes', async () => {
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
    const updated = await Promise.all([
      updateAsset(asset.id, { quantity: 2 }),
      updateAsset(asset.id, { currentPrice: 123, priceUpdatedAt: 99 }),
    ])
    expect(updated[0]).toMatchObject({ quantity: 2 })
    expect(await getAsset(asset.id)).toMatchObject({
      quantity: 2,
      currentPrice: 123,
      priceUpdatedAt: 99,
    })
  })

  it('keeps a form edit and a concurrent automatic price write', async () => {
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
    await Promise.all([
      updateAssetFromForm(
        asset.id,
        {
          symbol: asset.symbol,
          market: asset.market,
          name: asset.name,
          quantity: 2,
          averageCost: asset.averageCost,
          currentPrice: asset.currentPrice,
          notes: asset.notes,
          autoPrice: asset.autoPrice,
          binanceSymbol: asset.binanceSymbol,
          coingeckoId: asset.coingeckoId,
        },
        asset,
      ),
      updateAsset(asset.id, { currentPrice: 123, priceUpdatedAt: 99 }),
    ])
    expect(await getAsset(asset.id)).toMatchObject({
      quantity: 2,
      currentPrice: 123,
      priceUpdatedAt: 99,
    })
  })

  it('keeps rule config edits and runtime state patches', async () => {
    const alert = await createAlert(alertDraft())
    const [configured] = await Promise.all([
      updateAlert(alert.id, { note: 'edited', enabled: false }),
      new Promise((resolve) => setTimeout(resolve, 0)).then(() =>
        updateAlertState(alert.id, { lastPrice: 105 }),
      ),
    ])
    const stored = await getAlert(alert.id)
    expect(configured.updatedAt).toBeGreaterThanOrEqual(alert.updatedAt)
    expect(stored).toMatchObject({ note: 'edited', enabled: false, lastPrice: 105 })
  })

  it('preserves the config revision on runtime state patches', async () => {
    const alert = await createAlert(alertDraft())
    const before = await getAlert(alert.id)
    const updated = await updateAlertState(alert.id, {
      armed: false,
      lastPrice: 105,
      lastFiredAt: 500,
      referencePrice: 100,
      enabled: true,
    })
    expect(updated.updatedAt).toBe(before?.updatedAt)
    expect(await getAlert(alert.id)).toMatchObject({
      armed: false,
      lastPrice: 105,
      lastFiredAt: 500,
      referencePrice: 100,
    })
  })
})
