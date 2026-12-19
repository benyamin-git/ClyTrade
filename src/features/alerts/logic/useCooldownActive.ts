import { useCallback, useSyncExternalStore } from 'react'

const MAX_TIMEOUT_MS = 2 ** 31 - 1

export function useCooldownActive(nextAllowedAt: number | null): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (nextAllowedAt === null) return () => undefined
      const remaining = nextAllowedAt - Date.now()
      if (remaining <= 0) return () => undefined
      let timer: number | undefined
      let cancelled = false
      const schedule = () => {
        if (cancelled) return
        const left = nextAllowedAt - Date.now()
        if (left <= 0) {
          onChange()
          return
        }
        timer = window.setTimeout(schedule, Math.min(left, MAX_TIMEOUT_MS))
      }
      schedule()
      return () => {
        cancelled = true
        if (timer !== undefined) window.clearTimeout(timer)
      }
    },
    [nextAllowedAt],
  )

  return useSyncExternalStore(
    subscribe,
    () => nextAllowedAt !== null && nextAllowedAt > Date.now(),
    () => false,
  )
}
