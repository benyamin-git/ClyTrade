import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AssetDraft } from '@/data/models/asset'
import { clearAssets, createAsset, getAsset, updateAsset } from '@/data/repositories/assets.repo'
import type { ProviderPrice } from '@/market/types'
import { useAutoPriceSync } from './useAutoPriceSync'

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
    },
    refresh: async () => undefined,
  }),
}))

vi.mock('@/data/repositories/assets.repo', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repositories/assets.repo')>()
  return { ...actual, updateAsset: vi.fn(actual.updateAsset) }
})

function draft(partial: Partial<AssetDraft> & Pick<AssetDraft, 'symbol'>): AssetDraft {
  return {
    market: 'crypto',
    name: null,
    quantity: 1,
    averageCost: 100,
    currentPrice: null,
    notes: null,
    ...partial,
  }
}

function providerPrice(
  overrides: Partial<ProviderPrice> & Pick<ProviderPrice, 'key'>,
): ProviderPrice {
  return {
    symbol: 'BTC',
    provider: 'binance',
    price: 68000,
    fetchedAt: Date.now(),
    sourceTimestamp: null,
    ...overrides,
  }
}

describe('useAutoPriceSync', () => {
  beforeEach(async () => {
    await clearAssets()
    marketState.prices = new Map()
    vi.mocked(updateAsset).mockClear()
  })

  it('writes a fresh crypto price without the portfolio page being mounted', async () => {
    await createAsset(
      draft({
        symbol: 'BTC',
        market: 'crypto',
        autoPrice: true,
        binanceSymbol: 'BTCUSDT',
      }),
    )
    const fetchedAt = Date.now()
    marketState.prices = new Map([
      ['binance:BTCUSDT', providerPrice({ key: 'binance:BTCUSDT', fetchedAt })],
    ])

    renderHook(() => useAutoPriceSync())

    await waitFor(() => expect(vi.mocked(updateAsset)).toHaveBeenCalledTimes(1))
    expect(vi.mocked(updateAsset)).toHaveBeenCalledWith(
      expect.any(String),
      { currentPrice: 68000, priceUpdatedAt: fetchedAt },
      expect.objectContaining({
        generation: 1,
        expectedMarket: 'crypto',
        expectedAutoPrice: true,
        expectedSymbol: 'BTC',
        expectedBinanceSymbol: 'BTCUSDT',
        expectedCoingeckoId: null,
      }),
    )
  })

  it('writes a fresh price for a sample asset without clearing isSample', async () => {
    const seeded = await createAsset(
      draft({
        symbol: 'BTC',
        market: 'crypto',
        autoPrice: true,
        binanceSymbol: 'BTCUSDT',
        isSample: true,
      }),
    )
    const fetchedAt = Date.now()
    marketState.prices = new Map([
      ['binance:BTCUSDT', providerPrice({ key: 'binance:BTCUSDT', fetchedAt })],
    ])

    renderHook(() => useAutoPriceSync())

    await waitFor(() =>
      expect(vi.mocked(updateAsset)).toHaveBeenCalledWith(
        seeded.id,
        { currentPrice: 68000, priceUpdatedAt: fetchedAt },
        expect.objectContaining({
          expectedMarket: 'crypto',
          expectedAutoPrice: true,
        }),
      ),
    )
    expect(await getAsset(seeded.id)).toMatchObject({ isSample: true, currentPrice: 68000 })
  })

  it('advances priceUpdatedAt when a fresh quote repeats the stored price', async () => {
    const seeded = await createAsset(
      draft({
        symbol: 'BTC',
        market: 'crypto',
        autoPrice: true,
        binanceSymbol: 'BTCUSDT',
        currentPrice: 68000,
        priceUpdatedAt: 1000,
      }),
    )
    const fetchedAt = Date.now()
    marketState.prices = new Map([
      ['binance:BTCUSDT', providerPrice({ key: 'binance:BTCUSDT', fetchedAt })],
    ])

    renderHook(() => useAutoPriceSync())

    await waitFor(() =>
      expect(vi.mocked(updateAsset)).toHaveBeenCalledWith(
        seeded.id,
        { currentPrice: 68000, priceUpdatedAt: fetchedAt },
        expect.objectContaining({
          generation: 1,
          expectedMarket: 'crypto',
          expectedAutoPrice: true,
        }),
      ),
    )
  })

  it('ignores manual, non-crypto and stale prices', async () => {
    await createAsset(
      draft({ symbol: 'BTC', market: 'crypto', autoPrice: false, binanceSymbol: 'BTCUSDT' }),
    )
    await createAsset(
      draft({ symbol: 'ETH', market: 'forex', autoPrice: true, binanceSymbol: 'ETHUSDT' }),
    )
    await createAsset(
      draft({ symbol: 'SOL', market: 'crypto', autoPrice: true, binanceSymbol: 'SOLUSDT' }),
    )
    const now = Date.now()
    marketState.prices = new Map([
      ['binance:BTCUSDT', providerPrice({ key: 'binance:BTCUSDT', fetchedAt: now })],
      ['binance:ETHUSDT', providerPrice({ key: 'binance:ETHUSDT', symbol: 'ETH', fetchedAt: now })],
      [
        'binance:SOLUSDT',
        providerPrice({
          key: 'binance:SOLUSDT',
          symbol: 'SOL',
          fetchedAt: now - 20 * 60_000,
        }),
      ],
    ])

    renderHook(() => useAutoPriceSync())

    await act(async () => {
      await Promise.resolve()
    })
    expect(vi.mocked(updateAsset)).not.toHaveBeenCalled()
  })

  it('retries the same quote after a failed write', async () => {
    const seeded = await createAsset(
      draft({
        symbol: 'BTC',
        market: 'crypto',
        autoPrice: true,
        binanceSymbol: 'BTCUSDT',
      }),
    )
    const fetchedAt = Date.now()
    const prices = () =>
      new Map([
        ['binance:BTCUSDT', providerPrice({ key: 'binance:BTCUSDT', fetchedAt })],
      ])
    marketState.prices = prices()
    vi.mocked(updateAsset).mockRejectedValueOnce(new Error('write failed'))

    const { rerender } = renderHook(() => useAutoPriceSync())
    await waitFor(() => expect(vi.mocked(updateAsset)).toHaveBeenCalledTimes(1))
    await act(async () => {
      await Promise.resolve()
    })

    marketState.prices = prices()
    rerender()
    await waitFor(() => expect(vi.mocked(updateAsset)).toHaveBeenCalledTimes(2))
    await waitFor(async () => expect((await getAsset(seeded.id))?.currentPrice).toBe(68000))
  })

  it('rewrites a cached quote after live pricing is cleared and re-enabled', async () => {
    const seeded = await createAsset(
      draft({
        symbol: 'BTC',
        market: 'crypto',
        autoPrice: true,
        binanceSymbol: 'BTCUSDT',
      }),
    )
    const fetchedAt = Date.now()
    marketState.prices = new Map([
      ['binance:BTCUSDT', providerPrice({ key: 'binance:BTCUSDT', fetchedAt })],
    ])
    const priceWrites = () =>
      vi.mocked(updateAsset).mock.calls.filter(([, patch]) => patch.currentPrice === 68000)

    renderHook(() => useAutoPriceSync())
    await waitFor(async () => expect((await getAsset(seeded.id))?.currentPrice).toBe(68000))
    expect(priceWrites()).toHaveLength(1)

    await act(async () => {
      await updateAsset(seeded.id, {
        autoPrice: false,
        currentPrice: null,
        priceUpdatedAt: null,
      })
    })
    await act(async () => {
      await updateAsset(seeded.id, { autoPrice: true })
    })

    await waitFor(() => expect(priceWrites()).toHaveLength(2))
    await waitFor(async () => expect((await getAsset(seeded.id))?.currentPrice).toBe(68000))
  })
})
