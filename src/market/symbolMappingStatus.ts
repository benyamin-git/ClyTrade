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

export interface SymbolMappingRetryRequest {
  tick: number
  force: boolean
}

let state: SymbolMappingStatus = { failures: [] }
let retryRequest: SymbolMappingRetryRequest = { tick: 0, force: false }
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
  return useSyncExternalStore(subscribe, () => retryRequest.tick)
}

export function useSymbolMappingRetryRequest(): SymbolMappingRetryRequest {
  return useSyncExternalStore(subscribe, () => retryRequest)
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

export function retrySymbolMapping(force = false): void {
  retryRequest = { tick: retryRequest.tick + 1, force }
  emit()
}

export function resetSymbolMappingStatus(): void {
  if (state.failures.length === 0 && retryRequest.tick === 0 && !retryRequest.force) return
  state = { failures: [] }
  retryRequest = { tick: 0, force: false }
  emit()
}
