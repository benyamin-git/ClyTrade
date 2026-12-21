import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Trade } from '@/data/models/trade'
import { I18nProvider } from '@/i18n/I18nProvider'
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

function renderPersianList() {
  const rows = toTradeRows([closedTrade], true)
  return render(
    <I18nProvider preference="fa">
      <div dir="rtl">
        <JournalTradeList
          rows={rows}
          currency="USD"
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
          onEdit={onEdit}
          onDelete={() => undefined}
        />
      </I18nProvider>,
    )

    await userEvent.click(screen.getByText('BTCUSDT'))
    expect(onEdit).not.toHaveBeenCalled()

    const editButton = screen.getByRole('button', { name: 'Edit BTCUSDT' })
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
          onEdit={() => undefined}
          onDelete={() => undefined}
        />
      </I18nProvider>,
    )

    const row = screen.getAllByRole('listitem')[0]!
    const card = within(row).getByRole('article')
    const header = card.querySelector('header')
    expect(header).not.toBeNull()
    expect(header).toContainElement(screen.getByRole('button', { name: 'Edit BTCUSDT' }))
    expect(header).toContainElement(screen.getByRole('button', { name: 'Delete BTCUSDT' }))

    const metrics = card.querySelector('dl')
    expect(metrics).not.toBeNull()
    expect(metrics?.parentElement).toBe(card)
    expect(metrics).toHaveClass('grid-cols-2', 'sm:grid-cols-4')

    const footer = card.querySelector('footer')
    expect(footer).not.toBeNull()
    expect(footer?.parentElement).toBe(card)
    expect(footer).toContainElement(within(card).getByText('private thesis details'))
    expect(footer).toContainElement(within(card).getByText('Breakout'))
    expect(footer).toContainElement(within(card).getByText('#scalp'))
  })
})
