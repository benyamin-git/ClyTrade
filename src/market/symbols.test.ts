import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MarketSymbol } from '@/data/models/price'
import { COINGECKO_MONTHLY_LIMIT, MARKET_USAGE_KEY, monthKey } from '@/data/models/settings'
import {
  clearSettings,
  getMarketUsage,
  setMarketApiKey,
  setSetting,
} from '@/data/repositories/settings.repo'
import { defaultSymbolRefreshAccounting, resetSymbolRefreshAccounting } from './symbolAccounting'
import { createPriceScheduler } from './scheduler'
import {
  clearMarketSymbols,
  listMarketSymbols,
  replaceMarketSymbols,
} from '@/data/repositories/prices.repo'
import {
  pickAutoCandidate,
  pickPreferredCandidate,
  refreshSymbolLists,
  resolveSymbol,
  type SymbolCandidate,
} from './symbols'
import type { MarketProvider, ProviderSymbol } from './types'

const NOW = Date.UTC(2026, 9, 25, 12)
const DAY = 86_400_000

function provider(id: 'binance' | 'coingecko', rows: ProviderSymbol[]): MarketProvider {
  return {
    id,
    fetchPrices: vi.fn(async () => []),
    fetchSymbols: vi.fn(async () => rows),
  }
}

function cachedSymbol(
  provider: 'binance' | 'coingecko',
  priceId: string,
  symbol: string,
  rank: number | null,
  quote: string | null = provider === 'binance' ? 'USDT' : null,
): MarketSymbol {
  return {
    id: `${provider}:${priceId}`,
    provider,
    priceId,
    symbol,
    name:
      provider === 'coingecko'
        ? symbol === 'BTC'
          ? 'Bitcoin'
          : symbol === 'ETH'
            ? 'Ethereum'
            : symbol
        : symbol,
    quote,
    rank,
    updatedAt: NOW,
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

describe('refreshSymbolLists', () => {
  beforeEach(async () => {
    await clearMarketSymbols()
  })

  afterEach(async () => {
    await clearMarketSymbols()
  })

  it('fetches and caches a provider list when the cache is empty', async () => {
    const binance = provider('binance', [
      {
        provider: 'binance',
        priceId: 'BTCUSDT',
        symbol: 'BTCUSDT',
        name: null,
        quote: 'USDT',
        rank: null,
      },
    ])

    await refreshSymbolLists([binance], NOW)

    expect(binance.fetchSymbols).toHaveBeenCalledOnce()
    const rows = await listMarketSymbols('binance')
    expect(rows).toEqual([
      {
        id: 'binance:BTCUSDT',
        provider: 'binance',
        priceId: 'BTCUSDT',
        symbol: 'BTCUSDT',
        name: null,
        quote: 'USDT',
        rank: null,
        updatedAt: NOW,
      },
    ])
  })

  it('continues to the next provider when the first refresh fails', async () => {
    const binance = provider('binance', [])
    binance.fetchSymbols = vi.fn(async () => {
      throw new Error('blocked')
    })
    const coingecko = provider('coingecko', [
      {
        provider: 'coingecko',
        priceId: 'bitcoin',
        symbol: 'BTC',
        name: 'Bitcoin',
        quote: null,
        rank: 1,
      },
    ])

    await refreshSymbolLists([binance, coingecko], NOW)

    expect(binance.fetchSymbols).toHaveBeenCalledOnce()
    expect(coingecko.fetchSymbols).toHaveBeenCalledOnce()
    expect((await listMarketSymbols('coingecko')).map((row) => row.priceId)).toEqual(['bitcoin'])
  })

  it('skips a provider whose cache is under seven days old and refreshes after that', async () => {
    const binance = provider('binance', [
      {
        provider: 'binance',
        priceId: 'BTCUSDT',
        symbol: 'BTCUSDT',
        name: null,
        quote: 'USDT',
        rank: null,
      },
    ])
    await refreshSymbolLists([binance], NOW)
    expect(binance.fetchSymbols).toHaveBeenCalledOnce()

    await refreshSymbolLists([binance], NOW + 6 * DAY)
    expect(binance.fetchSymbols).toHaveBeenCalledOnce()

    await refreshSymbolLists([binance], NOW + 8 * DAY)
    expect(binance.fetchSymbols).toHaveBeenCalledTimes(2)
  })
})

describe('resolveSymbol', () => {
  beforeEach(async () => {
    await clearMarketSymbols()
    await replaceMarketSymbols('binance', [
      cachedSymbol('binance', 'BTCUSDT', 'BTCUSDT', null, 'USDT'),
      cachedSymbol('binance', 'BTCUSDC', 'BTCUSDC', null, 'USDC'),
      cachedSymbol('binance', 'ETHUSDT', 'ETHUSDT', null, 'USDT'),
    ])
    await replaceMarketSymbols('coingecko', [
      cachedSymbol('coingecko', 'bitcoin', 'BTC', 1),
      cachedSymbol('coingecko', 'ethereum', 'ETH', 2),
    ])
  })

  afterEach(async () => {
    await clearMarketSymbols()
  })

  it('returns exact, USDT and ranked candidates with cross-provider ids', async () => {
    const candidates = await resolveSymbol('BTC', [], NOW)

    expect(candidates.map((row) => `${row.provider}:${row.priceId}`)).toEqual([
      'binance:BTCUSDT',
      'coingecko:bitcoin',
      'binance:BTCUSDC',
    ])
    expect(candidates[0]).toMatchObject({
      provider: 'binance',
      binanceSymbol: 'BTCUSDT',
      coingeckoId: null,
    })
    expect(candidates[1]).toMatchObject({
      provider: 'coingecko',
      binanceSymbol: null,
      coingeckoId: 'bitcoin',
    })
    expect(candidates.candidates).toHaveLength(candidates.length)
    expect(candidates.error).toBeNull()
  })

  it('matches a CoinGecko coin by name', async () => {
    const candidates = await resolveSymbol('bitcoin', [], NOW)

    expect(candidates.map((row) => row.priceId)).toContain('bitcoin')
  })

  it('returns an empty list for an unknown symbol', async () => {
    await expect(resolveSymbol('NOPE', [], NOW)).resolves.toEqual([])
  })

  it('does not overwrite a cache when resolution is called', async () => {
    await resolveSymbol('BTC', [], NOW)

    expect((await listMarketSymbols('binance')).map((row) => row.priceId)).toEqual([
      'BTCUSDC',
      'BTCUSDT',
      'ETHUSDT',
    ])
  })
})

describe('pickPreferredCandidate', () => {
  it('returns a single candidate', () => {
    expect(pickPreferredCandidate([candidate()])).toEqual(candidate())
  })

  it('prefers a USDT quote when only Binance candidates match', () => {
    expect(
      pickPreferredCandidate([
        candidate({ priceId: 'BTCUSDC', symbol: 'BTCUSDC', quote: 'USDC' }),
        candidate(),
      ])?.quote,
    ).toBe('USDT')
  })

  it('returns the clearly top-ranked CoinGecko candidate', () => {
    expect(
      pickPreferredCandidate([
        candidate({
          provider: 'coingecko',
          priceId: 'bitcoin',
          symbol: 'BTC',
          quote: null,
          rank: 1,
        }),
        candidate({
          provider: 'coingecko',
          priceId: 'wrapped-bitcoin',
          symbol: 'WBTC',
          quote: null,
          rank: 2,
        }),
      ])?.priceId,
    ).toBe('bitcoin')
  })

  it('leaves a cross-provider tie to the picker', () => {
    expect(
      pickPreferredCandidate([
        candidate(),
        candidate({
          provider: 'coingecko',
          priceId: 'bitcoin',
          symbol: 'BTC',
          quote: null,
          rank: 1,
        }),
      ]),
    ).toBeNull()
  })

  it('returns null for no candidates', () => {
    expect(pickPreferredCandidate([])).toBeNull()
  })
})

describe('pickPreferredCandidate pinned providers', () => {
  it('picks a CoinGecko candidate when CoinGecko is pinned', () => {
    const binance = candidate({
      provider: 'binance',
      priceId: 'BTCUSDT',
      symbol: 'BTCUSDT',
      binanceSymbol: 'BTCUSDT',
      coingeckoId: null,
    })
    const coingecko = candidate({
      provider: 'coingecko',
      priceId: 'bitcoin',
      symbol: 'BTC',
      quote: null,
      rank: 1,
      binanceSymbol: null,
      coingeckoId: 'bitcoin',
    })

    expect(pickPreferredCandidate([binance, coingecko], 'coingecko')).toEqual(coingecko)
  })

  it('picks a Binance candidate when Binance is pinned', () => {
    const binance = candidate({
      provider: 'binance',
      priceId: 'BTCUSDC',
      symbol: 'BTCUSDC',
      quote: 'USDC',
      binanceSymbol: 'BTCUSDC',
      coingeckoId: null,
    })
    const coingecko = candidate({
      provider: 'coingecko',
      priceId: 'bitcoin',
      symbol: 'BTC',
      quote: null,
      rank: 1,
      binanceSymbol: null,
      coingeckoId: 'bitcoin',
    })

    expect(pickPreferredCandidate([coingecko, binance], 'binance')).toEqual(binance)
  })

  it('returns null when the pinned provider has no candidate', () => {
    const coingecko = candidate({
      provider: 'coingecko',
      priceId: 'bitcoin',
      symbol: 'BTC',
      quote: null,
      rank: 1,
      binanceSymbol: null,
      coingeckoId: 'bitcoin',
    })

    expect(pickPreferredCandidate([coingecko], 'binance')).toBeNull()
  })
})

describe('pickAutoCandidate', () => {
  it('uses the preferred candidate when one is clear', () => {
    expect(pickAutoCandidate([candidate()], 'BTC')).toEqual(candidate())
  })

  it('picks a CoinGecko candidate instead of a Binance USDT pair when CoinGecko is pinned', () => {
    const binance = candidate({
      provider: 'binance',
      priceId: 'BTCUSDT',
      symbol: 'BTCUSDT',
      binanceSymbol: 'BTCUSDT',
      coingeckoId: null,
    })
    const coingecko = candidate({
      provider: 'coingecko',
      priceId: 'bitcoin',
      symbol: 'BTC',
      quote: null,
      rank: 2,
      binanceSymbol: null,
      coingeckoId: 'bitcoin',
    })

    expect(pickAutoCandidate([binance, coingecko], 'BTC', 'coingecko')).toEqual(coingecko)
  })

  it('picks a Binance candidate instead of a ranked CoinGecko candidate when Binance is pinned', () => {
    const binance = candidate({
      provider: 'binance',
      priceId: 'BTCUSDC',
      symbol: 'BTCUSDC',
      quote: 'USDC',
      binanceSymbol: 'BTCUSDC',
      coingeckoId: null,
    })
    const coingecko = candidate({
      provider: 'coingecko',
      priceId: 'bitcoin',
      symbol: 'BTC',
      quote: null,
      rank: 1,
      binanceSymbol: null,
      coingeckoId: 'bitcoin',
    })

    expect(pickAutoCandidate([coingecko, binance], 'BTC', 'binance')).toEqual(binance)
  })

  it('returns null when the pinned provider has no candidate', () => {
    const binance = candidate()
    expect(pickAutoCandidate([binance], 'BTC', 'coingecko')).toBeNull()
    expect(
      pickAutoCandidate(
        [
          candidate({
            provider: 'coingecko',
            priceId: 'bitcoin',
            symbol: 'BTC',
            quote: null,
            rank: 1,
            binanceSymbol: null,
            coingeckoId: 'bitcoin',
          }),
        ],
        'BTC',
        'binance',
      ),
    ).toBeNull()
  })

  it('picks the Binance USDT pair for a cross-provider tie', () => {
    expect(
      pickAutoCandidate(
        [
          candidate({ priceId: 'BTCUSDC', symbol: 'BTCUSDC', quote: 'USDC' }),
          candidate(),
          candidate({
            provider: 'coingecko',
            priceId: 'bitcoin',
            symbol: 'BTC',
            quote: null,
            rank: 1,
          }),
        ],
        'BTC',
      )?.priceId,
    ).toBe('BTCUSDT')
  })

  it('ignores a USDT pair whose base only starts with the input', () => {
    expect(
      pickAutoCandidate(
        [
          candidate({ priceId: 'ETHFIUSDT', symbol: 'ETHFIUSDT', quote: 'USDT' }),
          candidate({ priceId: 'ETHUSDT', symbol: 'ETHUSDT', quote: 'USDT' }),
          candidate({
            provider: 'coingecko',
            priceId: 'ethereum',
            symbol: 'ETH',
            quote: null,
            rank: 2,
          }),
        ],
        'ETH',
      )?.priceId,
    ).toBe('ETHUSDT')
  })

  it('falls back to the best-ranked CoinGecko coin without a USDT pair', () => {
    expect(
      pickAutoCandidate(
        [
          candidate({ priceId: 'BTCUSDC', symbol: 'BTCUSDC', quote: 'USDC' }),
          candidate({
            provider: 'coingecko',
            priceId: 'bitcoin',
            symbol: 'BTC',
            quote: null,
            rank: 1,
          }),
          candidate({
            provider: 'coingecko',
            priceId: 'wrapped-bitcoin',
            symbol: 'BTC',
            quote: null,
            rank: 300,
          }),
        ],
        'BTC',
      )?.priceId,
    ).toBe('bitcoin')
  })

  it('leaves a genuine tie unresolved', () => {
    expect(
      pickAutoCandidate(
        [
          candidate({ priceId: 'BTCUSDC', symbol: 'BTCUSDC', quote: 'USDC' }),
          candidate({ priceId: 'BTCEUR', symbol: 'BTCEUR', quote: 'EUR' }),
        ],
        'BTC',
      ),
    ).toBeNull()
  })

  it('returns null for no candidates', () => {
    expect(pickAutoCandidate([], 'BTC')).toBeNull()
  })
})

describe('refreshSymbolLists accounting', () => {
  beforeEach(async () => {
    await clearMarketSymbols()
  })
  afterEach(async () => {
    await clearMarketSymbols()
  })

  it('charges the provider budget and CoinGecko two-request monthly usage before refreshing', async () => {
    const binance = provider('binance', [])
    const coingecko = provider('coingecko', [])
    const reserve = vi.fn(async () => true)
    await refreshSymbolLists([binance, coingecko], NOW, { reserve })
    expect(reserve).toHaveBeenNthCalledWith(1, 'binance', 1, 20, NOW)
    expect(reserve).toHaveBeenNthCalledWith(2, 'coingecko', 2, 2, NOW)
    expect(binance.fetchSymbols).toHaveBeenCalledOnce()
    expect(coingecko.fetchSymbols).toHaveBeenCalledOnce()
  })

  it('skips a provider when accounting rejects the refresh', async () => {
    const binance = provider('binance', [])
    const reserve = vi.fn(async () => false)
    await refreshSymbolLists([binance], NOW, { reserve })
    expect(binance.fetchSymbols).not.toHaveBeenCalled()
  })
})

describe('symbol refresh reliability', () => {
  beforeEach(async () => {
    await clearMarketSymbols()
  })
  afterEach(async () => {
    await clearMarketSymbols()
  })

  it('dedupes concurrent refreshes for the same provider instance', async () => {
    let resolve: (rows: ProviderSymbol[]) => void = () => undefined
    const binance: MarketProvider = {
      id: 'binance',
      fetchPrices: vi.fn(async () => []),
      fetchSymbols: vi.fn(
        () =>
          new Promise<ProviderSymbol[]>((done) => {
            resolve = done
          }),
      ),
    }
    const accounting = { reserve: vi.fn(async () => true) }
    const first = refreshSymbolLists([binance], NOW, accounting)
    const second = refreshSymbolLists([binance], NOW, accounting)
    await vi.waitFor(() => expect(binance.fetchSymbols).toHaveBeenCalledOnce())
    resolve([
      {
        provider: 'binance',
        priceId: 'BTCUSDT',
        symbol: 'BTCUSDT',
        name: null,
        quote: 'USDT',
        rank: null,
      },
    ])
    await Promise.all([first, second])
    expect(binance.fetchSymbols).toHaveBeenCalledOnce()
    expect((await listMarketSymbols('binance')).map((row) => row.priceId)).toEqual(['BTCUSDT'])
  })

  it('times out a hung symbol fetch and reports a timeout error', async () => {
    const binance: MarketProvider = {
      id: 'binance',
      fetchPrices: vi.fn(async () => []),
      fetchSymbols: vi.fn(() => new Promise<ProviderSymbol[]>(() => undefined)),
    }
    vi.useFakeTimers()
    const task = refreshSymbolLists([binance], NOW, { reserve: async () => true }, 100)
    await vi.advanceTimersByTimeAsync(100)
    await expect(task).resolves.toEqual({ errors: { binance: 'timeout' } })
    vi.useRealTimers()
  })

  it('exposes provider errors from resolveSymbol and keeps cached lists', async () => {
    await replaceMarketSymbols('binance', [cachedSymbol('binance', 'BTCUSDT', 'BTCUSDT', null)])
    const binance: MarketProvider = {
      id: 'binance',
      fetchPrices: vi.fn(async () => []),
      fetchSymbols: vi.fn(async () => {
        throw new Error('blocked')
      }),
    }
    const result = await resolveSymbol('BTC', [binance], NOW + 8 * DAY, {
      reserve: async () => true,
    })
    expect(result.candidates.map((row) => row.priceId)).toEqual(['BTCUSDT'])
    expect(result.error).toBe('network')
  })

  it('counts native CoinGecko usage when the default accounting enforces the monthly limit', async () => {
    await clearSettings()
    await setSetting(MARKET_USAGE_KEY, {
      month: monthKey(NOW),
      coingeckoRequests: 0,
      nativeCoingeckoRequests: COINGECKO_MONTHLY_LIMIT,
    })
    resetSymbolRefreshAccounting()
    const coingecko = provider('coingecko', [])
    const result = await refreshSymbolLists([coingecko], NOW, defaultSymbolRefreshAccounting)
    expect(coingecko.fetchSymbols).not.toHaveBeenCalled()
    expect(result.errors.coingecko).toBe('rate-limit')
    await clearSettings()
  })

  it('enforces accounting before refreshing a symbol list', async () => {
    const binance = provider('binance', [])
    const reserve = vi.fn(async () => false)
    const result = await refreshSymbolLists([binance], NOW, { reserve })
    expect(reserve).toHaveBeenCalledWith('binance', 1, 20, NOW)
    expect(binance.fetchSymbols).not.toHaveBeenCalled()
    expect(result.errors.binance).toBe('rate-limit')
  })

  it('enforces keyed CoinGecko request limits and records two monthly requests per refresh', async () => {
    await clearSettings()
    await setMarketApiKey('demo-key')
    resetSymbolRefreshAccounting()
    for (let index = 0; index < 15; index += 1) {
      await expect(
        defaultSymbolRefreshAccounting.reserve('coingecko', 2, 2, NOW + index * 2_000),
      ).resolves.toBe(true)
    }
    await expect(
      defaultSymbolRefreshAccounting.reserve('coingecko', 2, 2, NOW + 30_000),
    ).resolves.toBe(false)
    expect((await getMarketUsage(NOW)).coingeckoRequests).toBe(30)
  })

  it('uses the stricter keyless CoinGecko limit when no key is configured', async () => {
    await clearSettings()
    resetSymbolRefreshAccounting()
    await expect(defaultSymbolRefreshAccounting.reserve('coingecko', 2, 2, NOW)).resolves.toBe(true)
    await expect(
      defaultSymbolRefreshAccounting.reserve('coingecko', 2, 2, NOW + 10_000),
    ).resolves.toBe(true)
    await expect(
      defaultSymbolRefreshAccounting.reserve('coingecko', 2, 2, NOW + 20_000),
    ).resolves.toBe(true)
    await expect(
      defaultSymbolRefreshAccounting.reserve('coingecko', 2, 2, NOW + 30_000),
    ).resolves.toBe(false)
  })

  it('shares the price scheduler budget for the same provider', async () => {
    await clearSettings()
    resetSymbolRefreshAccounting()
    await expect(defaultSymbolRefreshAccounting.reserve('binance', 1, 1200, NOW)).resolves.toBe(
      true,
    )
    const binance = provider('binance', [])
    const scheduler = createPriceScheduler({
      providers: [binance],
      providerChoice: 'binance',
      now: () => NOW,
      readCache: async () => undefined,
      writeCache: async () => undefined,
    })
    const btc = {
      key: 'binance:BTCUSDT',
      symbol: 'BTC',
      binanceSymbol: 'BTCUSDT',
      coingeckoId: null,
    }
    const prices = await scheduler.request([btc], 'portfolio')

    expect(prices).toEqual([])
    expect(binance.fetchPrices).not.toHaveBeenCalled()
    expect(scheduler.getStatus().error).toBe('budget')
  })
})
