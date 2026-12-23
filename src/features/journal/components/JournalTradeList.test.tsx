import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Trade } from '@/data/models/trade'
import { I18nProvider } from '@/i18n/I18nProvider'
import { formatDate } from '@/lib/dates'
import { STALE_MS, type ProviderPrice } from '@/market/types'
import { toTradeRows } from '../logic/tradeRows'
import { JournalTradeList } from './JournalTradeList'

const closedTrade: Trade = {
  id: 'trade-1',
  symbol: 'BTCUSDT',
  market: 'crypto',
  direction: 'long',
  status: 'closed',
  entryPrice: 100,
  exitPrice: 110,
  size: 1,
  leverage: 5,
  stopPrice: 95,
  targetPrice: 120,
  fees: 2,
  openedAt: 1_700_000_000_000,
  closedAt: 1_700_000_100_000,
  strategy: null,
  notes: null,
  tags: [],
  autoClose: false,
  binanceSymbol: null,
  coingeckoId: null,
  createdAt: 1_700_000_000_000,
  updatedAt: 1_700_000_000_000,
}

const openTrade: Trade = {
  ...closedTrade,
  id: 'trade-2',
  status: 'open',
  exitPrice: null,
  closedAt: null,
  binanceSymbol: 'BTCUSDT',
  coingeckoId: 'bitcoin',
}

function quote(price: number, fetchedAt: number): ProviderPrice {
  return {
    key: 'binance:BTCUSDT',
    symbol: 'BTCUSDT',
    provider: 'binance',
    price,
    fetchedAt,
    sourceTimestamp: null,
  }
}

function tradeLabels(trade: Trade) {
  const side = trade.direction === 'long' ? 'Long' : 'Short'
  const status = trade.status === 'open' ? 'Open' : 'Closed'
  const date = formatDate(trade.openedAt)
  return {
    card: `${trade.symbol} ${side} trade, ${status}, opened ${date}`,
    edit: `Edit ${trade.symbol} ${side} trade, ${status}, opened ${date}`,
    delete: `Delete ${trade.symbol} ${side} trade, ${status}, opened ${date}`,
  }
}

function renderTrade(
  trade: Trade,
  options: { prices?: Map<string, ProviderPrice>; now?: number } = {},
) {
  return render(
    <I18nProvider preference="en">
      <JournalTradeList
        rows={toTradeRows([trade], true)}
        currency="USD"
        prices={options.prices ?? new Map()}
        now={options.now ?? 0}
        onEdit={() => undefined}
        onDelete={() => undefined}
      />
    </I18nProvider>,
  )
}

function renderPersianList() {
  const rows = toTradeRows([closedTrade], true)
  return render(
    <I18nProvider preference="fa">
      <div dir="rtl">
        <JournalTradeList
          rows={rows}
          currency="USD"
          prices={new Map()}
          now={0}
          onEdit={() => undefined}
          onDelete={() => undefined}
        />
      </div>
    </I18nProvider>,
  )
}

describe('JournalTradeList', () => {
  it('edits only from the edit action, not from the card body', async () => {
    const trade: Trade = {
      ...closedTrade,
      notes: 'private thesis details',
      strategy: 'Breakout',
      tags: ['scalp'],
    }
    const onEdit = vi.fn<(item: Trade) => void>()
    render(
      <I18nProvider preference="en">
        <JournalTradeList
          rows={toTradeRows([trade], true)}
          currency="USD"
          prices={new Map()}
          now={0}
          onEdit={onEdit}
          onDelete={() => undefined}
        />
      </I18nProvider>,
    )

    await userEvent.click(screen.getByText('BTCUSDT'))
    expect(onEdit).not.toHaveBeenCalled()

    const editButton = screen.getByRole('button', { name: tradeLabels(trade).edit })
    expect(editButton).not.toHaveAccessibleName(/private thesis/)
    expect(editButton).not.toHaveAccessibleName(/Breakout/)
    await userEvent.click(editButton)
    expect(onEdit).toHaveBeenCalledTimes(1)
    expect(onEdit.mock.calls[0]?.[0]).toMatchObject({ id: 'trade-1' })
  })

  it('keeps Persian metric cells RTL and isolates only the numeric content in LTR spans', () => {
    const { container } = renderPersianList()
    const list = container.querySelector('dl')
    expect(list).not.toBeNull()

    for (const label of ['ورود', 'خروج', 'تارگت', 'حد ضرر']) {
      const term = within(list as HTMLElement).getByText(label)
      const value = term.parentElement?.querySelector('dd')
      expect(value).not.toBeNull()
      expect(value).not.toHaveAttribute('dir')
      expect(value?.closest('[dir]')).toHaveAttribute('dir', 'rtl')

      const numeric = value?.querySelector('span[dir="ltr"]')
      expect(numeric).not.toBeNull()
      expect(numeric?.textContent).not.toBe('')
    }
  })

  it('places actions in the identity header with full-width metrics and details', () => {
    const trade: Trade = {
      ...closedTrade,
      notes: 'private thesis details',
      strategy: 'Breakout',
      tags: ['scalp'],
    }
    render(
      <I18nProvider preference="en">
        <JournalTradeList
          rows={toTradeRows([trade], true)}
          currency="USD"
          prices={new Map()}
          now={0}
          onEdit={() => undefined}
          onDelete={() => undefined}
        />
      </I18nProvider>,
    )

    const row = screen.getAllByRole('listitem')[0]!
    const card = within(row).getByRole('article')
    const header = card.querySelector('header')
    expect(header).not.toBeNull()
    expect(header).toContainElement(screen.getByRole('button', { name: tradeLabels(trade).edit }))
    expect(header).toContainElement(screen.getByRole('button', { name: tradeLabels(trade).delete }))

    const metrics = card.querySelector('dl')
    expect(metrics).not.toBeNull()
    expect(metrics?.parentElement).toBe(card)
    expect(metrics).toHaveClass('grid-cols-2', 'sm:grid-cols-4')

    const footer = card.querySelector('footer')
    expect(footer).not.toBeNull()
    expect(footer?.parentElement).toBe(card)
    const note = within(card).getByText('private thesis details')
    expect(footer).toContainElement(note)
    expect(note).toHaveClass('break-words', '[overflow-wrap:anywhere]')
    const strategy = within(card).getByText('Breakout')
    expect(footer).toContainElement(strategy)
    expect(strategy).toHaveClass(
      'max-w-full',
      'min-h-6',
      'text-start',
      'whitespace-normal',
      'break-words',
    )
    expect(footer).toContainElement(within(card).getByText('#scalp'))
  })

  it('gives same-symbol cards and actions unique accessible names', () => {
    const longTrade: Trade = closedTrade
    const shortTrade: Trade = {
      ...closedTrade,
      id: 'trade-3',
      direction: 'short',
      openedAt: closedTrade.openedAt + 86_400_000,
    }
    render(
      <I18nProvider preference="en">
        <JournalTradeList
          rows={toTradeRows([longTrade, shortTrade], true)}
          currency="USD"
          prices={new Map()}
          now={0}
          onEdit={() => undefined}
          onDelete={() => undefined}
        />
      </I18nProvider>,
    )

    const articles = screen.getAllByRole('article')
    expect(articles).toHaveLength(2)
    expect(new Set(articles.map((article) => article.getAttribute('aria-label'))).size).toBe(2)
    expect(screen.getByRole('article', { name: tradeLabels(longTrade).card })).toBeInTheDocument()
    expect(screen.getByRole('article', { name: tradeLabels(shortTrade).card })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: tradeLabels(longTrade).edit })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: tradeLabels(shortTrade).edit })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: tradeLabels(longTrade).delete })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: tradeLabels(shortTrade).delete })).toBeInTheDocument()
  })

  it('shows net PnL and R on the first line and entry/exit moves on closed trades', () => {
    renderTrade(closedTrade)

    expect(screen.getByText('$8')).toHaveClass('text-profit')
    expect(screen.getByText('1.14R')).toHaveClass('text-profit')

    const entryLabel = screen.getByText('Entry')
    expect(entryLabel.parentElement).toHaveTextContent('100')

    const exitLabel = screen.getByText('Exit')
    expect(exitLabel.parentElement).toHaveTextContent('110')
    expect(exitLabel.parentElement).toHaveTextContent('10%')
    expect(within(exitLabel.parentElement!).getByText('10%')).toHaveClass('text-profit')
    expect(screen.queryByText('Current price')).not.toBeInTheDocument()
  })

  it('shows the live current price and direction-adjusted move on open crypto trades', () => {
    const fetchedAt = Date.now()
    renderTrade(openTrade, {
      prices: new Map([['binance:BTCUSDT', quote(110, fetchedAt)]]),
      now: fetchedAt + 1000,
    })

    expect(screen.getByText('$8')).toHaveClass('text-profit')
    expect(screen.getByText('1.14R')).toHaveClass('text-profit')

    const label = screen.getByText('Current price')
    expect(label.parentElement).toHaveTextContent('110')
    expect(label.parentElement).toHaveTextContent('10%')
    expect(screen.getByText('10%')).toHaveClass('text-profit')
  })

  it('shows a favorable move as profit for short trades', () => {
    const fetchedAt = Date.now()
    renderTrade(
      { ...openTrade, direction: 'short' },
      {
        prices: new Map([['binance:BTCUSDT', quote(90, fetchedAt)]]),
        now: fetchedAt + 1000,
      },
    )

    expect(screen.getByText('10%')).toHaveClass('text-profit')
  })

  it('labels a stale quote as stale and still shows its price', () => {
    const fetchedAt = 1_000_000
    renderTrade(openTrade, {
      prices: new Map([['binance:BTCUSDT', quote(110, fetchedAt)]]),
      now: fetchedAt + STALE_MS + 1,
    })

    expect(screen.getByText('Stale')).toBeInTheDocument()
    expect(screen.getByText('110')).toBeInTheDocument()
  })

  it('uses neutral metric styling for stale open trades without hiding values', () => {
    const fetchedAt = 1_000_000
    renderTrade(openTrade, {
      prices: new Map([['binance:BTCUSDT', quote(110, fetchedAt)]]),
      now: fetchedAt + STALE_MS + 1,
    })

    expect(screen.getByText('Stale')).toBeInTheDocument()
    const pnl = screen.getByText('$8')
    expect(pnl).toHaveClass('text-on-surface-variant')
    expect(pnl).not.toHaveClass('text-profit')
    expect(pnl).not.toHaveClass('text-loss')
    const rMultiple = screen.getByText('1.14R')
    expect(rMultiple).toHaveClass('text-on-surface-variant')
    expect(rMultiple).not.toHaveClass('text-profit')
    expect(rMultiple).not.toHaveClass('text-loss')
    const move = screen.getByText('10%')
    expect(move).toHaveClass('text-on-surface-variant')
    expect(move).not.toHaveClass('text-profit')
    expect(move).not.toHaveClass('text-loss')
  })

  it('shows a dash for an open trade without a quote on the first line and current price', () => {
    renderTrade(openTrade)

    const label = screen.getByText('Current price')
    expect(label.parentElement).toHaveTextContent('—')
    const card = screen.getByRole('article')
    const firstLine = card.querySelector('dl')?.previousElementSibling
    expect(firstLine?.querySelectorAll('p')).toHaveLength(2)
    expect(firstLine).toHaveTextContent('—')
  })

  it('shows exit with its move on closed trades and current price with a dash on unpriced open trades', () => {
    const fetchedAt = Date.now()
    const prices = new Map([['binance:BTCUSDT', quote(110, fetchedAt)]])

    const closed = renderTrade(closedTrade, { prices, now: fetchedAt })
    expect(screen.queryByText('Current price')).not.toBeInTheDocument()
    expect(screen.getByText('Exit')).toBeInTheDocument()
    closed.unmount()

    renderTrade({ ...openTrade, market: 'stocks' }, { prices, now: fetchedAt })
    const label = screen.getByText('Current price')
    expect(label.parentElement).toHaveTextContent('—')
  })
})
