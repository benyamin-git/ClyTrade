import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SettingsI18nBridge } from '@/app/SettingsI18nBridge'
import { db } from '@/data/db'
import type { Trade, TradeDraft } from '@/data/models/trade'
import { updatePreferences } from '@/data/repositories/settings.repo'
import {
  applyAutoClose,
  AUTO_CLOSED_TAG,
  clearTrades,
  createTrade,
  getTrade,
} from '@/data/repositories/trades.repo'
import { PreferencesGate } from '@/features/settings/components/PreferencesGate'
import { SettingsProvider } from '@/features/settings/SettingsProvider'
import { formatDate } from '@/lib/dates'
import type { ProviderPrice } from '@/market/types'
import { JournalOverviewPage } from './JournalOverviewPage'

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
      priceSource: null,
      unmappedCount: 0,
    },
    refresh: async () => undefined,
  }),
}))

const DAY = 86_400_000

beforeEach(() => {
  marketState.prices = new Map()
})

function draft(partial: Partial<TradeDraft> & Pick<TradeDraft, 'symbol'>): TradeDraft {
  return {
    market: 'crypto',
    direction: 'long',
    status: 'open',
    entryPrice: 100,
    exitPrice: null,
    size: 1,
    leverage: 10,
    stopPrice: null,
    targetPrice: null,
    fees: 0,
    openedAt: Date.now(),
    closedAt: null,
    strategy: null,
    notes: null,
    tags: [],
    ...partial,
  }
}

function tradeActionLabel(verb: 'Edit' | 'Delete', trade: Trade): string {
  const side = trade.direction === 'long' ? 'Long' : 'Short'
  const status = trade.status === 'open' ? 'Open' : 'Closed'
  return `${verb} ${trade.symbol} ${side} trade, ${status}, opened ${formatDate(trade.openedAt)}`
}

function renderPage() {
  render(
    <SettingsProvider>
      <SettingsI18nBridge>
        <PreferencesGate>
          <JournalOverviewPage />
        </PreferencesGate>
      </SettingsI18nBridge>
    </SettingsProvider>,
  )
}

function snapshotCard(): HTMLElement {
  const heading = screen.getByRole('heading', { name: 'All trades' })
  return heading.closest('section') as HTMLElement
}

describe('JournalOverviewPage market filter', () => {
  beforeEach(async () => {
    await clearTrades()
    await updatePreferences({ feesInRisk: true })
  })

  it('filters the list to the selected market', async () => {
    await createTrade(draft({ symbol: 'BTCUSDT', market: 'crypto' }))
    await createTrade(draft({ symbol: 'AAPL', market: 'stocks' }))

    renderPage()
    expect(await screen.findByText('BTCUSDT')).toBeInTheDocument()
    expect(screen.getByText('AAPL')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Filters' }))
    await userEvent.click(screen.getByRole('button', { name: /Market/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Stocks' }))

    expect(screen.queryByText('BTCUSDT')).not.toBeInTheDocument()
    expect(screen.getByText('AAPL')).toBeInTheDocument()
  })

  it('narrows the list with the search field and restores it with Clear all', async () => {
    await createTrade(draft({ symbol: 'BTCUSDT', market: 'crypto' }))
    await createTrade(draft({ symbol: 'AAPL', market: 'stocks' }))

    renderPage()
    expect(await screen.findByText('BTCUSDT')).toBeInTheDocument()
    expect(screen.getByText('AAPL')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Filters' }))
    await userEvent.click(screen.getByRole('button', { name: /Search/ }))
    await userEvent.type(screen.getByLabelText('Search'), 'BTC')

    expect(screen.getByText('BTCUSDT')).toBeInTheDocument()
    expect(screen.queryByText('AAPL')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Clear all' }))

    expect(screen.getByText('BTCUSDT')).toBeInTheDocument()
    expect(screen.getByText('AAPL')).toBeInTheDocument()
  })

  it('shows status from the exit price, not the closed date', async () => {
    const exitTrade = await createTrade(draft({ symbol: 'EXITONLY' }))
    await db.trades.put({ ...exitTrade, status: 'closed', exitPrice: 110, closedAt: null })
    const closeTrade = await createTrade(draft({ symbol: 'CLOSEONLY' }))
    await db.trades.put({ ...closeTrade, status: 'open', exitPrice: null, closedAt: Date.now() })

    renderPage()

    const exitRow = (await screen.findByText('EXITONLY')).closest('li')
    expect(exitRow).not.toBeNull()
    expect(within(exitRow as HTMLElement).getByText('Closed')).toBeInTheDocument()

    const closeRow = screen.getByText('CLOSEONLY').closest('li')
    expect(closeRow).not.toBeNull()
    expect(within(closeRow as HTMLElement).getByText('Open')).toBeInTheDocument()
  })
})

describe('JournalOverviewPage snapshot', () => {
  beforeEach(async () => {
    await clearTrades()
    await updatePreferences({ feesInRisk: true })
  })

  async function seedMixedTrades() {
    const now = Date.now()
    await createTrade(
      draft({
        symbol: 'WIN',
        status: 'closed',
        exitPrice: 110,
        stopPrice: 95,
        closedAt: now,
        openedAt: now - DAY,
      }),
    )
    await createTrade(
      draft({
        symbol: 'LOSS',
        status: 'closed',
        exitPrice: 90,
        stopPrice: 95,
        closedAt: now - DAY,
        openedAt: now - 2 * DAY,
      }),
    )
    await createTrade(draft({ symbol: 'OPENRISK', size: 2, stopPrice: 90, fees: 10 }))
    await createTrade(draft({ symbol: 'NOSTOP', fees: 5 }))
  }

  it('shows the all-time snapshot from mixed open and closed trades', async () => {
    await seedMixedTrades()

    renderPage()
    expect(await screen.findByText('4 total')).toBeInTheDocument()

    const card = snapshotCard()
    expect(within(card).getByText('Net PnL')).toBeInTheDocument()
    expect(within(card).getByText('$0')).toBeInTheDocument()
    expect(within(card).getByText('50%')).toBeInTheDocument()
    expect(within(card).getByText('1W · 1L · 0BE')).toBeInTheDocument()
    expect(within(card).getByText('0R')).toBeInTheDocument()
    expect(within(card).getByText('Across trades with R')).toBeInTheDocument()
    expect(within(card).getByText('$30')).toBeInTheDocument()
    expect(within(card).getByText('2 closed')).toBeInTheDocument()
    expect(within(card).getByText('1 position')).toBeInTheDocument()
    expect(within(card).getByText('1 without stop')).toBeInTheDocument()
  })

  it('omits the filter-bar trade count so the Add trade button fits', async () => {
    await seedMixedTrades()

    renderPage()
    expect(await screen.findByText('4 total')).toBeInTheDocument()
    expect(screen.queryByText('4 trades')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add trade' })).toBeInTheDocument()
  })

  it('includes fees in open risk by default', async () => {
    await createTrade(draft({ symbol: 'OPENRISK', size: 2, stopPrice: 90, fees: 10 }))

    renderPage()
    expect(await screen.findByText('$30')).toBeInTheDocument()
  })

  it('excludes fees from open risk when the preference says so', async () => {
    await updatePreferences({ feesInRisk: false })
    await createTrade(draft({ symbol: 'OPENRISK', size: 2, stopPrice: 90, fees: 10 }))

    renderPage()
    expect(await screen.findByText('$20')).toBeInTheDocument()
  })

  it('filters the list with the status control without changing the snapshot', async () => {
    await seedMixedTrades()

    renderPage()
    expect(await screen.findByText('4 total')).toBeInTheDocument()

    const status = screen.getByRole('radiogroup', { name: 'Trade status' })
    expect(within(status).getByRole('radio', { name: 'All 4' })).toHaveAttribute(
      'aria-checked',
      'true',
    )

    await userEvent.click(within(status).getByRole('radio', { name: 'Open 2' }))

    expect(screen.getByText('OPENRISK')).toBeInTheDocument()
    expect(screen.getByText('NOSTOP')).toBeInTheDocument()
    expect(screen.queryByText('WIN')).not.toBeInTheDocument()
    expect(screen.queryByText('LOSS')).not.toBeInTheDocument()
    expect(within(snapshotCard()).getByText('4 total')).toBeInTheDocument()
    expect(within(snapshotCard()).getByText('$30')).toBeInTheDocument()
  })

  it('keeps the status control and the filter sheet in sync', async () => {
    await seedMixedTrades()

    renderPage()
    expect(await screen.findByText('4 total')).toBeInTheDocument()

    const status = screen.getByRole('radiogroup', { name: 'Trade status' })
    await userEvent.click(within(status).getByRole('radio', { name: 'Closed 2' }))
    expect(screen.queryByText('OPENRISK')).not.toBeInTheDocument()
    expect(screen.getByText('WIN')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /Filters/ }))
    const sheet = await screen.findByRole('dialog', { name: 'Filters' })
    const sheetStatus = within(sheet).getByRole('radiogroup', { name: 'Status' })
    expect(within(sheetStatus).getByRole('radio', { name: 'Closed' })).toHaveAttribute(
      'aria-checked',
      'true',
    )

    await userEvent.click(within(sheetStatus).getByRole('radio', { name: 'All' }))

    expect(within(status).getByRole('radio', { name: 'All 4' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    expect(screen.getByText('OPENRISK')).toBeInTheDocument()
    expect(screen.getByText('WIN')).toBeInTheDocument()
  })
})

describe('JournalOverviewPage auto-closed trades', () => {
  beforeEach(async () => {
    await clearTrades()
    await updatePreferences({ feesInRisk: true })
  })

  it('shows the auto-closed tag and note and keeps the trade editable', async () => {
    const trade = await createTrade(
      draft({ symbol: 'AUTOCLOSE', targetPrice: 120, autoClose: true }),
    )
    const note = 'Auto-closed AUTOCLOSE at 120 (Target hit).'
    await applyAutoClose(trade.id, {
      level: 120,
      at: Date.now(),
      direction: trade.direction,
      targetPrice: trade.targetPrice,
      stopPrice: trade.stopPrice,
      note,
    })

    renderPage()

    const row = (await screen.findByText('AUTOCLOSE')).closest('li')
    expect(row).not.toBeNull()
    expect(within(row as HTMLElement).getByText(`#${AUTO_CLOSED_TAG}`)).toBeInTheDocument()
    expect(within(row as HTMLElement).getByText('Closed')).toBeInTheDocument()

    const closedTrade = { ...trade, status: 'closed' as const }
    await userEvent.click(
      within(row as HTMLElement).getByRole('button', {
        name: tradeActionLabel('Edit', closedTrade),
      }),
    )
    const dialog = await screen.findByRole('dialog', { name: 'Edit AUTOCLOSE' })
    const notes = within(dialog).getByLabelText('Notes')
    expect(notes).toHaveValue(note)

    await userEvent.clear(notes)
    await userEvent.type(notes, 'Reviewed after auto-close')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }))

    await waitFor(async () => {
      expect((await getTrade(trade.id))?.notes).toBe('Reviewed after auto-close')
    })
  })
})

describe('JournalOverviewPage live prices', () => {
  beforeEach(async () => {
    await clearTrades()
    await updatePreferences({ feesInRisk: true })
  })

  it('shows the live current price and move on open crypto trades', async () => {
    const fetchedAt = Date.now()
    await createTrade(
      draft({
        symbol: 'BTCUSDT',
        market: 'crypto',
        entryPrice: 100,
        binanceSymbol: 'BTCUSDT',
        coingeckoId: null,
      }),
    )
    marketState.prices = new Map<string, ProviderPrice>([
      [
        'binance:BTCUSDT',
        {
          key: 'binance:BTCUSDT',
          symbol: 'BTCUSDT',
          provider: 'binance',
          price: 110,
          fetchedAt,
          sourceTimestamp: null,
        },
      ],
    ])

    renderPage()
    const row = (await screen.findByText('BTCUSDT')).closest('li')
    expect(row).not.toBeNull()
    expect(within(row as HTMLElement).getByText('Current price')).toBeInTheDocument()
    expect(within(row as HTMLElement).getByText('110')).toBeInTheDocument()
    expect(within(row as HTMLElement).getByText('10%')).toHaveClass('text-profit')
  })
})

describe('JournalOverviewPage query states', () => {
  beforeEach(async () => {
    await clearTrades()
  })

  it('shows loading without flashing the empty state while trades load', async () => {
    let release: (() => void) | undefined
    const spy = vi.spyOn(db.trades, 'orderBy').mockImplementationOnce(
      () =>
        ({
          reverse: () => ({
            toArray: () =>
              new Promise<Trade[]>((resolve) => {
                release = () => resolve([])
              }),
          }),
        }) as unknown as ReturnType<typeof db.trades.orderBy>,
    )
    try {
      renderPage()
      await waitFor(() => expect(release).toBeDefined())
      expect(screen.getByText('Loading…')).toBeInTheDocument()
      expect(screen.queryByText('No trades yet')).not.toBeInTheDocument()
      await act(async () => release?.())
      expect(await screen.findByText('No trades yet')).toBeInTheDocument()
    } finally {
      spy.mockRestore()
    }
  })

  it('shows an in-page load error with retry', async () => {
    const spy = vi.spyOn(db.trades, 'orderBy').mockImplementation(() => {
      throw new Error('query failed')
    })
    const user = userEvent.setup()
    try {
      renderPage()
      expect(await screen.findByRole('alert')).toHaveTextContent('Could not load this data.')
      expect(screen.queryByText('No trades yet')).not.toBeInTheDocument()
      spy.mockRestore()
      await user.click(screen.getByRole('button', { name: 'Retry' }))
      expect(await screen.findByText('No trades yet')).toBeInTheDocument()
    } finally {
      spy.mockRestore()
    }
  })
})

describe('JournalOverviewPage persistence feedback', () => {
  beforeEach(async () => {
    await clearTrades()
    await updatePreferences({ feesInRisk: true })
  })

  it('keeps the trade and sheet open with an error when delete fails', async () => {
    const trade = await createTrade(draft({ symbol: 'KEEP' }))
    renderPage()
    await screen.findByText('KEEP')
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: tradeActionLabel('Delete', trade) }))
    const dialog = await screen.findByRole('dialog', { name: 'Delete trade' })
    const spy = vi.spyOn(db.trades, 'delete').mockRejectedValueOnce(new Error('delete failed'))
    try {
      await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
      expect(await within(dialog).findByRole('alert')).toHaveTextContent(
        'Could not delete this trade. Try again.',
      )
      expect(screen.getByRole('dialog', { name: 'Delete trade' })).toBeInTheDocument()
      expect(screen.getByText('KEEP')).toBeInTheDocument()
      expect(await getTrade(trade.id)).toBeDefined()
    } finally {
      spy.mockRestore()
    }
  })
})

describe('JournalOverviewPage sorting', () => {
  beforeEach(async () => {
    await clearTrades()
    await updatePreferences({ feesInRisk: true })
  })

  it('sorts trades from the sort sheet and resets direction to each field default', async () => {
    const now = Date.now()
    await createTrade(
      draft({
        symbol: 'ALPHA',
        status: 'closed',
        exitPrice: 90,
        stopPrice: 95,
        fees: 2,
        openedAt: now - 3 * DAY,
        closedAt: now,
      }),
    )
    await createTrade(
      draft({
        symbol: 'BRAVO',
        status: 'closed',
        exitPrice: 120,
        stopPrice: 95,
        fees: 5,
        openedAt: now - 2 * DAY,
        closedAt: now,
      }),
    )
    await createTrade(
      draft({
        symbol: 'CHARLIE',
        status: 'closed',
        exitPrice: 110,
        stopPrice: 95,
        fees: 1,
        openedAt: now - DAY,
        closedAt: now,
      }),
    )

    renderPage()
    expect(await screen.findByText('CHARLIE')).toBeInTheDocument()

    const symbols = () =>
      within(screen.getByTestId('journal-trades'))
        .getAllByRole('listitem')
        .map(
          (item) =>
            ['ALPHA', 'BRAVO', 'CHARLIE'].find(
              (symbol) => within(item).queryByText(symbol) !== null,
            ) ?? null,
        )

    expect(symbols()).toEqual(['CHARLIE', 'BRAVO', 'ALPHA'])
    await userEvent.click(screen.getByRole('button', { name: 'Sort: Opened, Descending' }))

    const sheet = await screen.findByRole('dialog', { name: 'Sort' })
    expect(within(sheet).getByRole('radio', { name: 'Opened' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    expect(within(sheet).getByRole('radio', { name: 'Descending' })).toHaveAttribute(
      'aria-checked',
      'true',
    )

    await userEvent.click(within(sheet).getByRole('radio', { name: 'Symbol' }))
    expect(symbols()).toEqual(['ALPHA', 'BRAVO', 'CHARLIE'])
    expect(within(sheet).getByRole('radio', { name: 'Ascending' })).toHaveAttribute(
      'aria-checked',
      'true',
    )

    await userEvent.click(within(sheet).getByRole('radio', { name: 'Descending' }))
    expect(symbols()).toEqual(['CHARLIE', 'BRAVO', 'ALPHA'])

    await userEvent.click(within(sheet).getByRole('radio', { name: 'Net PnL' }))
    expect(symbols()).toEqual(['BRAVO', 'CHARLIE', 'ALPHA'])
    expect(within(sheet).getByRole('radio', { name: 'Descending' })).toHaveAttribute(
      'aria-checked',
      'true',
    )

    await userEvent.click(within(sheet).getByRole('button', { name: 'Done' }))
    expect(screen.queryByRole('dialog', { name: 'Sort' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sort: Net PnL, Descending' })).toBeInTheDocument()
  })
})
