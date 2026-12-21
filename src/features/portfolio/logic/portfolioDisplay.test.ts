import { describe, expect, it } from 'vitest'
import { buildAllocation } from '@/calculations/portfolioMetrics'
import type { Asset } from '@/data/models/asset'
import { toAssetRows, toPortfolioInputs, type PortfolioInput } from './assetFilters'
import {
  allocationBarLabel,
  allocationLookup,
  pnlTone,
  buildEffectivePriceMap,
  pnlToneClass,
  priceMovePercent,
  sortAllocationByValue,
  sortPnlByImpact,
  sortRowsByValue,
} from './portfolioDisplay'

function asset(
  id: string,
  symbol: string,
  quantity: number,
  averageCost: number,
  currentPrice: number | null,
): Asset {
  return {
    id,
    symbol,
    market: 'crypto',
    name: null,
    quantity,
    averageCost,
    currentPrice,
    notes: null,
    autoPrice: false,
    binanceSymbol: null,
    coingeckoId: null,
    createdAt: 0,
    updatedAt: 0,
  }
}

function inputOf(item: Asset): PortfolioInput {
  return {
    id: item.id,
    symbol: item.symbol,
    quantity: item.quantity,
    averageCost: item.averageCost,
    currentPrice: item.currentPrice,
  }
}

describe('portfolioDisplay', () => {
  it('sorts allocation by value then symbol and assigns colors by sorted index', () => {
    const assets = [
      asset('eth', 'ETH', 1, 100, 100),
      asset('btc', 'BTC', 3, 100, 100),
      asset('sol', 'SOL', 1, 100, 300),
    ]
    const inputs = assets.map(inputOf)
    const allocation = buildAllocation(inputs)

    const sorted = sortAllocationByValue(inputs, allocation)

    expect(sorted.map((entry) => entry.symbol)).toEqual(['BTC', 'SOL', 'ETH'])
    expect(sorted.map((entry) => entry.colorIndex)).toEqual([0, 1, 2])
    expect(sorted[0]?.sharePercent).toBeCloseTo(42.857, 3)
    expect(sorted[2]?.sharePercent).toBeCloseTo(14.286, 3)
    expect(allocation.map((slice) => slice.index)).toEqual([0, 1, 2])
  })

  it('builds an allocation lookup keyed by asset id', () => {
    const assets = [asset('eth', 'ETH', 1, 100, 100), asset('btc', 'BTC', 3, 100, 100)]
    const inputs = assets.map(inputOf)
    const sorted = sortAllocationByValue(inputs, buildAllocation(inputs))

    const lookup = allocationLookup(sorted)

    expect(lookup.get('btc')).toEqual({ sharePercent: 75, colorIndex: 0 })
    expect(lookup.get('eth')).toEqual({ sharePercent: 25, colorIndex: 1 })
    expect(lookup.get('missing')).toBeUndefined()
  })

  it('sorts display rows by value, puts invalid rows last and does not mutate', () => {
    const rows = toAssetRows([
      asset('small', 'SMALL', 1, 50, 50),
      asset('broken', 'BROKEN', -1, 100, 100),
      asset('big', 'BIG', 2, 100, 150),
    ])

    const sorted = sortRowsByValue(rows)

    expect(sorted.map((row) => row.asset.symbol)).toEqual(['BIG', 'SMALL', 'BROKEN'])
    expect(rows.map((row) => row.asset.symbol)).toEqual(['SMALL', 'BROKEN', 'BIG'])
  })

  it('sorts the accessible PnL table by absolute impact', () => {
    const fetchedAt = Date.now()
    const rows = toAssetRows(
      [
        { ...asset('a', 'AAA', 1, 100, 105), autoPrice: true, binanceSymbol: 'AAAUSDT' },
        { ...asset('b', 'BBB', 1, 100, 1), autoPrice: true, binanceSymbol: 'BBBUSDT' },
        { ...asset('c', 'CCC', 1, 100, 150), autoPrice: true, binanceSymbol: 'CCCUSDT' },
      ],
      new Map([
        [
          'binance:AAAUSDT',
          {
            key: 'binance:AAAUSDT',
            symbol: 'AAA',
            provider: 'binance' as const,
            price: 105,
            fetchedAt,
            sourceTimestamp: null,
          },
        ],
        [
          'binance:BBBUSDT',
          {
            key: 'binance:BBBUSDT',
            symbol: 'BBB',
            provider: 'binance' as const,
            price: 1,
            fetchedAt,
            sourceTimestamp: null,
          },
        ],
        [
          'binance:CCCUSDT',
          {
            key: 'binance:CCCUSDT',
            symbol: 'CCC',
            provider: 'binance' as const,
            price: 150,
            fetchedAt,
            sourceTimestamp: null,
          },
        ],
      ]),
      fetchedAt,
    )

    const sorted = sortPnlByImpact(rows)

    expect(sorted.map((entry) => entry.symbol)).toEqual(['BBB', 'CCC', 'AAA'])
    expect(sorted.map((entry) => entry.pnl)).toEqual([-99, 50, 5])
  })

  it('keeps flat and empty PnL neutral', () => {
    expect(pnlTone(0)).toBe('default')
    expect(pnlTone(null)).toBe('default')
    expect(pnlTone(1)).toBe('profit')
    expect(pnlTone(-1)).toBe('loss')
    expect(pnlToneClass(0)).toBe('text-on-surface')
    expect(pnlToneClass(1)).toBe('text-profit')
    expect(pnlToneClass(-1)).toBe('text-loss')
  })

  it('computes price movement from average cost', () => {
    expect(priceMovePercent(null, 100)).toBeNull()
    expect(priceMovePercent(120, 0)).toBeNull()
    expect(priceMovePercent(120, 100)).toBeCloseTo(20, 10)
    expect(priceMovePercent(75, 100)).toBeCloseTo(-25, 10)
    expect(priceMovePercent(100, 100)).toBe(0)
  })

  it('builds an allocation label with sorted shares', () => {
    const assets = [asset('eth', 'ETH', 1, 100, 100), asset('btc', 'BTC', 3, 100, 100)]
    const inputs = assets.map(inputOf)
    const sorted = sortAllocationByValue(inputs, buildAllocation(inputs))

    expect(allocationBarLabel('Allocation', sorted)).toBe('Allocation: BTC 75%, ETH 25%')
    expect(allocationBarLabel('Allocation', [])).toBe('Allocation')
  })
})

describe('effective price map', () => {
  const NOW = 1_700_000_000_000
  it('prefers a fresh quote over persisted price and uses it consistently in rows and totals', () => {
    const item = { ...asset('a', 'BTC', 2, 100, null), autoPrice: true, binanceSymbol: 'BTCUSDT' }
    const prices = new Map([
      [
        'binance:BTCUSDT',
        {
          key: 'binance:BTCUSDT',
          symbol: 'BTC',
          provider: 'binance' as const,
          price: 120,
          fetchedAt: NOW,
          sourceTimestamp: null,
        },
      ],
    ])
    const rows = toAssetRows([item], prices, NOW)
    expect(rows[0]?.effectivePrice).toMatchObject({
      price: 120,
      source: 'live',
      stale: false,
      updatedAt: NOW,
    })
    expect(rows[0]?.metrics).toMatchObject({ price: 120, value: 240, pnl: 40 })
    expect(toPortfolioInputs(rows)[0]?.currentPrice).toBe(120)
  })

  it('uses persisted price metadata for staleness on regular and sample holdings', () => {
    const stale = {
      ...asset('a', 'BTC', 1, 100, 110),
      autoPrice: true,
      binanceSymbol: 'BTCUSDT',
      priceUpdatedAt: NOW - 20 * 60_000,
    }
    const fresh = { ...stale, id: 'b', priceUpdatedAt: NOW - 60_000 }
    const sample = { ...stale, id: 'c', isSample: true, priceUpdatedAt: NOW }
    const oldSample = { ...sample, id: 'd', priceUpdatedAt: NOW - 20 * 60_000 }
    const map = buildEffectivePriceMap([stale, fresh, sample, oldSample], new Map(), NOW)
    expect(map.get('a')).toMatchObject({
      price: 110,
      source: 'persisted',
      stale: true,
      updatedAt: NOW - 20 * 60_000,
    })
    expect(map.get('b')?.stale).toBe(false)
    expect(map.get('c')?.stale).toBe(false)
    expect(map.get('d')?.stale).toBe(true)
  })

  it('prefers a fresh quote for live-priced sample holdings', () => {
    const item = {
      ...asset('sample', 'BTC', 2, 100, null),
      autoPrice: true,
      binanceSymbol: 'BTCUSDT',
      isSample: true,
    }
    const prices = new Map([
      [
        'binance:BTCUSDT',
        {
          key: 'binance:BTCUSDT',
          symbol: 'BTC',
          provider: 'binance' as const,
          price: 120,
          fetchedAt: NOW,
          sourceTimestamp: null,
        },
      ],
    ])
    const rows = toAssetRows([item], prices, NOW)
    expect(rows[0]?.effectivePrice).toMatchObject({
      price: 120,
      source: 'live',
      stale: false,
      autoPriced: true,
    })
  })

  it('ignores legacy manual prices when live pricing is off', () => {
    const staticHolding = asset('usdt', 'USDT', 500, 1, 2)
    const rows = toAssetRows([staticHolding], new Map(), NOW)
    expect(rows[0]?.effectivePrice).toEqual({
      price: null,
      updatedAt: null,
      source: null,
      stale: false,
      autoPriced: false,
    })
    expect(rows[0]?.metrics).toMatchObject({ price: 1, value: 500, pnl: 0 })
  })
})
