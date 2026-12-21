import { Trash2 } from 'lucide-react'
import type { AlertEvent } from '@/data/models/price'
import { useI18n } from '@/i18n/I18nContext'
import { formatDate, formatTime, toDateTimeAttr } from '@/lib/dates'
import { formatPrice } from '@/lib/format'
import { Chip } from '@/ui/components/Chip'
import { IconButton } from '@/ui/components/IconButton'

export interface AlertHistoryRowProps {
  event: AlertEvent
  onDelete: (event: AlertEvent) => void
}

export function AlertHistoryRow({ event, onDelete }: AlertHistoryRowProps) {
  const { t } = useI18n()
  const unread = event.status === 'unread'

  return (
    <article className="glass-sub flex items-start justify-between gap-3 p-4">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2">
          <span className="truncate text-sm font-semibold text-on-surface">{event.symbol}</span>
          <Chip>{t(`alerts.kinds.${event.kind}`)}</Chip>
          {unread ? <Chip tone="primary">{t('alerts.history.unreadBadge')}</Chip> : null}
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-on-surface-variant">
          <span className="tabular" dir="ltr">
            {t('alerts.price', { price: formatPrice(event.price) })}
          </span>
          {event.level === null ? null : (
            <span className="tabular" dir="ltr">
              {t('alerts.level', { level: formatPrice(event.level) })}
            </span>
          )}
        </p>
        {event.note?.trim() ? (
          <p className="mt-1 text-xs text-on-surface-variant">{event.note.trim()}</p>
        ) : null}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <time
          dateTime={toDateTimeAttr(event.at)}
          className="text-end text-2xs text-on-surface-variant"
        >
          {t('alerts.at', { date: formatDate(event.at), time: formatTime(event.at) })}
        </time>
        <IconButton
          label={t('alerts.history.deleteAria', {
            symbol: event.symbol,
            kind: t(`alerts.kinds.${event.kind}`),
          })}
          size="sm"
          onClick={() => onDelete(event)}
        >
          <Trash2 />
        </IconButton>
      </div>
    </article>
  )
}
