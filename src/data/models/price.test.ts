import { describe, expect, it } from 'vitest'
import { assetDraftSchema } from './asset'
import {
  alertEventSchema,
  alertResolutionSchema,
  priceAlertSchema,
  priceCacheEntrySchema,
  priceProviderChoiceSchema,
} from './price'
import { tradeDraftSchema } from './trade'

const validPriceAlert = {
  id: 'alert-1',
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
  lastPrice: 68000,
  armed: true,
  enabled: true,
  note: null,
  lastFiredAt: null,
  createdAt: 1,
  updatedAt: 1,
} as const

const validAlertEvent = {
  id: 'event-1',
  kind: 'gap',
  tradeId: 'trade-1',
  ruleId: null,
  symbol: 'BTCUSDT',
  price: 65000,
  level: null,
  targetPrice: 70000,
  stopPrice: 60000,
  at: 2,
  provider: 'binance',
  status: 'unread',
  resolution: null,
  readAt: null,
  createdAt: 2,
} as const

describe('priceCacheEntrySchema', () => {
  it('accepts a valid cached price', () => {
    expect(
      priceCacheEntrySchema.safeParse({
        key: 'binance:BTCUSDT',
        symbol: 'BTCUSDT',
        provider: 'binance',
        price: 68000,
        fetchedAt: 1,
        sourceTimestamp: null,
      }).success,
    ).toBe(true)
  })

  it('rejects non-positive prices', () => {
    for (const price of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(
        priceCacheEntrySchema.safeParse({
          key: 'binance:BTCUSDT',
          symbol: 'BTCUSDT',
          provider: 'binance',
          price,
          fetchedAt: 1,
          sourceTimestamp: null,
        }).success,
      ).toBe(false)
    }
  })

  it('rejects timestamps outside the valid Date range', () => {
    expect(
      priceCacheEntrySchema.safeParse({
        key: 'binance:BTCUSDT',
        symbol: 'BTCUSDT',
        provider: 'binance',
        price: 1,
        fetchedAt: 1e20,
        sourceTimestamp: null,
      }).success,
    ).toBe(false)
    expect(
      priceCacheEntrySchema.safeParse({
        key: 'binance:BTCUSDT',
        symbol: 'BTCUSDT',
        provider: 'binance',
        price: 1,
        fetchedAt: 1,
        sourceTimestamp: 1e20,
      }).success,
    ).toBe(false)
  })
})

describe('priceProviderChoiceSchema', () => {
  it('accepts auto and both providers only', () => {
    for (const value of ['auto', 'binance', 'coingecko']) {
      expect(priceProviderChoiceSchema.safeParse(value).success).toBe(true)
    }
    expect(priceProviderChoiceSchema.safeParse('kraken').success).toBe(false)
  })
})

describe('priceAlertSchema', () => {
  it('accepts a price rule', () => {
    expect(priceAlertSchema.safeParse(validPriceAlert).success).toBe(true)
  })

  it('accepts a percent rule', () => {
    expect(
      priceAlertSchema.safeParse({
        ...validPriceAlert,
        kind: 'percent',
        priceMode: null,
        level: null,
        percent: 5,
        percentDirection: 'both',
        referencePrice: 68000,
      }).success,
    ).toBe(true)
  })

  it('rejects a cooldown outside 15 minutes to 24 hours', () => {
    for (const cooldownMinutes of [14, 1441]) {
      expect(priceAlertSchema.safeParse({ ...validPriceAlert, cooldownMinutes }).success).toBe(
        false,
      )
    }
  })

  it('rejects a non-positive percent', () => {
    expect(
      priceAlertSchema.safeParse({
        ...validPriceAlert,
        kind: 'percent',
        priceMode: null,
        level: null,
        percent: 0,
        percentDirection: 'up',
        referencePrice: 68000,
      }).success,
    ).toBe(false)
  })
})

describe('alertEventSchema', () => {
  it('accepts a gap event with both trade levels', () => {
    expect(alertEventSchema.safeParse(validAlertEvent).success).toBe(true)
  })

  it('rejects a non-positive event price', () => {
    expect(alertEventSchema.safeParse({ ...validAlertEvent, price: 0 }).success).toBe(false)
  })

  it('rejects timestamps outside the valid Date range', () => {
    expect(alertEventSchema.safeParse({ ...validAlertEvent, at: 1e20 }).success).toBe(false)
    expect(alertEventSchema.safeParse({ ...validAlertEvent, createdAt: -1e20 }).success).toBe(false)
    expect(priceAlertSchema.safeParse({ ...validPriceAlert, updatedAt: 1e20 }).success).toBe(false)
  })

  it('accepts the refresh resolution alongside the existing resolutions', () => {
    for (const resolution of ['target', 'stop', 'edit', 'dismiss', 'refresh']) {
      expect(alertResolutionSchema.safeParse(resolution).success).toBe(true)
    }
  })
})

describe('trade and asset defaults', () => {
  it('defaults auto-close and provider mappings on a trade draft', () => {
    const parsed = tradeDraftSchema.parse({
      symbol: 'BTCUSDT',
      direction: 'long',
      status: 'open',
      entryPrice: 68000,
      exitPrice: null,
      size: 0.1,
      leverage: 10,
      stopPrice: 66000,
      targetPrice: 72000,
      fees: 1,
      openedAt: 1,
      closedAt: null,
      strategy: null,
      notes: null,
      tags: [],
    })

    expect(parsed.autoClose).toBe(false)
    expect(parsed.binanceSymbol).toBeNull()
    expect(parsed.coingeckoId).toBeNull()
  })

  it('defaults auto-price and provider mappings on an asset draft', () => {
    const parsed = assetDraftSchema.parse({
      symbol: 'BTC',
      market: 'crypto',
      name: null,
      quantity: 1,
      averageCost: 1,
      currentPrice: null,
      notes: null,
    })

    expect(parsed.autoPrice).toBe(false)
    expect(parsed.binanceSymbol).toBeNull()
    expect(parsed.coingeckoId).toBeNull()
  })
})

describe('priceAlertSchema contract refinements', () => {
  it('rejects empty ids and oversized labels', () => {
    expect(priceAlertSchema.safeParse({ ...validPriceAlert, id: '' }).success).toBe(false)
    expect(priceAlertSchema.safeParse({ ...validPriceAlert, symbol: '' }).success).toBe(false)
    expect(priceAlertSchema.safeParse({ ...validPriceAlert, note: 'x'.repeat(2001) }).success).toBe(
      false,
    )
  })

  it('accepts a valid range rule', () => {
    expect(
      priceAlertSchema.safeParse({
        ...validPriceAlert,
        priceMode: 'range',
        level: null,
        rangeLow: 60000,
        rangeHigh: 70000,
      }).success,
    ).toBe(true)
  })

  it.each([
    ['range without bounds', { priceMode: 'range', level: null }],
    [
      'range with inverted bounds',
      { priceMode: 'range', level: null, rangeLow: 70000, rangeHigh: 60000 },
    ],
    [
      'range with equal bounds',
      { priceMode: 'range', level: null, rangeLow: 70000, rangeHigh: 70000 },
    ],
    ['range with a level', { priceMode: 'range', level: 65000, rangeLow: 60000, rangeHigh: 70000 }],
    ['above without a level', { priceMode: 'above', level: null }],
    [
      'above with range bounds',
      { priceMode: 'above', level: 70000, rangeLow: 60000, rangeHigh: 70000 },
    ],
    ['above with percent fields', { priceMode: 'above', level: 70000, percent: 5 }],
    ['above without a mode', { priceMode: null }],
  ])('rejects a price rule %s', (_name, overrides) => {
    expect(priceAlertSchema.safeParse({ ...validPriceAlert, ...overrides }).success).toBe(false)
  })

  it.each([
    ['with a price mode', { priceMode: 'above' }],
    ['with a level', { level: 100 }],
    ['with range bounds', { rangeLow: 100, rangeHigh: 200 }],
    ['without a percent direction', { percentDirection: null }],
    ['with down 100 percent', { percent: 100, percentDirection: 'down' as const }],
    ['with both 100 percent', { percent: 100, percentDirection: 'both' as const }],
    ['with down 150 percent', { percent: 150, percentDirection: 'down' as const }],
    ['with up 1001 percent', { percent: 1001, percentDirection: 'up' as const }],
  ])('rejects a percent rule %s', (_name, overrides) => {
    expect(
      priceAlertSchema.safeParse({
        ...validPriceAlert,
        kind: 'percent',
        priceMode: null,
        level: null,
        percent: 5,
        percentDirection: 'both',
        referencePrice: 68000,
        ...overrides,
      }).success,
    ).toBe(false)
  })

  it('accepts percent up above 100 and down/both below 100', () => {
    for (const [percent, percentDirection] of [
      [100, 'up'],
      [150, 'up'],
      [1000, 'up'],
      [99.9, 'down'],
      [99.9, 'both'],
    ] as const) {
      expect(
        priceAlertSchema.safeParse({
          ...validPriceAlert,
          kind: 'percent',
          priceMode: null,
          level: null,
          percent,
          percentDirection,
          referencePrice: 68000,
        }).success,
      ).toBe(true)
    }
  })
})

describe('alertEventSchema snapshot metadata', () => {
  it('accepts optional note, direction, dedupe and rule revision fields', () => {
    const parsed = alertEventSchema.safeParse({
      ...validAlertEvent,
      id: 'event-meta',
      note: 'Watching breakout',
      direction: 'long',
      dedupeKey: 'trade:1:target:long:120',
      configKey: 'long|120|90',
      ruleUpdatedAt: 123,
    })
    expect(parsed.success).toBe(true)
  })

  it('rejects empty ids and oversized strings', () => {
    expect(alertEventSchema.safeParse({ ...validAlertEvent, id: '' }).success).toBe(false)
    expect(alertEventSchema.safeParse({ ...validAlertEvent, note: 'x'.repeat(2001) }).success).toBe(
      false,
    )
    expect(
      alertEventSchema.safeParse({ ...validAlertEvent, dedupeKey: 'x'.repeat(513) }).success,
    ).toBe(false)
  })
})
