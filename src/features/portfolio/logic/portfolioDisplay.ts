import type { AllocationSlice } from '@/calculations/portfolioMetrics'
import { formatPercent } from '@/lib/format'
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

function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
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
  return [...rows].sort((a, b) => {
    const aValue = a.metrics?.value ?? null
    const bValue = b.metrics?.value ?? null
    if (aValue === null && bValue === null) {
      return compareText(a.asset.symbol, b.asset.symbol) || compareText(a.asset.id, b.asset.id)
    }
    if (aValue === null) return 1
    if (bValue === null) return -1
    return (
      bValue - aValue ||
      compareText(a.asset.symbol, b.asset.symbol) ||
      compareText(a.asset.id, b.asset.id)
    )
  })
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
