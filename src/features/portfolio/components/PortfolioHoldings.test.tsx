import type { ReactNode } from 'react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Asset } from '@/data/models/asset'
import { I18nProvider } from '@/i18n/I18nProvider'
import type { ProviderPrice } from '@/market/types'
import { toAssetRows } from '../logic/assetFilters'
import { PortfolioHoldings } from './PortfolioHoldings'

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

function renderHoldings(
  overrides: {
    assets?: Asset[]
    allocationById?: Map<string, { sharePercent: number; colorIndex: number }>
    prices?: Map<string, ProviderPrice>
    empty?: ReactNode
    onEdit?: (item: Asset) => void
    onDelete?: (item: Asset) => void
  } = {},
) {
  const onEdit = overrides.onEdit ?? vi.fn()
  const onDelete = overrides.onDelete ?? vi.fn()
  render(
    <PortfolioHoldings
      rows={toAssetRows(overrides.assets ?? [])}
      allocationById={
        overrides.allocationById ??
        new Map([
          ['usdt', { sharePercent: 60, colorIndex: 0 }],
          ['flat', { sharePercent: 40, colorIndex: 1 }],
        ])
      }
      prices={overrides.prices ?? new Map()}
      now={Date.now()}
      currency="USD"
      onEdit={onEdit}
      onDelete={onDelete}
      empty={overrides.empty}
    />,
    { wrapper: I18nProvider },
  )
  return { onEdit, onDelete }
}

describe('PortfolioHoldings', () => {
  it('edits from the row and deletes from a sibling action', async () => {
    const manual = asset({
      id: 'usdt',
      symbol: 'USDT',
      market: 'forex',
      quantity: 500,
      averageCost: 1,
      currentPrice: 1,
    })
    const onEdit = vi.fn<(item: Asset) => void>()
    const onDelete = vi.fn<(item: Asset) => void>()
    renderHoldings({ assets: [manual], onEdit, onDelete })

    expect(screen.getByText('Manual')).toBeInTheDocument()
    expect(document.querySelector('time')).toBeNull()
    expect(screen.getByRole('button', { name: 'Edit USDT' }).parentElement).toHaveClass('hidden')

    await userEvent.click(screen.getByText('USDT'))
    expect(onEdit).toHaveBeenCalledTimes(1)
    expect(onEdit.mock.calls[0]?.[0]).toMatchObject({ id: 'usdt' })

    await userEvent.click(screen.getByRole('button', { name: 'Delete USDT' }))
    expect(onDelete).toHaveBeenCalledTimes(1)
    expect(onDelete.mock.calls[0]?.[0]).toMatchObject({ id: 'usdt' })
    expect(onEdit).toHaveBeenCalledTimes(1)
  })

  it('renders invalid rows without an allocation share or dot', () => {
    const broken = asset({
      id: 'broken',
      symbol: 'BROKEN',
      quantity: -1,
      averageCost: 100,
      currentPrice: 100,
    })
    renderHoldings({ assets: [broken] })

    const row = screen.getAllByRole('listitem')[0]!
    expect(row.querySelector('span[aria-hidden="true"]')).toBeNull()
    expect(within(row).getAllByText('—')).toHaveLength(3)
  })

  it('shows at cost and no live price without inventing a timestamp', () => {
    const noPrice = asset({ id: 'arb', symbol: 'ARB', quantity: 800, averageCost: 1.2 })
    const missing = asset({
      id: 'missing',
      symbol: 'MISS',
      autoPrice: true,
    })
    renderHoldings({ assets: [noPrice, missing], allocationById: new Map() })

    expect(screen.getAllByText('at cost')).toHaveLength(2)
    expect(screen.getByText('No live price')).toBeInTheDocument()
    expect(document.querySelector('time')).toBeNull()
  })

  it('renders the supplied empty content when there are no rows', () => {
    renderHoldings({ assets: [], empty: <p>No rows</p> })

    expect(screen.getByText('No rows')).toBeInTheDocument()
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument()
  })
})
