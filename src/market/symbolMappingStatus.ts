import { useSyncExternalStore } from 'react'

export interface SymbolMappingFailure {
  symbol: string
  error: string
  nextRetryAt: number
  attempts: number
}

export interface SymbolMappingStatus {
  failures: readonly SymbolMappingFailure[]
}

let state: SymbolMappingStatus = { failures: [] }
let retryTick = 0
const listeners = new Set<() => void>()

function emit(): void {
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useSymbolMappingStatus(): SymbolMappingStatus {
  return useSyncExternalStore(subscribe, () => state)
}

export function useSymbolMappingRetryTick(): number {
  return useSyncExternalStore(subscribe, () => retryTick)
}

export function reportSymbolMappingFailure(
  symbol: string,
  error: string,
  nextRetryAt: number,
): void {
  const existing = state.failures.find((failure) => failure.symbol === symbol)
  const attempts = (existing?.attempts ?? 0) + 1
  const next = state.failures.filter((failure) => failure.symbol !== symbol)
  state = {
    failures: [...next, { symbol, error, nextRetryAt, attempts }],
  }
  emit()
}

export function clearSymbolMappingFailure(symbol: string): void {
  if (!state.failures.some((failure) => failure.symbol === symbol)) return
  state = { failures: state.failures.filter((failure) => failure.symbol !== symbol) }
  emit()
}

export function retrySymbolMapping(): void {
  retryTick += 1
  emit()
}

export function resetSymbolMappingStatus(): void {
  state = { failures: [] }
  retryTick = 0
  emit()
}
