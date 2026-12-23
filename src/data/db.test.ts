import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import Dexie from 'dexie'
import { alertEventSchema } from './models/price'
import { priceAlertSchema } from './models/price'
import { tradeSchema } from './models/trade'
import { assetSchema } from './models/asset'
import { db } from './db'

const DB_NAME = 'clytrade'

async function seedLegacyDatabase(preferences?: Record<string, unknown>): Promise<void> {
  const legacy = new Dexie(DB_NAME)
  legacy.version(1).stores({
    trades: 'id, symbol, direction, status, openedAt, closedAt, updatedAt',
    assets: 'id, symbol, updatedAt',
    settings: 'key, updatedAt',
  })
  await legacy.open()
  await legacy.table('trades').add({
    id: 'legacy-trade',
    symbol: 'BTCUSDT',
    direction: 'long',
    status: 'closed',
    entryPrice: 61200,
    exitPrice: 63800,
    size: 0.08,
    leverage: 10,
    stopPrice: 60200,
    targetPrice: 64500,
    fees: 4.9,
    openedAt: 1,
    closedAt: 2,
    strategy: null,
    notes: null,
    tags: [],
    createdAt: 1,
    updatedAt: 2,
  })
  await legacy.table('assets').add({
    id: 'legacy-asset',
    symbol: 'BTC',
    name: null,
    quantity: 1,
    averageCost: 1,
    currentPrice: null,
    notes: null,
    createdAt: 1,
    updatedAt: 2,
  })
  if (preferences) {
    await legacy.table('settings').add({
      key: 'preferences',
      value: preferences,
      updatedAt: 1,
    })
  }
  legacy.close()
}

async function seedV2Database(): Promise<void> {
  const legacy = new Dexie(DB_NAME)
  legacy.version(2).stores({
    trades: 'id, symbol, direction, status, openedAt, closedAt, updatedAt',
    assets: 'id, symbol, updatedAt',
    settings: 'key, updatedAt',
  })
  await legacy.open()
  await legacy.table('trades').add({
    id: 'v2-trade',
    symbol: 'BTCUSDT',
    market: 'crypto',
    direction: 'long',
    status: 'open',
    entryPrice: 61200,
    exitPrice: null,
    size: 0.08,
    leverage: 10,
    stopPrice: 60200,
    targetPrice: 64500,
    fees: 4.9,
    openedAt: 1,
    closedAt: null,
    strategy: null,
    notes: null,
    tags: [],
    createdAt: 1,
    updatedAt: 2,
  })
  await legacy.table('assets').bulkAdd([
    {
      id: 'v2-crypto',
      symbol: 'BTC',
      market: 'crypto',
      name: null,
      quantity: 1,
      averageCost: 1,
      currentPrice: null,
      notes: null,
      createdAt: 1,
      updatedAt: 2,
    },
    {
      id: 'v2-forex',
      symbol: 'EURUSD',
      market: 'forex',
      name: null,
      quantity: 1,
      averageCost: 1,
      currentPrice: null,
      notes: null,
      createdAt: 1,
      updatedAt: 2,
    },
  ])
  await legacy.table('settings').add({
    key: 'preferences',
    value: {
      currency: 'EUR',
      defaultMarket: 'crypto',
      accountSize: 5000,
      riskPercent: 2,
      leverage: 20,
      feePercent: 0.1,
      maintenanceMarginPercent: 1,
      defaultTimeRange: '90d',
      feesInRisk: false,
      language: 'fa',
    },
    updatedAt: 1,
  })
  legacy.close()
}

describe('v3 price and alert migration', () => {
  beforeEach(async () => {
    await Dexie.delete(DB_NAME)
  })

  afterEach(async () => {
    await Dexie.delete(DB_NAME)
  })

  it('backfills trade, asset and preference defaults from a v2 database', async () => {
    await seedV2Database()

    const trade = await db.trades.get('v2-trade')
    const crypto = await db.assets.get('v2-crypto')
    const forex = await db.assets.get('v2-forex')
    const row = await db.settings.get('preferences')
    const value = row?.value as Record<string, unknown>

    expect(trade?.autoClose).toBe(false)
    expect(trade?.binanceSymbol).toBeNull()
    expect(trade?.coingeckoId).toBeNull()
    expect(crypto?.autoPrice).toBe(true)
    expect(forex?.autoPrice).toBe(false)
    expect(value.priceProvider).toBe('auto')
    expect(value.autoCloseByDefault).toBe(false)
    expect(value.notificationsEnabled).toBe(false)
    expect(value.backgroundMonitoring).toBe(false)
    expect(value.windowsCloseBehavior).toBe('unset')
    expect(value.currency).toBe('EUR')
  })

  it('creates the v3 tables when upgrading a v2 database', async () => {
    await seedV2Database()
    await db.open()

    expect(db.tables.map((table) => table.name)).toEqual(
      expect.arrayContaining(['priceCache', 'marketSymbols', 'priceAlerts', 'alertEvents']),
    )
  })
})

describe('market backfill migration', () => {
  beforeEach(async () => {
    await Dexie.delete(DB_NAME)
  })

  afterEach(async () => {
    await Dexie.delete(DB_NAME)
  })

  it('adds an unspecified market to legacy trades and assets', async () => {
    await seedLegacyDatabase()

    const trade = await db.trades.get('legacy-trade')
    const asset = await db.assets.get('legacy-asset')

    expect(trade?.market).toBe('unspecified')
    expect(asset?.market).toBe('unspecified')
  })
})

describe('preferences backfill migration', () => {
  beforeEach(async () => {
    await Dexie.delete(DB_NAME)
  })

  afterEach(async () => {
    await Dexie.delete(DB_NAME)
  })

  it('preserves an explicit preferences row', async () => {
    await seedLegacyDatabase({
      currency: 'EUR',
      defaultMarket: 'crypto',
      accountSize: 5000,
      riskPercent: 2,
      leverage: 20,
      feePercent: 0.1,
      maintenanceMarginPercent: 1,
      defaultTimeRange: '90d',
      feesInRisk: false,
      language: 'fa',
    })

    const row = await db.settings.get('preferences')
    const value = row?.value as Record<string, unknown>

    expect(value.defaultMarket).toBe('crypto')
    expect(value.currency).toBe('EUR')
    expect(value.accountSize).toBe(5000)
    expect(value.language).toBe('fa')
  })

  it('backfills defaultMarket on a v1 preferences row', async () => {
    await seedLegacyDatabase({
      currency: 'EUR',
      accountSize: 5000,
      riskPercent: 2,
      leverage: 20,
      feePercent: 0.1,
      maintenanceMarginPercent: 1,
      defaultTimeRange: '90d',
      feesInRisk: false,
      language: null,
    })

    const row = await db.settings.get('preferences')
    const value = row?.value as Record<string, unknown>

    expect(value.defaultMarket).toBe('unspecified')
    expect(value.currency).toBe('EUR')
    expect(value.accountSize).toBe(5000)
  })

  it('replaces an invalid defaultMarket while keeping other values', async () => {
    await seedLegacyDatabase({
      currency: 'EUR',
      defaultMarket: 'not-a-market',
      accountSize: 5000,
    })

    const row = await db.settings.get('preferences')
    const value = row?.value as Record<string, unknown>

    expect(value.defaultMarket).toBe('unspecified')
    expect(value.currency).toBe('EUR')
    expect(value.accountSize).toBe(5000)
  })
})

describe('v4 data migration', () => {
  beforeEach(async () => {
    await Dexie.delete(DB_NAME)
  })

  afterEach(async () => {
    await Dexie.delete(DB_NAME)
  })

  async function seedV3(): Promise<void> {
    const legacy = new Dexie(DB_NAME)
    legacy.version(3).stores({
      trades: 'id, symbol, direction, status, openedAt, closedAt, updatedAt',
      assets: 'id, symbol, updatedAt',
      settings: 'key, updatedAt',
      priceCache: 'key, symbol, provider, fetchedAt',
      marketSymbols: 'id, provider, symbol, rank, updatedAt',
      priceAlerts: 'id, symbol, updatedAt, lastFiredAt',
      alertEvents: 'id, kind, tradeId, ruleId, symbol, at, status, readAt',
    })
    await legacy.open()
    await legacy.table('trades').bulkAdd([
      {
        id: 'sample-trade-1',
        symbol: 'BTCUSDT',
        market: 'crypto',
        direction: 'long',
        status: 'open',
        entryPrice: 100,
        exitPrice: null,
        size: 1,
        leverage: 5,
        stopPrice: 120,
        targetPrice: 90,
        fees: 0,
        openedAt: 1,
        closedAt: null,
        strategy: null,
        notes: null,
        tags: [],
        autoClose: true,
        binanceSymbol: 'BTCUSDT',
        coingeckoId: 'bitcoin',
        createdAt: 1,
        updatedAt: 2,
      },
      {
        id: 'valid-trade',
        symbol: 'BTCUSDT',
        market: 'crypto',
        direction: 'short',
        status: 'closed',
        entryPrice: 100,
        exitPrice: 90,
        size: 1,
        leverage: 5,
        stopPrice: 110,
        targetPrice: 90,
        fees: 0,
        openedAt: 1,
        closedAt: 2,
        strategy: null,
        notes: null,
        tags: [],
        autoClose: false,
        binanceSymbol: 'BTCUSDT',
        coingeckoId: 'bitcoin',
        createdAt: 1,
        updatedAt: 2,
      },
      {
        id: 'inconsistent-trade',
        symbol: 'ETHUSDT',
        market: 'crypto',
        direction: 'long',
        status: 'closed',
        entryPrice: 100,
        exitPrice: null,
        size: 1,
        leverage: 5,
        stopPrice: 90,
        targetPrice: 120,
        fees: 0,
        openedAt: 10,
        closedAt: 5,
        strategy: null,
        notes: null,
        tags: [],
        autoClose: true,
        binanceSymbol: 'ETHUSDT',
        coingeckoId: 'ethereum',
        createdAt: 1,
        updatedAt: 2,
      },
    ])
    await legacy.table('assets').bulkAdd([
      {
        id: 'sample-asset-1',
        symbol: 'BTC',
        market: 'crypto',
        name: null,
        quantity: 1,
        averageCost: 1,
        currentPrice: -5,
        notes: null,
        autoPrice: true,
        binanceSymbol: 'BTCUSDT',
        coingeckoId: 'bitcoin',
        createdAt: 1,
        updatedAt: 2,
      },
      {
        id: 'zero-quantity',
        symbol: 'ETH',
        market: 'crypto',
        name: null,
        quantity: 0,
        averageCost: 1,
        currentPrice: 10,
        notes: null,
        autoPrice: false,
        binanceSymbol: null,
        coingeckoId: null,
        createdAt: 1,
        updatedAt: 2,
      },
      {
        id: 'valid-asset',
        symbol: 'SOL',
        market: 'crypto',
        name: null,
        quantity: 2,
        averageCost: 1,
        currentPrice: 10,
        notes: null,
        autoPrice: true,
        binanceSymbol: 'SOLUSDT',
        coingeckoId: 'solana',
        createdAt: 1,
        updatedAt: 2,
      },
    ])
    await legacy.table('settings').bulkAdd([
      {
        key: 'preferences',
        value: {
          currency: 'EUR',
          accountSize: 0,
          riskPercent: 0,
          leverage: 20,
          feePercent: 0.1,
          maintenanceMarginPercent: 1,
          defaultTimeRange: '90d',
          defaultMarket: 'crypto',
          feesInRisk: false,
          language: 'fa',
          priceProvider: 'auto',
          autoCloseByDefault: false,
          notificationsEnabled: false,
          backgroundMonitoring: false,
          windowsCloseBehavior: 'unset',
        },
        updatedAt: 1,
      },
    ])
    await legacy.table('priceAlerts').bulkAdd([
      {
        id: 'bad-percent',
        kind: 'percent',
        symbol: 'BTC',
        binanceSymbol: 'BTCUSDT',
        coingeckoId: 'bitcoin',
        priceMode: null,
        level: null,
        rangeLow: null,
        rangeHigh: null,
        percent: 150,
        percentDirection: 'down',
        repeat: 'once',
        cooldownMinutes: 5,
        referencePrice: 100,
        lastPrice: null,
        armed: true,
        enabled: true,
        note: null,
        lastFiredAt: null,
        createdAt: 1,
        updatedAt: 1,
      },
      {
        id: 'bad-price',
        kind: 'price',
        symbol: 'BTC',
        binanceSymbol: 'BTCUSDT',
        coingeckoId: 'bitcoin',
        priceMode: 'above',
        level: null,
        rangeLow: null,
        rangeHigh: null,
        percent: 5,
        percentDirection: null,
        repeat: 'once',
        cooldownMinutes: 99999,
        referencePrice: null,
        lastPrice: null,
        armed: true,
        enabled: true,
        note: null,
        lastFiredAt: null,
        createdAt: 1,
        updatedAt: 1,
      },
      {
        id: 'valid-alert',
        kind: 'price',
        symbol: 'BTC',
        binanceSymbol: 'BTCUSDT',
        coingeckoId: 'bitcoin',
        priceMode: 'above',
        level: 70000,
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
        note: 'keep',
        lastFiredAt: null,
        createdAt: 1,
        updatedAt: 1,
      },
      {
        id: 'long-note-alert',
        kind: 'price',
        symbol: 'S'.repeat(80),
        binanceSymbol: 'B'.repeat(160),
        coingeckoId: 'C'.repeat(160),
        priceMode: 'above',
        level: 70000,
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
        note: 'N'.repeat(2500),
        lastFiredAt: 'bad',
        createdAt: 1,
        updatedAt: 1,
      },
    ])
    await legacy.table('trades').add({
      id: 'oversized-trade',
      symbol: 'T'.repeat(80),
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
      strategy: 'S'.repeat(2500),
      notes: 'N'.repeat(12000),
      tags: [...Array.from({ length: 120 }, (_, index) => `TAG${index}`.padEnd(70, 'x')), 'tag0'],
      autoClose: false,
      binanceSymbol: 'B'.repeat(160),
      coingeckoId: 'C'.repeat(160),
      createdAt: 1,
      updatedAt: 2,
    })
    await legacy.table('assets').add({
      id: 'oversized-asset',
      symbol: 'A'.repeat(80),
      market: 'crypto',
      name: 'N'.repeat(250),
      quantity: 1,
      averageCost: 1,
      currentPrice: 10,
      notes: 'X'.repeat(12000),
      autoPrice: false,
      binanceSymbol: 'B'.repeat(160),
      coingeckoId: 'C'.repeat(160),
      createdAt: 1,
      updatedAt: 2,
    })
    await legacy.table('alertEvents').add({
      id: 'long-event',
      kind: 'target',
      tradeId: 'T'.repeat(150),
      ruleId: 'R'.repeat(150),
      symbol: 'E'.repeat(80),
      price: 100,
      level: 100,
      targetPrice: 100,
      stopPrice: null,
      at: 1,
      provider: 'binance',
      status: 'unread',
      resolution: null,
      readAt: null,
      createdAt: 1,
      note: 'N'.repeat(2500),
    })
    legacy.close()
  }

  it('marks samples, preserves valid rows and sanitises invalid legacy rows', async () => {
    await seedV3()

    const sample = await db.trades.get('sample-trade-1')
    expect(sample?.isSample).toBe(true)
    expect(sample?.stopPrice).toBeNull()
    expect(sample?.targetPrice).toBeNull()
    expect(sample?.autoClose).toBe(false)

    const validTrade = await db.trades.get('valid-trade')
    expect(validTrade).toMatchObject({ isSample: false, status: 'closed', exitPrice: 90 })

    const inconsistent = await db.trades.get('inconsistent-trade')
    expect(inconsistent).toMatchObject({
      status: 'open',
      exitPrice: null,
      closedAt: null,
      autoClose: false,
      isSample: false,
    })

    const sampleAsset = await db.assets.get('sample-asset-1')
    expect(sampleAsset).toMatchObject({
      isSample: true,
      currentPrice: null,
      priceUpdatedAt: null,
    })
    expect(await db.assets.get('zero-quantity')).toBeUndefined()
    expect(await db.assets.get('valid-asset')).toMatchObject({
      isSample: false,
      priceUpdatedAt: null,
    })

    const prefs = (await db.settings.get('preferences'))?.value as Record<string, unknown>
    expect(prefs.accountSize).toBeNull()
    expect(prefs.riskPercent).toBeNull()
    expect(prefs.currency).toBe('EUR')

    const badPercent = await db.priceAlerts.get('bad-percent')
    expect(badPercent?.enabled).toBe(false)
    expect(badPercent?.percent).toBeLessThan(100)
    expect(await db.priceAlerts.get('bad-price')).toBeUndefined()
    expect(await db.priceAlerts.get('valid-alert')).toMatchObject({ note: 'keep', enabled: true })
    expect(db.tables.map((table) => table.name)).toContain('alertDedupe')

    const oversizedTrade = await db.trades.get('oversized-trade')
    expect(() => tradeSchema.parse(oversizedTrade)).not.toThrow()
    expect(oversizedTrade?.symbol).toHaveLength(64)
    expect(oversizedTrade?.notes).toHaveLength(10000)
    expect(oversizedTrade?.tags.length).toBeLessThanOrEqual(100)
    expect(oversizedTrade?.tags.every((tag) => tag.length <= 64)).toBe(true)
    expect(oversizedTrade?.tags[1]?.toLowerCase()).not.toBe(oversizedTrade?.tags[0]?.toLowerCase())

    const oversizedAsset = await db.assets.get('oversized-asset')
    expect(() => assetSchema.parse(oversizedAsset)).not.toThrow()
    expect(oversizedAsset?.symbol).toHaveLength(64)
    expect(oversizedAsset?.name).toHaveLength(200)

    const longNoteAlert = await db.priceAlerts.get('long-note-alert')
    expect(() => priceAlertSchema.parse(longNoteAlert)).not.toThrow()
    expect(longNoteAlert?.symbol).toHaveLength(64)
    expect(longNoteAlert?.note).toHaveLength(2000)
    expect(longNoteAlert?.lastFiredAt).toBeNull()

    const longEvent = await db.alertEvents.get('long-event')
    expect(() => alertEventSchema.parse(longEvent)).not.toThrow()
    expect(longEvent?.symbol).toHaveLength(64)
    expect(longEvent?.note).toHaveLength(2000)
  })
})

describe('v5 alert percent migration', () => {
  beforeEach(async () => {
    await Dexie.delete(DB_NAME)
  })

  afterEach(async () => {
    await Dexie.delete(DB_NAME)
  })

  function alertRow(id: string, overrides: Record<string, unknown> = {}) {
    return {
      id,
      kind: 'percent',
      symbol: 'BTC',
      binanceSymbol: 'BTCUSDT',
      coingeckoId: 'bitcoin',
      priceMode: null,
      level: null,
      rangeLow: null,
      rangeHigh: null,
      percent: 50,
      percentDirection: 'up',
      repeat: 'once',
      cooldownMinutes: 60,
      referencePrice: 100,
      lastPrice: null,
      armed: true,
      enabled: true,
      note: null,
      lastFiredAt: null,
      createdAt: 1,
      updatedAt: 2,
      ...overrides,
    }
  }

  async function seedV4Alerts(alerts: Record<string, unknown>[]): Promise<void> {
    const legacy = new Dexie(DB_NAME)
    legacy.version(4).stores({
      trades: 'id, symbol, direction, status, openedAt, closedAt, updatedAt',
      assets: 'id, symbol, updatedAt',
      settings: 'key, updatedAt',
      priceCache: 'key, symbol, provider, fetchedAt',
      marketSymbols: 'id, provider, symbol, rank, updatedAt',
      priceAlerts: 'id, symbol, updatedAt, lastFiredAt',
      alertEvents: 'id, kind, tradeId, ruleId, symbol, at, status, readAt',
      alertDedupe: 'key, updatedAt',
    })
    await legacy.open()
    await legacy.table('priceAlerts').bulkAdd(alerts)
    legacy.close()
  }

  it('clamps legacy up percent rules above 1000, clamps legacy down rules below 100, disables them and leaves valid rules untouched', async () => {
    await seedV4Alerts([
      alertRow('legacy-up', { percent: 5000, note: 'legacy' }),
      alertRow('legacy-down', { percent: 5000, percentDirection: 'down', note: 'legacy-down' }),
      alertRow('valid-up', { percent: 50, note: 'keep' }),
    ])

    const legacy = await db.priceAlerts.get('legacy-up')
    const legacyDown = await db.priceAlerts.get('legacy-down')
    const valid = await db.priceAlerts.get('valid-up')

    expect(legacy).toMatchObject({
      percent: 1000,
      percentDirection: 'up',
      enabled: false,
      note: 'legacy',
      updatedAt: 2,
    })
    expect(() => priceAlertSchema.parse(legacy)).not.toThrow()
    expect(legacyDown).toMatchObject({
      percent: 99.99,
      percentDirection: 'down',
      enabled: false,
      note: 'legacy-down',
      updatedAt: 2,
    })
    expect(() => priceAlertSchema.parse(legacyDown)).not.toThrow()
    expect(valid).toMatchObject({
      percent: 50,
      percentDirection: 'up',
      enabled: true,
      note: 'keep',
      updatedAt: 2,
    })
    expect(() => priceAlertSchema.parse(valid)).not.toThrow()
  })

  it('deletes legacy percent rules with invalid percent values and keeps valid rules', async () => {
    await seedV4Alerts([
      alertRow('zero-percent', { percent: 0 }),
      alertRow('infinite-percent', { percent: Number.POSITIVE_INFINITY }),
      alertRow('valid-up', { percent: 50 }),
    ])

    expect(await db.priceAlerts.get('zero-percent')).toBeUndefined()
    expect(await db.priceAlerts.get('infinite-percent')).toBeUndefined()
    expect(await db.priceAlerts.get('valid-up')).toMatchObject({ percent: 50, enabled: true })
  })
})
