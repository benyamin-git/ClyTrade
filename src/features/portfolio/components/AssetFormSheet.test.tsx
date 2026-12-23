import { act, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SettingsI18nBridge } from '@/app/SettingsI18nBridge'
import type { Asset } from '@/data/models/asset'
import type { Market } from '@/data/models/market'
import { DEFAULT_PREFERENCES } from '@/data/models/settings'
import { clearAssets, createAsset, listAssets, updateAsset } from '@/data/repositories/assets.repo'
import { clearSettings, setPreferences } from '@/data/repositories/settings.repo'
import { PreferencesGate } from '@/features/settings/components/PreferencesGate'
import { SettingsProvider } from '@/features/settings/SettingsProvider'
import { chooseOption } from '@/test/chooseOption'
import type { SymbolCandidate } from '@/market/symbols'
import { useSymbolMappingSync } from '@/market/useSymbolMappingSync'
import { AssetFormSheet } from './AssetFormSheet'

const symbolState = vi.hoisted(() => ({
  bySymbol: new Map<string, SymbolCandidate[]>(),
}))

vi.mock('@/market/symbols', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/market/symbols')>()
  return {
    ...actual,
    resolveSymbol: async (input: string) =>
      symbolState.bySymbol.get(input.trim().toUpperCase()) ?? [],
  }
})

function makeAsset(market: Market, overrides: Partial<Asset> = {}): Asset {
  return {
    id: 'asset-1',
    symbol: 'BTC',
    market,
    name: 'Bitcoin',
    quantity: 1,
    averageCost: 100,
    currentPrice: null,
    notes: null,
    autoPrice: false,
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

const PRICE_UNAVAILABLE =
  'No live price found for this symbol. You can still save; it will be valued at average cost.'

async function renderForm(asset: Asset | null, onClose: () => void = () => undefined) {
  render(
    <SettingsProvider>
      <SettingsI18nBridge>
        <PreferencesGate>
          <AssetFormSheet asset={asset} onClose={onClose} />
        </PreferencesGate>
      </SettingsI18nBridge>
    </SettingsProvider>,
  )
  await screen.findByLabelText('Symbol')
}

async function fillNewAsset(user: ReturnType<typeof userEvent.setup>, symbol = 'BTC') {
  await user.type(screen.getByLabelText('Symbol'), symbol)
  await user.type(screen.getByLabelText('Quantity'), '1')
  await user.type(screen.getByLabelText('Average cost'), '100')
}

async function savedAssets(): Promise<Asset[]> {
  await waitFor(async () => {
    expect(await listAssets()).toHaveLength(1)
  })
  return listAssets()
}

async function saveNewAsset(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Add asset' }))
  return savedAssets()
}

async function saveChanges(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Save changes' }))
  return savedAssets()
}

async function seedAsset(overrides: Partial<Asset> = {}): Promise<Asset> {
  return createAsset({
    symbol: 'BTC',
    market: 'crypto',
    name: 'Bitcoin',
    quantity: 1,
    averageCost: 100,
    currentPrice: null,
    notes: null,
    autoPrice: false,
    binanceSymbol: null,
    coingeckoId: null,
    ...overrides,
  })
}

describe('AssetFormSheet market field', () => {
  beforeEach(async () => {
    await clearSettings()
    await clearAssets()
    symbolState.bySymbol.clear()
  })

  it('prefills the market from preferences for a new asset', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, defaultMarket: 'crypto' })
    await renderForm(null)

    expect(await screen.findByLabelText('Market')).toHaveTextContent('Crypto')
  })

  it('shows the market of an existing asset', async () => {
    await renderForm(makeAsset('forex'))

    expect(await screen.findByLabelText('Market')).toHaveTextContent('Forex')
  })
})

describe('AssetFormSheet live pricing', () => {
  beforeEach(async () => {
    await clearSettings()
    await clearAssets()
    symbolState.bySymbol.clear()
  })

  it('does not render a current price field', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, defaultMarket: 'crypto' })
    await renderForm(null)

    expect(screen.queryByLabelText('Current price')).not.toBeInTheDocument()
  })

  it('defaults a new crypto asset to live pricing', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, defaultMarket: 'crypto' })
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    const user = userEvent.setup()
    await renderForm(null)

    const livePricing = await screen.findByRole('switch', { name: 'Live pricing' })
    expect(livePricing).toHaveAttribute('aria-checked', 'true')

    await fillNewAsset(user)
    await waitFor(() => expect(screen.getByLabelText('Market symbol')).toHaveTextContent('BTCUSDT'))
    const [asset] = await saveNewAsset(user)
    expect(asset).toMatchObject({
      autoPrice: true,
      binanceSymbol: 'BTCUSDT',
      coingeckoId: null,
      currentPrice: null,
      priceUpdatedAt: null,
    })
  })

  it('defaults a new non-crypto asset to static pricing', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, defaultMarket: 'forex' })
    const user = userEvent.setup()
    await renderForm(null)

    expect(screen.queryByRole('switch', { name: 'Live pricing' })).not.toBeInTheDocument()

    await fillNewAsset(user, 'EURUSD')
    const [asset] = await saveNewAsset(user)
    expect(asset).toMatchObject({
      autoPrice: false,
      binanceSymbol: null,
      coingeckoId: null,
      currentPrice: null,
    })
  })

  it('shows the market symbol picker for an unspecified market and switches it to crypto', async () => {
    symbolState.bySymbol.set('BTC', [binanceCandidate(), coinGeckoCandidate()])
    const user = userEvent.setup()
    await renderForm(null)

    await user.type(screen.getByLabelText('Symbol'), 'BTC')
    const picker = await screen.findByLabelText('Market symbol')
    await chooseOption(user, picker, 'BTC — Bitcoin (CoinGecko)')

    expect(screen.getByLabelText('Market')).toHaveTextContent('Crypto')
    const livePricing = await screen.findByRole('switch', { name: 'Live pricing' })
    expect(livePricing).toHaveAttribute('aria-checked', 'true')

    await user.type(screen.getByLabelText('Quantity'), '1')
    await user.type(screen.getByLabelText('Average cost'), '100')

    const [asset] = await saveNewAsset(user)
    expect(asset).toMatchObject({
      market: 'crypto',
      autoPrice: true,
      binanceSymbol: 'BTCUSDT',
      coingeckoId: 'bitcoin',
    })
  })

  it('switches an unspecified asset to crypto when the symbol has one match', async () => {
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    const user = userEvent.setup()
    await renderForm(null)

    await user.type(screen.getByLabelText('Symbol'), 'BTC')
    expect(screen.getByLabelText('Market')).toHaveTextContent('Unspecified')
    await chooseOption(
      user,
      await screen.findByLabelText('Market symbol'),
      'BTCUSDT — BTCUSDT (Binance)',
    )
    expect(screen.getByLabelText('Market')).toHaveTextContent('Crypto')
    await waitFor(() => expect(screen.getByLabelText('Market symbol')).toHaveTextContent('BTCUSDT'))

    await user.type(screen.getByLabelText('Quantity'), '1')
    await user.type(screen.getByLabelText('Average cost'), '100')

    const [asset] = await saveNewAsset(user)
    expect(asset).toMatchObject({
      market: 'crypto',
      autoPrice: true,
      binanceSymbol: 'BTCUSDT',
    })
  })

  it('keeps an existing unspecified asset unspecified until a symbol is chosen', async () => {
    const seeded = await seedAsset({ market: 'unspecified' })
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    const user = userEvent.setup()
    await renderForm(seeded)

    expect(await screen.findByLabelText('Market symbol')).toBeInTheDocument()
    expect(screen.getByLabelText('Market')).toHaveTextContent('Unspecified')

    const [asset] = await saveChanges(user)
    expect(asset?.market).toBe('unspecified')
  })

  it('keeps the stored live pricing setting when editing', async () => {
    const seeded = await seedAsset({ autoPrice: false, binanceSymbol: 'BTCUSDT' })
    symbolState.bySymbol.set('BTC', [binanceCandidate(), coinGeckoCandidate()])
    const user = userEvent.setup()
    await renderForm(seeded)

    const livePricing = await screen.findByRole('switch', { name: 'Live pricing' })
    expect(livePricing).toHaveAttribute('aria-checked', 'false')

    const [asset] = await saveChanges(user)
    expect(asset).toMatchObject({ autoPrice: false, binanceSymbol: 'BTCUSDT', coingeckoId: null })
  })

  it('clears a stored live pricing setting on a non-crypto asset', async () => {
    const seeded = await seedAsset({ market: 'forex', symbol: 'EURUSD', autoPrice: true })
    const user = userEvent.setup()
    await renderForm(seeded)

    expect(screen.queryByRole('switch', { name: 'Live pricing' })).not.toBeInTheDocument()

    const [asset] = await saveChanges(user)
    expect(asset?.autoPrice).toBe(false)
  })

  it('shows the picker for ambiguous candidates and saves the chosen mapping', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, defaultMarket: 'crypto' })
    symbolState.bySymbol.set('BTC', [binanceCandidate(), coinGeckoCandidate()])
    const user = userEvent.setup()
    await renderForm(null)

    await user.type(screen.getByLabelText('Symbol'), 'BTC')
    const picker = await screen.findByLabelText('Market symbol')
    await chooseOption(user, picker, 'BTC — Bitcoin (CoinGecko)')
    await user.type(screen.getByLabelText('Quantity'), '1')
    await user.type(screen.getByLabelText('Average cost'), '100')

    const [asset] = await saveNewAsset(user)
    expect(asset).toMatchObject({
      autoPrice: true,
      binanceSymbol: 'BTCUSDT',
      coingeckoId: 'bitcoin',
    })
  })

  it('selects a single preferred candidate automatically', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, defaultMarket: 'crypto' })
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    const user = userEvent.setup()
    await renderForm(null)

    await fillNewAsset(user)
    await waitFor(() => expect(screen.getByLabelText('Market symbol')).toHaveTextContent('BTCUSDT'))

    const [asset] = await saveNewAsset(user)
    expect(asset).toMatchObject({ autoPrice: true, binanceSymbol: 'BTCUSDT', coingeckoId: null })
  })

  it('auto-selects a CoinGecko candidate when CoinGecko is pinned', async () => {
    await setPreferences({
      ...DEFAULT_PREFERENCES,
      defaultMarket: 'crypto',
      priceProvider: 'coingecko',
    })
    symbolState.bySymbol.set('BTC', [binanceCandidate(), coinGeckoOnlyCandidate()])
    const user = userEvent.setup()
    await renderForm(null)

    await fillNewAsset(user)
    await waitFor(() =>
      expect(screen.getByLabelText('Market symbol')).toHaveTextContent('CoinGecko'),
    )

    const [asset] = await saveNewAsset(user)
    expect(asset).toMatchObject({ autoPrice: true, binanceSymbol: null, coingeckoId: 'bitcoin' })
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
    await renderForm(null)

    await user.type(screen.getByLabelText('Symbol'), 'BTC')
    expect(await screen.findByText(PRICE_UNAVAILABLE)).toBeInTheDocument()

    await user.type(screen.getByLabelText('Quantity'), '1')
    await user.type(screen.getByLabelText('Average cost'), '100')

    const [asset] = await saveNewAsset(user)
    expect(asset).toMatchObject({
      autoPrice: true,
      binanceSymbol: null,
      coingeckoId: null,
      currentPrice: null,
    })
  })

  it('saves the live pricing toggle and mapping round-trip', async () => {
    const seeded = await seedAsset({
      autoPrice: true,
      binanceSymbol: 'BTCUSDT',
      coingeckoId: 'bitcoin',
      currentPrice: 68000,
      priceUpdatedAt: 1000,
    })
    symbolState.bySymbol.set('BTC', [binanceCandidate(), coinGeckoCandidate()])
    const user = userEvent.setup()
    await renderForm(seeded)

    await user.click(screen.getByRole('switch', { name: 'Live pricing' }))

    const [asset] = await saveChanges(user)
    expect(asset).toMatchObject({
      autoPrice: false,
      binanceSymbol: 'BTCUSDT',
      coingeckoId: 'bitcoin',
      currentPrice: null,
      priceUpdatedAt: null,
    })
  })

  it('allows live pricing for sample assets', async () => {
    const seeded = await seedAsset({
      market: 'crypto',
      autoPrice: true,
      binanceSymbol: 'BTCUSDT',
      currentPrice: 68000,
      priceUpdatedAt: 1000,
      isSample: true,
    })
    const user = userEvent.setup()
    await renderForm(seeded)

    const livePricing = await screen.findByRole('switch', { name: 'Live pricing' })
    expect(livePricing).toBeEnabled()
    expect(livePricing).toHaveAttribute('aria-checked', 'true')

    const [asset] = await saveChanges(user)
    expect(asset).toMatchObject({
      autoPrice: true,
      isSample: true,
      currentPrice: 68000,
      priceUpdatedAt: 1000,
    })
  })

  it('drops a stale mapping when the symbol changes to an unresolvable one', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, defaultMarket: 'crypto' })
    symbolState.bySymbol.set('BTC', [binanceCandidate(), coinGeckoCandidate()])
    const user = userEvent.setup()
    await renderForm(null)

    const symbolInput = screen.getByLabelText('Symbol')
    await user.type(symbolInput, 'BTC')
    await chooseOption(
      user,
      await screen.findByLabelText('Market symbol'),
      'BTC — Bitcoin (CoinGecko)',
    )

    await user.clear(symbolInput)
    await user.type(symbolInput, 'ETH')
    await screen.findByText(PRICE_UNAVAILABLE)

    await user.type(screen.getByLabelText('Quantity'), '1')
    await user.type(screen.getByLabelText('Average cost'), '100')

    const [asset] = await saveNewAsset(user)
    expect(asset).toMatchObject({
      symbol: 'ETH',
      binanceSymbol: null,
      coingeckoId: null,
    })
  })

  it('drops a stored mapping when an edited asset changes symbol', async () => {
    const seeded = await seedAsset({
      autoPrice: true,
      binanceSymbol: 'BTCUSDT',
      coingeckoId: 'bitcoin',
      currentPrice: 68000,
      priceUpdatedAt: 1000,
    })
    const user = userEvent.setup()
    await renderForm(seeded)

    const symbolInput = screen.getByLabelText('Symbol')
    await user.clear(symbolInput)
    await user.type(symbolInput, 'ETH')
    await screen.findByText(PRICE_UNAVAILABLE)

    const [asset] = await saveChanges(user)
    expect(asset).toMatchObject({
      symbol: 'ETH',
      binanceSymbol: null,
      coingeckoId: null,
      currentPrice: null,
      priceUpdatedAt: null,
    })
  })

  it('drops a legacy mapping on a non-crypto asset when saving', async () => {
    const seeded = await seedAsset({
      market: 'forex',
      symbol: 'EURUSD',
      autoPrice: false,
      binanceSymbol: 'BTCUSDT',
      coingeckoId: 'bitcoin',
    })
    const user = userEvent.setup()
    await renderForm(seeded)

    const [asset] = await saveChanges(user)
    expect(asset).toMatchObject({
      market: 'forex',
      autoPrice: false,
      binanceSymbol: null,
      coingeckoId: null,
    })
  })

  it('saves an explicit None opt-out and stays unmapped after auto-mapping sync', async () => {
    const seeded = await seedAsset({
      symbol: 'BTC',
      market: 'crypto',
      autoPrice: true,
      binanceSymbol: 'BTCUSDT',
      coingeckoId: null,
      currentPrice: 68000,
      priceUpdatedAt: 1000,
    })
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    const user = userEvent.setup()
    await renderForm(seeded)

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

    const [stored] = await listAssets()
    expect(stored).toMatchObject({
      binanceSymbol: null,
      coingeckoId: null,
      mappingOptOut: true,
    })
  })

  it('clears the opt-out when a candidate is chosen for a live asset', async () => {
    const seeded = await seedAsset({
      symbol: 'BTC',
      market: 'crypto',
      autoPrice: true,
      binanceSymbol: null,
      coingeckoId: null,
      mappingOptOut: true,
    })
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    const user = userEvent.setup()
    await renderForm(seeded)

    const picker = await screen.findByLabelText('Market symbol')
    await chooseOption(user, picker, 'BTCUSDT — BTCUSDT (Binance)')
    const [saved] = await saveChanges(user)
    expect(saved).toMatchObject({
      binanceSymbol: 'BTCUSDT',
      coingeckoId: null,
      mappingOptOut: false,
    })
  })

  it('resolves a new mapping after the symbol changes', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, defaultMarket: 'crypto' })
    symbolState.bySymbol.set('BTC', [binanceCandidate(), coinGeckoCandidate()])
    symbolState.bySymbol.set('ETH', [ethereumCandidate()])
    const user = userEvent.setup()
    await renderForm(null)

    const symbolInput = screen.getByLabelText('Symbol')
    await user.type(symbolInput, 'BTC')
    await chooseOption(
      user,
      await screen.findByLabelText('Market symbol'),
      'BTC — Bitcoin (CoinGecko)',
    )

    await user.clear(symbolInput)
    await user.type(symbolInput, 'ETH')
    await waitFor(() => expect(screen.getByLabelText('Market symbol')).toHaveTextContent('ETHUSDT'))

    await user.type(screen.getByLabelText('Quantity'), '1')
    await user.type(screen.getByLabelText('Average cost'), '100')

    const [asset] = await saveNewAsset(user)
    expect(asset).toMatchObject({
      symbol: 'ETH',
      binanceSymbol: 'ETHUSDT',
      coingeckoId: null,
    })
  })
})

describe('AssetFormSheet validation and mapping clearing', () => {
  beforeEach(async () => {
    await clearSettings()
    await clearAssets()
    symbolState.bySymbol.clear()
  })

  it('shows inline errors for non-positive quantity and does not save', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, defaultMarket: 'forex' })
    const user = userEvent.setup()
    await renderForm(null)
    await user.type(screen.getByLabelText('Symbol'), 'EURUSD')
    await user.type(screen.getByLabelText('Quantity'), '0')
    await user.type(screen.getByLabelText('Average cost'), '100')
    await user.click(screen.getByRole('button', { name: 'Add asset' }))
    expect(await screen.findByText('Quantity must be greater than 0.')).toBeInTheDocument()
    expect(screen.getByLabelText('Quantity')).toHaveAttribute('aria-invalid', 'true')
    expect(await listAssets()).toEqual([])
  })

  it('clears validation errors when the invalid fields are corrected', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, defaultMarket: 'forex' })
    const user = userEvent.setup()
    await renderForm(null)

    await user.click(screen.getByRole('button', { name: 'Add asset' }))
    expect(await screen.findByText('Symbol is required.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Symbol'), 'EURUSD')
    expect(screen.queryByText('Symbol is required.')).not.toBeInTheDocument()

    await user.type(screen.getByLabelText('Quantity'), '0')
    await user.type(screen.getByLabelText('Average cost'), '100')
    await user.click(screen.getByRole('button', { name: 'Add asset' }))
    expect(await screen.findByText('Quantity must be greater than 0.')).toBeInTheDocument()
    await user.clear(screen.getByLabelText('Quantity'))
    await user.type(screen.getByLabelText('Quantity'), '1')
    expect(screen.queryByText('Quantity must be greater than 0.')).not.toBeInTheDocument()
  })

  it('rejects overlong symbol, name and notes before saving', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, defaultMarket: 'forex' })
    const user = userEvent.setup()
    await renderForm(null)

    fireEvent.change(screen.getByLabelText('Symbol'), { target: { value: 'A'.repeat(65) } })
    await user.type(screen.getByLabelText('Quantity'), '1')
    await user.type(screen.getByLabelText('Average cost'), '100')
    await user.click(screen.getByRole('button', { name: 'Add asset' }))
    expect(
      await screen.findByText('Symbol cannot be longer than 64 characters.'),
    ).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Symbol'), { target: { value: 'EURUSD' } })
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'n'.repeat(201) } })
    await user.click(screen.getByRole('button', { name: 'Add asset' }))
    expect(
      await screen.findByText('Name cannot be longer than 200 characters.'),
    ).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Euro' } })
    fireEvent.change(screen.getByLabelText('Notes'), { target: { value: 'n'.repeat(10_001) } })
    await user.click(screen.getByRole('button', { name: 'Add asset' }))
    expect(
      await screen.findByText('Notes cannot be longer than 10000 characters.'),
    ).toBeInTheDocument()
    expect(await listAssets()).toEqual([])
  })

  it('rejects finite quantity and cost values whose product overflows', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, defaultMarket: 'forex' })
    const user = userEvent.setup()
    await renderForm(null)
    fireEvent.change(screen.getByLabelText('Symbol'), { target: { value: 'EURUSD' } })
    fireEvent.change(screen.getByLabelText('Quantity'), { target: { value: '1e154' } })
    fireEvent.change(screen.getByLabelText('Average cost'), { target: { value: '1e155' } })
    await user.click(screen.getByRole('button', { name: 'Add asset' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The holding value is too large to calculate safely. Check quantity, average cost and current price.',
    )
    expect(await listAssets()).toEqual([])
  })

  it('rejects an edit that overflows with the preserved live price', async () => {
    const seeded = await seedAsset({
      market: 'crypto',
      symbol: 'BTC',
      autoPrice: true,
      binanceSymbol: 'BTCUSDT',
      currentPrice: 1e308,
      quantity: 1,
      averageCost: 1,
    })
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    const user = userEvent.setup()
    await renderForm(seeded)
    fireEvent.change(screen.getByLabelText('Quantity'), { target: { value: '1e308' } })
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The holding value is too large to calculate safely. Check quantity, average cost and current price.',
    )
    const [stored] = await listAssets()
    expect(stored?.quantity).toBe(1)
  })

  it('clears provider mappings and the stored price when switching away from crypto', async () => {
    const seeded = await seedAsset({
      market: 'crypto',
      autoPrice: true,
      binanceSymbol: 'BTCUSDT',
      coingeckoId: 'bitcoin',
      currentPrice: 100,
      priceUpdatedAt: 1000,
    })
    const user = userEvent.setup()
    await renderForm(seeded)
    await chooseOption(user, screen.getByLabelText('Market'), 'Forex')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    const [saved] = await savedAssets()
    expect(saved).toMatchObject({
      market: 'forex',
      autoPrice: false,
      binanceSymbol: null,
      coingeckoId: null,
      currentPrice: null,
      priceUpdatedAt: null,
    })
  })
})

describe('AssetFormSheet price preservation and validation', () => {
  beforeEach(async () => {
    await clearSettings()
    await clearAssets()
    symbolState.bySymbol.clear()
  })

  it('rejects a negative average cost after the field blurs', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, defaultMarket: 'forex' })
    const user = userEvent.setup()
    await renderForm(null)
    await user.type(screen.getByLabelText('Symbol'), 'EURUSD')
    await user.type(screen.getByLabelText('Quantity'), '1')
    const averageCost = screen.getByLabelText('Average cost')
    await user.type(averageCost, '100')
    await user.clear(averageCost)
    await user.type(averageCost, '-5')
    await user.tab()
    await user.click(screen.getByRole('button', { name: 'Add asset' }))

    expect(await screen.findByText('Average cost cannot be negative.')).toBeInTheDocument()
    expect(await listAssets()).toEqual([])
  })

  it('keeps a stored live quote when editing other fields', async () => {
    const seeded = await seedAsset({
      market: 'crypto',
      symbol: 'BTC',
      autoPrice: true,
      binanceSymbol: 'BTCUSDT',
      coingeckoId: 'bitcoin',
      currentPrice: 68000,
      priceUpdatedAt: 1000,
    })
    symbolState.bySymbol.set('BTC', [binanceCandidate(), coinGeckoCandidate()])
    const user = userEvent.setup()
    await renderForm(seeded)
    const notes = screen.getByLabelText('Notes')
    await user.type(notes, 'updated')
    const [asset] = await saveChanges(user)
    expect(asset).toMatchObject({
      currentPrice: 68000,
      priceUpdatedAt: 1000,
    })
  })

  it('preserves a fresher live quote written while the edit sheet is open', async () => {
    const seeded = await seedAsset({
      market: 'crypto',
      symbol: 'BTC',
      autoPrice: true,
      binanceSymbol: 'BTCUSDT',
      coingeckoId: null,
      currentPrice: 68000,
      priceUpdatedAt: 1000,
    })
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    const user = userEvent.setup()
    await renderForm(seeded)
    await user.type(screen.getByLabelText('Notes'), 'updated')
    await updateAsset(seeded.id, { currentPrice: 70000, priceUpdatedAt: 5000 })
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(async () => {
      const [asset] = await listAssets()
      expect(asset).toMatchObject({
        notes: 'updated',
        currentPrice: 70000,
        priceUpdatedAt: 5000,
        binanceSymbol: 'BTCUSDT',
      })
    })
  })

  it('preserves a fresher live quote when only mappingOptOut changes', async () => {
    const seeded = await seedAsset({
      market: 'crypto',
      symbol: 'BTC',
      autoPrice: true,
      binanceSymbol: 'BTCUSDT',
      coingeckoId: null,
      mappingOptOut: true,
      currentPrice: 68000,
      priceUpdatedAt: 1000,
    })
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    const user = userEvent.setup()
    await renderForm(seeded)

    const picker = await screen.findByLabelText('Market symbol')
    await chooseOption(user, picker, 'BTCUSDT — BTCUSDT (Binance)')
    await updateAsset(seeded.id, { currentPrice: 70000, priceUpdatedAt: 5000 })
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(async () => {
      const [asset] = await listAssets()
      expect(asset).toMatchObject({
        mappingOptOut: false,
        binanceSymbol: 'BTCUSDT',
        currentPrice: 70000,
        priceUpdatedAt: 5000,
      })
    })
  })

  it('shows a conflict error when pricing changed while editing', async () => {
    const seeded = await seedAsset({
      market: 'crypto',
      symbol: 'BTC',
      autoPrice: true,
      binanceSymbol: 'BTCUSDT',
      coingeckoId: null,
      currentPrice: 68000,
      priceUpdatedAt: 1000,
    })
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    const user = userEvent.setup()
    await renderForm(seeded)

    await user.click(screen.getByRole('switch', { name: 'Live pricing' }))
    await updateAsset(seeded.id, { binanceSymbol: 'ETHUSDT' })
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This asset changed while you were editing. Review it and try again.',
    )
    const [stored] = await listAssets()
    expect(stored).toMatchObject({
      autoPrice: true,
      binanceSymbol: 'ETHUSDT',
      currentPrice: 68000,
      priceUpdatedAt: 1000,
    })
  })
})

describe('AssetFormSheet dirty close confirmation', () => {
  beforeEach(async () => {
    await clearSettings()
    await clearAssets()
    symbolState.bySymbol.clear()
  })

  it('asks before discarding edits and closes after confirmation', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, defaultMarket: 'forex' })
    const user = userEvent.setup()
    const onClose = vi.fn()
    await renderForm(null, onClose)
    await user.type(screen.getByLabelText('Notes'), 'draft note')

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onClose).not.toHaveBeenCalled()
    const confirm = await screen.findByRole('dialog', { name: 'Discard changes?' })
    await user.click(within(confirm).getByRole('button', { name: 'Discard changes' }))

    expect(onClose).toHaveBeenCalledOnce()
  })

  it('closes without a prompt when untouched', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, defaultMarket: 'forex' })
    const user = userEvent.setup()
    const onClose = vi.fn()
    await renderForm(null, onClose)

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onClose).toHaveBeenCalledOnce()
  })

  it('closes without a prompt for an untouched legacy non-crypto asset', async () => {
    const seeded = await seedAsset({
      market: 'forex',
      symbol: 'EURUSD',
      autoPrice: false,
      binanceSymbol: 'BTCUSDT',
      coingeckoId: 'bitcoin',
    })
    const user = userEvent.setup()
    const onClose = vi.fn()
    await renderForm(seeded, onClose)

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onClose).toHaveBeenCalledOnce()
    expect(screen.queryByRole('dialog', { name: 'Discard changes?' })).not.toBeInTheDocument()
  })

  it('closes without a prompt when editing auto-resolves an asset mapping', async () => {
    const seeded = await seedAsset({ market: 'crypto', autoPrice: true })
    symbolState.bySymbol.set('BTC', [binanceCandidate()])
    const user = userEvent.setup()
    const onClose = vi.fn()
    await renderForm(seeded, onClose)

    await waitFor(() => expect(screen.getByLabelText('Market symbol')).toHaveTextContent('BTCUSDT'))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onClose).toHaveBeenCalledOnce()
    expect(screen.queryByRole('dialog', { name: 'Discard changes?' })).not.toBeInTheDocument()
  })
})

describe('AssetFormSheet keyboard navigation', () => {
  beforeEach(async () => {
    await clearSettings()
    await clearAssets()
  })

  it('moves focus to the next field on Enter', async () => {
    const user = userEvent.setup()
    await renderForm(null)

    const quantity = screen.getByLabelText('Quantity')
    quantity.focus()
    await user.keyboard('{Enter}')

    expect(screen.getByLabelText('Average cost')).toHaveFocus()
  })
})
