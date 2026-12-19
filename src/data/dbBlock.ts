export type DatabaseBlockState = 'blocked' | 'versionchange' | null

let state: DatabaseBlockState = null
const listeners = new Set<() => void>()

function emit(): void {
  for (const listener of listeners) listener()
}

export function getDatabaseBlockState(): DatabaseBlockState {
  return state
}

export function subscribeDatabaseBlockState(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function setDatabaseBlockState(next: DatabaseBlockState): void {
  if (state === next) return
  state = next
  emit()
}

export function clearDatabaseBlockState(): void {
  setDatabaseBlockState(null)
}
