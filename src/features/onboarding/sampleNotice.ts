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

export function showSampleUndoNotice(): void {
  active = true
  emit()
}

export function dismissSampleUndoNotice(): void {
  active = false
  emit()
}

export function useSampleUndoNotice(): boolean {
  return useSyncExternalStore(subscribe, () => active)
}
