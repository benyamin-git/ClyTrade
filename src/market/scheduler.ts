import type { PriceCacheEntry, PriceProviderChoice, PriceProviderId } from '@/data/models/price'
import { COINGECKO_MONTHLY_LIMIT, monthKey, type MarketUsage } from '@/data/models/settings'
import { getPriceCache, putPriceCache } from '@/data/repositories/prices.repo'
import { getMarketUsage, recordMarketUsage } from '@/data/repositories/settings.repo'
import { createTokenBucket, type BudgetConfig, type TokenBucket } from './budget'
import { ProviderError, isAbortError } from './providers/errors'
import { sharedProviderBucket } from './providerBudget'
import type { MarketProvider, MarketRef, ProviderPrice } from './types'

const FIVE_MINUTES = 5 * 60_000
const THIRTY_SECONDS = 30_000
const SIXTY_SECONDS = 60_000
const DEFAULT_FETCH_TIMEOUT_MS = 15_000

const TTL: Record<PriceRequestReason, number> = {
  portfolio: FIVE_MINUTES,
  journal: FIVE_MINUTES,
  alerts: FIVE_MINUTES,
  timer: FIVE_MINUTES,
  detail: THIRTY_SECONDS,
  manual: SIXTY_SECONDS,
}

export type PriceRequestReason = 'portfolio' | 'journal' | 'detail' | 'timer' | 'manual' | 'alerts'

export interface MonthlyUsageStatus {
  used: number
  limit: number
}

export interface SchedulerStatus {
  provider: PriceProviderChoice
  activeProvider: PriceProviderId | null
  lastSuccessAt: number | null
  nextAllowedAt: number | null
  error: string | null
  monthlyUsage: MonthlyUsageStatus | null
  priceSource: 'live' | 'cache' | null
  unmappedCount: number
}

export interface PriceScheduler {
  request(refs: readonly MarketRef[], reason: PriceRequestReason): Promise<ProviderPrice[]>
  refreshNow(refs: readonly MarketRef[]): Promise<ProviderPrice[]>
  getStatus(): SchedulerStatus
  subscribe(listener: (status: SchedulerStatus) => void): () => void
  dispose(): void
}

export interface SchedulerOptions {
  providers: readonly MarketProvider[]
  providerChoice: PriceProviderChoice
  coingeckoKey?: string | null
  now?: () => number
  readCache?: (key: string) => Promise<PriceCacheEntry | undefined>
  writeCache?: (entries: readonly PriceCacheEntry[]) => Promise<void>
  budgets?: Partial<Record<PriceProviderId, BudgetConfig>>
  random?: () => number
  fetchTimeoutMs?: number
  readUsage?: (now: number) => Promise<MarketUsage>
  recordUsage?: (count: number, now: number) => Promise<MarketUsage>
}

type Reservation = 'ok' | 'budget' | 'monthly'

interface FetchOutcome {
  status: 'ok' | 'blocked'
  prices: ProviderPrice[]
  reason?: Exclude<Reservation, 'ok'>
}

export function createPriceScheduler(options: SchedulerOptions): PriceScheduler {
  const now = options.now ?? Date.now
  const random = options.random ?? Math.random
  const fetchTimeoutMs = options.fetchTimeoutMs ?? DEFAULT_FETCH_TIMEOUT_MS
  const readCache = options.readCache ?? getPriceCache
  const writeCache =
    options.writeCache ?? ((entries: readonly PriceCacheEntry[]) => putPriceCache([...entries]))
  const readUsage = options.readUsage ?? getMarketUsage
  const recordUsage = options.recordUsage ?? recordMarketUsage

  const providerMap = new Map(options.providers.map((provider) => [provider.id, provider]))
  const order: PriceProviderId[] =
    options.providerChoice === 'auto'
      ? (['binance', 'coingecko'] as const).filter((id) => providerMap.has(id))
      : providerMap.has(options.providerChoice)
        ? [options.providerChoice]
        : []

  const buckets = new Map<PriceProviderId, TokenBucket>()
  for (const id of order) {
    const custom = options.budgets?.[id]
    buckets.set(
      id,
      custom ? createTokenBucket(custom) : sharedProviderBucket(id, options.coingeckoKey),
    )
  }

  const inFlight = new Map<PriceProviderId, Promise<ProviderPrice[]>>()
  const providerLocks = new Map<PriceProviderId, Promise<void>>()
  const failures = new Map<PriceProviderId, number>()
  const unavailableUntil = new Map<PriceProviderId, number>()
  const lastErrors = new Map<PriceProviderId, ProviderError>()
  const lastWeights = new Map<PriceProviderId, number>()
  const listeners = new Set<(status: SchedulerStatus) => void>()

  let disposed = false
  let lastManualAt: number | null = null
  let manualCooldownTimer: ReturnType<typeof setTimeout> | null = null
  let usage: MarketUsage | null = null
  let status: SchedulerStatus = {
    provider: options.providerChoice,
    activeProvider: null,
    lastSuccessAt: null,
    nextAllowedAt: null,
    error: null,
    monthlyUsage: null,
    priceSource: null,
    unmappedCount: 0,
  }

  function monthlyUsageStatus(): MonthlyUsageStatus | null {
    if (usage === null) return null
    return {
      used: usage.coingeckoRequests + usage.nativeCoingeckoRequests,
      limit: COINGECKO_MONTHLY_LIMIT,
    }
  }

  function emit(patch: Partial<SchedulerStatus>): void {
    status = { ...status, ...patch }
    const snapshot = status
    for (const listener of listeners) {
      listener(snapshot)
    }
  }

  function nextAllowedAt(current: number): number | null {
    let next: number | null = null
    for (const id of order) {
      const bucket = buckets.get(id)
      if (!bucket) continue
      const weight = lastWeights.get(id) ?? 1
      const candidate = Math.max(
        bucket.nextAvailableAt(weight, current),
        unavailableUntil.get(id) ?? 0,
      )
      next = next === null ? candidate : Math.min(next, candidate)
    }
    return next
  }

  function clearManualCooldownTimer(): void {
    if (manualCooldownTimer !== null) {
      clearTimeout(manualCooldownTimer)
      manualCooldownTimer = null
    }
  }

  function scheduleManualCooldownExpiry(expiresAt: number): void {
    clearManualCooldownTimer()
    const delay = Math.max(0, expiresAt - now())
    manualCooldownTimer = setTimeout(() => {
      manualCooldownTimer = null
      if (status.error !== 'manual-cooldown') return
      const current = now()
      const next = nextAllowedAt(current)
      emit({ error: null, nextAllowedAt: next !== null && next > current ? next : null })
    }, delay)
  }

  function resetStatus(): void {
    clearManualCooldownTimer()
    emit({
      activeProvider: null,
      lastSuccessAt: null,
      error: null,
      priceSource: null,
      unmappedCount: 0,
      nextAllowedAt: null,
    })
  }

  async function syncUsage(current: number): Promise<MarketUsage | null> {
    if (!options.coingeckoKey) return null
    const month = monthKey(current)
    const loaded = await readUsage(current).catch(() => null)
    const next =
      loaded !== null && loaded.month === month
        ? {
            month,
            coingeckoRequests: loaded.coingeckoRequests,
            nativeCoingeckoRequests: loaded.nativeCoingeckoRequests ?? 0,
          }
        : usage !== null && usage.month === month
          ? usage
          : { month, coingeckoRequests: 0, nativeCoingeckoRequests: 0 }
    if (
      usage === null ||
      usage.month !== next.month ||
      usage.coingeckoRequests !== next.coingeckoRequests ||
      usage.nativeCoingeckoRequests !== next.nativeCoingeckoRequests
    ) {
      usage = next
      emit({ monthlyUsage: monthlyUsageStatus() })
    }
    return usage
  }

  async function reserveProvider(
    id: PriceProviderId,
    requestCount: number,
    current: number,
  ): Promise<Reservation> {
    const bucket = buckets.get(id)
    if (!bucket) return 'budget'
    const weight = Math.max(1, requestWeight(id, requestCount))
    lastWeights.set(id, weight)
    if (id === 'coingecko' && options.coingeckoKey) {
      const currentUsage = await syncUsage(current)
      if (
        currentUsage !== null &&
        currentUsage.coingeckoRequests + currentUsage.nativeCoingeckoRequests + weight >
          COINGECKO_MONTHLY_LIMIT
      ) {
        return 'monthly'
      }
    }
    if (!bucket.canSpend(weight, current)) return 'budget'
    bucket.spend(weight, current)
    if (id === 'coingecko' && options.coingeckoKey) {
      const next = await recordUsage(weight, current).catch(() => null)
      if (next !== null && next.month === monthKey(current)) {
        usage = {
          ...next,
          nativeCoingeckoRequests: next.nativeCoingeckoRequests ?? 0,
        }
      } else if (usage !== null) {
        usage = {
          ...usage,
          coingeckoRequests: usage.coingeckoRequests + weight,
        }
      }
      emit({ monthlyUsage: monthlyUsageStatus() })
    }
    return 'ok'
  }

  async function readCached(refs: readonly MarketRef[]): Promise<Map<string, PriceCacheEntry>> {
    const entries = await Promise.all(
      refs.map(async (ref) => [ref.key, await readCache(ref.key)] as const),
    )
    const result = new Map<string, PriceCacheEntry>()
    for (const [key, entry] of entries) {
      if (entry) result.set(key, entry)
    }
    return result
  }

  function isFresh(entry: PriceCacheEntry | undefined, current: number, ttl: number): boolean {
    return entry !== undefined && current - entry.fetchedAt < ttl
  }

  async function withProviderLock<T>(id: PriceProviderId, fn: () => Promise<T>): Promise<T> {
    const previous = providerLocks.get(id) ?? Promise.resolve()
    const result = previous.then(fn, fn)
    const settled = result.then(
      () => undefined,
      () => undefined,
    )
    providerLocks.set(id, settled)
    try {
      return await result
    } finally {
      if (providerLocks.get(id) === settled) providerLocks.delete(id)
    }
  }

  function startProviderFetch(
    provider: MarketProvider,
    refs: readonly MarketRef[],
  ): Promise<ProviderPrice[]> {
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout> | null = null
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        controller.abort()
        reject(new ProviderError('timeout', provider.id, 'request timed out'))
      }, fetchTimeoutMs)
    })
    const promise = Promise.race([
      provider.fetchPrices([...refs], controller.signal),
      timeout,
    ]).finally(() => {
      if (timer !== null) clearTimeout(timer)
      if (inFlight.get(provider.id) === promise) inFlight.delete(provider.id)
    })
    inFlight.set(provider.id, promise)
    return promise
  }

  async function fetchWithProvider(
    provider: MarketProvider,
    refs: readonly MarketRef[],
  ): Promise<FetchOutcome> {
    const state: {
      joined: Promise<ProviderPrice[]> | null
      started: boolean
      blocked: Exclude<Reservation, 'ok'> | null
    } = { joined: null, started: false, blocked: null }

    await withProviderLock(provider.id, async () => {
      const existing = inFlight.get(provider.id)
      if (existing) {
        state.joined = existing
        return
      }
      const reservation = await reserveProvider(provider.id, refs.length, now())
      if (reservation !== 'ok') {
        state.blocked = reservation
        return
      }
      state.started = true
      state.joined = startProviderFetch(provider, refs)
    })

    if (state.blocked !== null) {
      return { status: 'blocked', prices: [], reason: state.blocked }
    }
    if (state.joined === null) return { status: 'blocked', prices: [], reason: 'budget' }
    const first = await state.joined
    if (state.started) return { status: 'ok', prices: first }
    const covered = new Set(first.map((price) => price.key))
    const missing = refs.filter((ref) => !covered.has(ref.key))
    if (missing.length === 0) return { status: 'ok', prices: first }
    const supplemental = await fetchWithProvider(provider, missing)
    if (supplemental.status === 'ok') {
      return { status: 'ok', prices: [...first, ...supplemental.prices] }
    }
    return { status: 'blocked', prices: first, reason: supplemental.reason }
  }

  async function run(
    refs: readonly MarketRef[],
    reason: PriceRequestReason,
    force: boolean,
    manual = false,
  ): Promise<ProviderPrice[]> {
    if (disposed) throw new Error('scheduler disposed')

    if (refs.length === 0) {
      resetStatus()
      return []
    }

    const current = now()
    if (options.coingeckoKey) await syncUsage(current)

    const trulyUnmapped = refs.filter(
      (ref) => ref.binanceSymbol === null && ref.coingeckoId === null,
    ).length
    const servableRefs = refs.filter((ref) =>
      order.some((id) =>
        id === 'binance' ? ref.binanceSymbol !== null : ref.coingeckoId !== null,
      ),
    )
    const pinnedUnsupported = refs.length - trulyUnmapped - servableRefs.length
    const unmappedCount = trulyUnmapped + pinnedUnsupported

    const cached = await readCached(refs)
    const ttl = TTL[reason]
    let needed = servableRefs.filter((ref) => force || !isFresh(cached.get(ref.key), current, ttl))

    if (needed.length === 0) {
      const cachedEntries = [...cached.values()]
      if (cachedEntries.length > 0) {
        const newest = cachedEntries.reduce((latest, entry) =>
          entry.fetchedAt > latest.fetchedAt ? entry : latest,
        )
        emit({
          activeProvider: newest.provider,
          lastSuccessAt: newest.fetchedAt,
          error: pinnedUnsupported > 0 && servableRefs.length === 0 ? 'unmapped' : null,
          priceSource: 'cache',
          unmappedCount,
          nextAllowedAt: nextAllowedAt(current),
        })
        return cachedEntries
      }
      emit({
        activeProvider: null,
        lastSuccessAt: null,
        error: pinnedUnsupported > 0 ? 'unmapped' : null,
        priceSource: null,
        unmappedCount,
        nextAllowedAt: nextAllowedAt(current),
      })
      return []
    }

    if (servableRefs.length === 0) {
      emit({
        activeProvider: null,
        lastSuccessAt: null,
        error: pinnedUnsupported > 0 ? 'unmapped' : null,
        priceSource: null,
        unmappedCount,
        nextAllowedAt: nextAllowedAt(current),
      })
      return [...cached.values()]
    }

    let budgetBlocked = false
    let monthlyBlocked = false
    let servedProvider: PriceProviderId | null = null
    let servedAt: number | null = null
    const covered = new Set<string>()
    const errors: ProviderError[] = []
    const servedPatch = (): Partial<SchedulerStatus> =>
      servedProvider !== null ? { activeProvider: servedProvider, lastSuccessAt: servedAt } : {}
    const fallbackSource = (): SchedulerStatus['priceSource'] =>
      servedProvider !== null ? 'live' : cached.size > 0 ? 'cache' : status.priceSource

    for (const id of order) {
      const provider = providerMap.get(id)
      if (!provider) continue

      const providerNeeded = providerRefs(needed, id)
      if (providerNeeded.length === 0) continue

      const unavailable = unavailableUntil.get(id) ?? 0
      if (current < unavailable) {
        const last = lastErrors.get(id)
        if (last) errors.push(last)
        continue
      }

      try {
        const outcome = await fetchWithProvider(provider, providerNeeded)
        const neededKeys = new Set(needed.map((ref) => ref.key))
        const relevant = outcome.prices.filter((price) => neededKeys.has(price.key))
        if (relevant.length > 0) {
          const entries = relevant.map(toCacheEntry)
          await writeCache(entries)
          for (const entry of entries) {
            cached.set(entry.key, entry)
            covered.add(entry.key)
          }
          servedProvider = id
          servedAt = now()
          if (manual) lastManualAt = servedAt
          failures.delete(id)
          unavailableUntil.delete(id)
          lastErrors.delete(id)
        }
        needed = needed.filter((ref) => !covered.has(ref.key))
        if (needed.length === 0) {
          const finishedAt = now()
          emit({
            activeProvider: id,
            lastSuccessAt: servedAt ?? finishedAt,
            error: null,
            priceSource: 'live',
            unmappedCount,
            nextAllowedAt: nextAllowedAt(finishedAt),
          })
          return [...cached.values()]
        }
        if (outcome.status === 'blocked') {
          if (outcome.reason === 'monthly') monthlyBlocked = true
          else budgetBlocked = true
        }
      } catch (cause) {
        const error = toProviderError(cause, id)
        errors.push(error)
        lastErrors.set(id, error)
        const failureCount = (failures.get(id) ?? 0) + 1
        failures.set(id, failureCount)
        unavailableUntil.set(id, now() + backoffDelay(failureCount, random))
        emit({
          ...servedPatch(),
          error: error.kind,
          priceSource: fallbackSource(),
          unmappedCount,
          nextAllowedAt: nextAllowedAt(now()),
        })
        if (options.providerChoice !== 'auto') {
          throw error
        }
      }
    }

    if (
      options.providerChoice !== 'auto' &&
      errors.length > 0 &&
      !budgetBlocked &&
      !monthlyBlocked
    ) {
      throw errors[errors.length - 1]
    }

    if (monthlyBlocked && !budgetBlocked && errors.length === 0) {
      emit({
        ...servedPatch(),
        error: 'budget',
        priceSource: fallbackSource(),
        unmappedCount,
        nextAllowedAt: nextMonthAt(current),
      })
    } else if (budgetBlocked) {
      emit({
        ...servedPatch(),
        error: 'budget',
        priceSource: fallbackSource(),
        unmappedCount,
        nextAllowedAt: nextAllowedAt(current),
      })
    } else if (errors.length > 0) {
      emit({
        ...servedPatch(),
        error: errors[errors.length - 1]?.kind ?? 'network',
        priceSource: fallbackSource(),
        unmappedCount,
        nextAllowedAt: nextAllowedAt(current),
      })
    } else if (needed.length > 0) {
      emit({
        ...servedPatch(),
        error: pinnedUnsupported > 0 && servedProvider === null ? 'unmapped' : 'invalid',
        priceSource: fallbackSource(),
        unmappedCount,
        nextAllowedAt: nextAllowedAt(now()),
      })
    }
    return [...cached.values()]
  }

  return {
    request(refs, reason) {
      return run(dedupe(refs), reason, false)
    },

    async refreshNow(refs) {
      const unique = dedupe(refs)
      if (unique.length === 0) {
        resetStatus()
        return []
      }
      const current = now()
      if (lastManualAt !== null && current - lastManualAt < SIXTY_SECONDS) {
        const cached = await readCached(unique)
        const expiresAt = lastManualAt + SIXTY_SECONDS
        emit({
          error: 'manual-cooldown',
          nextAllowedAt: expiresAt,
        })
        scheduleManualCooldownExpiry(expiresAt)
        return [...cached.values()]
      }
      clearManualCooldownTimer()
      return run(unique, 'manual', true, true)
    },

    getStatus() {
      return { ...status }
    },

    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },

    dispose() {
      disposed = true
      clearManualCooldownTimer()
      listeners.clear()
    },
  }
}

function providerRefs(refs: readonly MarketRef[], provider: PriceProviderId): MarketRef[] {
  if (provider === 'binance') return refs.filter((ref) => ref.binanceSymbol !== null)
  return refs.filter((ref) => ref.coingeckoId !== null)
}

function requestWeight(provider: PriceProviderId, count: number): number {
  if (provider !== 'binance') return 1
  if (count <= 20) return 2
  if (count <= 100) return 4
  if (count <= 500) return 10
  return 20
}

function nextMonthAt(now: number): number {
  const date = new Date(now)
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1)
}

function dedupe(refs: readonly MarketRef[]): MarketRef[] {
  const byKey = new Map<string, MarketRef>()
  for (const ref of refs) {
    if (!byKey.has(ref.key)) byKey.set(ref.key, ref)
  }
  return [...byKey.values()]
}

function toCacheEntry(price: ProviderPrice): PriceCacheEntry {
  return {
    key: price.key,
    symbol: price.symbol,
    provider: price.provider,
    price: price.price,
    fetchedAt: price.fetchedAt,
    sourceTimestamp: price.sourceTimestamp,
  }
}

function toProviderError(error: unknown, provider: PriceProviderId): ProviderError {
  if (error instanceof ProviderError) return error
  if (isAbortError(error)) return new ProviderError('timeout', provider, 'request aborted')
  return new ProviderError(
    'network',
    provider,
    error instanceof Error ? error.message : 'request failed',
  )
}

function backoffDelay(failureCount: number, random: () => number): number {
  const steps = [30_000, 60_000, 120_000, 300_000, 900_000]
  const base = steps[Math.min(failureCount - 1, steps.length - 1)] ?? 900_000
  const jitter = 0.8 + random() * 0.4
  return Math.round(base * jitter)
}
