const STORAGE_KEY = 'clytrade.backgroundGeneration.v1'

export function readHandledBackgroundGeneration(): number | undefined {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw === null) return undefined
    const value = Number(raw)
    return Number.isInteger(value) && value >= 1 ? value : undefined
  } catch {
    return undefined
  }
}

export function markBackgroundGenerationHandled(generation: number): void {
  try {
    localStorage.setItem(STORAGE_KEY, String(generation))
  } catch {
    return
  }
}
