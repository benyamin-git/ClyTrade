import { useI18n } from '@/i18n/I18nContext'
import { formatDateTime } from '@/lib/dates'
import { formatNumber } from '@/lib/format'
import type { SchedulerStatus } from '@/market/scheduler'
import { Stat } from '@/ui/components/Stat'
import { errorKey, providerLabel, statusError } from '../logic/status'
import { useCooldownActive } from '../logic/useCooldownActive'

export interface AlertStatusStripProps {
  status: SchedulerStatus
  hasActiveChecks?: boolean
}

export function AlertStatusStrip({ status, hasActiveChecks = true }: AlertStatusStripProps) {
  const { t } = useI18n()
  const coolingDown = useCooldownActive(status.nextAllowedAt)
  const error = statusError(status)
  const activeProvider =
    status.activeProvider === null ? '—' : providerLabel(status.activeProvider, t)
  const source =
    status.priceSource === 'live'
      ? t('alerts.status.sourceLive')
      : status.priceSource === 'cache'
        ? t('alerts.status.sourceCache')
        : t('alerts.status.sourceNone')

  return (
    <div className="grid w-full grid-cols-2 gap-x-4 gap-y-3 sm:flex sm:flex-wrap sm:items-end sm:gap-x-6">
      <Stat
        size="sm"
        label={t('alerts.status.provider')}
        value={providerLabel(status.provider, t)}
      />
      <Stat size="sm" label={t('alerts.status.active')} value={activeProvider} />
      <Stat size="sm" label={t('alerts.status.source')} value={source} />
      <Stat
        size="sm"
        label={t('alerts.status.lastSuccess')}
        value={
          !hasActiveChecks
            ? t('alerts.status.noChecks')
            : status.lastSuccessAt === null
              ? t('alerts.status.never')
              : formatDateTime(status.lastSuccessAt)
        }
      />
      <Stat
        size="sm"
        label={t('alerts.status.nextRefresh')}
        value={
          !hasActiveChecks
            ? '—'
            : coolingDown && status.nextAllowedAt !== null
              ? formatDateTime(status.nextAllowedAt)
              : t('alerts.status.now')
        }
      />
      {status.unmappedCount > 0 ? (
        <Stat
          size="sm"
          label={t('alerts.status.unmapped')}
          value={formatNumber(status.unmappedCount)}
        />
      ) : null}
      {status.monthlyUsage ? (
        <Stat
          size="sm"
          label={t('alerts.status.monthlyUsage')}
          value={t('alerts.status.monthlyUsageValue', {
            used: formatNumber(status.monthlyUsage.used),
            limit: formatNumber(status.monthlyUsage.limit),
          })}
        />
      ) : null}
      {error ? (
        <p role="status" className="w-full text-xs text-error">
          {t(errorKey(error))}
        </p>
      ) : null}
    </div>
  )
}
