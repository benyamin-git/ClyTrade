import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SettingsI18nBridge } from '@/app/SettingsI18nBridge'
import { db } from '@/data/db'
import type { Asset, AssetDraft } from '@/data/models/asset'
import { clearAssets, createAsset } from '@/data/repositories/assets.repo'
import { PreferencesGate } from '@/features/settings/components/PreferencesGate'
import { SettingsProvider } from '@/features/settings/SettingsProvider'
import type { ProviderPrice } from '@/market/types'
import { PortfolioOverviewPage } from './PortfolioOverviewPage'

const marketState = vi.hoisted(() => ({
  prices: new Map() as Map<string, ProviderPrice>,
}))

vi.mock('@/market/usePrices', () => ({
  usePrices: () => ({
    prices: marketState.prices,
    status: {
      provider: 'auto',
      activeProvider: null,
      lastSuccessAt: null,
      nextAllowedAt: null,
      monthlyUsage: null,
      error: null,
    },
    refresh: async () => undefined,
  }),
}))

function draft(partial: Partial<AssetDraft> & Pick<AssetDraft, 'symbol'>): AssetDraft {
  return {
    market: 'crypto',
    name: null,
    quantity: 1,
    averageCost: 100,
    currentPrice: null,
    notes: null,
    ...partial,
  }
}

async function seedLegacyAsset(partial: Partial<AssetDraft> & Pick<AssetDraft, 'symbol'>) {
  const asset = await createAsset(draft({ ...partial, quantity: 1 }))
  const legacy = { ...asset, ...partial }
  await db.assets.put(legacy)
  return legacy
}

function renderPage() {
  return render(
    <SettingsProvider>
      <SettingsI18nBridge>
        <PreferencesGate>
          <PortfolioOverviewPage />
        </PreferencesGate>
      </SettingsI18nBridge>
    </SettingsProvider>,
  )
}

function holdings() {
  return within(screen.getByTestId('portfolio-holdings'))
}

async function ready() {
  await screen.findByTestId('portfolio-holdings')
}

describe('PortfolioOverviewPage filters', () => {
  beforeEach(async () => {
    await clearAssets()
    marketState.prices = new Map()
  })

  it('filters the table to the selected markets', async () => {
    await createAsset(draft({ symbol: 'BTC', market: 'crypto' }))
    await createAsset(draft({ symbol: 'EURUSD', market: 'forex' }))

    renderPage()
    await ready()
    expect(await holdings().findByText('BTC')).toBeInTheDocument()
    expect(holdings().getByText('EURUSD')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Filters' }))
    await userEvent.click(screen.getByRole('button', { name: /Market/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Forex' }))

    expect(screen.queryByText('BTC')).not.toBeInTheDocument()
    expect(holdings().getByText('EURUSD')).toBeInTheDocument()
  })

  it('scopes the headline totals to the selected markets', async () => {
    await createAsset(draft({ symbol: 'BTC', market: 'crypto', quantity: 1, currentPrice: 100 }))
    await createAsset(draft({ symbol: 'EURUSD', market: 'forex', quantity: 2, currentPrice: 100 }))

    renderPage()
    await ready()
    expect(await holdings().findByText('BTC')).toBeInTheDocument()
    const hero = screen.getByTestId('portfolio-hero')
    expect(within(hero).getAllByText('$300')).toHaveLength(2)

    await userEvent.click(screen.getByRole('button', { name: 'Filters' }))
    await userEvent.click(screen.getByRole('button', { name: /Market/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Forex' }))

    expect(await holdings().findByText('EURUSD')).toBeInTheDocument()
    expect(within(screen.getByTestId('portfolio-hero')).getAllByText('$200')).toHaveLength(2)
    expect(screen.queryByText('$300')).not.toBeInTheDocument()
  })

  it('narrows the table and totals by outcome and restores them with Clear all', async () => {
    const fetchedAt = Date.now()
    marketState.prices = new Map([
      [
        'binance:AAAUSDT',
        providerPrice({ key: 'binance:AAAUSDT', symbol: 'AAA', price: 150, fetchedAt }),
      ],
      [
        'binance:BBBUSDT',
        providerPrice({ key: 'binance:BBBUSDT', symbol: 'BBB', price: 80, fetchedAt }),
      ],
    ])
    await createAsset(
      draft({
        symbol: 'AAA',
        market: 'crypto',
        autoPrice: true,
        binanceSymbol: 'AAAUSDT',
        quantity: 3,
        averageCost: 100,
      }),
    )
    await createAsset(
      draft({
        symbol: 'BBB',
        market: 'crypto',
        autoPrice: true,
        binanceSymbol: 'BBBUSDT',
        quantity: 2,
        averageCost: 100,
      }),
    )
    await createAsset(draft({ symbol: 'CCC', market: 'crypto', quantity: 1, averageCost: 50 }))

    renderPage()
    await ready()
    expect(await holdings().findByText('AAA')).toBeInTheDocument()
    expect(within(screen.getByTestId('portfolio-hero')).getByText('$660')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Filters' }))
    await userEvent.click(screen.getByRole('button', { name: /Outcome/ }))
    await userEvent.click(screen.getByRole('radio', { name: 'Gains' }))
    await userEvent.click(screen.getByRole('button', { name: 'Done' }))

    expect(holdings().getByText('AAA')).toBeInTheDocument()
    expect(screen.queryByText('BBB')).not.toBeInTheDocument()
    expect(screen.queryByText('CCC')).not.toBeInTheDocument()
    expect(within(screen.getByTestId('portfolio-hero')).getByText('$450')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Filters: 1 active' }))
    await userEvent.click(screen.getByRole('button', { name: 'Clear all' }))

    expect(holdings().getByText('BBB')).toBeInTheDocument()
    expect(holdings().getByText('CCC')).toBeInTheDocument()
    expect(within(screen.getByTestId('portfolio-hero')).getByText('$660')).toBeInTheDocument()
  })

  it('shows the filtered-empty state when nothing matches', async () => {
    await createAsset(draft({ symbol: 'BTC', market: 'crypto' }))

    renderPage()
    await ready()
    expect(await holdings().findByText('BTC')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Filters' }))
    await userEvent.click(screen.getByRole('button', { name: /Search/ }))
    await userEvent.type(screen.getByLabelText('Search'), 'zzz')

    expect(await screen.findByText('No assets match your filters')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Filters: 1 active' }))
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Clear all' }),
    )

    expect(holdings().getByText('BTC')).toBeInTheDocument()
  })
})

describe('PortfolioOverviewPage query states', () => {
  beforeEach(async () => {
    await clearAssets()
  })

  it('shows loading without flashing the empty state while assets load', async () => {
    let release: (() => void) | undefined
    const spy = vi.spyOn(db.assets, 'orderBy').mockImplementationOnce(
      () =>
        ({
          toArray: () =>
            new Promise<Asset[]>((resolve) => {
              release = () => resolve([])
            }),
        }) as unknown as ReturnType<typeof db.assets.orderBy>,
    )
    try {
      renderPage()
      await waitFor(() => expect(release).toBeDefined())
      expect(screen.getByText('Loading…')).toBeInTheDocument()
      expect(screen.queryByText('No assets yet')).not.toBeInTheDocument()
      await act(async () => release?.())
      expect(await screen.findByText('No assets yet')).toBeInTheDocument()
    } finally {
      spy.mockRestore()
    }
  })

  it('shows an in-page load error with retry', async () => {
    const spy = vi.spyOn(db.assets, 'orderBy').mockImplementation(() => {
      throw new Error('query failed')
    })
    const user = userEvent.setup()
    try {
      renderPage()
      expect(await screen.findByRole('alert')).toHaveTextContent('Could not load this data.')
      expect(screen.queryByText('No assets yet')).not.toBeInTheDocument()
      spy.mockRestore()
      await user.click(screen.getByRole('button', { name: 'Retry' }))
      expect(await screen.findByText('No assets yet')).toBeInTheDocument()
    } finally {
      spy.mockRestore()
    }
  })
})

describe('PortfolioOverviewPage glass', () => {
  beforeEach(async () => {
    await clearAssets()
  })

  it('renders the glass surfaces over the quiet field', async () => {
    await createAsset(draft({ symbol: 'BTC', quantity: 1, currentPrice: 100 }))

    const { container } = renderPage()
    await ready()
    expect(await holdings().findByText('BTC')).toBeInTheDocument()

    const hero = screen.getByTestId('portfolio-hero')
    expect(hero).toHaveClass('glass-panel')
    expect(within(hero).getByRole('img', { name: /Allocation/ })).toBeInTheDocument()

    expect(container.querySelector('[data-testid="portfolio-holdings"] .glass-sub')).not.toBeNull()
  })
})

function providerPrice(
  overrides: Partial<ProviderPrice> & Pick<ProviderPrice, 'key'>,
): ProviderPrice {
  return {
    symbol: 'BTC',
    provider: 'binance',
    price: 68000,
    fetchedAt: Date.now(),
    sourceTimestamp: null,
    ...overrides,
  }
}

describe('PortfolioOverviewPage holdings', () => {
  beforeEach(async () => {
    await clearAssets()
    marketState.prices = new Map()
  })

  it('orders holdings by value and keeps invalid rows last', async () => {
    await createAsset(draft({ symbol: 'SMALL', quantity: 1, averageCost: 50, currentPrice: 50 }))
    await createAsset(draft({ symbol: 'BIG', quantity: 2, averageCost: 100, currentPrice: 150 }))
    await seedLegacyAsset({ symbol: 'BROKEN', quantity: -1, averageCost: 100 })

    renderPage()
    await ready()
    expect(await holdings().findByText('BIG')).toBeInTheDocument()

    const items = within(screen.getByTestId('portfolio-holdings')).getAllByRole('listitem')
    expect(items).toHaveLength(3)
    expect(items[0]).toHaveTextContent('BIG')
    expect(items[1]).toHaveTextContent('SMALL')
    expect(items[2]).toHaveTextContent('BROKEN')
    expect(screen.getByText('2 assets')).toBeInTheDocument()
    expect(screen.queryByText('3 assets')).not.toBeInTheDocument()
    expect(within(items[2]!).getAllByText('—')).toHaveLength(3)
  })

  it('assigns allocation shares and colors after sorting by value', async () => {
    await createAsset(draft({ symbol: 'BIG', quantity: 1, averageCost: 300 }))
    await createAsset(draft({ symbol: 'SMALL', quantity: 1, averageCost: 100 }))

    renderPage()
    await ready()
    expect(await holdings().findByText('BIG')).toBeInTheDocument()

    expect(screen.getByRole('img', { name: 'Allocation: BIG 75%, SMALL 25%' })).toBeInTheDocument()
    const items = within(screen.getByTestId('portfolio-holdings')).getAllByRole('listitem')
    expect(items[0]).toHaveTextContent('75%')
    expect(items[1]).toHaveTextContent('25%')
    const dots = items.map((item) => item.querySelector<HTMLElement>('span[aria-hidden="true"]'))
    expect(dots[0]?.style.backgroundColor).toBe('var(--md-sys-color-primary)')
    expect(dots[1]?.style.backgroundColor).toBe('var(--md-sys-color-tertiary)')
  })

  it('shows static holdings at cost and does not render a provider time', async () => {
    await createAsset(
      draft({
        symbol: 'USDT',
        market: 'crypto',
        quantity: 500,
        averageCost: 1,
        currentPrice: 1,
      }),
    )

    const { container } = renderPage()
    await ready()
    expect(await holdings().findByText('at cost')).toBeInTheDocument()
    expect(screen.queryByText('Manual')).not.toBeInTheDocument()
    expect(container.querySelector('time')).toBeNull()
  })

  it('renders flat PnL with neutral classes', async () => {
    await createAsset(draft({ symbol: 'FLAT', quantity: 1, averageCost: 100, currentPrice: 100 }))

    renderPage()
    await ready()
    expect(await holdings().findByText('FLAT')).toBeInTheDocument()

    const row = within(screen.getByTestId('portfolio-holdings')).getAllByRole('listitem')[0]!
    const pnl = within(row).getByText('$0')
    expect(pnl).toHaveClass('text-on-surface')
    expect(pnl).not.toHaveClass('text-profit')
    expect(pnl).not.toHaveClass('text-loss')
  })

  it('edits from the edit action, ignores card taps, and deletes through the confirmation sheet', async () => {
    await createAsset(draft({ symbol: 'BTC', quantity: 1, currentPrice: 100 }))

    renderPage()
    await ready()
    expect(await holdings().findByText('BTC')).toBeInTheDocument()

    await userEvent.click(holdings().getByText('BTC'))
    expect(screen.queryByText('Edit BTC')).not.toBeInTheDocument()

    await userEvent.click(
      screen.getByRole('button', { name: 'Edit BTC holding, Crypto, quantity 1' }),
    )
    expect(await screen.findByText('Edit BTC')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    await userEvent.click(
      screen.getByRole('button', { name: 'Delete BTC holding, Crypto, quantity 1' }),
    )
    const dialog = screen.getByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))

    expect(await screen.findByText('No assets yet')).toBeInTheDocument()
  })
})

describe('PortfolioOverviewPage live prices', () => {
  beforeEach(async () => {
    await clearAssets()
    marketState.prices = new Map()
  })

  it('shows a fresh crypto price and its move from average cost', async () => {
    await createAsset(
      draft({
        symbol: 'BTC',
        market: 'crypto',
        averageCost: 60000,
        autoPrice: true,
        binanceSymbol: 'BTCUSDT',
      }),
    )
    const fetchedAt = Date.now()
    marketState.prices = new Map([
      ['binance:BTCUSDT', providerPrice({ key: 'binance:BTCUSDT', fetchedAt })],
    ])

    renderPage()

    expect(await screen.findByText('68,000')).toBeInTheDocument()
    const priceLabel = holdings().getByText('Current price')
    expect(priceLabel.parentElement).toHaveTextContent('13.33%')
    expect(screen.queryByText(/Price updated/)).not.toBeInTheDocument()
    expect(screen.queryByText('Stale')).not.toBeInTheDocument()
  })

  it('does not show provider prices for static assets', async () => {
    await createAsset(
      draft({
        symbol: 'BTC',
        market: 'crypto',
        autoPrice: false,
        binanceSymbol: 'BTCUSDT',
      }),
    )
    const fetchedAt = Date.now() - 20 * 60_000
    marketState.prices = new Map([
      ['binance:BTCUSDT', providerPrice({ key: 'binance:BTCUSDT', fetchedAt })],
    ])

    renderPage()

    expect(await screen.findByText('at cost')).toBeInTheDocument()
    expect(screen.queryByText('Stale')).not.toBeInTheDocument()
    expect(screen.queryByText(/Price updated/)).not.toBeInTheDocument()
  })

  it('does not show provider prices for non-crypto assets', async () => {
    await createAsset(
      draft({
        symbol: 'BTC',
        market: 'forex',
        autoPrice: true,
        binanceSymbol: 'BTCUSDT',
      }),
    )
    const fetchedAt = Date.now() - 20 * 60_000
    marketState.prices = new Map([
      ['binance:BTCUSDT', providerPrice({ key: 'binance:BTCUSDT', fetchedAt })],
    ])

    renderPage()

    expect(await screen.findByText('at cost')).toBeInTheDocument()
    expect(screen.queryByText('Stale')).not.toBeInTheDocument()
    expect(screen.queryByText(/Price updated/)).not.toBeInTheDocument()
  })

  it('ignores fresh provider prices for static and non-crypto rows', async () => {
    await createAsset(
      draft({
        symbol: 'BTC',
        market: 'crypto',
        autoPrice: false,
        binanceSymbol: 'BTCUSDT',
      }),
    )
    await createAsset(
      draft({
        symbol: 'ETH',
        market: 'forex',
        autoPrice: true,
        binanceSymbol: 'ETHUSDT',
      }),
    )
    const fetchedAt = Date.now()
    marketState.prices = new Map([
      ['binance:BTCUSDT', providerPrice({ key: 'binance:BTCUSDT', fetchedAt })],
      [
        'binance:ETHUSDT',
        providerPrice({ key: 'binance:ETHUSDT', symbol: 'ETH', price: 3000, fetchedAt }),
      ],
    ])

    renderPage()
    await ready()

    expect(await holdings().findByText('BTC')).toBeInTheDocument()
    expect(holdings().getByText('ETH')).toBeInTheDocument()
    expect(screen.queryByText('Stale')).not.toBeInTheDocument()
    expect(document.querySelector('time')).toBeNull()
  })

  it('leaves stale prices unwritten and badges them', async () => {
    await createAsset(
      draft({
        symbol: 'BTC',
        market: 'crypto',
        autoPrice: true,
        binanceSymbol: 'BTCUSDT',
      }),
    )
    const fetchedAt = Date.now() - 20 * 60_000
    marketState.prices = new Map([
      ['binance:BTCUSDT', providerPrice({ key: 'binance:BTCUSDT', fetchedAt })],
    ])

    renderPage()

    expect(await screen.findByText('Stale')).toBeInTheDocument()
    expect(screen.queryByText(/Price updated/)).not.toBeInTheDocument()
    expect(screen.getByText('at cost')).toBeInTheDocument()
  })

  it('shows a truthful no-live-priced state for static-only portfolios', async () => {
    await createAsset(
      draft({
        symbol: 'BTC',
        market: 'crypto',
        autoPrice: false,
        currentPrice: 68000,
      }),
    )
    renderPage()
    await ready()

    const status = screen.getByTestId('portfolio-price-status')
    expect(within(status).getByText('No live-priced holdings')).toBeInTheDocument()
    expect(within(status).queryByText('No prices loaded yet')).not.toBeInTheDocument()
    expect(within(status).queryByRole('button', { name: 'Refresh prices' })).not.toBeInTheDocument()
  })
})

describe('PortfolioOverviewPage persistence feedback', () => {
  beforeEach(async () => {
    await clearAssets()
  })

  it('keeps the asset and sheet open with an error when delete fails', async () => {
    await createAsset(draft({ symbol: 'KEEP', quantity: 1, currentPrice: 100 }))
    renderPage()
    await ready()
    expect(await holdings().findByText('KEEP')).toBeInTheDocument()
    await userEvent.click(
      screen.getByRole('button', { name: 'Delete KEEP holding, Crypto, quantity 1' }),
    )
    const dialog = await screen.findByRole('dialog', { name: 'Delete asset' })
    const spy = vi.spyOn(db.assets, 'delete').mockRejectedValueOnce(new Error('delete failed'))
    try {
      await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
      expect(await within(dialog).findByRole('alert')).toHaveTextContent(
        'Could not delete this asset. Try again.',
      )
      expect(screen.getByRole('dialog', { name: 'Delete asset' })).toBeInTheDocument()
      expect(holdings().getByText('KEEP')).toBeInTheDocument()
      expect(await db.assets.get((await db.assets.toArray())[0]?.id ?? '')).toBeDefined()
    } finally {
      spy.mockRestore()
    }
  })
})

describe('PortfolioOverviewPage sorting', () => {
  beforeEach(async () => {
    await clearAssets()
    marketState.prices = new Map()
  })

  it('sorts holdings from the sort sheet while keeping allocation ordered by value', async () => {
    const fetchedAt = Date.now()
    marketState.prices = new Map([
      [
        'binance:BRVOUSDT',
        providerPrice({ key: 'binance:BRVOUSDT', symbol: 'BRVO', price: 150, fetchedAt }),
      ],
      [
        'binance:ALFAUSDT',
        providerPrice({ key: 'binance:ALFAUSDT', symbol: 'ALFA', price: 80, fetchedAt }),
      ],
      [
        'binance:ZULUUSDT',
        providerPrice({ key: 'binance:ZULUUSDT', symbol: 'ZULU', price: 100, fetchedAt }),
      ],
    ])
    await createAsset(
      draft({
        symbol: 'BRVO',
        quantity: 3,
        averageCost: 100,
        autoPrice: true,
        binanceSymbol: 'BRVOUSDT',
      }),
    )
    await createAsset(
      draft({
        symbol: 'ALFA',
        quantity: 2,
        averageCost: 100,
        autoPrice: true,
        binanceSymbol: 'ALFAUSDT',
      }),
    )
    await createAsset(
      draft({
        symbol: 'ZULU',
        quantity: 1,
        averageCost: 100,
        autoPrice: true,
        binanceSymbol: 'ZULUUSDT',
      }),
    )

    renderPage()
    await ready()
    expect(await holdings().findByText('BRVO')).toBeInTheDocument()

    const symbols = () =>
      within(screen.getByTestId('portfolio-holdings'))
        .getAllByRole('listitem')
        .map(
          (item) =>
            ['ALFA', 'BRVO', 'ZULU'].find((symbol) => within(item).queryByText(symbol) !== null) ??
            null,
        )

    expect(symbols()).toEqual(['BRVO', 'ALFA', 'ZULU'])
    const allocationName = 'Allocation: BRVO 63.4%, ALFA 22.5%, ZULU 14.1%'
    expect(screen.getByRole('img', { name: allocationName })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Sort: Value, Descending' }))
    const sheet = await screen.findByRole('dialog', { name: 'Sort' })
    expect(within(sheet).getByRole('radio', { name: 'Value' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    expect(within(sheet).getByRole('radio', { name: 'Descending' })).toHaveAttribute(
      'aria-checked',
      'true',
    )

    await userEvent.click(within(sheet).getByRole('radio', { name: 'Symbol' }))
    expect(symbols()).toEqual(['ALFA', 'BRVO', 'ZULU'])
    expect(screen.getByRole('img', { name: allocationName })).toBeInTheDocument()
    expect(within(sheet).getByRole('radio', { name: 'Ascending' })).toHaveAttribute(
      'aria-checked',
      'true',
    )

    await userEvent.click(within(sheet).getByRole('radio', { name: 'Descending' }))
    expect(symbols()).toEqual(['ZULU', 'BRVO', 'ALFA'])

    await userEvent.click(within(sheet).getByRole('radio', { name: 'Unrealized PnL' }))
    expect(symbols()).toEqual(['BRVO', 'ZULU', 'ALFA'])
    expect(within(sheet).getByRole('radio', { name: 'Descending' })).toHaveAttribute(
      'aria-checked',
      'true',
    )

    await userEvent.click(within(sheet).getByRole('button', { name: 'Done' }))
    expect(screen.queryByRole('dialog', { name: 'Sort' })).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Sort: Unrealized PnL, Descending' }),
    ).toBeInTheDocument()
  })
})
