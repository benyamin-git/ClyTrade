import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PriceAlert, PriceAlertDraft } from '@/data/models/price'
import { clearSettings, setPreferences } from '@/data/repositories/settings.repo'
import { DEFAULT_PREFERENCES } from '@/data/models/settings'
import {
  createAlert,
  deleteAlert,
  listAlerts,
  replaceAllAlerts,
  updateAlert,
} from '@/data/repositories/alerts.repo'
import { I18nProvider } from '@/i18n/I18nProvider'
import { chooseOption } from '@/test/chooseOption'
import type { SymbolCandidate } from '@/market/symbols'
import { STALE_MS, type ProviderPrice } from '@/market/types'
import { AlertRuleFormSheet } from './AlertRuleFormSheet'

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

const NOW = 1_700_000_000_000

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

function coinGeckoCandidate(): SymbolCandidate {
  return binanceCandidate({
    provider: 'coingecko',
    priceId: 'bitcoin',
    symbol: 'BTC',
    name: 'Bitcoin',
    quote: null,
    rank: 1,
    binanceSymbol: 'BTCUSDT',
    coingeckoId: 'bitcoin',
  })
}

function ethereumCandidate(): SymbolCandidate {
  return binanceCandidate({
    priceId: 'ETHUSDT',
    symbol: 'ETHUSDT',
    binanceSymbol: 'ETHUSDT',
  })
}

function coinGeckoOnlyCandidate(): SymbolCandidate {
  return binanceCandidate({
    provider: 'coingecko',
    priceId: 'bitcoin',
    symbol: 'BTC',
    name: 'Bitcoin',
    quote: null,
    rank: 1,
    binanceSymbol: null,
    coingeckoId: 'bitcoin',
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

async function renderForm(alert: PriceAlert | null, onSaved?: () => void) {
  const onClose = vi.fn()
  render(
    <I18nProvider preference="en">
      <AlertRuleFormSheet alert={alert} onClose={onClose} onSaved={onSaved} />
    </I18nProvider>,
  )
  await screen.findByLabelText('Coin')
  return { onClose }
}

async function enterSymbol(
  user: ReturnType<typeof userEvent.setup>,
  symbol = 'BTC',
  refKey = 'binance:BTCUSDT',
) {
  await user.type(screen.getByLabelText('Coin'), symbol)
  await waitFor(() => expect(priceState.keys.has(refKey)).toBe(true))
}

async function createRule(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Create alert' }))
}

async function saveChanges(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Save changes' }))
}

async function savedAlerts(): Promise<PriceAlert[]> {
  await waitFor(async () => {
    expect(await listAlerts()).toHaveLength(1)
  })
  return listAlerts()
}

afterEach(() => {
  document.documentElement.dir = ''
  document.documentElement.lang = 'en'
})

beforeEach(async () => {
  await replaceAllAlerts([])
  await clearSettings()
  symbolState.bySymbol.clear()
  priceState.prices.clear()
  priceState.keys.clear()
  priceState.reasons.clear()
})

describe('AlertRuleFormSheet price rules', () => {
  it('creates an above rule with the selected provider ids and alert defaults', async () => {
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    const user = userEvent.setup()
    const { onClose } = await renderForm(null)

    await enterSymbol(user)
    await user.type(screen.getByLabelText('Level'), '68000')
    await createRule(user)

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    const [alert] = await savedAlerts()
    expect(alert).toMatchObject({
      kind: 'price',
      symbol: 'BTC',
      binanceSymbol: 'BTCUSDT',
      coingeckoId: null,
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
    })
    expect(priceState.reasons.has('detail')).toBe(true)
  })

  it('auto-selects a CoinGecko mapping when CoinGecko is pinned', async () => {
    await setPreferences({
      ...DEFAULT_PREFERENCES,
      priceProvider: 'coingecko',
    })
    symbolState.bySymbol.set('BTC', [binanceCandidate(), coinGeckoOnlyCandidate()])
    const user = userEvent.setup()
    const { onClose } = await renderForm(null)

    await user.type(screen.getByLabelText('Coin'), 'BTC')
    await waitFor(() => expect(priceState.keys.has('coingecko:bitcoin')).toBe(true))
    expect(priceState.keys.has('binance:BTCUSDT')).toBe(false)
    await user.type(screen.getByLabelText('Level'), '68000')
    await createRule(user)

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    const [alert] = await savedAlerts()
    expect(alert).toMatchObject({
      symbol: 'BTC',
      binanceSymbol: null,
      coingeckoId: 'bitcoin',
    })
  })

  it.each([
    ['Below', 'below'],
    ['Crossing', 'crossing'],
  ] as const)('creates a %s price rule', async (label, mode) => {
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    const user = userEvent.setup()
    const { onClose } = await renderForm(null)

    await enterSymbol(user)
    await chooseOption(user, screen.getByLabelText('Price mode'), label)
    await user.type(screen.getByLabelText('Level'), '65000')
    await createRule(user)

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    const [alert] = await savedAlerts()
    expect(alert).toMatchObject({ priceMode: mode, level: 65000, rangeLow: null, rangeHigh: null })
  })

  it('creates a range rule and stores both bounds', async () => {
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    const user = userEvent.setup()
    const { onClose } = await renderForm(null)

    await enterSymbol(user)
    await chooseOption(user, screen.getByLabelText('Price mode'), 'Range')
    await user.type(screen.getByLabelText('Range low'), '60000')
    await user.type(screen.getByLabelText('Range high'), '70000')
    await createRule(user)

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    const [alert] = await savedAlerts()
    expect(alert).toMatchObject({
      priceMode: 'range',
      level: null,
      rangeLow: 60000,
      rangeHigh: 70000,
    })
  })

  it('saves the chosen candidate when the symbol is ambiguous', async () => {
    symbolState.bySymbol.set('BTC', [binanceCandidate(), coinGeckoCandidate()])
    const user = userEvent.setup()
    const { onClose } = await renderForm(null)

    await user.type(screen.getByLabelText('Coin'), 'BTC')
    await chooseOption(
      user,
      await screen.findByLabelText('Market symbol'),
      'BTC — Bitcoin (CoinGecko)',
    )
    await user.type(screen.getByLabelText('Level'), '68000')
    await createRule(user)

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    const [alert] = await savedAlerts()
    expect(alert).toMatchObject({ binanceSymbol: 'BTCUSDT', coingeckoId: 'bitcoin' })
  })
})

describe('AlertRuleFormSheet percent rules', () => {
  it.each([
    ['Up', 'up'],
    ['Down', 'down'],
    ['Either', 'both'],
  ] as const)(
    'creates a %s percent rule with the current price as reference',
    async (label, dir) => {
      symbolState.bySymbol.set('BTC', [binanceCandidate()])
      priceState.prices.set('binance:BTCUSDT', freshPrice())
      const user = userEvent.setup()
      const { onClose } = await renderForm(null)

      await enterSymbol(user)
      await user.click(screen.getByRole('radio', { name: 'Percent' }))
      await chooseOption(user, screen.getByLabelText('Direction'), label)
      await user.type(screen.getByLabelText('Change'), '5')
      expect(screen.getByText('Reference price: 68,000')).toBeInTheDocument()
      await createRule(user)

      await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
      const [alert] = await savedAlerts()
      expect(alert).toMatchObject({
        kind: 'percent',
        priceMode: null,
        level: null,
        rangeLow: null,
        rangeHigh: null,
        percent: 5,
        percentDirection: dir,
        referencePrice: 68000,
      })
    },
  )

  it('blocks a percent rule when the cached reference is stale', async () => {
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    priceState.prices.set(
      'binance:BTCUSDT',
      freshPrice({ fetchedAt: Date.now() - STALE_MS - 1_000 }),
    )
    const user = userEvent.setup()
    const { onClose } = await renderForm(null)

    await enterSymbol(user)
    await user.click(screen.getByRole('radio', { name: 'Percent' }))
    await user.type(screen.getByLabelText('Change'), '5')
    expect(
      screen.getByText(
        'No current price for this coin yet. A percent rule needs a price before it can be saved.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Create alert' })).toBeDisabled()
    expect(onClose).not.toHaveBeenCalled()
    expect(await listAlerts()).toHaveLength(0)
  })

  it('blocks a percent rule when no price is available', async () => {
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    const user = userEvent.setup()
    const { onClose } = await renderForm(null)

    await enterSymbol(user)
    await user.click(screen.getByRole('radio', { name: 'Percent' }))
    await user.type(screen.getByLabelText('Change'), '5')
    expect(
      screen.getByText(
        'No current price for this coin yet. A percent rule needs a price before it can be saved.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Create alert' })).toBeDisabled()
    expect(onClose).not.toHaveBeenCalled()
    expect(await listAlerts()).toHaveLength(0)
  })

  it('saves a price rule without a current price when a mapping exists', async () => {
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    const user = userEvent.setup()
    const { onClose } = await renderForm(null)

    await enterSymbol(user)
    await user.type(screen.getByLabelText('Level'), '68000')
    await createRule(user)

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    const [alert] = await savedAlerts()
    expect(alert).toMatchObject({ kind: 'price', referencePrice: null })
  })

  it('shows the current price hint for price rules', async () => {
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    priceState.prices.set('binance:BTCUSDT', freshPrice())
    const user = userEvent.setup()
    await renderForm(null)

    await enterSymbol(user)

    expect(screen.getByText('Current price: 68,000')).toBeInTheDocument()
  })
})

describe('AlertRuleFormSheet repeat modes', () => {
  it('defaults to once and hides the cooldown field', async () => {
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    const user = userEvent.setup()
    const { onClose } = await renderForm(null)

    await enterSymbol(user)
    expect(screen.getByRole('radio', { name: 'Once' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.queryByLabelText('Cooldown (minutes)')).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('Level'), '68000')
    await createRule(user)

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    const [alert] = await savedAlerts()
    expect(alert).toMatchObject({ repeat: 'once', cooldownMinutes: 60 })
  })

  it('saves cross-back without showing the cooldown field', async () => {
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    const user = userEvent.setup()
    const { onClose } = await renderForm(null)

    await enterSymbol(user)
    await user.click(screen.getByRole('radio', { name: 'Cross-back' }))
    expect(screen.queryByLabelText('Cooldown (minutes)')).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('Level'), '68000')
    await createRule(user)

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    const [alert] = await savedAlerts()
    expect(alert).toMatchObject({ repeat: 'cross-back', cooldownMinutes: 60 })
  })

  it('shows and saves the cooldown field for cooldown rules', async () => {
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    const user = userEvent.setup()
    const { onClose } = await renderForm(null)

    await enterSymbol(user)
    await user.click(screen.getByRole('radio', { name: 'Cooldown' }))
    const cooldown = screen.getByLabelText('Cooldown (minutes)')
    expect(cooldown).toHaveValue('60')
    await user.clear(cooldown)
    await user.type(cooldown, '90')
    await user.type(screen.getByLabelText('Level'), '68000')
    await createRule(user)

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    const [alert] = await savedAlerts()
    expect(alert).toMatchObject({ repeat: 'cooldown', cooldownMinutes: 90 })
  })

  it('saves a non-cooldown rule with the default after an invalid cooldown entry', async () => {
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    const user = userEvent.setup()
    const { onClose } = await renderForm(null)

    await enterSymbol(user)
    await user.type(screen.getByLabelText('Level'), '68000')
    await user.click(screen.getByRole('radio', { name: 'Cooldown' }))
    const cooldown = screen.getByLabelText('Cooldown (minutes)')
    await user.clear(cooldown)
    await user.type(cooldown, '15.5')
    await user.click(screen.getByRole('radio', { name: 'Once' }))
    expect(screen.queryByLabelText('Cooldown (minutes)')).not.toBeInTheDocument()
    await createRule(user)

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    const [alert] = await savedAlerts()
    expect(alert).toMatchObject({ repeat: 'once', cooldownMinutes: 60 })
  })

  it('keeps the entered cooldown when switching away and back', async () => {
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    const user = userEvent.setup()
    await renderForm(null)

    await enterSymbol(user)
    await user.click(screen.getByRole('radio', { name: 'Cooldown' }))
    const cooldown = screen.getByLabelText('Cooldown (minutes)')
    await user.clear(cooldown)
    await user.type(cooldown, '90')
    await user.click(screen.getByRole('radio', { name: 'Once' }))
    await user.click(screen.getByRole('radio', { name: 'Cooldown' }))

    expect(screen.getByLabelText('Cooldown (minutes)')).toHaveValue('90')
  })
})

describe('AlertRuleFormSheet validation', () => {
  it('rejects a missing coin', async () => {
    const user = userEvent.setup()
    const { onClose } = await renderForm(null)

    await createRule(user)

    expect(await screen.findByText('Choose a coin and its market symbol.')).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
    expect(await listAlerts()).toHaveLength(0)
  })

  it('rejects a range whose low is not below the high', async () => {
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    const user = userEvent.setup()
    const { onClose } = await renderForm(null)

    await enterSymbol(user)
    await chooseOption(user, screen.getByLabelText('Price mode'), 'Range')
    await user.type(screen.getByLabelText('Range low'), '70000')
    await user.type(screen.getByLabelText('Range high'), '60000')
    await createRule(user)

    expect(
      await screen.findByText('The range low must be below the range high.'),
    ).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
    expect(await listAlerts()).toHaveLength(0)
  })

  it('clears validation errors when the invalid fields are corrected', async () => {
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    const user = userEvent.setup()
    await renderForm(null)

    await createRule(user)
    expect(await screen.findByText('Choose a coin and its market symbol.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Coin'), 'BTC')
    await waitFor(() =>
      expect(screen.queryByText('Choose a coin and its market symbol.')).not.toBeInTheDocument(),
    )
    await waitFor(() => expect(priceState.keys.has('binance:BTCUSDT')).toBe(true))

    await chooseOption(user, screen.getByLabelText('Price mode'), 'Range')
    await user.type(screen.getByLabelText('Range low'), '70000')
    await user.type(screen.getByLabelText('Range high'), '60000')
    await createRule(user)
    expect(
      await screen.findByText('The range low must be below the range high.'),
    ).toBeInTheDocument()
    await user.clear(screen.getByLabelText('Range high'))
    await user.type(screen.getByLabelText('Range high'), '80000')
    expect(
      screen.queryByText('The range low must be below the range high.'),
    ).not.toBeInTheDocument()
  })

  it('rejects a percent over 1000', async () => {
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    priceState.prices.set('binance:BTCUSDT', freshPrice())
    const user = userEvent.setup()
    const { onClose } = await renderForm(null)

    await enterSymbol(user)
    await user.click(screen.getByRole('radio', { name: 'Percent' }))
    await user.type(screen.getByLabelText('Change'), '1001')
    await createRule(user)

    expect(await screen.findByText('The percent change cannot exceed 1000%.')).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
    expect(await listAlerts()).toHaveLength(0)
  })

  it('rejects an overlong symbol', async () => {
    const longSymbol = 'A'.repeat(65)
    symbolState.bySymbol.set(longSymbol, [
      binanceCandidate({ priceId: 'LONGUSDT', binanceSymbol: 'LONGUSDT' }),
    ])
    const user = userEvent.setup()
    const { onClose } = await renderForm(null)

    await enterSymbol(user, longSymbol, 'binance:LONGUSDT')
    await user.type(screen.getByLabelText('Level'), '68000')
    await createRule(user)

    expect(
      await screen.findByText('The symbol cannot be longer than 64 characters.'),
    ).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
    expect(await listAlerts()).toHaveLength(0)
  })

  it('rejects an overlong note', async () => {
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    const user = userEvent.setup()
    const { onClose } = await renderForm(null)

    await enterSymbol(user)
    await user.type(screen.getByLabelText('Level'), '68000')
    fireEvent.change(screen.getByLabelText('Note'), { target: { value: 'n'.repeat(2001) } })
    await createRule(user)

    expect(
      await screen.findByText('The note cannot be longer than 2000 characters.'),
    ).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
    expect(await listAlerts()).toHaveLength(0)
  })
})

describe('AlertRuleFormSheet editing', () => {
  it('reconstructs the stored candidate and updates an existing rule', async () => {
    const seeded = await seedAlert({
      level: 50000,
      note: 'old note',
      repeat: 'cooldown',
      cooldownMinutes: 30,
    })
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    const user = userEvent.setup()
    const { onClose } = await renderForm(seeded)

    expect(screen.getByLabelText('Coin')).toHaveValue('BTC')
    expect(screen.getByLabelText('Price mode')).toHaveTextContent('Above')
    expect(screen.getByLabelText('Level')).toHaveValue('50000')
    expect(screen.getByRole('radio', { name: 'Cooldown' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByLabelText('Cooldown (minutes)')).toHaveValue('30')
    expect(screen.getByLabelText('Note')).toHaveValue('old note')
    expect(priceState.keys.has('binance:BTCUSDT')).toBe(true)

    await user.clear(screen.getByLabelText('Level'))
    await user.type(screen.getByLabelText('Level'), '70000')
    await user.clear(screen.getByLabelText('Note'))
    await user.type(screen.getByLabelText('Note'), 'new note')
    await saveChanges(user)

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    const [alert] = await savedAlerts()
    expect(alert).toMatchObject({
      id: seeded.id,
      symbol: 'BTC',
      binanceSymbol: 'BTCUSDT',
      coingeckoId: 'bitcoin',
      level: 70000,
      note: 'new note',
      repeat: 'cooldown',
      cooldownMinutes: 30,
      enabled: true,
      armed: true,
    })
  })

  it('preserves the stored percent reference on a note-only edit', async () => {
    const seeded = await seedAlert({
      kind: 'percent',
      priceMode: null,
      level: null,
      percent: 5,
      percentDirection: 'up',
      referencePrice: 100,
    })
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    priceState.prices.set('binance:BTCUSDT', freshPrice())
    const user = userEvent.setup()
    const { onClose } = await renderForm(seeded)

    expect(screen.getByText('Reference price: 100')).toBeInTheDocument()
    await user.clear(screen.getByLabelText('Note'))
    await user.type(screen.getByLabelText('Note'), 'note only')
    await saveChanges(user)

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    const [alert] = await savedAlerts()
    expect(alert).toMatchObject({
      id: seeded.id,
      referencePrice: 100,
      percent: 5,
      note: 'note only',
    })
  })

  it('preserves the stored percent reference when no current quote is available', async () => {
    const seeded = await seedAlert({
      kind: 'percent',
      priceMode: null,
      level: null,
      percent: 5,
      percentDirection: 'up',
      referencePrice: 100,
    })
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    const user = userEvent.setup()
    const { onClose } = await renderForm(seeded)

    expect(screen.getByText('Reference price: 100')).toBeInTheDocument()
    await user.clear(screen.getByLabelText('Note'))
    await user.type(screen.getByLabelText('Note'), 'no quote edit')
    await saveChanges(user)

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    const [alert] = await savedAlerts()
    expect(alert).toMatchObject({
      id: seeded.id,
      referencePrice: 100,
      note: 'no quote edit',
    })
  })

  it('rebases the percent reference when the symbol changes', async () => {
    const seeded = await seedAlert({
      kind: 'percent',
      priceMode: null,
      level: null,
      percent: 5,
      percentDirection: 'up',
      referencePrice: 100,
    })
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    symbolState.bySymbol.set('ETH', [ethereumCandidate()])
    priceState.prices.set('binance:BTCUSDT', freshPrice())
    priceState.prices.set(
      'binance:ETHUSDT',
      freshPrice({ key: 'binance:ETHUSDT', symbol: 'ETH', price: 2500 }),
    )
    const user = userEvent.setup()
    const { onClose } = await renderForm(seeded)

    const symbolInput = screen.getByLabelText('Coin')
    await user.clear(symbolInput)
    await user.type(symbolInput, 'ETH')
    await waitFor(() => expect(priceState.keys.has('binance:ETHUSDT')).toBe(true))
    await saveChanges(user)

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    const [alert] = await savedAlerts()
    expect(alert).toMatchObject({
      id: seeded.id,
      symbol: 'ETH',
      binanceSymbol: 'ETHUSDT',
      coingeckoId: null,
      referencePrice: 2500,
    })
  })

  it('rebases the percent reference when the mapping changes', async () => {
    const seeded = await seedAlert({
      kind: 'percent',
      priceMode: null,
      level: null,
      percent: 5,
      percentDirection: 'up',
      referencePrice: 100,
    })
    symbolState.bySymbol.set('BTC', [coinGeckoOnlyCandidate()])
    priceState.prices.set(
      'coingecko:bitcoin',
      freshPrice({ key: 'coingecko:bitcoin', provider: 'coingecko', price: 67000 }),
    )
    const user = userEvent.setup()
    const { onClose } = await renderForm(seeded)

    await chooseOption(
      user,
      await screen.findByLabelText('Market symbol'),
      'BTC — Bitcoin (CoinGecko)',
    )
    await waitFor(() => expect(priceState.keys.has('coingecko:bitcoin')).toBe(true))
    await saveChanges(user)

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    const [alert] = await savedAlerts()
    expect(alert).toMatchObject({
      id: seeded.id,
      binanceSymbol: null,
      coingeckoId: 'bitcoin',
      referencePrice: 67000,
    })
  })

  it('preserves runtime state on a note-only edit', async () => {
    const seeded = await seedAlert({
      priceMode: 'crossing',
      level: 68000,
      repeat: 'cross-back',
      armed: false,
      lastPrice: 65000,
      lastFiredAt: 123456789,
    })
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    const user = userEvent.setup()
    const { onClose } = await renderForm(seeded)

    await user.clear(screen.getByLabelText('Note'))
    await user.type(screen.getByLabelText('Note'), 'note only')
    await saveChanges(user)

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    const [alert] = await savedAlerts()
    expect(alert).toMatchObject({
      id: seeded.id,
      note: 'note only',
      armed: false,
      lastPrice: 65000,
      lastFiredAt: 123456789,
    })
  })

  it('resets runtime state when the symbol changes', async () => {
    const seeded = await seedAlert({
      priceMode: 'crossing',
      level: 68000,
      repeat: 'cross-back',
      armed: false,
      lastPrice: 65000,
      lastFiredAt: 123456789,
    })
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    symbolState.bySymbol.set('ETH', [ethereumCandidate()])
    const user = userEvent.setup()
    const { onClose } = await renderForm(seeded)

    const symbolInput = screen.getByLabelText('Coin')
    await user.clear(symbolInput)
    await user.type(symbolInput, 'ETH')
    await waitFor(() => expect(priceState.keys.has('binance:ETHUSDT')).toBe(true))
    await saveChanges(user)

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    const [alert] = await savedAlerts()
    expect(alert).toMatchObject({
      id: seeded.id,
      symbol: 'ETH',
      armed: true,
      lastPrice: null,
      lastFiredAt: null,
    })
  })

  it('keeps runtime state written after the sheet opened', async () => {
    const seeded = await seedAlert({
      priceMode: 'crossing',
      level: 68000,
      repeat: 'cross-back',
      armed: true,
      lastPrice: 66000,
      lastFiredAt: null,
    })
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    const user = userEvent.setup()
    const { onClose } = await renderForm(seeded)

    await updateAlert(seeded.id, {
      armed: false,
      lastPrice: 69000,
      lastFiredAt: 987654321,
      enabled: false,
    })
    await user.clear(screen.getByLabelText('Note'))
    await user.type(screen.getByLabelText('Note'), 'after fire')
    await saveChanges(user)

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    const [alert] = await savedAlerts()
    expect(alert).toMatchObject({
      id: seeded.id,
      note: 'after fire',
      enabled: false,
      armed: false,
      lastPrice: 69000,
      lastFiredAt: 987654321,
    })
  })

  it('keeps a newer percent reference written after the sheet opened', async () => {
    const seeded = await seedAlert({
      kind: 'percent',
      priceMode: null,
      level: null,
      percent: 5,
      percentDirection: 'up',
      referencePrice: 100,
    })
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    const user = userEvent.setup()
    const { onClose } = await renderForm(seeded)

    await updateAlert(seeded.id, {
      referencePrice: 120,
      lastFiredAt: 500,
      enabled: false,
    })
    await user.clear(screen.getByLabelText('Note'))
    await user.type(screen.getByLabelText('Note'), 'after percent fire')
    await saveChanges(user)

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    const [alert] = await savedAlerts()
    expect(alert).toMatchObject({
      id: seeded.id,
      note: 'after percent fire',
      enabled: false,
      referencePrice: 120,
      lastFiredAt: 500,
    })
  })

  it('calls onSaved after a successful edit', async () => {
    const seeded = await seedAlert()
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    const onSaved = vi.fn()
    const user = userEvent.setup()
    await renderForm(seeded, onSaved)

    await saveChanges(user)

    await waitFor(() => expect(onSaved).toHaveBeenCalledOnce())
  })

  it('surfaces the save error when the rule disappeared while the sheet was open', async () => {
    const seeded = await seedAlert()
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    const onSaved = vi.fn()
    const user = userEvent.setup()
    const { onClose } = await renderForm(seeded, onSaved)

    await deleteAlert(seeded.id)
    await saveChanges(user)

    expect(
      await screen.findByText('Could not save this alert. Check the values and try again.'),
    ).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
    expect(onSaved).not.toHaveBeenCalled()
    expect(await listAlerts()).toHaveLength(0)
  })

  it('keeps a paused rule paused when it is saved', async () => {
    const seeded = await seedAlert({ enabled: false })
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    const user = userEvent.setup()
    const { onClose } = await renderForm(seeded)

    await saveChanges(user)

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    const [alert] = await savedAlerts()
    expect(alert).toMatchObject({ id: seeded.id, enabled: false })
  })
})

describe('AlertRuleFormSheet live truth feedback', () => {
  it('re-evaluates fresh reference prices as time passes', () => {
    vi.useFakeTimers()
    try {
      vi.setSystemTime(NOW)
      const seeded = {
        ...alertDraft({
          kind: 'percent',
          priceMode: null,
          level: null,
          percent: 5,
          percentDirection: 'up',
          referencePrice: null,
        }),
        id: 'rule-live-now',
        createdAt: NOW,
        updatedAt: NOW,
      } as PriceAlert
      symbolState.bySymbol.set('BTC', [binanceCandidate()])
      priceState.prices.set('binance:BTCUSDT', freshPrice({ fetchedAt: NOW }))
      render(
        <I18nProvider preference="en">
          <AlertRuleFormSheet alert={seeded} onClose={vi.fn()} />
        </I18nProvider>,
      )

      expect(screen.getByText('Reference price: 68,000')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Save changes' })).toBeEnabled()

      vi.setSystemTime(NOW + STALE_MS + 30_000)
      act(() => {
        vi.advanceTimersByTime(30_000)
      })

      expect(
        screen.getByText(
          'No current price for this coin yet. A percent rule needs a price before it can be saved.',
        ),
      ).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled()
    } finally {
      vi.useRealTimers()
    }
  })

  it.each(['Down', 'Either'] as const)(
    'shows an inline error for %s percent at or above 100 percent',
    async (direction) => {
      symbolState.bySymbol.set('BTC', [binanceCandidate()])
      priceState.prices.set('binance:BTCUSDT', freshPrice())
      const user = userEvent.setup()
      await renderForm(null)

      await enterSymbol(user)
      await user.click(screen.getByRole('radio', { name: 'Percent' }))
      await chooseOption(user, screen.getByLabelText('Direction'), direction)
      await user.type(screen.getByLabelText('Change'), '100')

      expect(
        screen.getByText('Down or both direction percent change must be below 100%.'),
      ).toBeInTheDocument()
      await createRule(user)
      expect(
        screen.getByText('Down or both direction percent change must be below 100%.'),
      ).toBeInTheDocument()
      expect(await listAlerts()).toHaveLength(0)
    },
  )

  it('always explains why Percent cannot save without a reference price', async () => {
    const user = userEvent.setup()
    await renderForm(null)

    await user.click(screen.getByRole('radio', { name: 'Percent' }))

    expect(
      screen.getByText(
        'No current price for this coin yet. A percent rule needs a price before it can be saved.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Create alert' })).toBeDisabled()
  })

  it('shows validation errors while editing an existing rule', async () => {
    const seeded = await seedAlert()
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    const user = userEvent.setup()
    await renderForm(seeded)

    await chooseOption(user, screen.getByLabelText('Price mode'), 'Range')
    await user.type(screen.getByLabelText('Range low'), '70000')
    await user.type(screen.getByLabelText('Range high'), '60000')
    await saveChanges(user)

    expect(
      await screen.findByText('The range low must be below the range high.'),
    ).toBeInTheDocument()
    expect(await listAlerts()).toHaveLength(1)
  })
})

describe('AlertRuleFormSheet dirty close confirmation', () => {
  it('asks before discarding edits and keeps them on cancel', async () => {
    const user = userEvent.setup()
    const { onClose } = await renderForm(null)
    await user.type(screen.getByLabelText('Note'), 'watch breakout')

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onClose).not.toHaveBeenCalled()
    const confirm = await screen.findByRole('dialog', { name: 'Discard changes?' })
    await user.click(within(confirm).getByRole('button', { name: 'Cancel' }))
    expect(screen.getByLabelText('Note')).toHaveValue('watch breakout')

    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    const retry = await screen.findByRole('dialog', { name: 'Discard changes?' })
    await user.click(within(retry).getByRole('button', { name: 'Discard changes' }))

    expect(onClose).toHaveBeenCalledOnce()
  })

  it('closes without a prompt when untouched', async () => {
    const user = userEvent.setup()
    const { onClose } = await renderForm(null)

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onClose).toHaveBeenCalledOnce()
  })

  it('closes without a prompt when editing auto-resolves the mapping and current price', async () => {
    const seeded = await seedAlert({
      symbol: 'BTC',
      binanceSymbol: null,
      coingeckoId: null,
    })
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    priceState.prices.set('binance:BTCUSDT', freshPrice())
    const user = userEvent.setup()
    const { onClose } = await renderForm(seeded)

    expect(await screen.findByText('Current price: 68,000')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onClose).toHaveBeenCalledOnce()
    expect(screen.queryByRole('dialog', { name: 'Discard changes?' })).not.toBeInTheDocument()
  })
})

describe('AlertRuleFormSheet keyboard navigation', () => {
  it('moves focus to the next field on Enter', async () => {
    const user = userEvent.setup()
    await renderForm(null)

    const level = screen.getByLabelText('Level')
    level.focus()
    await user.keyboard('{Enter}')

    expect(screen.getByLabelText('Note')).toHaveFocus()
  })
})
