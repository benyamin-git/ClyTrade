import { CircleAlert, Trash2 } from 'lucide-react'
import type { AlertEvent } from '@/data/models/price'
import type { Trade } from '@/data/models/trade'
import { useI18n } from '@/i18n/I18nContext'
import type { Translator } from '@/i18n/translate'
import { formatDate, formatTime, toDateTimeAttr } from '@/lib/dates'
import { formatPrice } from '@/lib/format'
import { Button } from '@/ui/components/Button'
import { Chip } from '@/ui/components/Chip'
import { IconButton } from '@/ui/components/IconButton'

export interface AlertReviewItemProps {
  event: AlertEvent
  trades: readonly Trade[]
  refreshDisabled: boolean
  refreshing?: boolean
  closing?: boolean
  closeBlocked?: boolean
  onCloseAt: (event: AlertEvent, level: 'target' | 'stop') => void
  onEdit: (event: AlertEvent) => void
  onDismiss: (event: AlertEvent) => void
  onRefresh: (event: AlertEvent) => void
  onDelete: (event: AlertEvent) => void
}

function gapActionable(event: AlertEvent, trades: readonly Trade[]): boolean {
  if (event.tradeId === null) return false
  const trade = trades.find((entry) => entry.id === event.tradeId)
  if (!trade || trade.status !== 'open') return false
  if (trade.direction !== event.direction) return false
  return trade.targetPrice === event.targetPrice && trade.stopPrice === event.stopPrice
}

function description(event: AlertEvent, t: Translator): string {
  if (event.kind === 'stale') {
    if (event.ruleId !== null) {
      return t('alerts.review.staleRuleDescription', { symbol: event.symbol })
    }
    if (event.tradeId !== null) {
      return t('alerts.review.staleTradeDescription', { symbol: event.symbol })
    }
    return t('alerts.review.staleDescription', { symbol: event.symbol })
  }
  if (event.kind === 'conflict') {
    return event.ruleId !== null && event.tradeId === null
      ? t('alerts.review.conflictRuleDescription')
      : t('alerts.review.conflictDescription')
  }
  return t('alerts.review.gapDescription')
}

export function AlertReviewItem({
  event,
  trades,
  refreshDisabled,
  refreshing = false,
  closing = false,
  closeBlocked = false,
  onCloseAt,
  onEdit,
  onDismiss,
  onRefresh,
  onDelete,
}: AlertReviewItemProps) {
  const { t } = useI18n()

  return (
    <article className="glass-sub flex flex-col gap-2 border-warning/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-app-xs border border-warning/40 bg-warning/10 text-warning">
            <CircleAlert aria-hidden="true" className="size-4" />
          </span>
          <span>{event.symbol}</span>
          <Chip tone="warning">{t(`alerts.kinds.${event.kind}`)}</Chip>
        </p>
        <time dateTime={toDateTimeAttr(event.at)} className="text-2xs text-on-surface-variant">
          {t('alerts.at', { date: formatDate(event.at), time: formatTime(event.at) })}
        </time>
      </div>

      <p className="text-xs text-on-surface-variant">{description(event, t)}</p>

      {event.note?.trim() ? <p className="text-xs text-on-surface">{event.note.trim()}</p> : null}

      {event.kind === 'gap' && !gapActionable(event, trades) ? (
        <p role="status" className="text-xs text-error">
          {t('alerts.review.tradeChanged')}
        </p>
      ) : null}

      <p className="flex flex-wrap items-center gap-x-2 text-xs text-on-surface-variant">
        <span>{t('alerts.price', { price: formatPrice(event.price) })}</span>
        {event.kind === 'gap' ? (
          <>
            <span aria-hidden="true">·</span>
            <span>
              {t('alerts.review.levels', {
                target: event.targetPrice === null ? '—' : formatPrice(event.targetPrice),
                stop: event.stopPrice === null ? '—' : formatPrice(event.stopPrice),
              })}
            </span>
          </>
        ) : null}
      </p>

      <div className="flex flex-wrap items-center gap-2">
        {event.kind === 'gap' && event.targetPrice !== null ? (
          <Button
            size="sm"
            variant="tonal"
            onClick={() => onCloseAt(event, 'target')}
            disabled={!gapActionable(event, trades) || closing || closeBlocked}
            aria-busy={closing || undefined}
          >
            {t('alerts.review.closeAtTarget', { level: formatPrice(event.targetPrice) })}
          </Button>
        ) : null}
        {event.kind === 'gap' && event.stopPrice !== null ? (
          <Button
            size="sm"
            variant="tonal"
            onClick={() => onCloseAt(event, 'stop')}
            disabled={!gapActionable(event, trades) || closing || closeBlocked}
            aria-busy={closing || undefined}
          >
            {t('alerts.review.closeAtStop', { level: formatPrice(event.stopPrice) })}
          </Button>
        ) : null}
        {event.kind === 'stale' ? (
          <Button
            size="sm"
            variant="outlined"
            onClick={() => onRefresh(event)}
            disabled={refreshDisabled}
            aria-busy={refreshing || undefined}
          >
            {refreshing ? t('alerts.review.refreshing') : t('alerts.review.refresh')}
          </Button>
        ) : null}
        {event.tradeId !== null || event.ruleId !== null ? (
          <Button size="sm" variant="text" onClick={() => onEdit(event)}>
            {event.tradeId !== null ? t('alerts.review.editTrade') : t('alerts.review.editRule')}
          </Button>
        ) : null}
        <Button size="sm" variant="text" onClick={() => onDismiss(event)} disabled={closing}>
          {t('alerts.review.dismiss')}
        </Button>
        <IconButton
          label={t('alerts.history.deleteAria', {
            symbol: event.symbol,
            kind: t(`alerts.kinds.${event.kind}`),
          })}
          size="sm"
          onClick={() => onDelete(event)}
          className="ms-auto"
        >
          <Trash2 />
        </IconButton>
      </div>
    </article>
  )
}
