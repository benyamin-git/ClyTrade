const WINDOW_MS = 60_000

export interface BudgetConfig {
  maxRequestsPerMinute: number
  maxWeightPerMinute: number
  minSpacingMs: number
}

export interface TokenBucket {
  canSpend(weight: number, now: number, requests?: number): boolean
  spend(weight: number, now: number, requests?: number): void
  nextAvailableAt(weight: number, now: number, requests?: number): number
}

interface SpendEvent {
  at: number
  weight: number
  requests: number
}

export function createTokenBucket(config: BudgetConfig): TokenBucket {
  const events: SpendEvent[] = []
  let lastSpendAt: number | null = null

  function prune(now: number): void {
    while (events[0] && now - events[0].at >= WINDOW_MS) {
      events.shift()
    }
  }

  function totalWeight(): number {
    return events.reduce((total, event) => total + event.weight, 0)
  }

  function totalRequests(): number {
    return events.reduce((total, event) => total + event.requests, 0)
  }

  function canSpend(weight: number, now: number, requests = 1): boolean {
    prune(now)
    if (totalRequests() + requests > config.maxRequestsPerMinute) return false
    if (totalWeight() + weight > config.maxWeightPerMinute) return false
    if (lastSpendAt !== null && now - lastSpendAt < config.minSpacingMs) return false
    return true
  }

  return {
    canSpend,

    spend(weight: number, now: number, requests = 1): void {
      prune(now)
      events.push({ at: now, weight, requests })
      lastSpendAt = now
    },

    nextAvailableAt(weight: number, now: number, requests = 1): number {
      if (canSpend(weight, now, requests)) return now

      let next = now
      if (lastSpendAt !== null) {
        next = Math.max(next, lastSpendAt + config.minSpacingMs)
      }

      if (totalRequests() + requests > config.maxRequestsPerMinute) {
        let remaining = totalRequests()
        for (const event of events) {
          remaining -= event.requests
          if (remaining + requests <= config.maxRequestsPerMinute) {
            next = Math.max(next, event.at + WINDOW_MS)
            break
          }
        }
      }

      const currentWeight = totalWeight()
      if (currentWeight + weight > config.maxWeightPerMinute) {
        const required = currentWeight + weight - config.maxWeightPerMinute
        let removed = 0
        for (const event of events) {
          removed += event.weight
          if (removed >= required) {
            next = Math.max(next, event.at + WINDOW_MS)
            break
          }
        }
      }

      return next
    },
  }
}
