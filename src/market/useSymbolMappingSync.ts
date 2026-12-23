import { useEffect, useMemo, useRef } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { getDataGeneration, isDataGenerationCurrent } from '@/data/coordinator'
import { listAssets, updateAsset } from '@/data/repositories/assets.repo'
import { getMarketApiKey, getPreferences } from '@/data/repositories/settings.repo'
import { listTrades, updateTrade } from '@/data/repositories/trades.repo'
import { createMarketProviders } from './providers'
import {
  clearSymbolMappingFailure,
  reportSymbolMappingFailure,
  resetSymbolMappingStatus,
  retrySymbolMapping,
  useSymbolMappingRetryRequest,
  useSymbolMappingStatus,
} from './symbolMappingStatus'
import { pickAutoCandidate, resolveSymbol, type SymbolCandidate } from './symbols'

export { retrySymbolMapping, useSymbolMappingStatus, resetSymbolMappingStatus }

interface PendingMapping {
  key: string
  kind: 'asset' | 'trade'
  id: string
  symbol: string
}

function unpack(raw: unknown): { candidates: SymbolCandidate[]; error: string | null } {
  if (Array.isArray(raw)) {
    const record = raw as unknown as { candidates?: unknown; error?: unknown }
    const candidateList = Array.isArray(record.candidates)
      ? (record.candidates as SymbolCandidate[])
      : (raw as SymbolCandidate[])
    const error = typeof record.error === 'string' ? record.error : null
    return { candidates: candidateList, error }
  }
  const value = raw as { candidates?: SymbolCandidate[]; error?: string | null }
  return { candidates: value.candidates ?? [], error: value.error ?? null }
}

export function useSymbolMappingSync(): void {
  const apiKey = useLiveQuery(() => getMarketApiKey(), [])
  const preferences = useLiveQuery(() => getPreferences(), [])
  const providerChoice = preferences?.priceProvider
  const assets = useLiveQuery(() => listAssets(), [])
  const trades = useLiveQuery(() => listTrades(), [])
  const resolvedApiKey = apiKey ?? null
  const providers = useMemo(() => createMarketProviders(resolvedApiKey), [resolvedApiKey])
  const { failures } = useSymbolMappingStatus()
  const retryRequest = useSymbolMappingRetryRequest()
  const attempted = useRef(new Set<string>())
  const running = useRef(false)
  const rerunRef = useRef(false)
  const failuresRef = useRef(failures)
  const handledRetryTick = useRef(retryRequest.tick)
  const forceRetryRef = useRef(false)
  const forceClearAttemptedRef = useRef(false)

  useEffect(() => {
    failuresRef.current = failures
  }, [failures])

  useEffect(() => {
    const trigger = () => retrySymbolMapping()
    window.addEventListener('online', trigger)
    window.addEventListener('focus', trigger)
    document.addEventListener('visibilitychange', trigger)
    return () => {
      window.removeEventListener('online', trigger)
      window.removeEventListener('focus', trigger)
      document.removeEventListener('visibilitychange', trigger)
    }
  }, [])

  useEffect(() => {
    if (
      providerChoice === undefined ||
      apiKey === undefined ||
      assets === undefined ||
      trades === undefined
    ) {
      return
    }
    if (retryRequest.tick !== handledRetryTick.current) {
      handledRetryTick.current = retryRequest.tick
      if (retryRequest.force) {
        forceRetryRef.current = true
        forceClearAttemptedRef.current = true
      }
    }
    if (running.current) {
      if (retryRequest.force) forceRetryRef.current = true
      rerunRef.current = true
      return
    }
    if (forceClearAttemptedRef.current) {
      forceClearAttemptedRef.current = false
      attempted.current.clear()
    }

    const pending: PendingMapping[] = []
    const pendingSymbols = new Set<string>()
    for (const asset of assets ?? []) {
      if (asset.market !== 'crypto' || !asset.autoPrice) continue
      if (asset.mappingOptOut === true) continue
      if (asset.binanceSymbol !== null || asset.coingeckoId !== null) continue
      const symbolKey = asset.symbol.trim().toUpperCase()
      pendingSymbols.add(symbolKey)
      const key = `${providerChoice}|asset:${asset.id}:${symbolKey}`
      if (!attempted.current.has(key)) {
        pending.push({ key, kind: 'asset', id: asset.id, symbol: asset.symbol })
      }
    }
    for (const trade of trades ?? []) {
      if (trade.isSample === true) continue
      if (trade.market !== 'crypto' || trade.status !== 'open') continue
      if (trade.mappingOptOut === true) continue
      if (trade.binanceSymbol !== null || trade.coingeckoId !== null) continue
      const symbolKey = trade.symbol.trim().toUpperCase()
      pendingSymbols.add(symbolKey)
      const key = `${providerChoice}|trade:${trade.id}:${symbolKey}`
      if (!attempted.current.has(key)) {
        pending.push({ key, kind: 'trade', id: trade.id, symbol: trade.symbol })
      }
    }
    for (const failure of failuresRef.current) {
      if (!pendingSymbols.has(failure.symbol)) clearSymbolMappingFailure(failure.symbol)
    }
    if (pending.length === 0) {
      forceRetryRef.current = false
      return
    }

    const forceRetry = forceRetryRef.current
    forceRetryRef.current = false
    running.current = true
    rerunRef.current = false
    const timers: number[] = []
    let cancelled = false
    void (async () => {
      const generation = await getDataGeneration()
      try {
        for (const item of pending) {
          if (cancelled) break
          const symbolKey = item.symbol.trim().toUpperCase()
          const existingFailure = failuresRef.current.find(
            (failure) => failure.symbol === symbolKey,
          )
          if (existingFailure && !forceRetry && Date.now() < existingFailure.nextRetryAt) {
            const delay = existingFailure.nextRetryAt - Date.now()
            timers.push(window.setTimeout(() => retrySymbolMapping(), delay))
            continue
          }
          let raw: unknown
          let failedError: string | null = null
          try {
            raw = await resolveSymbol(item.symbol, providers)
          } catch {
            failedError = 'network'
          }
          if (cancelled) break
          const { candidates, error } =
            raw === undefined ? { candidates: [], error: failedError } : unpack(raw)
          const preferred = pickAutoCandidate(candidates, item.symbol, providerChoice)
          const usable =
            preferred !== null &&
            (preferred.binanceSymbol !== null || preferred.coingeckoId !== null)
          if (!usable) {
            if (error !== null) {
              const attempts = existingFailure?.attempts ?? 0
              const delay = Math.min(300_000, 30_000 * 2 ** Math.min(attempts, 4))
              reportSymbolMappingFailure(symbolKey, error, Date.now() + delay)
              timers.push(window.setTimeout(() => retrySymbolMapping(), delay))
              continue
            }
            attempted.current.add(item.key)
            clearSymbolMappingFailure(symbolKey)
            continue
          }
          if (!(await isDataGenerationCurrent(generation))) break
          if (cancelled) break
          const patch =
            preferred.provider === 'binance'
              ? { binanceSymbol: preferred.binanceSymbol, coingeckoId: null }
              : { binanceSymbol: null, coingeckoId: preferred.coingeckoId }
          try {
            if (item.kind === 'asset') {
              await updateAsset(item.id, patch, {
                generation,
                expectedMarket: 'crypto',
                expectedAutoPrice: true,
                expectedSymbol: item.symbol,
                expectedBinanceSymbol: null,
                expectedCoingeckoId: null,
              })
            } else {
              await updateTrade(item.id, patch, {
                generation,
                expectedMarket: 'crypto',
                expectedStatus: 'open',
                expectedSymbol: item.symbol,
                expectedBinanceSymbol: null,
                expectedCoingeckoId: null,
              })
            }
          } catch {
            continue
          }
          attempted.current.add(item.key)
          clearSymbolMappingFailure(symbolKey)
        }
      } finally {
        running.current = false
        if (rerunRef.current) {
          rerunRef.current = false
          retrySymbolMapping()
        }
      }
    })().catch(() => undefined)

    return () => {
      cancelled = true
      for (const timer of timers) window.clearTimeout(timer)
    }
  }, [apiKey, assets, trades, providers, retryRequest, providerChoice])
}
