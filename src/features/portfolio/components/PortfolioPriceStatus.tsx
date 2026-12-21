import { RefreshCw } from 'lucide-react'
import type { TranslationKey } from '@/i18n/types'
import { useI18n } from '@/i18n/I18nContext'
import { cn } from '@/lib/cn'
import type { SchedulerStatus } from '@/market/scheduler'
import { Button } from '@/ui/components/Button'

export interface PortfolioPriceStatusProps {
  status: SchedulerStatus
  refreshing: boolean
  now: number
  onRefresh: () => void
  hasTrackedRefs?: boolean
}

function errorKey(error: string): TranslationKey {
  switch (error) {
    case 'rate-limit':
      return 'portfolio.priceStatus.errors.rateLimit'
    case 'blocked':
      return 'portfolio.priceStatus.errors.blocked'
    case 'network':
      return 'portfolio.priceStatus.errors.network'
    case 'timeout':
      return 'portfolio.priceStatus.errors.timeout'
    case 'invalid':
      return 'portfolio.priceStatus.errors.invalid'
    case 'budget':
      return 'portfolio.priceStatus.errors.budget'
    case 'unmapped':
      return 'portfolio.priceStatus.errors.unmapped'
    default:
      return 'portfolio.priceStatus.errors.unknown'
  }
}

export function PortfolioPriceStatus({
  status,
  refreshing,
  now,
  onRefresh,
  hasTrackedRefs = true,
}: PortfolioPriceStatusProps) {
  const { t } = useI18n()
  const provider =
    status.activeProvider === 'binance'
      ? t('preferences.providerBinance')
      : status.activeProvider === 'coingecko'
        ? t('preferences.providerCoingecko')
        : t('preferences.providerAuto')
  const source = status.priceSource ?? null
  const unmappedCount = status.unmappedCount ?? 0
  const cooldown = status.nextAllowedAt !== null && status.nextAllowedAt > now
  const error =
    status.error === 'manual-cooldown' || status.error === 'unmapped' ? null : status.error
  const sourceLabel = !hasTrackedRefs
    ? t('portfolio.priceStatus.noLive')
    : source === 'live'
      ? t('portfolio.priceStatus.live', { provider })
      : source === 'cache'
        ? t('portfolio.priceStatus.cache', { provider })
        : t('portfolio.priceStatus.none')

  return (
    <section
      data-testid="portfolio-price-status"
      className="glass-sub flex items-center gap-3 px-3 py-2 text-xs text-on-surface-variant"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="text-pretty font-medium text-on-surface">{sourceLabel}</p>
        {hasTrackedRefs && (error !== null || unmappedCount > 0) ? (
          <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            {error !== null ? (
              <span role="alert" className={cn('text-error')}>
                {t(errorKey(error))}
              </span>
            ) : null}
            {unmappedCount > 0 ? (
              <span>{t('portfolio.priceStatus.unmapped', { count: unmappedCount })}</span>
            ) : null}
          </p>
        ) : null}
      </div>
      {hasTrackedRefs ? (
        <Button
          size="sm"
          variant="tonal"
          className="shrink-0"
          icon={<RefreshCw className={refreshing ? 'animate-spin' : undefined} />}
          disabled={refreshing || cooldown}
          onClick={onRefresh}
        >
          {refreshing ? t('portfolio.priceStatus.refreshing') : t('portfolio.priceStatus.refresh')}
        </Button>
      ) : null}
    </section>
  )
}
