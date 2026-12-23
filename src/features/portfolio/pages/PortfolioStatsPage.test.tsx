import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SettingsI18nBridge } from '@/app/SettingsI18nBridge'
import { db } from '@/data/db'
import type { Asset, AssetDraft } from '@/data/models/asset'
import { clearAssets, createAsset } from '@/data/repositories/assets.repo'
import { updatePreferences } from '@/data/repositories/settings.repo'
import { PreferencesGate } from '@/features/settings/components/PreferencesGate'
import { SettingsProvider } from '@/features/settings/SettingsProvider'
import { PortfolioStatsPage } from './PortfolioStatsPage'

const marketState = vi.hoisted(() => ({
  prices: new Map(),
  status: {
    provider: 'auto',
    activeProvider: null,
    lastSuccessAt: null,
    nextAllowedAt: null,
    monthlyUsage: null,
    error: null,
    priceSource: null,
    unmappedCount: 0,
  },
  refresh: vi.fn(async () => undefined),
}))

vi.mock('@/market/usePrices', () => ({
  usePrices: () => ({
    prices: marketState.prices,
    status: marketState.status,
    refresh: marketState.refresh,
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
  render(
    <SettingsProvider>
      <SettingsI18nBridge>
        <PreferencesGate>
          <PortfolioStatsPage />
        </PreferencesGate>
      </SettingsI18nBridge>
    </SettingsProvider>,
  )
}

describe('PortfolioStatsPage filters', () => {
  beforeEach(async () => {
    await clearAssets()
    marketState.prices = new Map()
  })

  it('scopes the stats to the selected markets', async () => {
    await createAsset(draft({ symbol: 'BTC', market: 'crypto', quantity: 1 }))
    await createAsset(draft({ symbol: 'EURUSD', market: 'forex', quantity: 2 }))

    renderPage()
    expect(await screen.findAllByText('2 assets')).toHaveLength(2)
    expect(
      within(screen.getByRole('button', { name: 'Filters' }).parentElement!).getByText('2 assets'),
    ).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Filters' }))
    await userEvent.click(screen.getByRole('button', { name: /Market/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Forex' }))

    expect(await screen.findAllByText('1 asset')).toHaveLength(2)
  })

  it('shows detailed values after simplified numbers is turned off', async () => {
    await updatePreferences({ simplifiedNumbers: false })
    await createAsset(draft({ symbol: 'BTC', quantity: 1, averageCost: 100, currentPrice: 100 }))

    renderPage()
    const summary = await screen.findByTestId('portfolio-summary')
    expect(within(summary).getAllByText('$100.00')).toHaveLength(2)
  })

  it('changes the totals with the outcome filter and restores them with Clear all', async () => {
    const fetchedAt = Date.now()
    marketState.prices = new Map([
      [
        'binance:AAAUSDT',
        {
          key: 'binance:AAAUSDT',
          symbol: 'AAA',
          provider: 'binance',
          price: 160,
          fetchedAt,
          sourceTimestamp: null,
        },
      ],
      [
        'binance:BBBUSDT',
        {
          key: 'binance:BBBUSDT',
          symbol: 'BBB',
          provider: 'binance',
          price: 150,
          fetchedAt,
          sourceTimestamp: null,
        },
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
    const summary = await screen.findByTestId('portfolio-summary')
    expect(within(summary).getByText('$830')).toBeInTheDocument()
    expect(
      within(screen.getByTestId('portfolio-allocation-total')).getByText('$830'),
    ).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Filters' }))
    await userEvent.click(screen.getByRole('button', { name: /Outcome/ }))
    await userEvent.click(screen.getByRole('radio', { name: 'Gains' }))
    await userEvent.click(screen.getByRole('button', { name: 'Done' }))

    expect(await screen.findAllByText('$780')).toHaveLength(2)
    expect(within(summary).getByText('$780')).toBeInTheDocument()
    expect(
      within(screen.getByTestId('portfolio-allocation-total')).getByText('$780'),
    ).toBeInTheDocument()
    expect(screen.queryByText('$830')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Filters: 1 active' }))
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Clear all' }),
    )

    expect(await screen.findAllByText('$830')).toHaveLength(2)
    expect(within(summary).getByText('$830')).toBeInTheDocument()
    expect(screen.queryByText('$780')).not.toBeInTheDocument()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('counts only holdings with valid metrics', async () => {
    await createAsset(draft({ symbol: 'BTC', quantity: 1, averageCost: 100, currentPrice: 100 }))
    await seedLegacyAsset({ symbol: 'BROKEN', quantity: -1, averageCost: 100, currentPrice: 100 })

    renderPage()

    expect(await screen.findAllByText('1 asset')).toHaveLength(2)
    expect(screen.queryByText('2 assets')).not.toBeInTheDocument()
  })

  it('renders two same-symbol holdings without duplicate-key warnings', async () => {
    await createAsset(
      draft({ symbol: 'BTC', market: 'crypto', quantity: 1, averageCost: 100, currentPrice: 100 }),
    )
    await createAsset(
      draft({ symbol: 'BTC', market: 'forex', quantity: 1, averageCost: 50, currentPrice: 50 }),
    )

    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    renderPage()

    expect(await screen.findAllByText('2 assets')).toHaveLength(2)
    expect(
      within(screen.getByTestId('portfolio-allocation')).getAllByRole('listitem'),
    ).toHaveLength(2)
    expect(
      within(screen.getByTestId('portfolio-map')).getByRole('img', {
        name: /Portfolio map: Size = value/,
      }),
    ).toBeInTheDocument()
    const duplicateKeyWarnings = errorSpy.mock.calls.filter((call) =>
      call.some((argument) => typeof argument === 'string' && argument.includes('same key')),
    )
    expect(duplicateKeyWarnings).toEqual([])
  })

  it('keeps the nothing-to-analyze state when there are no assets', async () => {
    renderPage()

    expect(await screen.findByText('Nothing to analyze yet')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to Portfolio overview' })).toHaveAttribute(
      'href',
      '#/portfolio/overview',
    )
    expect(screen.getByRole('button', { name: 'Filters' })).toBeInTheDocument()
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
      expect(screen.queryByText('Nothing to analyze yet')).not.toBeInTheDocument()
      await act(async () => release?.())
      expect(await screen.findByText('Nothing to analyze yet')).toBeInTheDocument()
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
      expect(screen.queryByText('Nothing to analyze yet')).not.toBeInTheDocument()
      spy.mockRestore()
      await user.click(screen.getByRole('button', { name: 'Retry' }))
      expect(await screen.findByText('Nothing to analyze yet')).toBeInTheDocument()
    } finally {
      spy.mockRestore()
    }
  })

  it('hides the valuation note when every holding has a live price', async () => {
    const fetchedAt = Date.now()
    marketState.prices = new Map([
      [
        'binance:BTCUSDT',
        {
          key: 'binance:BTCUSDT',
          symbol: 'BTC',
          provider: 'binance',
          price: 110,
          fetchedAt,
          sourceTimestamp: null,
        },
      ],
    ])
    await createAsset(
      draft({
        symbol: 'BTC',
        market: 'crypto',
        autoPrice: true,
        binanceSymbol: 'BTCUSDT',
        quantity: 1,
        averageCost: 100,
      }),
    )

    renderPage()
    expect(await screen.findByTestId('portfolio-summary')).toBeInTheDocument()
    expect(screen.queryByText(/valued at average cost/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Turn on live pricing/)).not.toBeInTheDocument()
  })

  it('shows the valuation note when a holding has no live price', async () => {
    await createAsset(draft({ symbol: 'BTC', quantity: 1, averageCost: 100 }))

    renderPage()
    expect(await screen.findByTestId('portfolio-summary')).toBeInTheDocument()
    expect(screen.getByText(/valued at average cost/)).toBeInTheDocument()
  })

  it('does not suggest live pricing for a static non-crypto holding', async () => {
    await createAsset(draft({ symbol: 'EURUSD', market: 'forex', quantity: 1, averageCost: 100 }))

    renderPage()
    expect(await screen.findByTestId('portfolio-summary')).toBeInTheDocument()
    expect(screen.getByText(/valued at average cost/)).toBeInTheDocument()
    expect(screen.queryByText(/Turn on live pricing/)).not.toBeInTheDocument()
  })

  it('suggests live pricing when an unpriced crypto holding has live pricing switched off', async () => {
    await createAsset(
      draft({
        symbol: 'BTC',
        market: 'crypto',
        quantity: 1,
        averageCost: 100,
        autoPrice: false,
      }),
    )

    renderPage()
    expect(await screen.findByTestId('portfolio-summary')).toBeInTheDocument()
    expect(screen.getByText(/valued at average cost/)).toBeInTheDocument()
    expect(
      screen.getByText('Turn on live pricing for a crypto holding to see live unrealized PnL.'),
    ).toBeInTheDocument()
  })

  it('lists value, share and PnL in the portfolio map table', async () => {
    const fetchedAt = Date.now()
    marketState.prices = new Map([
      [
        'binance:BIGUSDT',
        {
          key: 'binance:BIGUSDT',
          symbol: 'BIG',
          provider: 'binance',
          price: 300,
          fetchedAt,
          sourceTimestamp: null,
        },
      ],
    ])
    await createAsset(
      draft({
        symbol: 'BIG',
        quantity: 1,
        averageCost: 100,
        autoPrice: true,
        binanceSymbol: 'BIGUSDT',
      }),
    )
    await createAsset(draft({ symbol: 'SMALL', quantity: 1, averageCost: 100 }))

    renderPage()
    const map = await screen.findByTestId('portfolio-map')
    const table = within(map).getByRole('table')
    expect(within(table).getByRole('columnheader', { name: 'Value' })).toBeInTheDocument()
    expect(within(table).getByRole('columnheader', { name: 'Share' })).toBeInTheDocument()
    expect(within(table).getByRole('columnheader', { name: 'PnL' })).toBeInTheDocument()
    const rows = within(table).getAllByRole('row')
    expect(rows[1]).toHaveTextContent('BIG')
    expect(rows[1]).toHaveTextContent('$300')
    expect(rows[1]).toHaveTextContent('75%')
    expect(rows[1]).toHaveTextContent('$200')
    expect(rows[2]).toHaveTextContent('SMALL')
    expect(rows[2]).toHaveTextContent('$100')
    expect(rows[2]).toHaveTextContent('25%')
  })

  it('shows the filtered-empty message when assets exist but none match', async () => {
    await createAsset(draft({ symbol: 'BTC', market: 'crypto' }))

    renderPage()
    expect(await screen.findAllByText('1 asset')).toHaveLength(2)

    await userEvent.click(screen.getByRole('button', { name: 'Filters' }))
    await userEvent.click(screen.getByRole('button', { name: /Search/ }))
    await userEvent.type(screen.getByLabelText('Search'), 'zzz')

    expect(await screen.findByText('No assets match your filters')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Clear all' }).length).toBeGreaterThan(0)

    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Clear all' }),
    )

    expect(await screen.findAllByText('1 asset')).toHaveLength(2)
  })

  it('renders the portfolio map with its hint and accessible label', async () => {
    await createAsset(draft({ symbol: 'BTC', quantity: 1, currentPrice: 100 }))

    renderPage()
    const map = await screen.findByTestId('portfolio-map')
    expect(within(map).getByText('Portfolio map')).toBeInTheDocument()
    expect(within(map).getByText('Size = value · Color = unrealized PnL')).toBeInTheDocument()
    expect(
      within(map).getByRole('img', { name: /Portfolio map: Size = value/ }),
    ).toBeInTheDocument()
  })

  it('shows allocation shares, values and PnL with a total row', async () => {
    const fetchedAt = Date.now()
    marketState.prices = new Map([
      [
        'binance:BIGUSDT',
        {
          key: 'binance:BIGUSDT',
          symbol: 'BIG',
          provider: 'binance',
          price: 300,
          fetchedAt,
          sourceTimestamp: null,
        },
      ],
    ])
    await createAsset(
      draft({
        symbol: 'BIG',
        quantity: 1,
        averageCost: 100,
        autoPrice: true,
        binanceSymbol: 'BIGUSDT',
      }),
    )
    await createAsset(draft({ symbol: 'SMALL', quantity: 1, averageCost: 100 }))

    renderPage()
    const allocation = await screen.findByTestId('portfolio-allocation')
    const items = within(allocation).getAllByRole('listitem')
    expect(items).toHaveLength(2)
    expect(items[0]).toHaveTextContent('BIG')
    expect(items[0]).toHaveTextContent('75%')
    expect(items[0]).toHaveTextContent('$300')
    expect(items[0]).toHaveTextContent('$200')
    expect(items[1]).toHaveTextContent('SMALL')
    expect(items[1]).toHaveTextContent('25%')
    expect(items[1]).toHaveTextContent('$100')
    expect(items[1]).toHaveTextContent('$0')

    const total = within(allocation).getByTestId('portfolio-allocation-total')
    expect(total).toHaveTextContent('Total')
    expect(total).toHaveTextContent('100%')
    expect(total).toHaveTextContent('$400')
    expect(total).toHaveTextContent('$200')
  })

  it('renders flat PnL in the allocation list with neutral classes', async () => {
    await createAsset(draft({ symbol: 'FLAT', quantity: 1, averageCost: 100, currentPrice: 100 }))

    renderPage()
    const allocation = await screen.findByTestId('portfolio-allocation')
    const row = within(allocation).getAllByRole('listitem')[0]!
    const pnl = within(row).getByText('$0')
    expect(pnl).toHaveClass('text-on-surface')
    expect(pnl).not.toHaveClass('text-profit')
    expect(pnl).not.toHaveClass('text-loss')
  })

  it('excludes invalid rows from the totals, map and allocation', async () => {
    await createAsset(draft({ symbol: 'BTC', quantity: 1, currentPrice: 100 }))
    await seedLegacyAsset({ symbol: 'BROKEN', quantity: -1, currentPrice: 100 })

    renderPage()
    const summary = await screen.findByTestId('portfolio-summary')
    expect(within(summary).getByText('1 asset')).toBeInTheDocument()
    expect(within(summary).getAllByText('$100')).toHaveLength(2)
    expect(screen.queryByText('BROKEN')).not.toBeInTheDocument()
    expect(
      within(screen.getByTestId('portfolio-map')).queryByText('BROKEN'),
    ).not.toBeInTheDocument()
    expect(
      within(screen.getByTestId('portfolio-allocation')).getAllByRole('listitem'),
    ).toHaveLength(1)
  })

  it('orders the accessible PnL table by absolute impact', async () => {
    const fetchedAt = Date.now()
    const quote = (symbol: string, price: number, key: string) => ({
      key,
      symbol,
      provider: 'binance' as const,
      price,
      fetchedAt,
      sourceTimestamp: null,
    })
    marketState.prices = new Map([
      ['binance:AAAUSDT', quote('AAA', 105, 'binance:AAAUSDT')],
      ['binance:BBBUSDT', quote('BBB', 1, 'binance:BBBUSDT')],
      ['binance:CCCUSDT', quote('CCC', 150, 'binance:CCCUSDT')],
    ])
    await createAsset(
      draft({
        symbol: 'AAA',
        market: 'crypto',
        autoPrice: true,
        binanceSymbol: 'AAAUSDT',
        quantity: 1,
        averageCost: 100,
      }),
    )
    await createAsset(
      draft({
        symbol: 'BBB',
        market: 'crypto',
        autoPrice: true,
        binanceSymbol: 'BBBUSDT',
        quantity: 1,
        averageCost: 100,
      }),
    )
    await createAsset(
      draft({
        symbol: 'CCC',
        market: 'crypto',
        autoPrice: true,
        binanceSymbol: 'CCCUSDT',
        quantity: 1,
        averageCost: 100,
      }),
    )

    renderPage()
    const map = await screen.findByTestId('portfolio-map')
    const rows = within(within(map).getByRole('table')).getAllByRole('row')
    expect(rows[1]).toHaveTextContent('BBB')
    expect(rows[2]).toHaveTextContent('CCC')
    expect(rows[3]).toHaveTextContent('AAA')
  })
})
