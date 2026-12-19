export const PERIODIC_UPDATE_CHECK_MS = 60 * 60 * 1000
export const VISIBILITY_UPDATE_CHECK_INTERVAL_MS = 15 * 60 * 1000

interface UpdatableRegistration {
  update: () => Promise<unknown>
}

export function startPwaUpdateChecks(registration: UpdatableRegistration): () => void {
  let lastCheck = Date.now()
  let inFlight = false

  const check = () => {
    if (inFlight) return
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return
    inFlight = true
    lastCheck = Date.now()
    void Promise.resolve()
      .then(() => registration.update())
      .catch(() => undefined)
      .finally(() => {
        inFlight = false
      })
  }

  const timer = globalThis.setInterval(check, PERIODIC_UPDATE_CHECK_MS)
  const onVisibility = () => {
    if (document.visibilityState !== 'visible') return
    if (Date.now() - lastCheck < VISIBILITY_UPDATE_CHECK_INTERVAL_MS) return
    check()
  }
  document.addEventListener('visibilitychange', onVisibility)

  return () => {
    globalThis.clearInterval(timer)
    document.removeEventListener('visibilitychange', onVisibility)
  }
}
