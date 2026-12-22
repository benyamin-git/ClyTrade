import type { AllocationSlice } from '@/calculations/portfolioMetrics'
import type { Asset } from '@/data/models/asset'
import { formatPercent } from '@/lib/format'
import { compareNullable, compareNumber, compareText, type SortDirection } from '@/lib/sort'
import { STALE_MS, priceKeyFor, type ProviderPrice } from '@/market/types'
import type { AssetRow, PortfolioInput } from './assetFilters'

export interface SortedAllocationEntry {
  id: string
  symbol: string
  value: number
  sharePercent: number
  colorIndex: number
}

export interface AllocationLookupEntry {
  sharePercent: number
  colorIndex: number
}

export interface PnlByAssetEntry {
  id: string
  symbol: string
  pnl: number
}

export type PortfolioTone = 'default' | 'profit' | 'loss'

export type AssetSortField =
  'value' | 'pnl' | 'pnlPercent' | 'quantity' | 'averageCost' | 'currentPrice' | 'symbol'

export interface AssetSort {
  field: AssetSortField
  direction: SortDirection
}

export const ASSET_SORT_FIELDS: readonly AssetSortField[] = [
  'value',
  'pnl',
  'pnlPercent',
  'quantity',
  'averageCost',
  'currentPrice',
  'symbol',
]

export function assetSortDirection(field: AssetSortField): SortDirection {
  return field === 'symbol' ? 'asc' : 'desc'
}

export const DEFAULT_ASSET_SORT: AssetSort = {
  field: 'value',
  direction: assetSortDirection('value'),
}

export function sortAssetRows(rows: readonly AssetRow[], sort: AssetSort): AssetRow[] {
  const keyed = rows.map((row) => {
    const hasPrice = row.effectivePrice.price !== null
    return {
      row,
      value: row.metrics?.value ?? null,
      pnl: hasPrice ? (row.metrics?.pnl ?? null) : null,
      pnlPercent: hasPrice ? (row.metrics?.pnlPercent ?? null) : null,
      quantity: row.asset.quantity,
      averageCost: row.asset.averageCost,
      currentPrice: row.effectivePrice.price,
      symbol: row.asset.symbol,
    }
  })

  keyed.sort((a, b) => {
    let primary = 0
    switch (sort.field) {
      case 'value':
        primary = compareNullable(a.value, b.value, sort.direction, compareNumber)
        break
      case 'pnl':
        primary = compareNullable(a.pnl, b.pnl, sort.direction, compareNumber)
        break
      case 'pnlPercent':
        primary = compareNullable(a.pnlPercent, b.pnlPercent, sort.direction, compareNumber)
        break
      case 'quantity':
        primary = compareNullable(a.quantity, b.quantity, sort.direction, compareNumber)
        break
      case 'averageCost':
        primary = compareNullable(a.averageCost, b.averageCost, sort.direction, compareNumber)
        break
      case 'currentPrice':
        primary = compareNullable(a.currentPrice, b.currentPrice, sort.direction, compareNumber)
        break
      case 'symbol':
        primary = compareNullable(a.symbol, b.symbol, sort.direction, compareText)
        break
    }
    return primary || compareText(a.symbol, b.symbol) || compareText(a.row.asset.id, b.row.asset.id)
  })

  return keyed.map((entry) => entry.row)
}

export function sortAllocationByValue(
  inputs: readonly PortfolioInput[],
  allocation: readonly AllocationSlice[],
): SortedAllocationEntry[] {
  const entries = allocation.flatMap((slice) => {
    const input = inputs[slice.index]
    if (!input) return []
    return [
      {
        id: input.id,
        symbol: input.symbol,
        value: slice.value,
        sharePercent: slice.sharePercent,
      },
    ]
  })
  entries.sort(
    (a, b) => b.value - a.value || compareText(a.symbol, b.symbol) || compareText(a.id, b.id),
  )
  return entries.map((entry, colorIndex) => ({ ...entry, colorIndex }))
}

export function sortRowsByValue(rows: readonly AssetRow[]): AssetRow[] {
  return sortAssetRows(rows, DEFAULT_ASSET_SORT)
}

export function allocationLookup(
  entries: readonly SortedAllocationEntry[],
): Map<string, AllocationLookupEntry> {
  return new Map(
    entries.map((entry) => [
      entry.id,
      { sharePercent: entry.sharePercent, colorIndex: entry.colorIndex },
    ]),
  )
}

export function sortPnlByImpact(rows: readonly AssetRow[]): PnlByAssetEntry[] {
  return rows
    .flatMap(({ asset, metrics }) =>
      metrics === null ? [] : [{ id: asset.id, symbol: asset.symbol, pnl: metrics.pnl }],
    )
    .sort(
      (a, b) =>
        Math.abs(b.pnl) - Math.abs(a.pnl) ||
        compareText(a.symbol, b.symbol) ||
        compareText(a.id, b.id),
    )
}

export function pnlTone(value: number | null): PortfolioTone {
  if (value === null || value === 0) return 'default'
  return value > 0 ? 'profit' : 'loss'
}

export function pnlToneClass(value: number | null): string {
  const tone = pnlTone(value)
  if (tone === 'profit') return 'text-profit'
  if (tone === 'loss') return 'text-loss'
  return 'text-on-surface'
}

export function priceMovePercent(price: number | null, averageCost: number): number | null {
  if (price === null || averageCost <= 0) return null
  return ((price - averageCost) / averageCost) * 100
}

export function allocationBarLabel(
  title: string,
  entries: readonly SortedAllocationEntry[],
): string {
  const segments = entries.filter((entry) => entry.sharePercent > 0)
  if (segments.length === 0) return title
  return `${title}: ${segments
    .map((entry) => `${entry.symbol} ${formatPercent(entry.sharePercent, 1)}`)
    .join(', ')}`
}

export interface EffectivePrice {
  price: number | null
  updatedAt: number | null
  source: 'live' | 'persisted' | null
  stale: boolean
  autoPriced: boolean
}

export function buildEffectivePriceMap(
  assets: readonly Asset[],
  prices: ReadonlyMap<string, ProviderPrice>,
  now: number,
): Map<string, EffectivePrice> {
  const result = new Map<string, EffectivePrice>()
  for (const asset of assets) {
    const autoPriced = asset.market === 'crypto' && asset.autoPrice
    const quote = autoPriced ? prices.get(priceKeyFor(asset)) : undefined
    const live =
      quote !== undefined &&
      Number.isFinite(quote.price) &&
      quote.price > 0 &&
      now - quote.fetchedAt < STALE_MS
    if (live && quote) {
      result.set(asset.id, {
        price: quote.price,
        updatedAt: quote.fetchedAt,
        source: 'live',
        stale: false,
        autoPriced,
      })
      continue
    }
    const persisted =
      autoPriced &&
      asset.currentPrice !== null &&
      Number.isFinite(asset.currentPrice) &&
      asset.currentPrice > 0
        ? asset.currentPrice
        : null
    const updatedAt = autoPriced
      ? asset.priceUpdatedAt !== undefined && asset.priceUpdatedAt !== null
        ? asset.priceUpdatedAt
        : (quote?.fetchedAt ?? null)
      : null
    const stale =
      autoPriced &&
      (persisted !== null || quote !== undefined) &&
      (updatedAt === null || now - updatedAt >= STALE_MS)
    result.set(asset.id, {
      price: persisted,
      updatedAt,
      source: persisted !== null ? 'persisted' : null,
      stale,
      autoPriced,
    })
  }
  return result
}
