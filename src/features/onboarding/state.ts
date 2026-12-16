export const ONBOARDING_DONE_KEY = 'clytrade.onboarding.v1'

const listeners = new Set<() => void>()
let fallbackComplete = false

function notify(): void {
  for (const listener of listeners) listener()
}

export function subscribeOnboardingState(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function isOnboardingComplete(): boolean {
  try {
    const value = localStorage.getItem(ONBOARDING_DONE_KEY)
    return value === '1' || value === 'true'
  } catch {
    return fallbackComplete
  }
}

export function completeOnboarding(): void {
  fallbackComplete = true
  try {
    localStorage.setItem(ONBOARDING_DONE_KEY, '1')
  } catch {
    // memory fallback keeps the session usable
  }
  notify()
}

export function resetOnboarding(): void {
  fallbackComplete = false
  try {
    localStorage.removeItem(ONBOARDING_DONE_KEY)
  } catch {
    // memory fallback cleared above
  }
  notify()
}
