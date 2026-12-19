import { useSyncExternalStore } from 'react'

let active = false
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

export function showResetWarning(): void {
  active = true
  emit()
}

export function clearResetWarning(): void {
  active = false
  emit()
}

export function useResetWarning(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => active,
    () => false,
  )
}
