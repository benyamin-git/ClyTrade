import type { TranslationKey } from '@/i18n/types'
import type { Translator } from '@/i18n/translate'
import type { SchedulerStatus } from '@/market/scheduler'
import { STALE_MS } from '@/market/types'

export type AlertStatusHealth = 'live' | 'cache' | 'stale' | 'waiting' | 'empty' | 'error'

export function alertStatusHealth(
  status: SchedulerStatus,
  hasActiveChecks = true,
  now = Date.now(),
): AlertStatusHealth {
  if (statusError(status, now)) return 'error'
  if (!hasActiveChecks) return 'empty'
  const stale = status.lastSuccessAt !== null && now - status.lastSuccessAt > STALE_MS
  if (status.priceSource === 'cache') return stale ? 'stale' : 'cache'
  if (status.priceSource === 'live') return stale ? 'stale' : 'live'
  if (status.lastSuccessAt === null) return 'waiting'
  return stale ? 'stale' : 'live'
}

export function statusError(status: SchedulerStatus, now = Date.now()): string | null {
  if (
    status.error === 'manual-cooldown' &&
    (status.nextAllowedAt === null || status.nextAllowedAt <= now)
  ) {
    return null
  }
  return status.error
}

export function providerLabel(provider: SchedulerStatus['provider'], t: Translator): string {
  if (provider === 'binance') return t('preferences.providerBinance')
  if (provider === 'coingecko') return t('preferences.providerCoingecko')
  return t('preferences.providerAuto')
}

export function errorKey(error: string): TranslationKey {
  switch (error) {
    case 'rate-limit':
      return 'alerts.status.errors.rateLimit'
    case 'blocked':
      return 'alerts.status.errors.blocked'
    case 'network':
      return 'alerts.status.errors.network'
    case 'invalid':
      return 'alerts.status.errors.invalid'
    case 'budget':
      return 'alerts.status.errors.budget'
    case 'manual-cooldown':
      return 'alerts.status.errors.manualCooldown'
    case 'timeout':
      return 'alerts.status.errors.timeout'
    case 'unmapped':
      return 'alerts.status.errors.unmapped'
    default:
      return 'alerts.status.errors.unknown'
  }
}
