import { describe, expect, it } from 'vitest'
import { buildAllocation } from '@/calculations/portfolioMetrics'
import type { Asset } from '@/data/models/asset'
import { toAssetRows, type PortfolioInput } from './assetFilters'
import {
  allocationBarLabel,
  allocationLookup,
  pnlTone,
  pnlToneClass,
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
    const rows = toAssetRows([
      asset('a', 'AAA', 1, 100, 105),
      asset('b', 'BBB', 1, 100, 1),
      asset('c', 'CCC', 1, 100, 150),
    ])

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

  it('builds an allocation label with sorted shares', () => {
    const assets = [asset('eth', 'ETH', 1, 100, 100), asset('btc', 'BTC', 3, 100, 100)]
    const inputs = assets.map(inputOf)
    const sorted = sortAllocationByValue(inputs, buildAllocation(inputs))

    expect(allocationBarLabel('Allocation', sorted)).toBe('Allocation: BTC 75%, ETH 25%')
    expect(allocationBarLabel('Allocation', [])).toBe('Allocation')
  })
})
