import { describe, expect, it } from 'vitest'
import type { Asset } from '@/data/models/asset'
import type { ProviderPrice } from '@/market/types'
import { toAssetRows, type AssetRow } from './assetFilters'
import {
  ASSET_SORT_FIELDS,
  DEFAULT_ASSET_SORT,
  assetSortDirection,
  sortAssetRows,
  type AssetSort,
} from './portfolioDisplay'

function asset(overrides: Partial<Asset> & Pick<Asset, 'id' | 'symbol'>): Asset {
  return {
    market: 'crypto',
    name: null,
    quantity: 1,
    averageCost: 100,
    currentPrice: null,
    notes: null,
    autoPrice: false,
    binanceSymbol: null,
    coingeckoId: null,
    createdAt: 0,
    updatedAt: 0,
    ...overrides,
  }
}

function rowsOf(assets: readonly Asset[], prices = new Map<string, ProviderPrice>()): AssetRow[] {
  return toAssetRows(assets, prices, 1_000)
}

function quote(key: string, price: number): ProviderPrice {
  return {
    key,
    symbol: key.split(':')[1] ?? key,
    provider: 'binance',
    price,
    fetchedAt: 1,
    sourceTimestamp: null,
  }
}

function ids(rows: readonly AssetRow[], sort: AssetSort): string[] {
  return sortAssetRows(rows, sort).map((row) => row.asset.id)
}

describe('assetSort', () => {
  it('defines defaults for every field', () => {
    expect(ASSET_SORT_FIELDS).toEqual([
      'value',
      'pnl',
      'pnlPercent',
      'quantity',
      'averageCost',
      'currentPrice',
      'symbol',
    ])
    expect(DEFAULT_ASSET_SORT).toEqual({ field: 'value', direction: 'desc' })
    expect(assetSortDirection('value')).toBe('desc')
    expect(assetSortDirection('pnl')).toBe('desc')
    expect(assetSortDirection('symbol')).toBe('asc')
  })

  it('sorts by value with invalid rows last in both directions', () => {
    const rows = rowsOf([
      asset({ id: 'big', symbol: 'BIG', quantity: 3, averageCost: 100 }),
      asset({ id: 'small', symbol: 'SMALL', quantity: 1, averageCost: 50 }),
      asset({ id: 'broken', symbol: 'BROKEN', quantity: -1, averageCost: 100 }),
    ])

    expect(ids(rows, DEFAULT_ASSET_SORT)).toEqual(['big', 'small', 'broken'])
    expect(ids(rows, { field: 'value', direction: 'asc' })).toEqual(['small', 'big', 'broken'])
  })

  it('sorts PnL and PnL % with missing values last', () => {
    const rows = rowsOf(
      [
        asset({
          id: 'win',
          symbol: 'WIN',
          averageCost: 100,
          autoPrice: true,
          binanceSymbol: 'WINUSDT',
        }),
        asset({
          id: 'loss',
          symbol: 'LOSS',
          averageCost: 100,
          autoPrice: true,
          binanceSymbol: 'LOSSUSDT',
        }),
        asset({
          id: 'flat',
          symbol: 'FLAT',
          averageCost: 100,
          autoPrice: true,
          binanceSymbol: 'FLATUSDT',
        }),
        asset({
          id: 'zero',
          symbol: 'ZERO',
          averageCost: 0,
          autoPrice: true,
          binanceSymbol: 'ZEROUSDT',
        }),
        asset({ id: 'manual', symbol: 'MANUAL', averageCost: 500 }),
        asset({ id: 'broken', symbol: 'BROKEN', quantity: -1, averageCost: 100 }),
      ],
      new Map([
        ['binance:WINUSDT', quote('binance:WINUSDT', 150)],
        ['binance:LOSSUSDT', quote('binance:LOSSUSDT', 80)],
        ['binance:FLATUSDT', quote('binance:FLATUSDT', 100)],
        ['binance:ZEROUSDT', quote('binance:ZEROUSDT', 10)],
      ]),
    )

    expect(ids(rows, { field: 'pnl', direction: 'desc' })).toEqual([
      'win',
      'zero',
      'flat',
      'manual',
      'loss',
      'broken',
    ])
    expect(ids(rows, { field: 'pnl', direction: 'asc' })).toEqual([
      'loss',
      'flat',
      'manual',
      'zero',
      'win',
      'broken',
    ])
    expect(ids(rows, { field: 'pnlPercent', direction: 'desc' })).toEqual([
      'win',
      'flat',
      'manual',
      'loss',
      'broken',
      'zero',
    ])
    expect(ids(rows, { field: 'pnlPercent', direction: 'asc' })).toEqual([
      'loss',
      'flat',
      'manual',
      'win',
      'broken',
      'zero',
    ])
  })

  it('sorts current price with unpriced assets last', () => {
    const rows = rowsOf(
      [
        asset({
          id: 'high',
          symbol: 'HIGH',
          autoPrice: true,
          binanceSymbol: 'HIGHUSDT',
        }),
        asset({
          id: 'low',
          symbol: 'LOW',
          autoPrice: true,
          binanceSymbol: 'LOWUSDT',
        }),
        asset({ id: 'manual', symbol: 'MANUAL', currentPrice: 70 }),
      ],
      new Map([
        ['binance:HIGHUSDT', quote('binance:HIGHUSDT', 150)],
        ['binance:LOWUSDT', quote('binance:LOWUSDT', 80)],
      ]),
    )

    expect(ids(rows, { field: 'currentPrice', direction: 'desc' })).toEqual([
      'high',
      'low',
      'manual',
    ])
    expect(ids(rows, { field: 'currentPrice', direction: 'asc' })).toEqual([
      'low',
      'high',
      'manual',
    ])
  })

  it('sorts quantity, average cost and symbol with id tie-breaks', () => {
    const rows = rowsOf([
      asset({ id: 'b', symbol: 'BBB', quantity: 1, averageCost: 300 }),
      asset({ id: 'a', symbol: 'AAA', quantity: 2, averageCost: 100 }),
      asset({ id: 'c', symbol: 'AAA', quantity: 1, averageCost: 200 }),
    ])

    expect(ids(rows, { field: 'quantity', direction: 'desc' })).toEqual(['a', 'c', 'b'])
    expect(ids(rows, { field: 'quantity', direction: 'asc' })).toEqual(['c', 'b', 'a'])
    expect(ids(rows, { field: 'averageCost', direction: 'desc' })).toEqual(['b', 'c', 'a'])
    expect(ids(rows, { field: 'averageCost', direction: 'asc' })).toEqual(['a', 'c', 'b'])
    expect(ids(rows, { field: 'symbol', direction: 'asc' })).toEqual(['a', 'c', 'b'])
    expect(ids(rows, { field: 'symbol', direction: 'desc' })).toEqual(['b', 'a', 'c'])
  })
})
