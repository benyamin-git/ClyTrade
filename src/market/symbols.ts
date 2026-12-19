import type { MarketSymbol, PriceProviderChoice, PriceProviderId } from '@/data/models/price'
import { listMarketSymbols, replaceMarketSymbols } from '@/data/repositories/prices.repo'
import { ProviderError, isAbortError, type ProviderErrorKind } from './providers/errors'
import { defaultSymbolRefreshAccounting, type SymbolRefreshAccounting } from './symbolAccounting'
import type { MarketProvider } from './types'

const SEVEN_DAYS = 7 * 86_400_000
const DEFAULT_SYMBOL_TIMEOUT_MS = 15_000

export interface SymbolCandidate {
  provider: MarketProvider['id']
  priceId: string
  symbol: string
  name: string | null
  quote: string | null
  rank: number | null
  binanceSymbol: string | null
  coingeckoId: string | null
}

export type SymbolResolution = SymbolCandidate[] & {
  candidates: SymbolCandidate[]
  error: ProviderErrorKind | null
}

export interface SymbolRefreshResult {
  errors: Partial<Record<PriceProviderId, ProviderErrorKind>>
}

interface FailureState {
  attempts: number
  nextAt: number
  error: ProviderErrorKind
}

const inFlightRefresh = new WeakMap<MarketProvider, Promise<void>>()
const providerFailures = new WeakMap<MarketProvider, FailureState>()
const providerErrorKinds = new WeakMap<MarketProvider, ProviderErrorKind>()

function errorKind(cause: unknown): ProviderErrorKind {
  if (cause instanceof ProviderError) return cause.kind
  if (isAbortError(cause)) return 'timeout'
  return 'network'
}

async function refreshProvider(
  provider: MarketProvider,
  now: number,
  accounting: SymbolRefreshAccounting,
  timeoutMs: number,
): Promise<ProviderErrorKind | null> {
  const cached = await listMarketSymbols(provider.id)
  const newest = cached.reduce((latest, row) => Math.max(latest, row.updatedAt), 0)
  if (cached.length > 0 && now - newest < SEVEN_DAYS) {
    providerErrorKinds.delete(provider)
    return null
  }
  const failure = providerFailures.get(provider)
  if (failure && now < failure.nextAt) {
    providerErrorKinds.set(provider, failure.error)
    return failure.error
  }
  const requests = provider.id === 'coingecko' ? 2 : 1
  const weight = provider.id === 'binance' ? 20 : 2
  if (!(await accounting.reserve(provider.id, requests, weight, now))) {
    const kind: ProviderErrorKind = 'rate-limit'
    providerErrorKinds.set(provider, kind)
    return kind
  }

  const controller = new AbortController()
  let timer: ReturnType<typeof setTimeout> | null = null
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort()
      reject(new ProviderError('timeout', provider.id, 'symbol refresh timed out'))
    }, timeoutMs)
  })
  try {
    const fetched = await Promise.race([provider.fetchSymbols(controller.signal), timeout])
    const rows: MarketSymbol[] = fetched.map((row) => ({
      id: `${provider.id}:${row.priceId}`,
      provider: provider.id,
      priceId: row.priceId,
      symbol: row.symbol,
      name: row.name,
      quote: row.quote,
      rank: row.rank,
      updatedAt: now,
    }))
    await replaceMarketSymbols(provider.id, rows)
    providerFailures.delete(provider)
    providerErrorKinds.delete(provider)
    return null
  } catch (cause) {
    const kind = errorKind(cause)
    const previous = providerFailures.get(provider)
    const attempts = (previous?.attempts ?? 0) + 1
    const delay = Math.min(300_000, 30_000 * 2 ** Math.min(attempts - 1, 4))
    providerFailures.set(provider, { attempts, nextAt: now + delay, error: kind })
    providerErrorKinds.set(provider, kind)
    return kind
  } finally {
    if (timer !== null) clearTimeout(timer)
  }
}

export async function refreshSymbolLists(
  providers: readonly MarketProvider[],
  now = Date.now(),
  accounting: SymbolRefreshAccounting = defaultSymbolRefreshAccounting,
  timeoutMs = DEFAULT_SYMBOL_TIMEOUT_MS,
): Promise<SymbolRefreshResult> {
  const errors: Partial<Record<PriceProviderId, ProviderErrorKind>> = {}
  await Promise.all(
    providers.map(async (provider) => {
      let task = inFlightRefresh.get(provider)
      if (!task) {
        task = refreshProvider(provider, now, accounting, timeoutMs)
          .then((error) => {
            if (error !== null) errors[provider.id] = error
          })
          .finally(() => {
            inFlightRefresh.delete(provider)
          })
        inFlightRefresh.set(provider, task)
      }
      await task
      if (errors[provider.id] === undefined) {
        const error = providerErrorKinds.get(provider)
        if (error !== undefined) errors[provider.id] = error
      }
    }),
  )
  return { errors }
}

function indexedRows(rows: readonly MarketSymbol[]): Map<string, MarketSymbol[]> {
  const byKey = new Map<string, MarketSymbol[]>()
  for (const row of rows) {
    const base = baseSymbol(row.symbol, row.quote)
    for (const key of new Set([
      row.symbol.toUpperCase(),
      base.toUpperCase(),
      row.priceId.toUpperCase(),
    ])) {
      const list = byKey.get(key)
      if (list) list.push(row)
      else byKey.set(key, [row])
    }
  }
  return byKey
}

export async function resolveSymbol(
  input: string,
  providers: readonly MarketProvider[],
  now = Date.now(),
  accounting: SymbolRefreshAccounting = defaultSymbolRefreshAccounting,
  timeoutMs = DEFAULT_SYMBOL_TIMEOUT_MS,
): Promise<SymbolResolution> {
  const normalized = input.trim().toUpperCase()
  const empty = [] as unknown as SymbolResolution
  Object.defineProperty(empty, 'candidates', { value: [], enumerable: false })
  Object.defineProperty(empty, 'error', { value: null, enumerable: false })
  if (!normalized) return empty

  const refresh = await refreshSymbolLists(providers, now, accounting, timeoutMs)
  const [binance, coingecko] = await Promise.all([
    listMarketSymbols('binance'),
    listMarketSymbols('coingecko'),
  ])
  const binanceIndex = indexedRows(binance)
  const coingeckoIndex = indexedRows(coingecko)
  const binanceMatches = [
    ...(binanceIndex.get(normalized) ?? []),
    ...binance.filter(
      (row) =>
        (row.symbol.toUpperCase().startsWith(normalized) ||
          baseSymbol(row.symbol, row.quote).toUpperCase().startsWith(normalized)) &&
        !(binanceIndex.get(normalized) ?? []).includes(row),
    ),
  ]
  const coingeckoMatches = [
    ...(coingeckoIndex.get(normalized) ?? []),
    ...coingecko.filter((row) => {
      const nameMatches = row.name !== null && row.name.toUpperCase().startsWith(normalized)
      const symbolMatches =
        row.symbol.toUpperCase().startsWith(normalized) ||
        row.symbol.toUpperCase() === normalized ||
        row.priceId.toUpperCase() === normalized
      const already = (coingeckoIndex.get(normalized) ?? []).includes(row)
      return !already && (nameMatches || symbolMatches)
    }),
  ]

  const candidates: SymbolCandidate[] = []
  for (const row of binanceMatches) {
    candidates.push({
      provider: 'binance',
      priceId: row.priceId,
      symbol: row.symbol,
      name: row.name,
      quote: row.quote,
      rank: row.rank,
      binanceSymbol: row.priceId,
      coingeckoId: null,
    })
  }
  for (const row of coingeckoMatches) {
    candidates.push({
      provider: 'coingecko',
      priceId: row.priceId,
      symbol: row.symbol,
      name: row.name,
      quote: row.quote,
      rank: row.rank,
      binanceSymbol: null,
      coingeckoId: row.priceId,
    })
  }
  const seen = new Set<string>()
  const unique = candidates
    .filter((candidate) => {
      const key = `${candidate.provider}:${candidate.priceId}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    .sort((left, right) => compareCandidates(left, right, normalized))
  const firstError = Object.values(refresh.errors).find((error) => error !== undefined) ?? null
  const result = unique as SymbolResolution
  Object.defineProperty(result, 'candidates', { value: unique, enumerable: false })
  Object.defineProperty(result, 'error', { value: firstError, enumerable: false })
  return result
}

export function pickPreferredCandidate(
  candidates: readonly SymbolCandidate[],
  providerChoice: PriceProviderChoice = 'auto',
): SymbolCandidate | null {
  const scoped =
    providerChoice === 'auto'
      ? candidates
      : candidates.filter((candidate) => candidate.provider === providerChoice)
  if (scoped.length === 0) return null
  if (scoped.length === 1) return scoped[0] ?? null

  const providers = new Set(scoped.map((candidate) => candidate.provider))
  if (providers.size > 1) return null

  if (scoped[0]?.provider === 'binance') {
    const usdt = scoped.filter((candidate) => candidate.quote === 'USDT')
    return usdt.length === 1 ? (usdt[0] ?? null) : null
  }

  const rankOne = scoped.filter((candidate) => candidate.rank === 1)
  if (rankOne.length === 1) return rankOne[0] ?? null

  const ranked = scoped.filter((candidate) => candidate.rank !== null)
  if (
    ranked.length === 1 &&
    scoped.every((candidate) => candidate.rank === null || candidate === ranked[0])
  ) {
    return ranked[0] ?? null
  }
  return null
}

export function pickAutoCandidate(
  candidates: readonly SymbolCandidate[],
  input: string,
  providerChoice: PriceProviderChoice = 'auto',
): SymbolCandidate | null {
  const scoped =
    providerChoice === 'auto'
      ? candidates
      : candidates.filter((candidate) => candidate.provider === providerChoice)
  const preferred = pickPreferredCandidate(scoped)
  if (preferred !== null) return preferred

  const normalized = input.trim().toUpperCase()
  if (normalized === '') return null

  const exactUsdt = scoped.filter(
    (candidate) =>
      candidate.provider === 'binance' &&
      candidate.quote === 'USDT' &&
      (candidate.symbol.toUpperCase() === normalized ||
        baseSymbol(candidate.symbol, candidate.quote).toUpperCase() === normalized),
  )
  if (exactUsdt.length === 1) return exactUsdt[0] ?? null

  const ranked = scoped.filter(
    (candidate) => candidate.provider === 'coingecko' && candidate.rank !== null,
  )
  const best = ranked.reduce<SymbolCandidate | null>((current, candidate) => {
    if (current === null) return candidate
    return (candidate.rank ?? Number.POSITIVE_INFINITY) < (current.rank ?? Number.POSITIVE_INFINITY)
      ? candidate
      : current
  }, null)
  if (best === null) return null
  const bestRank = best.rank ?? Number.POSITIVE_INFINITY
  return ranked.filter((candidate) => candidate.rank === bestRank).length === 1 ? best : null
}

function baseSymbol(symbol: string, quote: string | null): string {
  if (quote && symbol.endsWith(quote)) {
    return symbol.slice(0, -quote.length)
  }
  return symbol
}

function compareCandidates(
  left: SymbolCandidate,
  right: SymbolCandidate,
  normalized: string,
): number {
  return (
    exactRank(left, normalized) - exactRank(right, normalized) ||
    categoryRank(left) - categoryRank(right) ||
    (left.rank ?? Number.POSITIVE_INFINITY) - (right.rank ?? Number.POSITIVE_INFINITY) ||
    left.symbol.localeCompare(right.symbol) ||
    left.priceId.localeCompare(right.priceId)
  )
}

function exactRank(candidate: SymbolCandidate, normalized: string): number {
  const base = baseSymbol(candidate.symbol, candidate.quote)
  return candidate.symbol.toUpperCase() === normalized ||
    base.toUpperCase() === normalized ||
    candidate.priceId.toUpperCase() === normalized
    ? 0
    : 1
}

function categoryRank(candidate: SymbolCandidate): number {
  if (candidate.provider === 'binance' && candidate.quote === 'USDT') return 0
  if (candidate.provider === 'coingecko' && candidate.rank !== null) return 1
  if (candidate.provider === 'binance') return 2
  return 3
}
