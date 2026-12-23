import { act, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SettingsI18nBridge } from '@/app/SettingsI18nBridge'
import type { Market } from '@/data/models/market'
import { DEFAULT_PREFERENCES } from '@/data/models/settings'
import type { Trade, TradeDraft } from '@/data/models/trade'
import { clearSettings, setPreferences } from '@/data/repositories/settings.repo'
import {
  applyAutoClose,
  clearTrades,
  createTrade,
  listTrades,
} from '@/data/repositories/trades.repo'
import { PreferencesGate } from '@/features/settings/components/PreferencesGate'
import { SettingsProvider } from '@/features/settings/SettingsProvider'
import { chooseOption } from '@/test/chooseOption'
import type { SymbolCandidate } from '@/market/symbols'
import { STALE_MS, type ProviderPrice } from '@/market/types'
import { formatTime } from '@/lib/dates'
import { useSymbolMappingSync } from '@/market/useSymbolMappingSync'
import { TradeFormSheet } from './TradeFormSheet'

const symbolState = vi.hoisted(() => ({
  bySymbol: new Map<string, SymbolCandidate[]>(),
}))

const priceState = vi.hoisted(() => ({
  prices: new Map<string, ProviderPrice>(),
  keys: new Set<string>(),
  reasons: new Set<string>(),
}))

vi.mock('@/market/symbols', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/market/symbols')>()
  return {
    ...actual,
    resolveSymbol: async (input: string) =>
      symbolState.bySymbol.get(input.trim().toUpperCase()) ?? [],
  }
})

vi.mock('@/market/usePrices', () => ({
  usePrices: (refs: readonly { key: string }[], reason: string) => {
    for (const ref of refs) priceState.keys.add(ref.key)
    priceState.reasons.add(reason)
    return {
      prices: priceState.prices,
      status: {
        provider: 'auto',
        activeProvider: null,
        lastSuccessAt: null,
        nextAllowedAt: null,
        monthlyUsage: null,
        error: null,
      },
      refresh: async () => undefined,
    }
  },
}))

beforeEach(() => {
  symbolState.bySymbol.clear()
  priceState.prices.clear()
  priceState.keys.clear()
  priceState.reasons.clear()
})

function makeTrade(market: Market, overrides: Partial<Trade> = {}): Trade {
  return {
    id: 'trade-1',
    symbol: 'BTCUSDT',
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
    autoClose: false,
    binanceSymbol: null,
    coingeckoId: null,
    createdAt: 1,
    updatedAt: 1,
    ...overrides,
  }
}

function binanceCandidate(overrides: Partial<SymbolCandidate> = {}): SymbolCandidate {
  return {
    provider: 'binance',
    priceId: 'BTCUSDT',
    symbol: 'BTCUSDT',
    name: null,
    quote: 'USDT',
    rank: null,
    binanceSymbol: 'BTCUSDT',
    coingeckoId: null,
    ...overrides,
  }
}

function coinGeckoCandidate(overrides: Partial<SymbolCandidate> = {}): SymbolCandidate {
  return binanceCandidate({
    provider: 'coingecko',
    priceId: 'bitcoin',
    symbol: 'BTC',
    name: 'Bitcoin',
    quote: null,
    rank: 1,
    binanceSymbol: 'BTCUSDT',
    coingeckoId: 'bitcoin',
    ...overrides,
  })
}

function coinGeckoOnlyCandidate(): SymbolCandidate {
  return coinGeckoCandidate({ binanceSymbol: null })
}

function ethereumCandidate(): SymbolCandidate {
  return binanceCandidate({
    priceId: 'ETHUSDT',
    symbol: 'ETHUSDT',
    binanceSymbol: 'ETHUSDT',
  })
}

function freshPrice(overrides: Partial<ProviderPrice> = {}): ProviderPrice {
  return {
    key: 'binance:BTCUSDT',
    symbol: 'BTC',
    provider: 'binance',
    price: 68000,
    fetchedAt: Date.now(),
    sourceTimestamp: null,
    ...overrides,
  }
}

async function seedTrade(overrides: Partial<TradeDraft> = {}): Promise<Trade> {
  return createTrade({
    symbol: 'BTCUSDT',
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
    autoClose: false,
    binanceSymbol: null,
    coingeckoId: null,
    ...overrides,
  })
}

async function savedTrades(): Promise<Trade[]> {
  await waitFor(async () => {
    expect(await listTrades()).toHaveLength(1)
  })
  return listTrades()
}

async function saveNewTrade(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Add trade' }))
  return savedTrades()
}

async function saveChanges(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Save changes' }))
  return savedTrades()
}

function renderForm(
  trade: Trade | null,
  onSaved?: () => void,
  onClose: () => void = () => undefined,
) {
  return render(
    <SettingsProvider>
      <SettingsI18nBridge>
        <PreferencesGate>
          <TradeFormSheet trade={trade} onClose={onClose} onSaved={onSaved} />
        </PreferencesGate>
      </SettingsI18nBridge>
    </SettingsProvider>,
  )
}

describe('TradeFormSheet market field', () => {
  beforeEach(async () => {
    await clearSettings()
  })

  it('prefills the market from preferences for a new trade', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, defaultMarket: 'forex' })
    renderForm(null)

    expect(await screen.findByLabelText('Market')).toHaveTextContent('Forex')
  })

  it('shows the market of an existing trade', async () => {
    renderForm(makeTrade('stocks'))

    expect(await screen.findByLabelText('Market')).toHaveTextContent('Stocks')
  })
})

describe('TradeFormSheet validation', () => {
  beforeEach(async () => {
    await clearSettings()
    await clearTrades()
  })

  async function fillRequiredFields() {
    await userEvent.type(await screen.findByLabelText('Symbol'), 'ETHUSDT')
    await userEvent.type(screen.getByLabelText('Entry price'), '100')
    await userEvent.type(screen.getByLabelText('Size'), '1')
  }

  function setDate(label: string, value: string) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } })
  }

  function save() {
    fireEvent.click(screen.getByRole('button', { name: 'Add trade' }))
  }

  it('saves an exit price with a closed date as closed', async () => {
    renderForm(null)
    await fillRequiredFields()
    await userEvent.type(screen.getByLabelText('Exit price'), '110')
    setDate('Opened', '2026-01-05')
    setDate('Closed', '2026-01-06')
    save()

    await waitFor(async () => {
      expect(await listTrades()).toHaveLength(1)
    })
    const [saved] = await listTrades()
    expect(saved?.status).toBe('closed')
    expect(saved?.exitPrice).toBe(110)
    expect(saved?.closedAt).not.toBeNull()
  })

  it('rejects an exit price without a closed date', async () => {
    renderForm(null)
    await fillRequiredFields()
    await userEvent.type(screen.getByLabelText('Exit price'), '110')
    save()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'A closed date is required when an exit price is set.',
    )
    expect(await listTrades()).toEqual([])
  })

  it('rejects a closed date without an exit price', async () => {
    renderForm(null)
    await fillRequiredFields()
    setDate('Opened', '2026-01-05')
    setDate('Closed', '2026-01-06')
    save()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'An exit price is required when a closed date is set.',
    )
    expect(await listTrades()).toEqual([])
  })

  it('rejects a closed date before the opened date', async () => {
    renderForm(null)
    await fillRequiredFields()
    await userEvent.type(screen.getByLabelText('Exit price'), '110')
    setDate('Opened', '2026-01-06')
    setDate('Closed', '2026-01-05')
    save()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Closed date cannot be before the opened date.',
    )
    expect(await listTrades()).toEqual([])
  })

  it.each([
    ['Exit price', 'Exit price must be greater than 0.'],
    ['Stop price', 'Stop price must be greater than 0.'],
    ['Target price', 'Target price must be greater than 0.'],
  ])('rejects zero in the %s field', async (label, message) => {
    renderForm(null)
    await fillRequiredFields()
    await userEvent.type(screen.getByLabelText(label), '0')
    save()

    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(await listTrades()).toEqual([])
  })

  it('rejects negative fees', async () => {
    renderForm(null)
    await fillRequiredFields()
    fireEvent.change(screen.getByLabelText('Fees (total)'), { target: { value: '-1' } })
    save()

    expect(await screen.findByRole('alert')).toHaveTextContent('Fees cannot be negative.')
    expect(await listTrades()).toEqual([])
  })

  it('rejects negative fees after the field blurs', async () => {
    const user = userEvent.setup()
    renderForm(null)
    await user.type(await screen.findByLabelText('Symbol'), 'ETHUSDT')
    await user.type(screen.getByLabelText('Entry price'), '100')
    await user.type(screen.getByLabelText('Size'), '1')
    const fees = screen.getByLabelText('Fees (total)')
    await user.clear(fees)
    await user.type(fees, '-5')
    await user.tab()
    await user.click(screen.getByRole('button', { name: 'Add trade' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Fees cannot be negative.')
    expect(await listTrades()).toEqual([])
  })

  it('rejects leverage below 1 after the field blurs', async () => {
    const user = userEvent.setup()
    renderForm(null)
    await user.type(await screen.findByLabelText('Symbol'), 'ETHUSDT')
    await user.type(screen.getByLabelText('Entry price'), '100')
    await user.type(screen.getByLabelText('Size'), '1')
    const leverage = screen.getByLabelText('Leverage')
    await user.clear(leverage)
    await user.type(leverage, '0.5')
    await user.tab()
    await user.click(screen.getByRole('button', { name: 'Add trade' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Leverage must be at least 1.')
    expect(await listTrades()).toEqual([])
  })

  it('clears top-level validation errors when the invalid fields are corrected', async () => {
    const user = userEvent.setup()
    renderForm(null)
    await screen.findByLabelText('Symbol')

    save()
    expect(await screen.findByRole('alert')).toHaveTextContent('Symbol is required.')
    await user.type(await screen.findByLabelText('Symbol'), 'ETHUSDT')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()

    save()
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Entry price must be greater than 0.',
    )
    await user.type(screen.getByLabelText('Entry price'), '100')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('clears the closed-date error when the exit price is cleared', async () => {
    const user = userEvent.setup()
    renderForm(null)
    await fillRequiredFields()
    await user.type(screen.getByLabelText('Exit price'), '110')
    save()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'A closed date is required when an exit price is set.',
    )
    await user.clear(screen.getByLabelText('Exit price'))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('clears geometry errors when the entry price is corrected', async () => {
    const user = userEvent.setup()
    renderForm(null)
    await fillRequiredFields()
    await user.type(screen.getByLabelText('Stop price'), '105')
    save()

    expect(await screen.findByText('Long stop must be below entry.')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Entry price'), { target: { value: '110' } })
    expect(screen.queryByText('Long stop must be below entry.')).not.toBeInTheDocument()
  })

  it('splits tags on both comma characters', async () => {
    renderForm(null)
    await fillRequiredFields()
    fireEvent.change(screen.getByLabelText('Tags'), { target: { value: 'scalp، btc, swing' } })
    save()

    await waitFor(async () => {
      expect(await listTrades()).toHaveLength(1)
    })
    const [saved] = await listTrades()
    expect(saved?.tags).toEqual(['scalp', 'btc', 'swing'])
  })

  it('rejects an overlong symbol before saving', async () => {
    renderForm(null)
    await fillRequiredFields()
    fireEvent.change(screen.getByLabelText('Symbol'), { target: { value: 'A'.repeat(65) } })
    save()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Symbol cannot be longer than 64 characters.',
    )
    expect(await listTrades()).toEqual([])
  })

  it('rejects an overlong strategy', async () => {
    renderForm(null)
    await fillRequiredFields()
    fireEvent.change(screen.getByLabelText('Strategy'), { target: { value: 's'.repeat(2001) } })
    save()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Strategy cannot be longer than 2000 characters.',
    )
    expect(await listTrades()).toEqual([])
  })

  it('rejects overlong notes', async () => {
    renderForm(null)
    await fillRequiredFields()
    fireEvent.change(screen.getByLabelText('Notes'), { target: { value: 'n'.repeat(10_001) } })
    save()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Notes cannot be longer than 10000 characters.',
    )
    expect(await listTrades()).toEqual([])
  })

  it('rejects an overlong tag and too many tags', async () => {
    renderForm(null)
    await fillRequiredFields()
    fireEvent.change(screen.getByLabelText('Tags'), { target: { value: 'a'.repeat(65) } })
    save()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Each tag cannot be longer than 64 characters.',
    )
    expect(await listTrades()).toEqual([])

    const manyTags = Array.from({ length: 101 }, (_, index) => `t${index}`).join(', ')
    fireEvent.change(screen.getByLabelText('Tags'), { target: { value: manyTags } })
    save()

    expect(await screen.findByRole('alert')).toHaveTextContent('A trade can have at most 100 tags.')
    expect(await listTrades()).toEqual([])
  })

  it('rejects finite values whose entry value or fees overflow', async () => {
    renderForm(null)
    await fillRequiredFields()
    fireEvent.change(screen.getByLabelText('Entry price'), { target: { value: '1e308' } })
    fireEvent.change(screen.getByLabelText('Size'), { target: { value: '1e1' } })
    save()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'These prices, size and fees are too large to calculate safely. Check the values.',
    )
    expect(await listTrades()).toEqual([])

    fireEvent.change(screen.getByLabelText('Entry price'), { target: { value: '100' } })
    fireEvent.change(screen.getByLabelText('Size'), { target: { value: '1' } })
    fireEvent.change(screen.getByLabelText('Fees (total)'), { target: { value: '1e308' } })
    fireEvent.change(screen.getByLabelText('Entry price'), { target: { value: '1e308' } })
    save()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'These prices, size and fees are too large to calculate safely. Check the values.',
    )
    expect(await listTrades()).toEqual([])
  })

  it('rejects finite values whose exit PnL overflows', async () => {
    renderForm(null)
    await fillRequiredFields()
    fireEvent.change(screen.getByLabelText('Entry price'), { target: { value: '1e154' } })
    fireEvent.change(screen.getByLabelText('Size'), { target: { value: '1e154' } })
    fireEvent.change(screen.getByLabelText('Exit price'), { target: { value: '1e308' } })
    setDate('Opened', '2026-01-05')
    setDate('Closed', '2026-01-06')
    save()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'These prices, size and fees are too large to calculate safely. Check the values.',
    )
    expect(await listTrades()).toEqual([])
  })
})

describe('TradeFormSheet auto-close', () => {
  beforeEach(async () => {
    await clearSettings()
    await clearTrades()
  })

  it('defaults auto-close from preferences for an eligible new trade', async () => {
    await setPreferences({
      ...DEFAULT_PREFERENCES,
      defaultMarket: 'crypto',
      autoCloseByDefault: true,
    })
    symbolState.bySymbol.set('ETHUSDT', [
      binanceCandidate({ priceId: 'ETHUSDT', symbol: 'ETHUSDT', binanceSymbol: 'ETHUSDT' }),
    ])
    const user = userEvent.setup()
    renderForm(null)

    const autoClose = await screen.findByRole('switch', { name: 'Auto-close' })
    expect(autoClose).toBeDisabled()
    expect(
      screen.getByText('Map this trade to a market symbol to enable auto-close.'),
    ).toBeInTheDocument()

    await user.type(screen.getByLabelText('Symbol'), 'ETHUSDT')
    await user.type(screen.getByLabelText('Entry price'), '100')
    await user.type(screen.getByLabelText('Size'), '1')
    await user.type(screen.getByLabelText('Stop price'), '90')
    await waitFor(() => expect(autoClose).toBeEnabled())
    expect(autoClose).toHaveAttribute('aria-checked', 'true')
    expect(
      screen.getByText(
        'Closes this trade when its target or stop is reached. Needs a fresh live price.',
      ),
    ).toBeInTheDocument()

    const [trade] = await saveNewTrade(user)
    expect(trade?.autoClose).toBe(true)
  })

  it('keeps the stored auto-close setting when editing', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, autoCloseByDefault: true })
    const seeded = await seedTrade({ autoClose: false })
    const user = userEvent.setup()
    renderForm(seeded)

    const autoClose = await screen.findByRole('switch', { name: 'Auto-close' })
    expect(autoClose).toHaveAttribute('aria-checked', 'false')

    const [trade] = await saveChanges(user)
    expect(trade?.autoClose).toBe(false)
  })

  it('saves auto-close on for a new eligible trade', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, defaultMarket: 'crypto' })
    symbolState.bySymbol.set('ETHUSDT', [
      binanceCandidate({ priceId: 'ETHUSDT', symbol: 'ETHUSDT', binanceSymbol: 'ETHUSDT' }),
    ])
    const user = userEvent.setup()
    renderForm(null)

    await user.type(await screen.findByLabelText('Symbol'), 'ETHUSDT')
    await user.type(screen.getByLabelText('Entry price'), '100')
    await user.type(screen.getByLabelText('Size'), '1')
    await user.type(screen.getByLabelText('Target price'), '120')
    await waitFor(() => expect(screen.getByRole('switch', { name: 'Auto-close' })).toBeEnabled())
    await user.click(screen.getByRole('switch', { name: 'Auto-close' }))

    const [trade] = await saveNewTrade(user)
    expect(trade?.autoClose).toBe(true)
  })

  it('disables auto-close with reasons for non-crypto, closed, unmapped and level-less trades', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, defaultMarket: 'crypto' })
    const user = userEvent.setup()
    const nonCrypto = seedTrade({ market: 'forex', binanceSymbol: 'BTCUSDT' })
    renderForm(await nonCrypto)
    expect(await screen.findByRole('switch', { name: 'Auto-close' })).toBeDisabled()
    expect(screen.getByText('Auto-close is available only for crypto trades.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
  })

  it('disables auto-close for closed, unmapped and level-less open trades', async () => {
    const unmapped = await seedTrade({ market: 'crypto', stopPrice: 90 })
    const first = renderForm(unmapped)
    const switchControl = await screen.findByRole('switch', { name: 'Auto-close' })
    expect(switchControl).toBeDisabled()
    expect(
      screen.getByText('Map this trade to a market symbol to enable auto-close.'),
    ).toBeInTheDocument()
    first.unmount()

    const levelLess = await seedTrade({
      market: 'crypto',
      binanceSymbol: 'BTCUSDT',
      autoClose: false,
    })
    const second = renderForm(levelLess)
    expect(await screen.findByRole('switch', { name: 'Auto-close' })).toBeDisabled()
    expect(screen.getByText('Add a stop or target to enable auto-close.')).toBeInTheDocument()
    second.unmount()

    const closed = await seedTrade({
      market: 'crypto',
      binanceSymbol: 'BTCUSDT',
      stopPrice: 90,
      status: 'closed',
      exitPrice: 110,
      closedAt: Date.now() + 1000,
    })
    renderForm(closed)
    expect(await screen.findByRole('switch', { name: 'Auto-close' })).toBeDisabled()
    expect(
      screen.getByText('Auto-close is available only while the trade is open.'),
    ).toBeInTheDocument()
  })

  it('saves auto-close off when editing', async () => {
    const seeded = await seedTrade({
      autoClose: true,
      binanceSymbol: 'BTCUSDT',
      stopPrice: 90,
    })
    const user = userEvent.setup()
    renderForm(seeded)

    await screen.findByLabelText('Symbol')
    await user.click(screen.getByRole('switch', { name: 'Auto-close' }))

    const [trade] = await saveChanges(user)
    expect(trade?.autoClose).toBe(false)
  })

  it('saves auto-close and the symbol mapping round-trip', async () => {
    const seeded = await seedTrade({
      autoClose: true,
      binanceSymbol: 'BTCUSDT',
      coingeckoId: 'bitcoin',
      stopPrice: 90,
    })
    symbolState.bySymbol.set('BTCUSDT', [binanceCandidate(), coinGeckoCandidate()])
    const user = userEvent.setup()
    renderForm(seeded)

    await screen.findByLabelText('Symbol')
    await user.click(screen.getByRole('switch', { name: 'Auto-close' }))

    const [trade] = await saveChanges(user)
    expect(trade).toMatchObject({
      autoClose: false,
      binanceSymbol: 'BTCUSDT',
      coingeckoId: 'bitcoin',
    })
  })

  it('disables auto-close for sample trades', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, defaultMarket: 'crypto' })
    const seeded = await seedTrade({
      market: 'crypto',
      binanceSymbol: 'BTCUSDT',
      stopPrice: 90,
      targetPrice: 120,
      autoClose: true,
      isSample: true,
    })
    const user = userEvent.setup()
    renderForm(seeded)

    const autoClose = await screen.findByRole('switch', { name: 'Auto-close' })
    expect(autoClose).toBeDisabled()
    expect(autoClose).toHaveAttribute('aria-checked', 'false')
    expect(screen.getByText('Sample trades cannot use auto-close.')).toBeInTheDocument()

    const [trade] = await saveChanges(user)
    expect(trade?.autoClose).toBe(false)
  })

  it('preserves an auto-close that happens while the edit sheet is open', async () => {
    const openedAt = Date.now()
    const closedAt = openedAt + 1000
    const seeded = await seedTrade({
      market: 'crypto',
      binanceSymbol: 'BTCUSDT',
      stopPrice: 90,
      targetPrice: 120,
      autoClose: true,
      notes: 'thesis',
      tags: ['breakout'],
      openedAt,
    })
    symbolState.bySymbol.set('BTCUSDT', [binanceCandidate()])
    const user = userEvent.setup()
    renderForm(seeded)

    const entry = await screen.findByLabelText('Entry price')
    fireEvent.change(entry, { target: { value: '105' } })
    await applyAutoClose(seeded.id, {
      level: 120,
      at: closedAt,
      direction: 'long',
      targetPrice: 120,
      stopPrice: 90,
      note: 'hit target',
    })

    const [saved] = await saveChanges(user)
    expect(saved).toMatchObject({
      status: 'closed',
      exitPrice: 120,
      closedAt,
      entryPrice: 105,
      autoClose: false,
      tags: ['breakout', 'auto-closed'],
      notes: 'thesis\nhit target',
    })
  })

  it('shows a conflict error when the trade auto-closed while manually closed', async () => {
    const openedAt = Date.now() - 60_000
    const seeded = await seedTrade({
      market: 'crypto',
      binanceSymbol: 'BTCUSDT',
      stopPrice: 90,
      targetPrice: 120,
      autoClose: true,
      openedAt,
    })
    symbolState.bySymbol.set('BTCUSDT', [binanceCandidate()])
    const user = userEvent.setup()
    renderForm(seeded)

    await screen.findByLabelText('Symbol')
    await user.type(screen.getByLabelText('Exit price'), '130')
    fireEvent.change(screen.getByLabelText('Closed'), {
      target: { value: toDateInput(Date.now()) },
    })
    await applyAutoClose(seeded.id, {
      level: 120,
      at: openedAt + 1000,
      direction: 'long',
      targetPrice: 120,
      stopPrice: 90,
      note: 'hit target',
    })
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This trade changed while you were editing. Review it and try again.',
    )
    const [stored] = await listTrades()
    expect(stored).toMatchObject({
      status: 'closed',
      exitPrice: 120,
      closedAt: openedAt + 1000,
      tags: ['auto-closed'],
      notes: 'hit target',
    })
  })
})

describe('TradeFormSheet symbol mapping and entry prefill', () => {
  beforeEach(async () => {
    await clearSettings()
    await clearTrades()
  })

  it('shows the picker for ambiguous candidates and saves the chosen mapping', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, defaultMarket: 'crypto' })
    symbolState.bySymbol.set('BTC', [binanceCandidate(), coinGeckoCandidate()])
    const user = userEvent.setup()
    renderForm(null)

    await user.type(await screen.findByLabelText('Symbol'), 'BTC')
    await chooseOption(
      user,
      await screen.findByLabelText('Market symbol'),
      'BTC — Bitcoin (CoinGecko)',
    )
    await user.type(screen.getByLabelText('Entry price'), '100')
    await user.type(screen.getByLabelText('Size'), '1')

    const [trade] = await saveNewTrade(user)
    expect(trade).toMatchObject({
      binanceSymbol: 'BTCUSDT',
      coingeckoId: 'bitcoin',
    })
  })

  it('shows the picker for an unspecified market and switches it to crypto', async () => {
    symbolState.bySymbol.set('BTC', [binanceCandidate(), coinGeckoCandidate()])
    const user = userEvent.setup()
    renderForm(null)

    await user.type(await screen.findByLabelText('Symbol'), 'BTC')
    await chooseOption(
      user,
      await screen.findByLabelText('Market symbol'),
      'BTC — Bitcoin (CoinGecko)',
    )

    expect(screen.getByLabelText('Market')).toHaveTextContent('Crypto')
    await waitFor(() => expect(priceState.keys.has('binance:BTCUSDT')).toBe(true))

    await user.type(screen.getByLabelText('Entry price'), '100')
    await user.type(screen.getByLabelText('Size'), '1')

    const [trade] = await saveNewTrade(user)
    expect(trade).toMatchObject({
      market: 'crypto',
      binanceSymbol: 'BTCUSDT',
      coingeckoId: 'bitcoin',
    })
  })

  it('switches an unspecified trade to crypto and prefills a live entry price', async () => {
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    priceState.prices.set('binance:BTCUSDT', freshPrice())
    const user = userEvent.setup()
    renderForm(null)

    await user.type(await screen.findByLabelText('Symbol'), 'BTC')
    expect(screen.getByLabelText('Market')).toHaveTextContent('Unspecified')
    await chooseOption(
      user,
      await screen.findByLabelText('Market symbol'),
      'BTCUSDT — BTCUSDT (Binance)',
    )
    expect(screen.getByLabelText('Market')).toHaveTextContent('Crypto')
    await waitFor(() => expect(screen.getByLabelText('Entry price')).toHaveValue('68000'))

    await user.type(screen.getByLabelText('Size'), '1')

    const [trade] = await saveNewTrade(user)
    expect(trade).toMatchObject({
      market: 'crypto',
      entryPrice: 68000,
      binanceSymbol: 'BTCUSDT',
    })
  })

  it('keeps an existing unspecified trade unspecified until a symbol is chosen', async () => {
    const seeded = await seedTrade({ market: 'unspecified' })
    symbolState.bySymbol.set('BTCUSDT', [binanceCandidate()])
    const user = userEvent.setup()
    renderForm(seeded)

    expect(await screen.findByLabelText('Market symbol')).toBeInTheDocument()
    expect(screen.getByLabelText('Market')).toHaveTextContent('Unspecified')

    const [trade] = await saveChanges(user)
    expect(trade?.market).toBe('unspecified')
  })

  it('selects a single preferred candidate automatically', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, defaultMarket: 'crypto' })
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    const user = userEvent.setup()
    renderForm(null)

    await user.type(await screen.findByLabelText('Symbol'), 'BTC')
    await waitFor(() => expect(priceState.keys.has('binance:BTCUSDT')).toBe(true))
    expect(await screen.findByLabelText('Market symbol')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Entry price'), '100')
    await user.type(screen.getByLabelText('Size'), '1')

    const [trade] = await saveNewTrade(user)
    expect(trade).toMatchObject({ binanceSymbol: 'BTCUSDT', coingeckoId: null })
  })

  it('auto-selects a Binance candidate when Binance is pinned', async () => {
    await setPreferences({
      ...DEFAULT_PREFERENCES,
      defaultMarket: 'crypto',
      priceProvider: 'binance',
    })
    symbolState.bySymbol.set('BTC', [coinGeckoOnlyCandidate(), binanceCandidate()])
    const user = userEvent.setup()
    renderForm(null)

    await user.type(await screen.findByLabelText('Symbol'), 'BTC')
    await waitFor(() => expect(priceState.keys.has('binance:BTCUSDT')).toBe(true))
    expect(priceState.keys.has('coingecko:bitcoin')).toBe(false)

    await user.type(screen.getByLabelText('Entry price'), '100')
    await user.type(screen.getByLabelText('Size'), '1')

    const [trade] = await saveNewTrade(user)
    expect(trade).toMatchObject({ binanceSymbol: 'BTCUSDT', coingeckoId: null })
  })

  it('shows usable cached candidates even when a provider refresh reports an error', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, defaultMarket: 'crypto' })
    const candidates = [binanceCandidate()] as SymbolCandidate[] & { error?: string }
    Object.defineProperty(candidates, 'error', { value: 'network' })
    symbolState.bySymbol.set('BTC', candidates)
    const user = userEvent.setup()
    renderForm(null)

    await user.type(await screen.findByLabelText('Symbol'), 'BTC')

    expect(await screen.findByLabelText('Market symbol')).toBeInTheDocument()
  })

  it('shows the price unavailable hint when no symbol matches and still saves', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, defaultMarket: 'crypto' })
    symbolState.bySymbol.set('BTC', [])
    const user = userEvent.setup()
    renderForm(null)

    await user.type(await screen.findByLabelText('Symbol'), 'BTC')
    expect(
      await screen.findByText(
        'No live price found for this symbol. You can still save and enter a price manually.',
      ),
    ).toBeInTheDocument()

    await user.type(screen.getByLabelText('Entry price'), '100')
    await user.type(screen.getByLabelText('Size'), '1')

    const [trade] = await saveNewTrade(user)
    expect(priceState.keys.size).toBe(0)
    expect(trade).toMatchObject({ binanceSymbol: null, coingeckoId: null })
  })

  it('does not map or request prices for a non-crypto trade', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, defaultMarket: 'forex' })
    const user = userEvent.setup()
    renderForm(null)

    await user.type(await screen.findByLabelText('Symbol'), 'EURUSD')
    expect(screen.getByRole('switch', { name: 'Auto-close' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Market symbol')).not.toBeInTheDocument()
    expect(
      screen.queryByText(
        'No live price found for this symbol. You can still save and enter a price manually.',
      ),
    ).not.toBeInTheDocument()

    await user.type(screen.getByLabelText('Entry price'), '1.1')
    await user.type(screen.getByLabelText('Size'), '1')

    const [trade] = await saveNewTrade(user)
    expect(priceState.keys.size).toBe(0)
    expect(trade).toMatchObject({
      market: 'forex',
      binanceSymbol: null,
      coingeckoId: null,
    })
  })

  it('prefills an empty entry price from a fresh price', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, defaultMarket: 'crypto' })
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    priceState.prices.set('binance:BTCUSDT', freshPrice())
    const user = userEvent.setup()
    renderForm(null)

    await user.type(await screen.findByLabelText('Symbol'), 'BTC')
    await waitFor(() => expect(screen.getByLabelText('Entry price')).toHaveValue('68000'))
    expect(priceState.reasons.has('detail')).toBe(true)
    expect(screen.getByText('Current price: 68,000')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Size'), '1')

    const [trade] = await saveNewTrade(user)
    expect(trade?.entryPrice).toBe(68000)
  })

  it('labels a stale cached quote as stale with its time instead of current price', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, defaultMarket: 'crypto' })
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    const fetchedAt = Date.now() - STALE_MS - 60_000
    priceState.prices.set('binance:BTCUSDT', freshPrice({ fetchedAt }))
    const user = userEvent.setup()
    renderForm(null)

    await user.type(await screen.findByLabelText('Symbol'), 'BTC')
    await waitFor(() => expect(priceState.keys.has('binance:BTCUSDT')).toBe(true))

    expect(screen.queryByText(/^Current price:/)).not.toBeInTheDocument()
    expect(screen.getByText(`Stale price: 68,000 · ${formatTime(fetchedAt)}`)).toBeInTheDocument()
    expect(screen.getByLabelText('Entry price')).toHaveValue('')
  })

  it('does not overwrite an entry price the user typed', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, defaultMarket: 'crypto' })
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    const user = userEvent.setup()
    renderForm(null)

    await user.type(await screen.findByLabelText('Symbol'), 'BTC')
    const entryInput = screen.getByLabelText('Entry price')
    await user.type(entryInput, '123')

    priceState.prices.set('binance:BTCUSDT', freshPrice())
    await user.type(screen.getByLabelText('Size'), '1')

    expect(entryInput).toHaveValue('123')
    const [trade] = await saveNewTrade(user)
    expect(trade?.entryPrice).toBe(123)
  })

  it('keeps an existing entry price when a fresh price arrives', async () => {
    const seeded = await seedTrade({ entryPrice: 100, binanceSymbol: 'BTCUSDT' })
    symbolState.bySymbol.set('BTCUSDT', [binanceCandidate()])
    priceState.prices.set('binance:BTCUSDT', freshPrice())
    renderForm(seeded)

    await screen.findByLabelText('Symbol')
    await waitFor(() => expect(priceState.keys.has('binance:BTCUSDT')).toBe(true))
    expect(screen.getByLabelText('Entry price')).toHaveValue('100')
  })

  it('clears a machine-prefilled entry price when the symbol changes', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, defaultMarket: 'crypto' })
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    symbolState.bySymbol.set('ETH', [])
    priceState.prices.set('binance:BTCUSDT', freshPrice())
    const user = userEvent.setup()
    renderForm(null)

    const symbolInput = await screen.findByLabelText('Symbol')
    await user.type(symbolInput, 'BTC')
    await waitFor(() => expect(screen.getByLabelText('Entry price')).toHaveValue('68000'))

    await user.clear(symbolInput)
    await user.type(symbolInput, 'ETH')
    await waitFor(() => expect(screen.getByLabelText('Entry price')).toHaveValue(''))

    await user.type(screen.getByLabelText('Entry price'), '2500')
    await user.type(screen.getByLabelText('Size'), '1')

    const [trade] = await saveNewTrade(user)
    expect(trade).toMatchObject({
      symbol: 'ETH',
      entryPrice: 2500,
      binanceSymbol: null,
      coingeckoId: null,
    })
  })

  it('clears a machine-prefilled entry price when the market changes', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, defaultMarket: 'crypto' })
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    priceState.prices.set('binance:BTCUSDT', freshPrice())
    const user = userEvent.setup()
    renderForm(null)

    await user.type(await screen.findByLabelText('Symbol'), 'BTC')
    await waitFor(() => expect(screen.getByLabelText('Entry price')).toHaveValue('68000'))

    await chooseOption(user, screen.getByLabelText('Market'), 'Forex')

    expect(screen.getByLabelText('Entry price')).toHaveValue('')
  })

  it('prefills the new symbol price after a symbol change', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, defaultMarket: 'crypto' })
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    symbolState.bySymbol.set('ETH', [ethereumCandidate()])
    priceState.prices.set('binance:BTCUSDT', freshPrice())
    priceState.prices.set(
      'binance:ETHUSDT',
      freshPrice({ key: 'binance:ETHUSDT', symbol: 'ETH', price: 2500 }),
    )
    const user = userEvent.setup()
    renderForm(null)

    const symbolInput = await screen.findByLabelText('Symbol')
    await user.type(symbolInput, 'BTC')
    await waitFor(() => expect(screen.getByLabelText('Entry price')).toHaveValue('68000'))

    await user.clear(symbolInput)
    await user.type(symbolInput, 'ETH')
    await waitFor(() => expect(screen.getByLabelText('Entry price')).toHaveValue('2500'))

    await user.type(screen.getByLabelText('Size'), '1')

    const [trade] = await saveNewTrade(user)
    expect(trade).toMatchObject({
      symbol: 'ETH',
      entryPrice: 2500,
      binanceSymbol: 'ETHUSDT',
      coingeckoId: null,
    })
  })

  it('clears and re-prefills when the mapping changes for the same symbol', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, defaultMarket: 'crypto' })
    symbolState.bySymbol.set('BTC', [binanceCandidate(), coinGeckoOnlyCandidate()])
    priceState.prices.set('binance:BTCUSDT', freshPrice())
    priceState.prices.set(
      'coingecko:bitcoin',
      freshPrice({ key: 'coingecko:bitcoin', provider: 'coingecko', price: 67000 }),
    )
    const user = userEvent.setup()
    renderForm(null)

    await user.type(await screen.findByLabelText('Symbol'), 'BTC')
    const picker = await screen.findByLabelText('Market symbol')
    await chooseOption(user, picker, 'BTCUSDT — BTCUSDT (Binance)')
    await waitFor(() => expect(screen.getByLabelText('Entry price')).toHaveValue('68000'))

    await chooseOption(user, picker, 'BTC — Bitcoin (CoinGecko)')
    await waitFor(() => expect(screen.getByLabelText('Entry price')).toHaveValue('67000'))

    await user.type(screen.getByLabelText('Size'), '1')

    const [trade] = await saveNewTrade(user)
    expect(trade).toMatchObject({
      entryPrice: 67000,
      binanceSymbol: null,
      coingeckoId: 'bitcoin',
    })
  })

  it('drops a stored mapping when an edited trade changes symbol', async () => {
    const seeded = await seedTrade({
      autoClose: true,
      binanceSymbol: 'BTCUSDT',
      coingeckoId: 'bitcoin',
    })
    symbolState.bySymbol.set('ETH', [])
    const user = userEvent.setup()
    renderForm(seeded)

    const symbolInput = await screen.findByLabelText('Symbol')
    await user.clear(symbolInput)
    await user.type(symbolInput, 'ETH')
    await screen.findByText(
      'No live price found for this symbol. You can still save and enter a price manually.',
    )

    const [trade] = await saveChanges(user)
    expect(trade).toMatchObject({
      symbol: 'ETH',
      binanceSymbol: null,
      coingeckoId: null,
    })
  })
})

describe('TradeFormSheet onSaved', () => {
  beforeEach(async () => {
    await clearSettings()
    await clearTrades()
  })

  it('calls onSaved after a successful edit', async () => {
    const seeded = await seedTrade()
    const user = userEvent.setup()
    const onSaved = vi.fn()
    renderForm(seeded, onSaved)

    await screen.findByLabelText('Symbol')
    await saveChanges(user)

    await waitFor(() => expect(onSaved).toHaveBeenCalledOnce())
  })

  it('does not call onSaved when validation fails', async () => {
    const seeded = await seedTrade()
    const user = userEvent.setup()
    const onSaved = vi.fn()
    renderForm(seeded, onSaved)

    const entry = await screen.findByLabelText('Entry price')
    await user.clear(entry)
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByText('Entry price must be greater than 0.')).toBeInTheDocument()
    expect(onSaved).not.toHaveBeenCalled()
  })
})

describe('TradeFormSheet mapping clearing', () => {
  beforeEach(async () => {
    await clearSettings()
    await clearTrades()
  })

  it('clears both provider mappings when the picker selection is cleared', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, defaultMarket: 'crypto' })
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    const user = userEvent.setup()
    renderForm(null)

    await user.type(await screen.findByLabelText('Symbol'), 'BTC')
    const picker = await screen.findByLabelText('Market symbol')
    await waitFor(() => expect(picker).toBeInTheDocument())
    await chooseOption(user, picker, 'Select a symbol')
    await user.type(screen.getByLabelText('Entry price'), '100')
    await user.type(screen.getByLabelText('Size'), '1')
    const [trade] = await saveNewTrade(user)
    expect(trade).toMatchObject({ binanceSymbol: null, coingeckoId: null, mappingOptOut: true })
  })

  it('saves an explicit None opt-out for an open trade and stays unmapped after sync', async () => {
    const seeded = await seedTrade({
      symbol: 'BTC',
      market: 'crypto',
      binanceSymbol: 'BTCUSDT',
      coingeckoId: null,
    })
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    const user = userEvent.setup()
    renderForm(seeded)

    const picker = await screen.findByLabelText('Market symbol')
    await chooseOption(user, picker, 'Select a symbol')
    const [saved] = await saveChanges(user)
    expect(saved).toMatchObject({
      symbol: 'BTC',
      binanceSymbol: null,
      coingeckoId: null,
      mappingOptOut: true,
    })

    const first = renderHook(() => useSymbolMappingSync())
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    first.unmount()
    renderHook(() => useSymbolMappingSync())
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0))
    })

    const [stored] = await listTrades()
    expect(stored).toMatchObject({
      binanceSymbol: null,
      coingeckoId: null,
      mappingOptOut: true,
    })
  })

  it('clears the opt-out when a candidate is chosen for an open trade', async () => {
    const seeded = await seedTrade({
      symbol: 'BTC',
      market: 'crypto',
      binanceSymbol: null,
      coingeckoId: null,
      mappingOptOut: true,
    })
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    const user = userEvent.setup()
    renderForm(seeded)

    const picker = await screen.findByLabelText('Market symbol')
    await chooseOption(user, picker, 'BTCUSDT — BTCUSDT (Binance)')
    const [saved] = await saveChanges(user)
    expect(saved).toMatchObject({
      binanceSymbol: 'BTCUSDT',
      coingeckoId: null,
      mappingOptOut: false,
    })
  })
})

describe('TradeFormSheet timestamps, tags and geometry', () => {
  beforeEach(async () => {
    await clearSettings()
    await clearTrades()
  })

  it('keeps exact millisecond timestamps when editing notes without changing dates', async () => {
    const openedAt = new Date(2026, 5, 15, 14, 30, 45, 123).getTime()
    const closedAt = new Date(2026, 5, 16, 9, 10, 11, 456).getTime()
    const seeded = await seedTrade({
      status: 'closed',
      exitPrice: 110,
      openedAt,
      closedAt,
      notes: 'old note',
      binanceSymbol: 'BTCUSDT',
    })
    const user = userEvent.setup()
    renderForm(seeded)
    fireEvent.change(await screen.findByLabelText('Notes'), { target: { value: 'new note' } })
    const [saved] = await saveChanges(user)
    expect(saved).toMatchObject({ openedAt, closedAt, notes: 'new note' })
  })

  it('preserves the original clock time when changing a date', async () => {
    const openedAt = new Date(2026, 5, 15, 14, 30, 45, 123).getTime()
    const seeded = await seedTrade({ openedAt, binanceSymbol: 'BTCUSDT' })
    const user = userEvent.setup()
    renderForm(seeded)
    fireEvent.change(await screen.findByLabelText('Opened'), { target: { value: '2026-06-14' } })
    const [saved] = await saveChanges(user)
    const opened = new Date(saved!.openedAt)
    expect(toDateInput(saved!.openedAt)).toBe('2026-06-14')
    expect([
      opened.getHours(),
      opened.getMinutes(),
      opened.getSeconds(),
      opened.getMilliseconds(),
    ]).toEqual([14, 30, 45, 123])
  })

  it('closes an open trade with a same-day dated timestamp later than its opened time', async () => {
    const day = new Date(2026, 5, 15, 14, 30, 45, 123)
    const seeded = await seedTrade({ openedAt: day.getTime(), binanceSymbol: 'BTCUSDT' })
    const user = userEvent.setup()
    renderForm(seeded)
    await user.type(await screen.findByLabelText('Exit price'), '110')
    fireEvent.change(screen.getByLabelText('Closed'), {
      target: { value: '2026-06-15' },
    })
    const [saved] = await saveChanges(user)
    expect(saved?.status).toBe('closed')
    expect(saved?.closedAt).toBeGreaterThan(day.getTime())
  })

  it('accepts a same-day new trade', async () => {
    const user = userEvent.setup()
    const openedDate = toDateInput(Date.now())
    renderForm(null)
    await user.type(await screen.findByLabelText('Symbol'), 'BTCUSDT')
    await user.type(screen.getByLabelText('Entry price'), '100')
    await user.type(screen.getByLabelText('Size'), '1')
    await user.type(screen.getByLabelText('Exit price'), '110')
    fireEvent.change(screen.getByLabelText('Closed'), {
      target: { value: openedDate },
    })
    fireEvent.change(screen.getByLabelText('Opened'), {
      target: { value: openedDate },
    })
    const [saved] = await saveNewTrade(user)
    expect(saved?.closedAt).not.toBeNull()
    const closed = new Date(saved!.closedAt!)
    expect([
      closed.getHours(),
      closed.getMinutes(),
      closed.getSeconds(),
      closed.getMilliseconds(),
    ]).toEqual([23, 59, 59, 999])
    expect(saved?.closedAt).toBeGreaterThan(saved?.openedAt ?? 0)
  })

  it('shows inline geometry errors and clears them on edit', async () => {
    const user = userEvent.setup()
    renderForm(null)
    await user.type(await screen.findByLabelText('Symbol'), 'BTCUSDT')
    await user.type(screen.getByLabelText('Entry price'), '100')
    await user.type(screen.getByLabelText('Size'), '1')
    await user.type(screen.getByLabelText('Stop price'), '105')
    await user.type(screen.getByLabelText('Target price'), '90')
    fireEvent.click(screen.getByRole('button', { name: 'Add trade' }))
    expect(await screen.findByText('Long stop must be below entry.')).toBeInTheDocument()
    expect(screen.getByText('Long target must be above entry.')).toBeInTheDocument()
    expect(screen.getByLabelText('Stop price')).toHaveAttribute('aria-invalid', 'true')
    expect(await listTrades()).toEqual([])

    fireEvent.change(screen.getByLabelText('Stop price'), { target: { value: '95' } })
    expect(screen.queryByText('Long stop must be below entry.')).not.toBeInTheDocument()
  })

  it('dedupes tags case-insensitively and drops blanks', async () => {
    const user = userEvent.setup()
    renderForm(null)
    await user.type(await screen.findByLabelText('Symbol'), 'BTCUSDT')
    await user.type(screen.getByLabelText('Entry price'), '100')
    await user.type(screen.getByLabelText('Size'), '1')
    fireEvent.change(screen.getByLabelText('Tags'), {
      target: { value: 'Scalp, scalp, swing، SCALP, ,' },
    })
    const [saved] = await saveNewTrade(user)
    expect(saved?.tags).toEqual(['Scalp', 'swing'])
  })
})

function toDateInput(timestamp: number): string {
  const date = new Date(timestamp)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

describe('TradeFormSheet direction control', () => {
  it('gives the direction radiogroup an accessible name', async () => {
    renderForm(null)

    expect(await screen.findByRole('radiogroup', { name: /Direction/ })).toBeInTheDocument()
  })
})

describe('TradeFormSheet dirty close confirmation', () => {
  beforeEach(async () => {
    await clearSettings()
    await clearTrades()
  })

  it('closes without a prompt when nothing changed', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    renderForm(null, undefined, onClose)
    await screen.findByLabelText('Symbol')

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onClose).toHaveBeenCalledOnce()
    expect(screen.queryByRole('dialog', { name: 'Discard changes?' })).not.toBeInTheDocument()
  })

  it('asks before discarding edits and keeps them when editing continues', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    renderForm(null, undefined, onClose)
    await screen.findByLabelText('Symbol')
    await user.type(screen.getByLabelText('Notes'), 'unfinished thesis')

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onClose).not.toHaveBeenCalled()
    const confirm = await screen.findByRole('dialog', { name: 'Discard changes?' })
    await user.click(within(confirm).getByRole('button', { name: 'Cancel' }))

    expect(screen.queryByRole('dialog', { name: 'Discard changes?' })).not.toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Add trade' })).toBeInTheDocument()
    expect(screen.getByLabelText('Notes')).toHaveValue('unfinished thesis')
    expect(onClose).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    const retry = await screen.findByRole('dialog', { name: 'Discard changes?' })
    await user.click(within(retry).getByRole('button', { name: 'Discard changes' }))

    expect(onClose).toHaveBeenCalledOnce()
  })

  it('confirms on Escape when the form is dirty', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    renderForm(null, undefined, onClose)
    await screen.findByLabelText('Symbol')
    await user.type(screen.getByLabelText('Notes'), 'draft')

    await user.keyboard('{Escape}')

    expect(await screen.findByRole('dialog', { name: 'Discard changes?' })).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('closes without a prompt when editing auto-resolves the mapping and current price', async () => {
    const seeded = await seedTrade({ binanceSymbol: null, coingeckoId: null })
    symbolState.bySymbol.set('BTCUSDT', [binanceCandidate()])
    priceState.prices.set('binance:BTCUSDT', freshPrice())
    const user = userEvent.setup()
    const onClose = vi.fn()
    renderForm(seeded, undefined, onClose)

    expect(await screen.findByText('Current price: 68,000')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onClose).toHaveBeenCalledOnce()
    expect(screen.queryByRole('dialog', { name: 'Discard changes?' })).not.toBeInTheDocument()
  })

  it('asks before discarding a manually chosen symbol mapping', async () => {
    const seeded = await seedTrade({
      symbol: 'BTC',
      binanceSymbol: null,
      coingeckoId: null,
    })
    symbolState.bySymbol.set('BTC', [binanceCandidate(), coinGeckoCandidate()])
    const user = userEvent.setup()
    const onClose = vi.fn()
    renderForm(seeded, undefined, onClose)

    await chooseOption(
      user,
      await screen.findByLabelText('Market symbol'),
      'BTC — Bitcoin (CoinGecko)',
    )
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(await screen.findByRole('dialog', { name: 'Discard changes?' })).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })
})

describe('TradeFormSheet keyboard navigation', () => {
  beforeEach(async () => {
    await clearSettings()
    await clearTrades()
  })

  it('moves focus to the next field on Enter', async () => {
    const user = userEvent.setup()
    renderForm(null)

    const entryPrice = await screen.findByLabelText('Entry price')
    entryPrice.focus()
    await user.keyboard('{Enter}')

    expect(screen.getByLabelText('Exit price')).toHaveFocus()
  })
})
