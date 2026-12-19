import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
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
  it('gives the whole-card edit button a concise accessible name', () => {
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

    const cardButton = screen.getByRole('button', {
      name: 'Edit BTCUSDT trade, Long, Closed',
    })
    expect(cardButton).toBeInTheDocument()
    expect(cardButton).not.toHaveAccessibleName(/Breakout/)
    expect(cardButton).not.toHaveAccessibleName(/private thesis/)
    expect(cardButton).not.toHaveAccessibleName(/scalp/)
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
})
