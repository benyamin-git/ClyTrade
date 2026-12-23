import { useSyncExternalStore } from 'react'

export interface CalculatorInputs {
  risk: number | null
  entryPrice: number | null
  targetPrice: number | null
  stopPrice: number | null
  feePercent: number | null
  leverage: number | null
  maintenanceMarginPercent: number | null
  winRatePercent: number | null
}

const EMPTY: CalculatorInputs = {
  risk: null,
  entryPrice: null,
  targetPrice: null,
  stopPrice: null,
  feePercent: null,
  leverage: null,
  maintenanceMarginPercent: null,
  winRatePercent: null,
}

let state = EMPTY
const touched = new Set<keyof CalculatorInputs>()
const listeners = new Set<() => void>()

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function notify(): void {
  for (const listener of listeners) listener()
}

export function setCalculatorInput<K extends keyof CalculatorInputs>(
  key: K,
  value: CalculatorInputs[K],
): void {
  touched.add(key)
  state = { ...state, [key]: value }
  notify()
}

export function resetCalculatorInputs(
  defaults?: Pick<CalculatorInputs, 'feePercent' | 'maintenanceMarginPercent'>,
): void {
  touched.clear()
  state = defaults ? { ...EMPTY, ...defaults } : EMPTY
  notify()
}

export function applyCalculatorDefaults(
  defaults: Pick<CalculatorInputs, 'feePercent' | 'maintenanceMarginPercent'>,
): void {
  const next = { ...state }
  let changed = false
  if (!touched.has('feePercent') && next.feePercent !== defaults.feePercent) {
    next.feePercent = defaults.feePercent
    changed = true
  }
  if (
    !touched.has('maintenanceMarginPercent') &&
    next.maintenanceMarginPercent !== defaults.maintenanceMarginPercent
  ) {
    next.maintenanceMarginPercent = defaults.maintenanceMarginPercent
    changed = true
  }
  if (!changed) return
  state = next
  notify()
}

export function useCalculatorInputs(): CalculatorInputs {
  return useSyncExternalStore(subscribe, () => state)
}
