import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PriceAlert, PriceAlertDraft } from '@/data/models/price'
import type { Trade, TradeDraft } from '@/data/models/trade'
import {
  createAlert,
  listAlerts,
  replaceAllAlertEvents,
  replaceAllAlerts,
} from '@/data/repositories/alerts.repo'
import { createTrade, getTrade, replaceAllTrades } from '@/data/repositories/trades.repo'
import { SettingsProvider } from '@/features/settings/SettingsProvider'
import { I18nProvider } from '@/i18n/I18nProvider'
import { formatDate } from '@/lib/dates'
import type { SchedulerStatus } from '@/market/scheduler'
import { STALE_MS, type ProviderPrice } from '@/market/types'
import { AlertsPage } from './AlertsPage'

const NOW = 1_700_000_000_000

const priceState = vi.hoisted(() => ({
  prices: new Map<string, ProviderPrice>(),
  status: {
    provider: 'auto',
    activeProvider: null,
    lastSuccessAt: null,
    nextAllowedAt: null,
    monthlyUsage: null,
    error: null,
    priceSource: null,
    unmappedCount: 0,
  } as SchedulerStatus,
}))

vi.mock('@/market/usePrices', () => ({
  usePrices: () => ({
    prices: priceState.prices,
    status: priceState.status,
    refresh: async () => undefined,
  }),
}))

vi.mock('@/market/symbols', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/market/symbols')>()
  return { ...actual, resolveSymbol: async () => [] }
})

function alertDraft(overrides: Partial<PriceAlertDraft> = {}): PriceAlertDraft {
  return {
    kind: 'price',
    symbol: 'BTC',
    binanceSymbol: 'BTCUSDT',
    coingeckoId: 'bitcoin',
    priceMode: 'above',
    level: 68000,
    rangeLow: null,
    rangeHigh: null,
    percent: null,
    percentDirection: null,
    repeat: 'once',
    cooldownMinutes: 60,
    referencePrice: null,
    lastPrice: null,
    armed: true,
    enabled: true,
    note: null,
    lastFiredAt: null,
    ...overrides,
  }
}

async function seedAlert(overrides: Partial<PriceAlertDraft> = {}): Promise<PriceAlert> {
  return createAlert(alertDraft(overrides))
}

function tradeDraft(overrides: Partial<TradeDraft> = {}): TradeDraft {
  return {
    symbol: 'BTC',
    market: 'crypto',
    direction: 'long',
    status: 'open',
    entryPrice: 65000,
    exitPrice: null,
    size: 1,
    leverage: 1,
    stopPrice: 60000,
    targetPrice: 70000,
    fees: 0,
    openedAt: NOW - 3_600_000,
    closedAt: null,
    strategy: null,
    notes: null,
    tags: [],
    autoClose: false,
    binanceSymbol: 'BTCUSDT',
    coingeckoId: null,
    ...overrides,
  }
}

async function seedTrade(overrides: Partial<TradeDraft> = {}): Promise<Trade> {
  return createTrade(tradeDraft(overrides))
}

function ruleLabels(symbol: string, mode: string, value: string) {
  return {
    card: `${symbol} ${mode} alert, ${value}`,
    edit: `Edit ${symbol} ${mode} alert, ${value}`,
    delete: `Delete ${symbol} ${mode} alert, ${value}`,
    pause: `Pause ${symbol} ${mode} alert, ${value}`,
    resume: `Resume ${symbol} ${mode} alert, ${value}`,
  }
}

function tradeAlertLabels(symbol: string, direction: string, openedAt = NOW - 3_600_000) {
  const date = formatDate(openedAt)
  return {
    card: `${symbol} ${direction} trade alert, opened ${date}`,
    edit: `Edit ${symbol} ${direction} trade alert, opened ${date}`,
    delete: `Delete ${symbol} ${direction} trade alert, opened ${date}`,
  }
}

function renderPage(locale: 'en' | 'fa' = 'en') {
  return render(
    <SettingsProvider>
      <I18nProvider preference={locale}>
        <AlertsPage />
      </I18nProvider>
    </SettingsProvider>,
  )
}

afterEach(() => {
  document.documentElement.dir = ''
  document.documentElement.lang = 'en'
})

beforeEach(async () => {
  await replaceAllAlerts([])
  await replaceAllTrades([])
  await replaceAllAlertEvents([])
  priceState.prices = new Map()
  priceState.status = {
    provider: 'auto',
    activeProvider: null,
    lastSuccessAt: null,
    nextAllowedAt: null,
    monthlyUsage: null,
    error: null,
    priceSource: null,
    unmappedCount: 0,
  }
})

describe('AlertsPage rule rows', () => {
  it('lists a rule with its summary and pauses and resumes it', async () => {
    await seedAlert()
    const user = userEvent.setup()
    renderPage()

    expect(await screen.findByText('68,000')).toBeInTheDocument()
    expect(screen.getByText('Above')).toBeInTheDocument()
    const labels = ruleLabels('BTC', 'Above', '68,000')
    expect(screen.getByRole('button', { name: labels.edit })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: labels.pause }))
    await waitFor(async () => {
      expect((await listAlerts())[0]?.enabled).toBe(false)
    })
    expect(await screen.findByText('Paused')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: labels.resume }))
    await waitFor(async () => {
      expect((await listAlerts())[0]?.enabled).toBe(true)
    })
    await waitFor(() => {
      expect(screen.queryByText('Paused')).not.toBeInTheDocument()
    })
  })

  it('shows the live price and distance to the level', async () => {
    priceState.prices = new Map([
      [
        'binance:BTCUSDT',
        {
          key: 'binance:BTCUSDT',
          symbol: 'BTC',
          provider: 'binance',
          price: 64_000,
          fetchedAt: Date.now(),
          sourceTimestamp: null,
        },
      ],
    ])
    await seedAlert()
    renderPage()

    expect(await screen.findByText('64,000')).toBeInTheDocument()
    expect(screen.getByText('Current')).toBeInTheDocument()
    expect(screen.getByText('6.25% away')).toBeInTheDocument()
  })

  it('describes percent and range rules', async () => {
    await seedAlert({
      kind: 'percent',
      priceMode: null,
      level: null,
      percent: 5,
      percentDirection: 'down',
      referencePrice: 68000,
    })
    await seedAlert({
      symbol: 'ETH',
      binanceSymbol: 'ETHUSDT',
      coingeckoId: null,
      priceMode: 'range',
      level: null,
      rangeLow: 2000,
      rangeHigh: 3000,
    })
    renderPage()

    expect(await screen.findByText('5%')).toBeInTheDocument()
    expect(screen.getByText('Down')).toBeInTheDocument()
    expect(await screen.findByText('2,000 – 3,000')).toBeInTheDocument()
    expect(screen.getAllByText('Range')).toHaveLength(2)
  })

  it('shows repeat mode, last fired time and reference price', async () => {
    await seedAlert({
      kind: 'percent',
      priceMode: null,
      level: null,
      percent: 5,
      percentDirection: 'up',
      repeat: 'cooldown',
      referencePrice: 68000,
      lastFiredAt: NOW,
    })
    renderPage()

    expect(await screen.findByText('5%')).toBeInTheDocument()
    expect(screen.getByText('Up')).toBeInTheDocument()
    expect(screen.getByText('Repeat: Cooldown')).toBeInTheDocument()
    expect(screen.getByText(/Last fired/)).toBeInTheDocument()
    expect(screen.getByText('Reference 68,000')).toBeInTheDocument()
  })

  it('opens the rule form when editing a rule', async () => {
    await seedAlert()
    const user = userEvent.setup()
    renderPage()

    await user.click(
      await screen.findByRole('button', { name: ruleLabels('BTC', 'Above', '68,000').edit }),
    )
    expect(await screen.findByRole('dialog', { name: 'Edit BTC alert' })).toBeInTheDocument()
  })

  it('deletes a rule after confirmation', async () => {
    await seedAlert()
    const user = userEvent.setup()
    renderPage()

    await user.click(
      await screen.findByRole('button', { name: ruleLabels('BTC', 'Above', '68,000').delete }),
    )
    expect(await screen.findByRole('dialog', { name: 'Delete alert' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Delete' }))
    await waitFor(async () => {
      expect(await listAlerts()).toHaveLength(0)
    })
    await waitFor(() => {
      expect(screen.queryByText('68,000')).not.toBeInTheDocument()
      expect(screen.getByText('No alert rules yet')).toBeInTheDocument()
    })
  })

  it('deletes a rule from its edit sheet', async () => {
    await seedAlert()
    const user = userEvent.setup()
    renderPage()

    await user.click(
      await screen.findByRole('button', { name: ruleLabels('BTC', 'Above', '68,000').edit }),
    )
    expect(await screen.findByRole('dialog', { name: 'Edit BTC alert' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Delete alert' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(await screen.findByRole('dialog', { name: 'Delete alert' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Delete' }))
    await waitFor(async () => {
      expect(await listAlerts()).toHaveLength(0)
    })
  })

  it('renders the new alert action inside the rules region', () => {
    renderPage()

    const region = screen.getByTestId('alerts-rules')
    expect(region).toContainElement(screen.getByRole('button', { name: 'New alert' }))
  })

  it('lists open trade levels and opens the trade form', async () => {
    await seedTrade()
    const user = userEvent.setup()
    renderPage()

    expect(await screen.findByText('Target 70,000 · Stop 60,000')).toBeInTheDocument()
    expect(screen.getByText('Journal trade')).toBeInTheDocument()
    const labels = tradeAlertLabels('BTC', 'Long')
    expect(screen.queryByRole('button', { name: /^Pause BTC/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: labels.delete })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: labels.edit }))
    expect(await screen.findByRole('dialog', { name: 'Edit BTC' })).toBeInTheDocument()
  })

  it('deletes a trade alert by clearing its levels', async () => {
    const trade = await seedTrade()
    const user = userEvent.setup()
    renderPage()

    await user.click(
      await screen.findByRole('button', { name: tradeAlertLabels('BTC', 'Long').delete }),
    )
    expect(await screen.findByRole('dialog', { name: 'Delete trade alert?' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Delete alert' }))
    await waitFor(async () => {
      expect(await getTrade(trade.id)).toMatchObject({
        targetPrice: null,
        stopPrice: null,
        status: 'open',
      })
    })
    await waitFor(() => {
      expect(screen.queryByText('Journal trade')).not.toBeInTheDocument()
    })
  })

  it('shows a single trade level when only one is set', async () => {
    await seedTrade({ stopPrice: null })
    renderPage()

    expect(await screen.findByText('Target 70,000')).toBeInTheDocument()
    expect(screen.queryByText(/Stop 60,000/)).not.toBeInTheDocument()
  })

  it('ignores closed trades and open trades without levels', async () => {
    await seedTrade({
      symbol: 'ETH',
      status: 'closed',
      exitPrice: 70000,
      closedAt: NOW,
      binanceSymbol: 'ETHUSDT',
    })
    await seedTrade({
      symbol: 'SOL',
      stopPrice: null,
      targetPrice: null,
      binanceSymbol: 'SOLUSDT',
    })
    renderPage()

    await screen.findByText('No alert rules yet')
    expect(screen.queryByText('Journal trade')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: tradeAlertLabels('ETH', 'Long').edit }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: tradeAlertLabels('SOL', 'Long').edit }),
    ).not.toBeInTheDocument()
  })

  it('shows only watchable open crypto trades with levels and a mapping', async () => {
    await seedTrade({ symbol: 'WATCH', binanceSymbol: 'WATCHUSDT' })
    await seedTrade({ symbol: 'SAMPLE', binanceSymbol: 'SAMPLEUSDT', isSample: true })
    await seedTrade({ symbol: 'FOREX', market: 'forex', binanceSymbol: 'EURUSDX' })
    await seedTrade({ symbol: 'UNMAPPED', binanceSymbol: null, coingeckoId: null })
    await seedTrade({
      symbol: 'CLOSED',
      status: 'closed',
      exitPrice: 70000,
      closedAt: NOW,
      binanceSymbol: 'CLOSEDUSDT',
    })
    renderPage()

    const rules = screen.getByTestId('alerts-rules')
    expect(await within(rules).findByText('WATCH')).toBeInTheDocument()
    expect(within(rules).getAllByText('Journal trade')).toHaveLength(1)
    expect(within(rules).queryByText('SAMPLE')).not.toBeInTheDocument()
    expect(within(rules).queryByText('FOREX')).not.toBeInTheDocument()
    expect(within(rules).queryByText('UNMAPPED')).not.toBeInTheDocument()
    expect(within(rules).queryByText('CLOSED')).not.toBeInTheDocument()
    expect(
      within(rules).queryByRole('button', {
        name: tradeAlertLabels('SAMPLE', 'Long').edit,
      }),
    ).not.toBeInTheDocument()
  })

  it('gives same-symbol rule rows and actions unique accessible names', async () => {
    await seedAlert()
    await seedAlert({
      symbol: 'BTC',
      priceMode: 'below',
      level: 60000,
    })
    renderPage()

    expect(await screen.findByText('60,000')).toBeInTheDocument()
    const above = ruleLabels('BTC', 'Above', '68,000')
    const below = ruleLabels('BTC', 'Below', '60,000')
    const articles = screen.getAllByRole('article')
    expect(articles).toHaveLength(2)
    expect(new Set(articles.map((article) => article.getAttribute('aria-label'))).size).toBe(2)
    expect(screen.getByRole('article', { name: above.card })).toBeInTheDocument()
    expect(screen.getByRole('article', { name: below.card })).toBeInTheDocument()
    for (const labels of [above, below]) {
      expect(screen.getByRole('button', { name: labels.edit })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: labels.delete })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: labels.pause })).toBeInTheDocument()
    }
  })

  it('gives same-symbol trade alerts unique accessible names by direction', async () => {
    await seedTrade()
    await seedTrade({ direction: 'short', stopPrice: 70000, targetPrice: 60000 })
    renderPage()

    expect(await screen.findByText('Target 70,000 · Stop 60,000')).toBeInTheDocument()
    expect(screen.getByText('Target 60,000 · Stop 70,000')).toBeInTheDocument()
    const longLabels = tradeAlertLabels('BTC', 'Long')
    const shortLabels = tradeAlertLabels('BTC', 'Short')
    expect(screen.getByRole('article', { name: longLabels.card })).toBeInTheDocument()
    expect(screen.getByRole('article', { name: shortLabels.card })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: longLabels.edit })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: shortLabels.edit })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: longLabels.delete })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: shortLabels.delete })).toBeInTheDocument()
  })
})

describe('AlertsPage rule truth and notes', () => {
  it('marks an old cached quote as stale and hides misleading distance', async () => {
    priceState.prices = new Map([
      [
        'binance:BTCUSDT',
        {
          key: 'binance:BTCUSDT',
          symbol: 'BTC',
          provider: 'binance',
          price: 64_000,
          fetchedAt: Date.now() - STALE_MS - 1_000,
          sourceTimestamp: null,
        },
      ],
    ])
    await seedAlert()
    renderPage()

    expect(await screen.findByText('Stale · last known')).toBeInTheDocument()
    expect(screen.getByText('64,000')).toBeInTheDocument()
    expect(screen.queryByText('Current')).not.toBeInTheDocument()
    expect(screen.queryByText(/away/)).not.toBeInTheDocument()
  })

  it('shows the saved rule note on an active rule row', async () => {
    await seedAlert({ note: 'Watch the breakout' })
    renderPage()

    const note = await screen.findByText('Watch the breakout')
    expect(note).toBeInTheDocument()
    expect(note).toHaveClass('break-words', '[overflow-wrap:anywhere]')
  })

  it('shows stale labels on open trade alert rows too', async () => {
    priceState.prices = new Map([
      [
        'binance:BTCUSDT',
        {
          key: 'binance:BTCUSDT',
          symbol: 'BTC',
          provider: 'binance',
          price: 64_000,
          fetchedAt: Date.now() - STALE_MS - 1_000,
          sourceTimestamp: null,
        },
      ],
    ])
    await seedTrade()
    renderPage()

    expect(await screen.findByText('Stale · last known')).toBeInTheDocument()
    expect(screen.queryByText('Current')).not.toBeInTheDocument()
  })
})
