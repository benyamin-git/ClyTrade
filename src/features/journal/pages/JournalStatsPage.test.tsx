import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SettingsI18nBridge } from '@/app/SettingsI18nBridge'
import { db } from '@/data/db'
import type { Trade, TradeDraft } from '@/data/models/trade'
import { clearTrades, createTrade } from '@/data/repositories/trades.repo'
import { PreferencesGate } from '@/features/settings/components/PreferencesGate'
import { SettingsProvider } from '@/features/settings/SettingsProvider'
import { formatDate } from '@/lib/dates'
import { JournalStatsPage } from './JournalStatsPage'

const DAY = 86_400_000

function closedDraft(
  symbol: string,
  market: TradeDraft['market'],
  exitPrice = 110,
  closedAt = Date.now() - DAY,
): TradeDraft {
  const openedAt = closedAt - 3_600_000
  return {
    symbol,
    market,
    direction: 'long',
    status: 'closed',
    entryPrice: 100,
    exitPrice,
    size: 1,
    leverage: 10,
    stopPrice: 95,
    targetPrice: 120,
    fees: 0,
    openedAt,
    closedAt,
    strategy: null,
    notes: null,
    tags: [],
  }
}

function openDraft(symbol: string, market: TradeDraft['market']): TradeDraft {
  return {
    symbol,
    market,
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
  }
}

function renderPage() {
  render(
    <SettingsProvider>
      <SettingsI18nBridge>
        <PreferencesGate>
          <JournalStatsPage />
        </PreferencesGate>
      </SettingsI18nBridge>
    </SettingsProvider>,
  )
}

function curveCard(): HTMLElement {
  const heading = screen.getByRole('heading', { name: 'Equity curve' })
  return heading.closest('section') as HTMLElement
}

function statFor(label: string): HTMLElement {
  return screen.getByText(label).parentElement as HTMLElement
}

describe('JournalStatsPage filters', () => {
  beforeEach(async () => {
    await clearTrades()
  })

  it('scopes stats to the selected market', async () => {
    await createTrade(closedDraft('BTCUSDT', 'crypto'))
    await createTrade(closedDraft('AAPL', 'stocks'))

    renderPage()
    expect(await screen.findAllByText('2 closed · 0 open')).toHaveLength(2)

    await userEvent.click(screen.getByRole('button', { name: 'Filters' }))
    await userEvent.click(screen.getByRole('button', { name: /Market/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Stocks' }))

    await waitFor(() => {
      expect(within(curveCard()).getByText('1 closed · 0 open')).toBeInTheDocument()
    })
  })

  it('narrows the headline numbers with an outcome filter', async () => {
    await createTrade(closedDraft('BTCUSDT', 'crypto', 110))
    await createTrade(closedDraft('AAPL', 'stocks', 90))

    renderPage()
    expect(await screen.findAllByText('2 closed · 0 open')).toHaveLength(2)
    expect(screen.getByText('1W · 1L · 0BE')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Filters' }))
    await userEvent.click(screen.getByRole('button', { name: /Outcome/ }))
    await userEvent.click(screen.getByRole('radio', { name: 'Wins' }))

    await waitFor(() => {
      expect(within(curveCard()).getByText('1 closed · 0 open')).toBeInTheDocument()
    })
    expect(screen.getByText('1W · 0L · 0BE')).toBeInTheDocument()
  })

  it('shows the filtered-empty state when a filter matches no trades', async () => {
    await createTrade(closedDraft('BTCUSDT', 'crypto', 110))

    renderPage()
    expect(await screen.findAllByText('1 closed · 0 open')).toHaveLength(2)

    await userEvent.click(screen.getByRole('button', { name: 'Filters' }))
    await userEvent.click(screen.getByRole('button', { name: /Outcome/ }))
    await userEvent.click(screen.getByRole('radio', { name: 'Losses' }))

    expect(await screen.findByText('No trades match your filters')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Clear all' }).length).toBeGreaterThan(0)
  })

  it('counts open trades in the toolbar and the curve footer', async () => {
    await createTrade(closedDraft('BTCUSDT', 'crypto'))
    await createTrade(openDraft('ETHUSDT', 'crypto'))

    renderPage()

    expect(await screen.findAllByText('1 closed · 1 open')).toHaveLength(2)
  })

  it('guides an empty journal to the overview instead of suggesting closing a trade', async () => {
    renderPage()

    expect(await screen.findByText('No trades yet')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to Journal overview' })).toHaveAttribute(
      'href',
      '#/journal/overview',
    )
    expect(
      screen.queryByText('Close a trade in the Journal overview or widen the time range.'),
    ).not.toBeInTheDocument()
  })

  it('explains open-only journals instead of showing a filter no-match state', async () => {
    await createTrade(openDraft('ETHUSDT', 'crypto'))

    renderPage()

    expect(await screen.findByText('No closed trades yet')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to Journal overview' })).toBeInTheDocument()
    expect(screen.queryByText('No trades match your filters')).not.toBeInTheDocument()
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

  it('marks the money stats with the selected currency', async () => {
    await createTrade(closedDraft('BTCUSDT', 'crypto'))

    renderPage()
    const averageWinLoss = (await screen.findByText('Average win / loss'))
      .parentElement as HTMLElement
    expect(within(averageWinLoss).getByText('$10.00')).toBeInTheDocument()
    expect(within(averageWinLoss).getByText('—')).toBeInTheDocument()

    const bestWorst = statFor('Best / worst')
    expect(within(bestWorst).getAllByText('$10.00')).toHaveLength(2)
  })

  it('resets the time range to the preference default with Clear all', async () => {
    await createTrade(closedDraft('BTCUSDT', 'crypto'))

    renderPage()
    expect(await screen.findAllByText('1 closed · 0 open')).toHaveLength(2)

    const timeRange = screen.getByRole('radiogroup', { name: 'Time range' })
    await userEvent.click(within(timeRange).getByRole('radio', { name: '7D' }))
    expect(within(timeRange).getByRole('radio', { name: '7D' })).toHaveAttribute(
      'aria-checked',
      'true',
    )

    await userEvent.click(screen.getByRole('button', { name: /Filters/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Clear all' }))

    expect(within(timeRange).getByRole('radio', { name: '30D' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
  })

  it('places the time range below the filter row', async () => {
    await createTrade(closedDraft('BTCUSDT', 'crypto'))

    renderPage()
    await screen.findAllByText('1 closed · 0 open')

    const filterBar = screen.getByRole('button', { name: 'Filters' }).parentElement as HTMLElement
    const timeRange = screen.getByRole('radiogroup', { name: 'Time range' })
    expect(filterBar).not.toContainElement(timeRange)
    expect(
      filterBar.compareDocumentPosition(timeRange) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })
})

describe('JournalStatsPage curve and performance strip', () => {
  beforeEach(async () => {
    await clearTrades()
  })

  it('shows the period and net PnL in the curve header', async () => {
    await createTrade(closedDraft('BTCUSDT', 'crypto'))

    renderPage()
    await screen.findAllByText('1 closed · 0 open')

    const period = within(curveCard()).getByText('Last 30 days')
    const actions = period.parentElement as HTMLElement
    expect(within(actions).getByText('$10.00')).toBeInTheDocument()
  })

  it('renders the five performance cells', async () => {
    await createTrade(closedDraft('BTCUSDT', 'crypto'))

    renderPage()
    await screen.findByText('Average win / loss')

    expect(screen.getByText('Win rate')).toBeInTheDocument()
    expect(screen.getByText('Profit factor')).toBeInTheDocument()
    expect(screen.getByText('Average R')).toBeInTheDocument()
    expect(screen.getByText('Average win / loss')).toBeInTheDocument()
    expect(screen.getByText('Best / worst')).toBeInTheDocument()
    expect(screen.getByText('Across trades with R')).toBeInTheDocument()
    expect(screen.getByText('1W · 0L · 0BE')).toBeInTheDocument()
    expect(screen.getByText('1 closed trade')).toBeInTheDocument()
    expect(screen.getByText('Closed trades')).toBeInTheDocument()
  })

  it('labels the equity curve table time column as closed time', async () => {
    await createTrade(closedDraft('BTCUSDT', 'crypto'))

    renderPage()
    await screen.findAllByText('1 closed · 0 open')

    const table = within(curveCard()).getByRole('table')
    expect(within(table).getByRole('columnheader', { name: 'Closed' })).toBeInTheDocument()
    expect(within(table).queryByRole('columnheader', { name: 'Opened' })).not.toBeInTheDocument()
  })

  it('keeps a single time-range radiogroup while the sheet is closed', async () => {
    await createTrade(closedDraft('BTCUSDT', 'crypto'))

    renderPage()
    await screen.findAllByText('1 closed · 0 open')

    expect(screen.getAllByRole('radiogroup', { name: 'Time range' })).toHaveLength(1)
  })

  it('updates the curve footer when the range changes', async () => {
    const older = Date.now() - 10 * DAY
    const newer = Date.now() - 2 * DAY
    await createTrade(closedDraft('OLDER', 'crypto', 110, older))
    await createTrade(closedDraft('NEWER', 'crypto', 110, newer))

    renderPage()
    await screen.findAllByText('2 closed · 0 open')

    const footer = curveCard().querySelector('footer') as HTMLElement
    expect(
      within(footer).getByText(`${formatDate(older)} – ${formatDate(newer)}`),
    ).toBeInTheDocument()

    const timeRange = screen.getByRole('radiogroup', { name: 'Time range' })
    await userEvent.click(within(timeRange).getByRole('radio', { name: '7D' }))

    await waitFor(() => {
      expect(within(footer).getByText(formatDate(newer))).toBeInTheDocument()
    })
    expect(within(footer).queryByText(formatDate(older))).not.toBeInTheDocument()
    expect(within(curveCard()).getByText('Last 7 days')).toBeInTheDocument()
  })
})
