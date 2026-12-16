import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AssetDraft } from '@/data/models/asset'
import { createAsset, listAssets, updateAsset } from '@/data/repositories/assets.repo'
import type { ProviderPrice } from '@/market/types'
import { setDataGeneration } from '@/data/coordinator'
import { useAutoPriceSync } from './useAutoPriceSync'

const state = vi.hoisted(() => ({
  prices: new Map() as Map<string, ProviderPrice>,
  updateAsset: vi.fn<typeof updateAsset>(),
  generation: null as Promise<number> | null,
  isCurrent: vi.fn<(generation: number) => Promise<boolean>>(),
}))

vi.mock('@/market/usePrices', () => ({
  usePrices: () => ({
    prices: state.prices,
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

vi.mock('@/data/coordinator', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/coordinator')>()
  return {
    ...actual,
    getDataGeneration: () => state.generation ?? actual.getDataGeneration(),
    isDataGenerationCurrent: (generation: number) => state.isCurrent(generation),
  }
})

vi.mock('@/data/repositories/assets.repo', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repositories/assets.repo')>()
  return { ...actual, updateAsset: state.updateAsset }
})

function draft(partial: Partial<AssetDraft> = {}): AssetDraft {
  return {
    symbol: 'BTC',
    market: 'crypto',
    name: null,
    quantity: 1,
    averageCost: 100,
    currentPrice: null,
    notes: null,
    autoPrice: true,
    binanceSymbol: 'BTCUSDT',
    coingeckoId: null,
    ...partial,
  }
}

function providerPrice(fetchedAt: number): ProviderPrice {
  return {
    key: 'binance:BTCUSDT',
    symbol: 'BTC',
    provider: 'binance',
    price: 68000,
    fetchedAt,
    sourceTimestamp: null,
  }
}

describe('useAutoPriceSync generation guard', () => {
  beforeEach(() => {
    state.prices = new Map()
    state.generation = null
    state.isCurrent.mockReset()
    state.isCurrent.mockResolvedValue(true)
    state.updateAsset.mockReset()
    state.updateAsset.mockImplementation(async (...args) => {
      const actual = await vi.importActual<typeof import('@/data/repositories/assets.repo')>(
        '@/data/repositories/assets.repo',
      )
      return actual.updateAsset(...args)
    })
  })

  it('does not write when the data generation changes while the writer is paused', async () => {
    const asset = await createAsset(draft())
    state.prices = new Map([['binance:BTCUSDT', providerPrice(Date.now())]])
    state.isCurrent.mockResolvedValue(false)
    let resolveGeneration: (value: number) => void = () => undefined
    state.generation = new Promise<number>((resolve) => {
      resolveGeneration = resolve
    })
    renderHook(() => useAutoPriceSync())
    await setDataGeneration(2)
    resolveGeneration(1)
    await waitFor(() => expect(state.isCurrent).toHaveBeenCalledWith(1))
    expect(state.updateAsset).not.toHaveBeenCalled()
    expect((await listAssets())[0]).toMatchObject({ id: asset.id, currentPrice: null })
  })
})
