import { useCallback, useEffect, useState } from 'react'
import { resolveSymbol, type SymbolCandidate } from './symbols'
import type { MarketProvider } from './types'

export interface UseSymbolCandidatesResult {
  candidates: SymbolCandidate[]
  loading: boolean
  error: string | null
  offline: boolean
  retry: () => void
}

const DEBOUNCE_MS = 200

function readOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false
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

export function useSymbolCandidates(
  input: string,
  providers: readonly MarketProvider[],
): UseSymbolCandidatesResult {
  const [retryTick, setRetryTick] = useState(0)
  const [offline, setOffline] = useState(readOffline)
  const [state, setState] = useState<Omit<UseSymbolCandidatesResult, 'offline' | 'retry'>>(() => ({
    candidates: [],
    loading: input.trim() !== '',
    error: null,
  }))
  const [trackedInput, setTrackedInput] = useState(input)

  if (trackedInput !== input) {
    setTrackedInput(input)
    setState({
      candidates: [],
      loading: input.trim() !== '',
      error: null,
    })
  }

  useEffect(() => {
    const onOnline = () => setOffline(false)
    const onOffline = () => setOffline(true)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  useEffect(() => {
    if (!input.trim()) return

    let cancelled = false
    const timer = window.setTimeout(() => {
      void resolveSymbol(input, providers)
        .then((raw) => {
          if (cancelled) return
          const { candidates, error } = unpack(raw)
          setState({
            candidates,
            loading: false,
            error: error ?? (readOffline() && candidates.length === 0 ? 'offline' : null),
          })
        })
        .catch((cause: unknown) => {
          if (cancelled) return
          setState({
            candidates: [],
            loading: false,
            error: cause instanceof Error ? cause.message : String(cause),
          })
        })
    }, DEBOUNCE_MS)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [input, providers, retryTick])

  const retry = useCallback(() => setRetryTick((tick) => tick + 1), [])

  return { ...state, offline, retry }
}
