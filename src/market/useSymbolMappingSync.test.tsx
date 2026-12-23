import { act, render, renderHook, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AssetDraft } from '@/data/models/asset'
import type { TradeDraft } from '@/data/models/trade'
import { SymbolMappingNotice } from '@/features/alerts/components/SymbolMappingNotice'
import { I18nProvider } from '@/i18n/I18nProvider'
import {
  clearAssets,
  createAsset,
  deleteAsset,
  listAssets,
  updateAsset,
} from '@/data/repositories/assets.repo'
import { clearTrades, createTrade, listTrades, updateTrade } from '@/data/repositories/trades.repo'
import { clearSettings, setPreferences } from '@/data/repositories/settings.repo'
import { DEFAULT_PREFERENCES } from '@/data/models/settings'
import type { SymbolCandidate } from './symbols'
import {
  resetSymbolMappingStatus,
  retrySymbolMapping,
  useSymbolMappingSync,
} from './useSymbolMappingSync'
import { useSymbolMappingStatus } from './symbolMappingStatus'

const symbols = vi.hoisted(() => ({
  resolveSymbol: vi.fn<(input: string) => Promise<SymbolCandidate[]>>(),
}))

vi.mock('./symbols', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./symbols')>()
  return { ...actual, resolveSymbol: symbols.resolveSymbol }
})

function assetDraft(overrides: Partial<AssetDraft> = {}): AssetDraft {
  return {
    symbol: 'BTC',
    market: 'crypto',
    name: null,
    quantity: 1,
    averageCost: 100,
    currentPrice: null,
    notes: null,
    autoPrice: true,
    binanceSymbol: null,
    coingeckoId: null,
    ...overrides,
  }
}

function tradeDraft(overrides: Partial<TradeDraft> = {}): TradeDraft {
  return {
    symbol: 'BTC',
    market: 'crypto',
    direction: 'long',
    status: 'open',
    entryPrice: 100,
    exitPrice: null,
    size: 1,
    leverage: 1,
    stopPrice: 90,
    targetPrice: 120,
    fees: 0,
    openedAt: 1,
    closedAt: null,
    strategy: null,
    notes: null,
    tags: [],
    autoClose: false,
    binanceSymbol: null,
    coingeckoId: null,
    ...overrides,
  }
}

function candidate(overrides: Partial<SymbolCandidate> = {}): SymbolCandidate {
  return {
    provider: 'binance',
    priceId: 'BTCUSDT',
    symbol: 'BTCUSDT',
    name: null,
    quote: 'USDT',
    rank: null,
    binanceSymbol: 'BTCUSDT',
    coingeckoId: 'bitcoin',
    ...overrides,
  }
}

describe('useSymbolMappingSync', () => {
  beforeEach(async () => {
    resetSymbolMappingStatus()
    await clearAssets()
    await clearTrades()
    await clearSettings()
    symbols.resolveSymbol.mockReset()
  })

  it('persists a single preferred mapping for an unmapped crypto asset', async () => {
    const asset = await createAsset(assetDraft())
    symbols.resolveSymbol.mockResolvedValue([candidate()])

    renderHook(() => useSymbolMappingSync())

    await waitFor(async () => {
      const [stored] = await listAssets()
      expect(stored?.binanceSymbol).toBe('BTCUSDT')
      expect(stored?.coingeckoId).toBeNull()
    })
    expect(symbols.resolveSymbol).toHaveBeenCalledOnce()
    expect((await listAssets())[0]?.id).toBe(asset.id)
  })

  it('persists a mapping for an unmapped open crypto trade with levels', async () => {
    await createTrade(tradeDraft())
    symbols.resolveSymbol.mockResolvedValue([candidate()])

    renderHook(() => useSymbolMappingSync())

    await waitFor(async () => {
      const [stored] = await listTrades()
      expect(stored?.binanceSymbol).toBe('BTCUSDT')
    })
  })

  it('persists a mapping for an unmapped open crypto trade without levels', async () => {
    await createTrade(tradeDraft({ stopPrice: null, targetPrice: null }))
    symbols.resolveSymbol.mockResolvedValue([candidate()])

    renderHook(() => useSymbolMappingSync())

    await waitFor(async () => {
      const [stored] = await listTrades()
      expect(stored?.binanceSymbol).toBe('BTCUSDT')
    })
  })

  it('persists the Binance USDT pair when providers tie', async () => {
    await createAsset(assetDraft())
    symbols.resolveSymbol.mockResolvedValue([
      candidate(),
      candidate({ provider: 'coingecko', priceId: 'bitcoin', binanceSymbol: null }),
    ])

    renderHook(() => useSymbolMappingSync())

    await waitFor(async () => {
      expect((await listAssets())[0]?.binanceSymbol).toBe('BTCUSDT')
    })
  })

  it('leaves a genuine tie unresolved and does not retry it', async () => {
    await createAsset(assetDraft())
    symbols.resolveSymbol.mockResolvedValue([
      candidate({ priceId: 'BTCUSDC', symbol: 'BTCUSDC', quote: 'USDC' }),
      candidate({ priceId: 'BTCEUR', symbol: 'BTCEUR', quote: 'EUR' }),
    ])

    const { rerender } = renderHook(() => useSymbolMappingSync())
    await waitFor(() => expect(symbols.resolveSymbol).toHaveBeenCalledOnce())

    rerender()
    await act(async () => {
      await Promise.resolve()
    })

    expect(symbols.resolveSymbol).toHaveBeenCalledOnce()
    expect((await listAssets())[0]?.binanceSymbol).toBeNull()
  })

  it('persists a CoinGecko mapping when CoinGecko is pinned', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, priceProvider: 'coingecko' })
    await createAsset(assetDraft())
    symbols.resolveSymbol.mockResolvedValue([
      candidate({ binanceSymbol: 'BTCUSDT', coingeckoId: null }),
      candidate({
        provider: 'coingecko',
        priceId: 'bitcoin',
        symbol: 'BTC',
        quote: null,
        rank: 1,
        binanceSymbol: null,
        coingeckoId: 'bitcoin',
      }),
    ])

    renderHook(() => useSymbolMappingSync())

    await waitFor(async () => {
      const [stored] = await listAssets()
      expect(stored?.binanceSymbol).toBeNull()
      expect(stored?.coingeckoId).toBe('bitcoin')
    })
  })

  it('persists a Binance mapping when Binance is pinned', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, priceProvider: 'binance' })
    await createAsset(assetDraft())
    symbols.resolveSymbol.mockResolvedValue([
      candidate({
        provider: 'coingecko',
        priceId: 'bitcoin',
        symbol: 'BTC',
        quote: null,
        rank: 1,
        binanceSymbol: null,
        coingeckoId: 'bitcoin',
      }),
      candidate({
        priceId: 'BTCUSDC',
        symbol: 'BTCUSDC',
        quote: 'USDC',
        binanceSymbol: 'BTCUSDC',
        coingeckoId: null,
      }),
    ])

    renderHook(() => useSymbolMappingSync())

    await waitFor(async () => {
      const [stored] = await listAssets()
      expect(stored?.binanceSymbol).toBe('BTCUSDC')
      expect(stored?.coingeckoId).toBeNull()
    })
  })

  it('does not overwrite an asset mapping chosen while resolution is in flight', async () => {
    const asset = await createAsset(assetDraft())
    let resolveFirst: (value: SymbolCandidate[]) => void = () => undefined
    symbols.resolveSymbol.mockImplementationOnce(
      () =>
        new Promise<SymbolCandidate[]>((resolve) => {
          resolveFirst = resolve
        }),
    )

    renderHook(() => useSymbolMappingSync())
    await waitFor(() => expect(symbols.resolveSymbol).toHaveBeenCalledTimes(1))

    await act(async () => {
      await updateAsset(asset.id, { binanceSymbol: 'MANUALUSDT', coingeckoId: null })
      resolveFirst([candidate()])
    })

    await waitFor(async () => {
      expect((await listAssets())[0]).toMatchObject({
        symbol: 'BTC',
        binanceSymbol: 'MANUALUSDT',
        coingeckoId: null,
      })
    })
    expect(symbols.resolveSymbol).toHaveBeenCalledTimes(1)
  })

  it('does not overwrite a trade mapping chosen while resolution is in flight', async () => {
    const trade = await createTrade(tradeDraft())
    let resolveFirst: (value: SymbolCandidate[]) => void = () => undefined
    symbols.resolveSymbol.mockImplementationOnce(
      () =>
        new Promise<SymbolCandidate[]>((resolve) => {
          resolveFirst = resolve
        }),
    )

    renderHook(() => useSymbolMappingSync())
    await waitFor(() => expect(symbols.resolveSymbol).toHaveBeenCalledTimes(1))

    await act(async () => {
      await updateTrade(trade.id, { binanceSymbol: 'MANUALUSDT', coingeckoId: null })
      resolveFirst([candidate()])
    })

    await waitFor(async () => {
      expect((await listTrades())[0]).toMatchObject({
        symbol: 'BTC',
        binanceSymbol: 'MANUALUSDT',
        coingeckoId: null,
      })
    })
    expect(symbols.resolveSymbol).toHaveBeenCalledTimes(1)
  })

  it('does not apply a resolved mapping after the symbol changed in flight', async () => {
    const asset = await createAsset(assetDraft({ symbol: 'BTC' }))
    let resolveFirst: (value: SymbolCandidate[]) => void = () => undefined
    symbols.resolveSymbol.mockImplementationOnce(
      () =>
        new Promise<SymbolCandidate[]>((resolve) => {
          resolveFirst = resolve
        }),
    )

    renderHook(() => useSymbolMappingSync())
    await waitFor(() => expect(symbols.resolveSymbol).toHaveBeenCalledTimes(1))

    await act(async () => {
      await updateAsset(asset.id, { symbol: 'ETH' })
      resolveFirst([candidate()])
    })

    await waitFor(() => expect(symbols.resolveSymbol).toHaveBeenCalledTimes(2))
    await waitFor(async () => {
      expect((await listAssets())[0]).toMatchObject({
        symbol: 'ETH',
        binanceSymbol: null,
        coingeckoId: null,
      })
    })
  })

  it('does not apply a resolved mapping after the trade symbol changed in flight', async () => {
    const trade = await createTrade(tradeDraft({ symbol: 'BTC' }))
    let resolveFirst: (value: SymbolCandidate[]) => void = () => undefined
    symbols.resolveSymbol
      .mockImplementationOnce(
        () =>
          new Promise<SymbolCandidate[]>((resolve) => {
            resolveFirst = resolve
          }),
      )
      .mockResolvedValue([])

    renderHook(() => useSymbolMappingSync())
    await waitFor(() => expect(symbols.resolveSymbol).toHaveBeenCalledTimes(1))

    await act(async () => {
      await updateTrade(trade.id, { symbol: 'ETH' })
      resolveFirst([candidate()])
    })

    await waitFor(() => expect(symbols.resolveSymbol).toHaveBeenCalledTimes(2))
    await waitFor(async () => {
      expect((await listTrades())[0]).toMatchObject({
        symbol: 'ETH',
        binanceSymbol: null,
        coingeckoId: null,
      })
    })
  })

  it('skips records that explicitly opted out of automatic mapping', async () => {
    await createAsset(assetDraft({ mappingOptOut: true }))
    await createTrade(tradeDraft({ mappingOptOut: true }))
    symbols.resolveSymbol.mockResolvedValue([candidate()])

    const first = renderHook(() => useSymbolMappingSync())
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20))
    })
    expect(symbols.resolveSymbol).not.toHaveBeenCalled()
    first.unmount()

    renderHook(() => useSymbolMappingSync())
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20))
    })
    expect(symbols.resolveSymbol).not.toHaveBeenCalled()
    expect((await listAssets())[0]).toMatchObject({
      binanceSymbol: null,
      coingeckoId: null,
      mappingOptOut: true,
    })
    expect((await listTrades())[0]).toMatchObject({
      binanceSymbol: null,
      coingeckoId: null,
      mappingOptOut: true,
    })
  })

  it('auto-maps a sample live-priced crypto asset', async () => {
    await createAsset(assetDraft({ isSample: true }))
    symbols.resolveSymbol.mockResolvedValue([candidate()])

    renderHook(() => useSymbolMappingSync())

    await waitFor(async () => {
      expect((await listAssets())[0]?.binanceSymbol).toBe('BTCUSDT')
    })
  })

  it('still skips sample trades for automatic mapping', async () => {
    await createTrade(tradeDraft({ isSample: true }))
    symbols.resolveSymbol.mockResolvedValue([candidate()])

    renderHook(() => useSymbolMappingSync())
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20))
    })

    expect(symbols.resolveSymbol).not.toHaveBeenCalled()
    expect((await listTrades())[0]?.binanceSymbol).toBeNull()
  })

  it('retries after a provider switch follows a definitive no-candidate result', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, priceProvider: 'coingecko' })
    await createAsset(assetDraft())
    symbols.resolveSymbol.mockResolvedValue([candidate()])

    renderHook(() => useSymbolMappingSync())
    await waitFor(() => expect(symbols.resolveSymbol).toHaveBeenCalledTimes(1))
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20))
    })
    expect((await listAssets())[0]?.binanceSymbol).toBeNull()

    await act(async () => {
      await setPreferences({ ...DEFAULT_PREFERENCES, priceProvider: 'binance' })
    })
    await waitFor(() => expect(symbols.resolveSymbol).toHaveBeenCalledTimes(2))
    await waitFor(async () => {
      expect((await listAssets())[0]?.binanceSymbol).toBe('BTCUSDT')
    })
  })
})

describe('useSymbolMappingSync retry status', () => {
  beforeEach(async () => {
    resetSymbolMappingStatus()
    await clearAssets()
    await clearTrades()
    await clearSettings()
    symbols.resolveSymbol.mockReset()
  })

  it('maps definitive candidates despite a partial provider error', async () => {
    const asset = await createAsset(assetDraft())
    const raw = [candidate()] as SymbolCandidate[] & { error?: string }
    Object.defineProperty(raw, 'error', { value: 'network' })
    symbols.resolveSymbol.mockResolvedValue(raw)

    const { result } = renderHook(() => {
      useSymbolMappingSync()
      return useSymbolMappingStatus()
    })

    await waitFor(async () => {
      expect((await listAssets())[0]?.binanceSymbol).toBe('BTCUSDT')
    })
    expect(result.current.failures).toEqual([])
    expect(asset.id).toBeTruthy()
  })

  it('processes records added while an earlier resolution is in flight', async () => {
    await createAsset(assetDraft())
    let resolveFirst: (value: SymbolCandidate[]) => void = () => undefined
    symbols.resolveSymbol
      .mockImplementationOnce(
        () =>
          new Promise<SymbolCandidate[]>((resolve) => {
            resolveFirst = resolve
          }),
      )
      .mockResolvedValue([
        candidate({
          provider: 'coingecko',
          priceId: 'bitcoin',
          binanceSymbol: null,
          coingeckoId: 'bitcoin',
        }),
      ])

    renderHook(() => useSymbolMappingSync())
    await waitFor(() => expect(symbols.resolveSymbol).toHaveBeenCalledTimes(1))

    await act(async () => {
      await createAsset(assetDraft({ symbol: 'ETH' }))
    })
    await act(async () => {
      resolveFirst([candidate()])
    })

    await waitFor(() => expect(symbols.resolveSymbol).toHaveBeenCalledTimes(2))
    await waitFor(async () => {
      const assets = await listAssets()
      expect(assets.find((row) => row.symbol === 'ETH')?.coingeckoId).toBe('bitcoin')
    })
  })

  it('reports transient failures without marking them attempted', async () => {
    await createAsset(assetDraft())
    symbols.resolveSymbol.mockRejectedValueOnce(new Error('network down'))
    const { result } = renderHook(() => {
      useSymbolMappingSync()
      return useSymbolMappingStatus()
    })
    await waitFor(() => expect(result.current.failures).toHaveLength(1))
    expect(result.current.failures[0]).toMatchObject({ symbol: 'BTC', error: 'network' })
    expect((await listAssets())[0]?.binanceSymbol).toBeNull()
  })

  it('forces a retry beyond the active backoff window', async () => {
    await createAsset(assetDraft())
    symbols.resolveSymbol
      .mockRejectedValueOnce(new Error('network down'))
      .mockResolvedValueOnce([candidate()])
    const { result } = renderHook(() => {
      useSymbolMappingSync()
      return useSymbolMappingStatus()
    })
    await waitFor(() => expect(result.current.failures).toHaveLength(1))
    expect(result.current.failures[0]?.nextRetryAt).toBeGreaterThan(Date.now())
    expect(symbols.resolveSymbol).toHaveBeenCalledTimes(1)

    act(() => {
      retrySymbolMapping(true)
    })

    await waitFor(() => expect(symbols.resolveSymbol).toHaveBeenCalledTimes(2), {
      timeout: 500,
    })
    await waitFor(async () => {
      expect((await listAssets())[0]?.binanceSymbol).toBe('BTCUSDT')
    })
    await waitFor(() => expect(result.current.failures).toEqual([]))
  })

  it('retries from the notice button while the failure is in backoff', async () => {
    await createAsset(assetDraft())
    symbols.resolveSymbol
      .mockRejectedValueOnce(new Error('network down'))
      .mockResolvedValueOnce([candidate()])
    function Harness() {
      useSymbolMappingSync()
      return (
        <I18nProvider preference="en">
          <SymbolMappingNotice />
        </I18nProvider>
      )
    }
    const user = userEvent.setup()
    render(<Harness />)

    const retry = await screen.findByRole('button', { name: 'Retry' })
    expect(symbols.resolveSymbol).toHaveBeenCalledTimes(1)
    await user.click(retry)

    await waitFor(() => expect(symbols.resolveSymbol).toHaveBeenCalledTimes(2), {
      timeout: 500,
    })
    await waitFor(async () => {
      expect((await listAssets())[0]?.binanceSymbol).toBe('BTCUSDT')
    })
  })

  it('clears definitive attempts on a forced retry', async () => {
    await createAsset(assetDraft())
    symbols.resolveSymbol
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([candidate()])
    renderHook(() => useSymbolMappingSync())
    await waitFor(() => expect(symbols.resolveSymbol).toHaveBeenCalledTimes(1))
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20))
    })

    act(() => {
      retrySymbolMapping(true)
    })

    await waitFor(() => expect(symbols.resolveSymbol).toHaveBeenCalledTimes(2))
    await waitFor(async () => {
      expect((await listAssets())[0]?.binanceSymbol).toBe('BTCUSDT')
    })
  })

  it('clears a mapping failure after the record is manually mapped', async () => {
    const asset = await createAsset(assetDraft())
    symbols.resolveSymbol.mockRejectedValueOnce(new Error('network down'))
    const { result } = renderHook(() => {
      useSymbolMappingSync()
      return useSymbolMappingStatus()
    })
    await waitFor(() => expect(result.current.failures).toHaveLength(1))

    await act(async () => {
      await updateAsset(asset.id, { binanceSymbol: 'MANUALUSDT', coingeckoId: null })
    })
    await waitFor(() => expect(result.current.failures).toEqual([]))
  })

  it('clears a mapping failure after the record is deleted', async () => {
    const asset = await createAsset(assetDraft())
    symbols.resolveSymbol.mockRejectedValueOnce(new Error('network down'))
    const { result } = renderHook(() => {
      useSymbolMappingSync()
      return useSymbolMappingStatus()
    })
    await waitFor(() => expect(result.current.failures).toHaveLength(1))

    await act(async () => {
      await deleteAsset(asset.id)
    })
    await waitFor(() => expect(result.current.failures).toEqual([]))
  })
})
