import { useEffect, useState } from 'react'

export function useCooldownActive(nextAllowedAt: number | null): boolean {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (nextAllowedAt === null || nextAllowedAt <= Date.now()) return
    const timer = window.setInterval(() => {
      const current = Date.now()
      setNow(current)
      if (current >= nextAllowedAt) window.clearInterval(timer)
    }, 1_000)
    return () => window.clearInterval(timer)
  }, [nextAllowedAt])

  return nextAllowedAt !== null && nextAllowedAt > now
}
