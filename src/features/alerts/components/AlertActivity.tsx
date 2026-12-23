import { useState } from 'react'
import { CircleAlert, History } from 'lucide-react'
import { alertEventKindSchema, type AlertEvent } from '@/data/models/price'
import type { Trade } from '@/data/models/trade'
import { useI18n } from '@/i18n/I18nContext'
import { EmptyState } from '@/ui/components/EmptyState'
import { SegmentedControl, type SegmentedControlOption } from '@/ui/components/SegmentedControl'
import { SelectField, type SelectOption } from '@/ui/components/SelectField'
import {
  filterActivityEvents,
  isReviewEvent,
  type ActivityKind,
  type ActivityScope,
} from '../logic/alertActivity'
import { AlertHistoryRow } from './AlertHistoryRow'
import { AlertReviewItem } from './AlertReviewItem'

export interface AlertActivityProps {
  events: readonly AlertEvent[]
  trades: readonly Trade[]
  refreshDisabled: boolean
  refreshingEventId?: string | null
  closingEventId?: string | null
  onCloseAt: (event: AlertEvent, level: 'target' | 'stop') => void
  onEdit: (event: AlertEvent) => void
  onDismiss: (event: AlertEvent) => void
  onRefresh: (event: AlertEvent) => void
  onDelete: (event: AlertEvent) => void
}

export function AlertActivity({
  events,
  trades,
  refreshDisabled,
  refreshingEventId = null,
  closingEventId = null,
  onCloseAt,
  onEdit,
  onDismiss,
  onRefresh,
  onDelete,
}: AlertActivityProps) {
  const { t } = useI18n()
  const [scope, setScope] = useState<ActivityScope>(() =>
    events.some(isReviewEvent) ? 'review' : 'all',
  )
  const [kind, setKind] = useState<ActivityKind>('all')
  const filtered = filterActivityEvents(events, scope, kind)
  const scopeOptions: SegmentedControlOption<ActivityScope>[] = [
    { value: 'all', label: t('alerts.history.all') },
    { value: 'review', label: t('alerts.sections.review') },
    { value: 'unread', label: t('alerts.history.unread') },
  ]
  const kindOptions: SelectOption<ActivityKind>[] = [
    { value: 'all', label: t('alerts.history.allTypes') },
    ...alertEventKindSchema.options.map((option) => ({
      value: option,
      label: t(`alerts.kinds.${option}`),
    })),
  ]

  return (
    <>
      <div className="grid shrink-0 grid-cols-1 gap-2 sm:grid-cols-[max-content_12rem]">
        <div className="flex flex-col gap-2">
          <span className="type-label text-on-surface-variant">
            {t('alerts.activity.statusLabel')}
          </span>
          <SegmentedControl
            value={scope}
            options={scopeOptions}
            onChange={setScope}
            size="sm"
            fullWidth
            ariaLabel={t('alerts.activity.statusLabel')}
          />
        </div>
        <SelectField
          label={t('alerts.history.typeLabel')}
          value={kind}
          options={kindOptions}
          onChange={setKind}
          className="min-w-0"
        />
      </div>

      {events.length === 0 ? (
        <EmptyState
          icon={<History />}
          title={t('alerts.history.emptyTitle')}
          description={t('alerts.history.emptyDescription')}
        />
      ) : filtered.length === 0 ? (
        scope === 'review' && kind === 'all' ? (
          <EmptyState
            icon={<CircleAlert />}
            title={t('alerts.review.emptyTitle')}
            description={t('alerts.review.emptyDescription')}
          />
        ) : (
          <EmptyState
            title={t('alerts.history.noMatchTitle')}
            description={t('alerts.history.noMatchDescription')}
          />
        )
      ) : (
        <ul
          className={
            scope === 'review'
              ? 'grid min-h-0 grid-cols-1 gap-2 lg:grid-cols-2'
              : 'flex min-h-0 flex-col gap-2'
          }
        >
          {filtered.map((event) => (
            <li key={event.id} className="min-w-0 [&>article]:h-full">
              {isReviewEvent(event) ? (
                <AlertReviewItem
                  event={event}
                  trades={trades}
                  refreshDisabled={refreshDisabled}
                  refreshing={refreshingEventId === event.id}
                  closing={closingEventId === event.id}
                  closeBlocked={closingEventId !== null}
                  onCloseAt={onCloseAt}
                  onEdit={onEdit}
                  onDismiss={onDismiss}
                  onRefresh={onRefresh}
                  onDelete={onDelete}
                />
              ) : (
                <AlertHistoryRow event={event} onDelete={onDelete} />
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
