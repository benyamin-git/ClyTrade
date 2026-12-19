import { describe, expect, it, vi } from 'vitest'
import type { PriceCacheEntry } from '@/data/models/price'
import { COINGECKO_MONTHLY_LIMIT, monthKey } from '@/data/models/settings'
import { ProviderError } from './providers/errors'
import { createPriceScheduler } from './scheduler'
import type { MarketProvider, MarketRef, ProviderPrice } from './types'

const NOW = 1_700_000_000_000

function ref(
  key: string,
  symbol: string,
  binanceSymbol: string | null,
  coingeckoId: string | null = null,
): MarketRef {
  return { key, symbol, binanceSymbol, coingeckoId }
}

function price(refValue: MarketRef, value = 100): ProviderPrice {
  return {
    key: refValue.key,
    symbol: refValue.symbol,
    provider: refValue.binanceSymbol ? 'binance' : 'coingecko',
    price: value,
    fetchedAt: NOW,
    sourceTimestamp: null,
  }
}

function cacheEntry(refValue: MarketRef, fetchedAt: number, value = 100): PriceCacheEntry {
  return {
    key: refValue.key,
    symbol: refValue.symbol,
    provider: refValue.binanceSymbol ? 'binance' : 'coingecko',
    price: value,
    fetchedAt,
    sourceTimestamp: null,
  }
}

function provider(
  id: 'binance' | 'coingecko',
  fetchPrices: MarketProvider['fetchPrices'],
): MarketProvider {
  return {
    id,
    fetchPrices,
    fetchSymbols: vi.fn(async () => []),
  }
}

function memoryCache(initial: PriceCacheEntry[] = []) {
  const entries = new Map(initial.map((entry) => [entry.key, entry]))
  return {
    entries,
    readCache: vi.fn(async (key: string) => entries.get(key)),
    writeCache: vi.fn(async (next: readonly PriceCacheEntry[]) => {
      for (const entry of next) entries.set(entry.key, entry)
    }),
  }
}

function schedulerOptions(
  overrides: Partial<Parameters<typeof createPriceScheduler>[0]> = {},
): Parameters<typeof createPriceScheduler>[0] {
  return {
    providers: [],
    providerChoice: 'binance',
    now: () => NOW,
    random: () => 0.5,
    ...overrides,
  }
}

describe('price scheduler', () => {
  it('returns a fresh cache entry without fetching', async () => {
    const btc = ref('binance:BTCUSDT', 'BTC', 'BTCUSDT')
    const cache = memoryCache([cacheEntry(btc, NOW)])
    const fetchPrices = vi.fn(async () => [price(btc)])
    const scheduler = createPriceScheduler(
      schedulerOptions({
        providers: [provider('binance', fetchPrices)],
        readCache: cache.readCache,
        writeCache: cache.writeCache,
      }),
    )

    const prices = await scheduler.request([btc], 'portfolio')

    expect(fetchPrices).not.toHaveBeenCalled()
    expect(prices).toHaveLength(1)
    expect(prices[0]?.price).toBe(100)
  })

  it('fetches a stale entry, writes the cache and updates status', async () => {
    const btc = ref('binance:BTCUSDT', 'BTC', 'BTCUSDT')
    const cache = memoryCache([cacheEntry(btc, NOW - 6 * 60_000)])
    const fetchPrices = vi.fn(async () => [price(btc, 101)])
    const scheduler = createPriceScheduler(
      schedulerOptions({
        providers: [provider('binance', fetchPrices)],
        readCache: cache.readCache,
        writeCache: cache.writeCache,
      }),
    )

    const prices = await scheduler.request([btc], 'portfolio')

    expect(fetchPrices).toHaveBeenCalledOnce()
    expect(prices[0]?.price).toBe(101)
    expect(cache.entries.get(btc.key)?.price).toBe(101)
    expect(scheduler.getStatus()).toMatchObject({
      provider: 'binance',
      activeProvider: 'binance',
      lastSuccessAt: NOW,
      error: null,
    })
  })

  it('uses the 30-second detail TTL and the 5-minute list TTL', async () => {
    const btc = ref('binance:BTCUSDT', 'BTC', 'BTCUSDT')
    const cache = memoryCache([cacheEntry(btc, NOW)])
    const detailFetch = vi.fn(async () => [price(btc, 102)])
    const detailScheduler = createPriceScheduler(
      schedulerOptions({
        providers: [provider('binance', detailFetch)],
        readCache: cache.readCache,
        writeCache: cache.writeCache,
        now: () => NOW + 31_000,
      }),
    )

    await detailScheduler.request([btc], 'detail')
    expect(detailFetch).toHaveBeenCalledOnce()

    const listCache = memoryCache([cacheEntry(btc, NOW)])
    const listFetch = vi.fn(async () => [price(btc)])
    const listScheduler = createPriceScheduler(
      schedulerOptions({
        providers: [provider('binance', listFetch)],
        readCache: listCache.readCache,
        writeCache: listCache.writeCache,
        now: () => NOW + 31_000,
      }),
    )

    await listScheduler.request([btc], 'portfolio')
    expect(listFetch).not.toHaveBeenCalled()
  })

  it('joins an in-flight request for the same provider', async () => {
    const btc = ref('binance:BTCUSDT', 'BTC', 'BTCUSDT')
    let resolveFetch: (prices: ProviderPrice[]) => void = () => undefined
    const fetchPrices = vi.fn(
      () =>
        new Promise<ProviderPrice[]>((resolve) => {
          resolveFetch = resolve
        }),
    )
    const cache = memoryCache()
    const scheduler = createPriceScheduler(
      schedulerOptions({
        providers: [provider('binance', fetchPrices)],
        readCache: cache.readCache,
        writeCache: cache.writeCache,
      }),
    )

    const first = scheduler.request([btc], 'portfolio')
    const second = scheduler.request([btc], 'portfolio')
    await vi.waitFor(() => expect(fetchPrices).toHaveBeenCalledOnce())

    resolveFetch([price(btc, 103)])
    const [a, b] = await Promise.all([first, second])

    expect(a[0]?.price).toBe(103)
    expect(b[0]?.price).toBe(103)
  })

  it('skips a provider whose budget is exhausted and reports the next time', async () => {
    const first = ref('binance:BTCUSDT', 'BTC', 'BTCUSDT')
    const second = ref('binance:ETHUSDT', 'ETH', 'ETHUSDT')
    const fetchPrices = vi.fn(async (refs: MarketRef[]) => refs.map((item) => price(item)))
    const cache = memoryCache()
    const scheduler = createPriceScheduler(
      schedulerOptions({
        providers: [provider('binance', fetchPrices)],
        readCache: cache.readCache,
        writeCache: cache.writeCache,
        budgets: {
          binance: { maxRequestsPerMinute: 1, maxWeightPerMinute: 100, minSpacingMs: 0 },
        },
      }),
    )

    await scheduler.request([first], 'portfolio')
    const prices = await scheduler.request([second], 'portfolio')

    expect(fetchPrices).toHaveBeenCalledOnce()
    expect(prices).toEqual([])
    expect(scheduler.getStatus().error).toBe('budget')
    expect(scheduler.getStatus().nextAllowedAt).toBe(NOW + 60_000)
  })

  it('enforces the 60-second manual refresh cooldown', async () => {
    const btc = ref('binance:BTCUSDT', 'BTC', 'BTCUSDT')
    let current = NOW
    const fetchPrices = vi.fn(async () => [price(btc)])
    const cache = memoryCache()
    const scheduler = createPriceScheduler(
      schedulerOptions({
        providers: [provider('binance', fetchPrices)],
        readCache: cache.readCache,
        writeCache: cache.writeCache,
        now: () => current,
      }),
    )

    await scheduler.refreshNow([btc])
    expect(fetchPrices).toHaveBeenCalledOnce()

    current = NOW + 1_000
    const cached = await scheduler.refreshNow([btc])
    expect(fetchPrices).toHaveBeenCalledOnce()
    expect(cached).toHaveLength(1)
    expect(scheduler.getStatus().error).toBe('manual-cooldown')
    expect(scheduler.getStatus().nextAllowedAt).toBe(NOW + 60_000)

    current = NOW + 60_000
    await scheduler.refreshNow([btc])
    expect(fetchPrices).toHaveBeenCalledTimes(2)
  })

  it('falls back to the other provider in Auto mode', async () => {
    const btc = ref('binance:BTCUSDT', 'BTC', 'BTCUSDT', 'bitcoin')
    const binanceFetch = vi.fn(async () => {
      throw new ProviderError('blocked', 'binance', 'HTTP 451')
    })
    const coingeckoFetch = vi.fn(async () => [{ ...price(btc), provider: 'coingecko' as const }])
    const cache = memoryCache()
    const scheduler = createPriceScheduler(
      schedulerOptions({
        providerChoice: 'auto',
        providers: [provider('binance', binanceFetch), provider('coingecko', coingeckoFetch)],
        readCache: cache.readCache,
        writeCache: cache.writeCache,
      }),
    )

    const prices = await scheduler.request([btc], 'portfolio')

    expect(binanceFetch).toHaveBeenCalledOnce()
    expect(coingeckoFetch).toHaveBeenCalledOnce()
    expect(prices[0]?.provider).toBe('coingecko')
    expect(scheduler.getStatus()).toMatchObject({
      activeProvider: 'coingecko',
      error: null,
    })
  })

  it('continues to the next provider when the first serves no needed refs', async () => {
    const eth = ref('coingecko:ethereum', 'ETH', null, 'ethereum')
    const binanceFetch = vi.fn(async () => [])
    const coingeckoFetch = vi.fn(async () => [price(eth, 2500)])
    const cache = memoryCache()
    const scheduler = createPriceScheduler(
      schedulerOptions({
        providerChoice: 'auto',
        providers: [provider('binance', binanceFetch), provider('coingecko', coingeckoFetch)],
        readCache: cache.readCache,
        writeCache: cache.writeCache,
      }),
    )

    const prices = await scheduler.request([eth], 'portfolio')

    expect(binanceFetch).not.toHaveBeenCalled()
    expect(coingeckoFetch).toHaveBeenCalledOnce()
    expect(coingeckoFetch).toHaveBeenCalledWith([eth], expect.any(AbortSignal))
    expect(prices).toEqual([price(eth, 2500)])
    expect(scheduler.getStatus()).toMatchObject({
      activeProvider: 'coingecko',
      error: null,
    })
  })

  it('asks the next provider only for the refs the first one did not cover', async () => {
    const btc = ref('binance:BTCUSDT', 'BTC', 'BTCUSDT', 'bitcoin')
    const eth = ref('coingecko:ethereum', 'ETH', null, 'ethereum')
    const binanceFetch = vi.fn(async () => [price(btc, 101)])
    const coingeckoFetch = vi.fn(async () => [price(eth, 202)])
    const cache = memoryCache()
    const scheduler = createPriceScheduler(
      schedulerOptions({
        providerChoice: 'auto',
        providers: [provider('binance', binanceFetch), provider('coingecko', coingeckoFetch)],
        readCache: cache.readCache,
        writeCache: cache.writeCache,
      }),
    )

    const prices = await scheduler.request([btc, eth], 'portfolio')

    expect(binanceFetch).toHaveBeenCalledOnce()
    expect(coingeckoFetch).toHaveBeenCalledOnce()
    expect(coingeckoFetch).toHaveBeenCalledWith([eth], expect.any(AbortSignal))
    expect(prices).toEqual([price(btc, 101), price(eth, 202)])
    expect(scheduler.getStatus()).toMatchObject({
      activeProvider: 'coingecko',
      error: null,
    })
  })

  it('tries the next provider for stale cache entries the first cannot serve', async () => {
    const eth = ref('coingecko:ethereum', 'ETH', null, 'ethereum')
    const cache = memoryCache([cacheEntry(eth, NOW - 6 * 60_000, 2000)])
    const binanceFetch = vi.fn(async () => [])
    const coingeckoFetch = vi.fn(async () => [price(eth, 2500)])
    const scheduler = createPriceScheduler(
      schedulerOptions({
        providerChoice: 'auto',
        providers: [provider('binance', binanceFetch), provider('coingecko', coingeckoFetch)],
        readCache: cache.readCache,
        writeCache: cache.writeCache,
      }),
    )

    const prices = await scheduler.request([eth], 'portfolio')

    expect(coingeckoFetch).toHaveBeenCalledOnce()
    expect(prices).toEqual([price(eth, 2500)])
    expect(scheduler.getStatus()).toMatchObject({
      activeProvider: 'coingecko',
      error: null,
    })
  })

  it('skips unmapped refs without requesting a provider or reporting an error', async () => {
    const unknown = ref('symbol:XYZ', 'XYZ', null, null)
    const binanceFetch = vi.fn(async () => [])
    const cache = memoryCache()
    const scheduler = createPriceScheduler(
      schedulerOptions({
        providers: [provider('binance', binanceFetch)],
        readCache: cache.readCache,
        writeCache: cache.writeCache,
      }),
    )

    const prices = await scheduler.request([unknown], 'portfolio')

    expect(prices).toEqual([])
    expect(binanceFetch).not.toHaveBeenCalled()
    expect(scheduler.getStatus().error).toBeNull()
  })

  it('reports an error when no provider can serve any needed ref', async () => {
    const unknown = ref('binance:XYZ', 'XYZ', 'XYZ', null)
    const binanceFetch = vi.fn(async () => [])
    const coingeckoFetch = vi.fn(async () => [])
    const cache = memoryCache()
    const scheduler = createPriceScheduler(
      schedulerOptions({
        providerChoice: 'auto',
        providers: [provider('binance', binanceFetch), provider('coingecko', coingeckoFetch)],
        readCache: cache.readCache,
        writeCache: cache.writeCache,
      }),
    )

    const prices = await scheduler.request([unknown], 'portfolio')

    expect(prices).toEqual([])
    expect(scheduler.getStatus()).toMatchObject({
      activeProvider: null,
      error: 'invalid',
    })
  })

  it('reports an error when only some needed refs are covered', async () => {
    const btc = ref('binance:BTCUSDT', 'BTC', 'BTCUSDT')
    const unknown = ref('binance:XYZ', 'XYZ', 'XYZ', null)
    const binanceFetch = vi.fn(async () => [price(btc)])
    const coingeckoFetch = vi.fn(async () => [])
    const cache = memoryCache()
    const scheduler = createPriceScheduler(
      schedulerOptions({
        providerChoice: 'auto',
        providers: [provider('binance', binanceFetch), provider('coingecko', coingeckoFetch)],
        readCache: cache.readCache,
        writeCache: cache.writeCache,
      }),
    )

    const prices = await scheduler.request([btc, unknown], 'portfolio')

    expect(prices).toEqual([price(btc)])
    expect(scheduler.getStatus()).toMatchObject({
      activeProvider: 'binance',
      error: 'invalid',
    })
  })

  it('does not fall back when a provider is pinned', async () => {
    const btc = ref('binance:BTCUSDT', 'BTC', 'BTCUSDT')
    const binanceFetch = vi.fn(async () => {
      throw new ProviderError('blocked', 'binance', 'HTTP 451')
    })
    const coingeckoFetch = vi.fn(async () => [price(btc)])
    const scheduler = createPriceScheduler(
      schedulerOptions({
        providers: [provider('binance', binanceFetch), provider('coingecko', coingeckoFetch)],
        readCache: memoryCache().readCache,
        writeCache: memoryCache().writeCache,
      }),
    )

    await expect(scheduler.request([btc], 'portfolio')).rejects.toMatchObject({
      kind: 'blocked',
    })
    expect(coingeckoFetch).not.toHaveBeenCalled()
    expect(scheduler.getStatus().error).toBe('blocked')
  })

  it('backs off after a provider error', async () => {
    const btc = ref('binance:BTCUSDT', 'BTC', 'BTCUSDT')
    let current = NOW
    const fetchPrices = vi.fn(async () => {
      throw new ProviderError('rate-limit', 'binance', 'HTTP 429')
    })
    const cache = memoryCache()
    const scheduler = createPriceScheduler(
      schedulerOptions({
        providers: [provider('binance', fetchPrices)],
        readCache: cache.readCache,
        writeCache: cache.writeCache,
        now: () => current,
      }),
    )

    await expect(scheduler.request([btc], 'portfolio')).rejects.toMatchObject({
      kind: 'rate-limit',
    })
    current = NOW + 1_000
    await expect(scheduler.request([btc], 'portfolio')).rejects.toMatchObject({
      kind: 'rate-limit',
    })
    expect(fetchPrices).toHaveBeenCalledOnce()
    expect(scheduler.getStatus().nextAllowedAt).toBe(NOW + 30_000)

    current = NOW + 30_000
    await expect(scheduler.request([btc], 'portfolio')).rejects.toMatchObject({
      kind: 'rate-limit',
    })
    expect(fetchPrices).toHaveBeenCalledTimes(2)
  })

  it('spends the Binance batch weight against the budget', async () => {
    const batch = Array.from({ length: 21 }, (_, index) =>
      ref(`binance:S${index}`, `S${index}`, `S${index}`),
    )
    const extra = ref('binance:EXTRA', 'EXTRA', 'EXTRA')
    const fetchPrices = vi.fn(async (refs: MarketRef[]) => refs.map((item) => price(item)))
    const cache = memoryCache()
    const scheduler = createPriceScheduler(
      schedulerOptions({
        providers: [provider('binance', fetchPrices)],
        readCache: cache.readCache,
        writeCache: cache.writeCache,
        budgets: {
          binance: { maxRequestsPerMinute: 10, maxWeightPerMinute: 5, minSpacingMs: 0 },
        },
      }),
    )

    await scheduler.request(batch, 'portfolio')
    const blocked = await scheduler.request([extra], 'portfolio')

    expect(fetchPrices).toHaveBeenCalledOnce()
    expect(blocked).toEqual([])
    expect(scheduler.getStatus().error).toBe('budget')
  })

  it('persists and enforces the keyed CoinGecko monthly budget', async () => {
    const first = ref('coingecko:ethereum', 'ETH', null, 'ethereum')
    const second = ref('coingecko:bitcoin', 'BTC', null, 'bitcoin')
    let usage = {
      month: monthKey(NOW),
      coingeckoRequests: COINGECKO_MONTHLY_LIMIT - 1,
      nativeCoingeckoRequests: 0,
    }
    const readUsage = vi.fn(async () => usage)
    const recordUsage = vi.fn(async (count: number) => {
      usage = { ...usage, coingeckoRequests: usage.coingeckoRequests + count }
      return usage
    })
    const fetchPrices = vi.fn(async (refs: MarketRef[]) => refs.map((item) => price(item)))
    const cache = memoryCache()
    const scheduler = createPriceScheduler(
      schedulerOptions({
        providerChoice: 'coingecko',
        coingeckoKey: 'demo-key',
        providers: [provider('coingecko', fetchPrices)],
        readCache: cache.readCache,
        writeCache: cache.writeCache,
        readUsage,
        recordUsage,
        budgets: {
          coingecko: { maxRequestsPerMinute: 30, maxWeightPerMinute: 30, minSpacingMs: 0 },
        },
      }),
    )

    await scheduler.request([first], 'portfolio')
    expect(recordUsage).toHaveBeenCalledWith(1, NOW)
    expect(scheduler.getStatus().monthlyUsage).toEqual({
      used: COINGECKO_MONTHLY_LIMIT,
      limit: COINGECKO_MONTHLY_LIMIT,
    })

    const blocked = await scheduler.request([second], 'portfolio')

    expect(blocked).toEqual([])
    expect(fetchPrices).toHaveBeenCalledOnce()
    expect(scheduler.getStatus().error).toBe('budget')
    expect(scheduler.getStatus().nextAllowedAt).toBe(Date.UTC(2023, 11, 1))
  })

  it('times out a hung provider and clears the in-flight request', async () => {
    const btc = ref('binance:BTCUSDT', 'BTC', 'BTCUSDT')
    let current = NOW
    let attempts = 0
    const fetchPrices = vi.fn(
      (_refs: MarketRef[], signal?: AbortSignal) =>
        new Promise<ProviderPrice[]>((_, reject) => {
          attempts += 1
          signal?.addEventListener('abort', () => {
            reject(new DOMException('aborted', 'AbortError'))
          })
        }),
    )
    const cache = memoryCache()
    const scheduler = createPriceScheduler(
      schedulerOptions({
        providerChoice: 'auto',
        providers: [provider('binance', fetchPrices)],
        readCache: cache.readCache,
        writeCache: cache.writeCache,
        fetchTimeoutMs: 5,
        now: () => current,
      }),
    )

    await scheduler.request([btc], 'portfolio')
    expect(scheduler.getStatus().error).toBe('timeout')
    expect(attempts).toBe(1)

    current = NOW + 31_000
    await scheduler.request([btc], 'portfolio')
    expect(attempts).toBe(2)
  })

  it('notifies subscribers when status changes', async () => {
    const btc = ref('binance:BTCUSDT', 'BTC', 'BTCUSDT')
    const fetchPrices = vi.fn(async () => [price(btc)])
    const scheduler = createPriceScheduler(
      schedulerOptions({
        providers: [provider('binance', fetchPrices)],
        readCache: memoryCache().readCache,
        writeCache: memoryCache().writeCache,
      }),
    )
    const listener = vi.fn()
    scheduler.subscribe(listener)

    await scheduler.request([btc], 'portfolio')

    expect(listener).toHaveBeenCalled()
    expect(listener.mock.calls.at(-1)?.[0]).toMatchObject({ activeProvider: 'binance' })
  })
})

describe('scheduler reliability additions', () => {
  it('charges supplemental joined fetches against budget and monthly usage', async () => {
    const firstRef = ref('coingecko:ethereum', 'ETH', null, 'ethereum')
    const secondRef = ref('coingecko:bitcoin', 'BTC', null, 'bitcoin')
    let resolveFirst: (prices: ProviderPrice[]) => void = () => undefined
    const fetchPrices = vi.fn((refs: MarketRef[]) => {
      if (fetchPrices.mock.calls.length === 1) {
        return new Promise<ProviderPrice[]>((resolve) => {
          resolveFirst = resolve
        })
      }
      return Promise.resolve(refs.map((item) => price(item)))
    })
    let usage = { month: monthKey(NOW), coingeckoRequests: 0, nativeCoingeckoRequests: 0 }
    const readUsage = vi.fn(async () => usage)
    const recordUsage = vi.fn(async (count: number) => {
      usage = { ...usage, coingeckoRequests: usage.coingeckoRequests + count }
      return usage
    })
    const cache = memoryCache()
    const scheduler = createPriceScheduler(
      schedulerOptions({
        providerChoice: 'coingecko',
        coingeckoKey: 'key',
        providers: [provider('coingecko', fetchPrices)],
        readCache: cache.readCache,
        writeCache: cache.writeCache,
        readUsage,
        recordUsage,
        budgets: {
          coingecko: { maxRequestsPerMinute: 30, maxWeightPerMinute: 30, minSpacingMs: 0 },
        },
      }),
    )
    const first = scheduler.request([firstRef], 'portfolio')
    const second = scheduler.request([firstRef, secondRef], 'portfolio')
    await vi.waitFor(() => expect(fetchPrices).toHaveBeenCalledTimes(1))
    resolveFirst([price(firstRef, 2000)])
    const [a, b] = await Promise.all([first, second])
    expect(a).toHaveLength(1)
    expect(b.map((item) => item.key).sort()).toEqual([secondRef.key, firstRef.key].sort())
    expect(fetchPrices).toHaveBeenCalledTimes(2)
    expect(fetchPrices.mock.calls[1]?.[0]).toEqual([secondRef])
    expect(recordUsage.mock.calls.map((call) => call[0])).toEqual([1, 1])
    expect(usage.coingeckoRequests).toBe(2)
  })

  it('blocks a supplemental joined fetch when the budget is exhausted', async () => {
    const firstRef = ref('binance:BTCUSDT', 'BTC', 'BTCUSDT')
    const secondRef = ref('binance:ETHUSDT', 'ETH', 'ETHUSDT')
    let resolveFirst: (prices: ProviderPrice[]) => void = () => undefined
    const fetchPrices = vi.fn(
      () =>
        new Promise<ProviderPrice[]>((resolve) => {
          resolveFirst = resolve
        }),
    )
    const cache = memoryCache()
    const scheduler = createPriceScheduler(
      schedulerOptions({
        providers: [provider('binance', fetchPrices)],
        readCache: cache.readCache,
        writeCache: cache.writeCache,
        budgets: { binance: { maxRequestsPerMinute: 1, maxWeightPerMinute: 100, minSpacingMs: 0 } },
      }),
    )
    const first = scheduler.request([firstRef], 'portfolio')
    const second = scheduler.request([firstRef, secondRef], 'portfolio')
    await vi.waitFor(() => expect(fetchPrices).toHaveBeenCalledTimes(1))
    resolveFirst([price(firstRef)])
    await first
    const result = await second
    expect(result.map((item) => item.key)).toEqual([firstRef.key])
    expect(fetchPrices).toHaveBeenCalledTimes(1)
    expect(scheduler.getStatus().error).toBe('budget')
  })

  it('keeps manual cooldown unconsumed after a failed refresh', async () => {
    const btc = ref('binance:BTCUSDT', 'BTC', 'BTCUSDT')
    let current = NOW
    let attempts = 0
    const fetchPrices = vi.fn(async () => {
      attempts += 1
      if (attempts === 1) throw new ProviderError('network', 'binance', 'down')
      return [price(btc)]
    })
    const cache = memoryCache()
    const scheduler = createPriceScheduler(
      schedulerOptions({
        providers: [provider('binance', fetchPrices)],
        readCache: cache.readCache,
        writeCache: cache.writeCache,
        now: () => current,
        budgets: {
          binance: { maxRequestsPerMinute: 10, maxWeightPerMinute: 100, minSpacingMs: 0 },
        },
      }),
    )
    await expect(scheduler.refreshNow([btc])).rejects.toMatchObject({ kind: 'network' })
    current = NOW + 31_000
    await expect(scheduler.refreshNow([btc])).resolves.toHaveLength(1)
    expect(fetchPrices).toHaveBeenCalledTimes(2)
  })

  it('reports cache truth, empty refs and pinned unmapped statuses', async () => {
    const btc = ref('binance:BTCUSDT', 'BTC', 'BTCUSDT')
    const cachedAt = NOW - 60_000
    const cache = memoryCache([cacheEntry(btc, cachedAt, 123)])
    const fetchPrices = vi.fn(async () => [])
    const scheduler = createPriceScheduler(
      schedulerOptions({
        providers: [provider('binance', fetchPrices)],
        readCache: cache.readCache,
        writeCache: cache.writeCache,
      }),
    )
    await scheduler.request([btc], 'portfolio')
    expect(fetchPrices).not.toHaveBeenCalled()
    expect(scheduler.getStatus()).toMatchObject({
      activeProvider: 'binance',
      lastSuccessAt: cachedAt,
      priceSource: 'cache',
      error: null,
      unmappedCount: 0,
    })
    await scheduler.request([], 'portfolio')
    expect(scheduler.getStatus()).toMatchObject({
      activeProvider: null,
      lastSuccessAt: null,
      priceSource: null,
      error: null,
      unmappedCount: 0,
    })

    const pinned = createPriceScheduler(
      schedulerOptions({
        providerChoice: 'coingecko',
        providers: [provider('coingecko', fetchPrices)],
        readCache: memoryCache().readCache,
        writeCache: memoryCache().writeCache,
      }),
    )
    await pinned.request([btc], 'portfolio')
    expect(fetchPrices).not.toHaveBeenCalled()
    expect(pinned.getStatus()).toMatchObject({
      error: 'unmapped',
      priceSource: null,
      unmappedCount: 1,
    })
  })

  it('rolls usage over to the persisted new-month counters and merges native totals', async () => {
    const btc = ref('coingecko:bitcoin', 'BTC', null, 'bitcoin')
    const start = Date.UTC(2026, 9, 31, 23, 59)
    const nextMonth = Date.UTC(2026, 10, 1, 0, 1)
    let current = start
    const readUsage = vi.fn(async (now: number) => ({
      month: monthKey(now),
      coingeckoRequests: now === nextMonth ? 0 : 99,
      nativeCoingeckoRequests: now === nextMonth ? 0 : 5,
    }))
    const recordUsage = vi.fn(async (count: number, now: number) => ({
      month: monthKey(now),
      coingeckoRequests: count,
      nativeCoingeckoRequests: 0,
    }))
    const fetchPrices = vi.fn(async (refs: MarketRef[]) => refs.map((item) => price(item)))
    const scheduler = createPriceScheduler(
      schedulerOptions({
        providerChoice: 'coingecko',
        coingeckoKey: 'key',
        providers: [provider('coingecko', fetchPrices)],
        readCache: memoryCache().readCache,
        writeCache: memoryCache().writeCache,
        readUsage,
        recordUsage,
        now: () => current,
        budgets: {
          coingecko: { maxRequestsPerMinute: 30, maxWeightPerMinute: 30, minSpacingMs: 0 },
        },
      }),
    )
    await scheduler.request([btc], 'portfolio')
    current = nextMonth
    await scheduler.request([btc], 'manual')
    expect(recordUsage).toHaveBeenLastCalledWith(1, nextMonth)
    expect(scheduler.getStatus().monthlyUsage).toEqual({
      used: 1,
      limit: COINGECKO_MONTHLY_LIMIT,
    })
  })

  it('includes native CoinGecko usage in the monthly limit and rereads same-month usage', async () => {
    const first = ref('coingecko:ethereum', 'ETH', null, 'ethereum')
    const second = ref('coingecko:bitcoin', 'BTC', null, 'bitcoin')
    let usage = {
      month: monthKey(NOW),
      coingeckoRequests: 0,
      nativeCoingeckoRequests: COINGECKO_MONTHLY_LIMIT,
    }
    const readUsage = vi.fn(async () => usage)
    const recordUsage = vi.fn(async (count: number) => {
      usage = { ...usage, coingeckoRequests: usage.coingeckoRequests + count }
      return usage
    })
    const fetchPrices = vi.fn(async (refs: MarketRef[]) => refs.map((item) => price(item)))
    const cache = memoryCache()
    const scheduler = createPriceScheduler(
      schedulerOptions({
        providerChoice: 'coingecko',
        coingeckoKey: 'demo-key',
        providers: [provider('coingecko', fetchPrices)],
        readCache: cache.readCache,
        writeCache: cache.writeCache,
        readUsage,
        recordUsage,
        budgets: {
          coingecko: { maxRequestsPerMinute: 30, maxWeightPerMinute: 30, minSpacingMs: 0 },
        },
      }),
    )

    const blocked = await scheduler.request([first], 'portfolio')
    expect(blocked).toEqual([])
    expect(fetchPrices).not.toHaveBeenCalled()
    expect(scheduler.getStatus().error).toBe('budget')

    usage = { month: monthKey(NOW), coingeckoRequests: 0, nativeCoingeckoRequests: 0 }
    await scheduler.request([first], 'portfolio')
    expect(fetchPrices).toHaveBeenCalledOnce()
    usage = {
      month: monthKey(NOW),
      coingeckoRequests: 1,
      nativeCoingeckoRequests: COINGECKO_MONTHLY_LIMIT - 1,
    }
    const secondBlocked = await scheduler.request([second], 'portfolio')
    expect(secondBlocked).toEqual([])
    expect(fetchPrices).toHaveBeenCalledOnce()
    expect(scheduler.getStatus().error).toBe('budget')
  })

  it('uses the actual large request weight when reporting the next allowed time', async () => {
    const batch = Array.from({ length: 21 }, (_, index) =>
      ref(`binance:S${index}`, `S${index}`, `S${index}`),
    )
    const fetchPrices = vi.fn(async (refs: MarketRef[]) => refs.map((item) => price(item)))
    const scheduler = createPriceScheduler(
      schedulerOptions({
        providers: [provider('binance', fetchPrices)],
        readCache: memoryCache().readCache,
        writeCache: memoryCache().writeCache,
        budgets: { binance: { maxRequestsPerMinute: 10, maxWeightPerMinute: 5, minSpacingMs: 0 } },
      }),
    )
    await scheduler.request(batch.slice(0, 21), 'portfolio')
    expect(scheduler.getStatus().nextAllowedAt).toBe(NOW + 60_000)
  })

  it('reports partial provider success when the next provider fails', async () => {
    const btc = ref('binance:BTCUSDT', 'BTC', 'BTCUSDT')
    const eth = ref('coingecko:ethereum', 'ETH', null, 'ethereum')
    const binanceFetch = vi.fn(async () => [price(btc, 101)])
    const coingeckoFetch = vi.fn(async () => {
      throw new ProviderError('network', 'coingecko', 'down')
    })
    const cache = memoryCache()
    const scheduler = createPriceScheduler(
      schedulerOptions({
        providerChoice: 'auto',
        providers: [provider('binance', binanceFetch), provider('coingecko', coingeckoFetch)],
        readCache: cache.readCache,
        writeCache: cache.writeCache,
      }),
    )

    await expect(scheduler.request([btc, eth], 'portfolio')).resolves.toEqual([price(btc, 101)])
    expect(scheduler.getStatus()).toMatchObject({
      activeProvider: 'binance',
      lastSuccessAt: NOW,
      priceSource: 'live',
      error: 'network',
    })
  })

  it('does not return or report another consumer in-flight prices as served', async () => {
    const btc = ref('binance:BTCUSDT', 'BTC', 'BTCUSDT')
    const eth = ref('binance:ETHUSDT', 'ETH', 'ETHUSDT')
    let resolveFirst: (prices: ProviderPrice[]) => void = () => undefined
    const fetchPrices = vi.fn(
      () =>
        new Promise<ProviderPrice[]>((resolve) => {
          resolveFirst = resolve
        }),
    )
    const cache = memoryCache()
    const scheduler = createPriceScheduler(
      schedulerOptions({
        providers: [provider('binance', fetchPrices)],
        readCache: cache.readCache,
        writeCache: cache.writeCache,
        budgets: { binance: { maxRequestsPerMinute: 1, maxWeightPerMinute: 100, minSpacingMs: 0 } },
      }),
    )

    const first = scheduler.request([btc], 'portfolio')
    const second = scheduler.request([eth], 'portfolio')
    await vi.waitFor(() => expect(fetchPrices).toHaveBeenCalledOnce())
    resolveFirst([price(btc)])
    const [firstResult, secondResult] = await Promise.all([first, second])

    expect(firstResult).toEqual([price(btc)])
    expect(secondResult).toEqual([])
    expect(cache.writeCache).toHaveBeenCalledTimes(1)
    expect(scheduler.getStatus()).toMatchObject({
      activeProvider: 'binance',
      lastSuccessAt: NOW,
      error: 'budget',
    })
  })

  it('resets status when a manual refresh has no refs', async () => {
    const btc = ref('binance:BTCUSDT', 'BTC', 'BTCUSDT')
    const fetchPrices = vi.fn(async () => [price(btc)])
    const scheduler = createPriceScheduler(
      schedulerOptions({
        providers: [provider('binance', fetchPrices)],
        readCache: memoryCache().readCache,
        writeCache: memoryCache().writeCache,
      }),
    )
    await scheduler.request([btc], 'portfolio')
    expect(scheduler.getStatus().activeProvider).toBe('binance')

    await scheduler.refreshNow([])

    expect(scheduler.getStatus()).toMatchObject({
      activeProvider: null,
      lastSuccessAt: null,
      nextAllowedAt: null,
      priceSource: null,
      error: null,
      unmappedCount: 0,
    })
  })

  it('clears the manual cooldown error when the cooldown expires', async () => {
    vi.useFakeTimers()
    try {
      vi.setSystemTime(NOW)
      const btc = ref('binance:BTCUSDT', 'BTC', 'BTCUSDT')
      const fetchPrices = vi.fn(async () => [price(btc)])
      const scheduler = createPriceScheduler(
        schedulerOptions({
          providers: [provider('binance', fetchPrices)],
          readCache: memoryCache().readCache,
          writeCache: memoryCache().writeCache,
          now: () => Date.now(),
        }),
      )
      await scheduler.refreshNow([btc])
      vi.setSystemTime(NOW + 1_000)
      await scheduler.refreshNow([btc])
      expect(scheduler.getStatus()).toMatchObject({
        error: 'manual-cooldown',
        nextAllowedAt: NOW + 60_000,
      })

      await vi.advanceTimersByTimeAsync(59_000)

      expect(scheduler.getStatus().error).toBeNull()
      expect(scheduler.getStatus().nextAllowedAt).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })
})
