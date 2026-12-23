import type { ReactNode } from 'react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Asset } from '@/data/models/asset'
import { I18nProvider } from '@/i18n/I18nProvider'
import { formatNumber } from '@/lib/format'
import type { ProviderPrice } from '@/market/types'
import { toAssetRows } from '../logic/assetFilters'
import { PortfolioHoldings } from './PortfolioHoldings'

const marketLabels = {
  crypto: 'Crypto',
  forex: 'Forex',
  stocks: 'Stocks',
  futures: 'Futures',
  commodities: 'Commodities',
  indices: 'Indices',
  bonds: 'Bonds',
  options: 'Options',
  unspecified: 'Unspecified',
} as const

function holdingLabels(asset: Asset) {
  const market = marketLabels[asset.market]
  const quantity = formatNumber(asset.quantity, { maximumFractionDigits: 8 })
  return {
    card: `${asset.symbol} holding, ${market}, quantity ${quantity}`,
    edit: `Edit ${asset.symbol} holding, ${market}, quantity ${quantity}`,
    delete: `Delete ${asset.symbol} holding, ${market}, quantity ${quantity}`,
  }
}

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
      rows={toAssetRows(overrides.assets ?? [], overrides.prices ?? new Map())}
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
  it('edits and deletes only from card actions', async () => {
    const manual = asset({
      id: 'usdt',
      symbol: 'USDT',
      market: 'crypto',
      quantity: 500,
      averageCost: 1,
      currentPrice: 1,
    })
    const onEdit = vi.fn<(item: Asset) => void>()
    const onDelete = vi.fn<(item: Asset) => void>()
    renderHoldings({ assets: [manual], onEdit, onDelete })

    expect(screen.getByText('at cost')).toBeInTheDocument()
    expect(screen.queryByText('Manual')).not.toBeInTheDocument()
    expect(document.querySelector('time')).toBeNull()
    const editButton = screen.getByRole('button', { name: holdingLabels(manual).edit })
    expect(editButton.closest('.hidden')).toBeNull()

    await userEvent.click(screen.getByText('USDT'))
    expect(onEdit).not.toHaveBeenCalled()

    await userEvent.click(editButton)
    expect(onEdit).toHaveBeenCalledTimes(1)
    expect(onEdit.mock.calls[0]?.[0]).toMatchObject({ id: 'usdt' })

    await userEvent.click(screen.getByRole('button', { name: holdingLabels(manual).delete }))
    expect(onDelete).toHaveBeenCalledTimes(1)
    expect(onDelete.mock.calls[0]?.[0]).toMatchObject({ id: 'usdt' })
    expect(onEdit).toHaveBeenCalledTimes(1)
  })

  it('does not make the card body an edit button', () => {
    const manual = asset({
      id: 'usdt',
      symbol: 'USDT',
      market: 'forex',
      name: 'Tether',
      quantity: 500,
      averageCost: 1,
      currentPrice: 1,
      notes: 'private note',
    })
    renderHoldings({ assets: [manual] })

    expect(screen.getByText('USDT').closest('button')).toBeNull()
    expect(screen.getByText('private note').closest('button')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Edit USDT' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: holdingLabels(manual).edit })).toBeInTheDocument()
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

  it('shows price movement alongside the price inside the price metric', () => {
    const btc = asset({
      id: 'btc',
      symbol: 'BTC',
      averageCost: 60000,
      autoPrice: true,
      binanceSymbol: 'BTCUSDT',
    })
    renderHoldings({
      assets: [btc],
      prices: new Map([
        [
          'binance:BTCUSDT',
          {
            key: 'binance:BTCUSDT',
            symbol: 'BTC',
            provider: 'binance',
            price: 68000,
            fetchedAt: Date.now(),
            sourceTimestamp: null,
          },
        ],
      ]),
    })

    const row = screen.getAllByRole('listitem')[0]!
    const priceLabel = within(row).getByText('Current price')
    expect(priceLabel.parentElement).toHaveTextContent('68,000')
    expect(priceLabel.parentElement).toHaveTextContent('13.33%')
    expect(within(priceLabel.parentElement!).getByText('13.33%')).toHaveClass('text-profit')
    expect(row.querySelector('time')).toBeNull()
  })

  it('renders a finite but out-of-range timestamp without throwing', () => {
    const btc = asset({
      id: 'btc',
      symbol: 'BTC',
      autoPrice: true,
      currentPrice: 68000,
      priceUpdatedAt: 1e20,
    })

    expect(() => renderHoldings({ assets: [btc] })).not.toThrow()
    expect(screen.getAllByRole('listitem')[0]!.querySelector('time')).toBeNull()
  })

  it('places actions in the identity header with full-width metrics and notes', () => {
    const btc = asset({
      id: 'btc',
      symbol: 'BTC',
      name: 'Bitcoin',
      quantity: 0.15,
      averageCost: 45257.2,
      notes: 'Core holding, added on dips.',
    })
    renderHoldings({
      assets: [btc],
      allocationById: new Map([['btc', { sharePercent: 100, colorIndex: 0 }]]),
    })

    const row = screen.getAllByRole('listitem')[0]!
    const card = within(row).getByRole('article')
    const header = card.querySelector('header')
    expect(header).not.toBeNull()
    expect(header).toContainElement(screen.getByRole('button', { name: holdingLabels(btc).edit }))
    expect(header).toContainElement(screen.getByRole('button', { name: holdingLabels(btc).delete }))

    const metrics = card.querySelector('dl')
    expect(metrics).not.toBeNull()
    expect(metrics?.parentElement).toBe(card)
    expect(metrics).toHaveClass('grid-cols-2', 'sm:grid-cols-4')

    const note = within(card).getByText('Core holding, added on dips.')
    expect(note.parentElement).toBe(card)
    expect(note).toHaveClass('break-words', '[overflow-wrap:anywhere]')
  })

  it('gives same-symbol holdings and actions unique accessible names', () => {
    const cryptoHolding = asset({
      id: 'usdt-crypto',
      symbol: 'USDT',
      market: 'crypto',
      quantity: 100,
    })
    const forexHolding = asset({
      id: 'usdt-forex',
      symbol: 'USDT',
      market: 'forex',
      quantity: 200,
    })
    renderHoldings({ assets: [cryptoHolding, forexHolding] })

    const articles = screen.getAllByRole('article')
    expect(articles).toHaveLength(2)
    expect(new Set(articles.map((article) => article.getAttribute('aria-label'))).size).toBe(2)
    expect(
      screen.getByRole('article', { name: holdingLabels(cryptoHolding).card }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('article', { name: holdingLabels(forexHolding).card }),
    ).toBeInTheDocument()
    for (const holding of [cryptoHolding, forexHolding]) {
      expect(screen.getByRole('button', { name: holdingLabels(holding).edit })).toBeInTheDocument()
      expect(
        screen.getByRole('button', { name: holdingLabels(holding).delete }),
      ).toBeInTheDocument()
    }
  })
})
