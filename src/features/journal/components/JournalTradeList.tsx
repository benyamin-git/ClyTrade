import type { ReactNode } from 'react'
import { ChevronRight, Pencil, Trash2 } from 'lucide-react'
import type { Trade } from '@/data/models/trade'
import { useI18n } from '@/i18n/I18nContext'
import { cn } from '@/lib/cn'
import { formatDate } from '@/lib/dates'
import { formatCurrency, formatNumber, formatPrice } from '@/lib/format'
import { IconButton } from '@/ui/components/IconButton'
import type { TradeRow } from '../logic/tradeRows'

export interface JournalTradeListProps {
  rows: readonly TradeRow[]
  currency: string
  onEdit: (trade: Trade) => void
  onDelete: (trade: Trade) => void
  empty?: ReactNode
  className?: string
}

function valueTone(value: number | null): string {
  if (value === null || value === 0) return 'text-on-surface'
  return value > 0 ? 'text-profit' : 'text-loss'
}

export function JournalTradeList({
  rows,
  currency,
  onEdit,
  onDelete,
  empty,
  className,
}: JournalTradeListProps) {
  const { t } = useI18n()

  if (rows.length === 0 && empty) return <>{empty}</>

  return (
    <ul className={cn('min-h-0 flex-1 overflow-y-auto', className)}>
      {rows.map((row) => {
        const { trade, metrics } = row
        const isOpen = trade.exitPrice === null
        const pnl = metrics?.netPnl ?? null
        const rMultiple = metrics?.rMultiple ?? null
        const side = trade.direction === 'long' ? t('direction.long') : t('direction.short')
        const size = formatNumber(trade.size, { maximumFractionDigits: 6 })
        const levels = isOpen
          ? t('journal.targetStop', {
              target: trade.targetPrice === null ? '—' : formatPrice(trade.targetPrice),
              stop: trade.stopPrice === null ? '—' : formatPrice(trade.stopPrice),
            })
          : `${formatPrice(trade.entryPrice)} → ${formatPrice(trade.exitPrice ?? trade.entryPrice)}`

        return (
          <li key={trade.id} className="border-b border-outline-variant/30 last:border-0">
            <div className="flex items-stretch">
              <button
                type="button"
                onClick={() => onEdit(trade)}
                className="state-layer flex min-w-0 flex-1 items-center gap-3 px-4 py-3 text-start"
              >
                <span className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1.6fr)_minmax(0,0.9fr)]">
                  <span className="flex min-w-0 flex-col gap-0.5 sm:col-start-1 sm:row-start-1">
                    <span className="flex min-w-0 flex-wrap items-center gap-1.5">
                      <span className="truncate text-sm font-medium">{trade.symbol}</span>
                      <span
                        className={cn(
                          'rounded-app-full px-1.5 py-0.5 text-2xs font-medium',
                          isOpen
                            ? 'bg-primary-container text-on-primary-container'
                            : 'bg-surface-container-high text-on-surface-variant',
                        )}
                      >
                        {isOpen ? t('status.open') : t('status.closed')}
                      </span>
                    </span>
                    <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-xs text-on-surface-variant">
                      <span>{side}</span>
                      <span aria-hidden="true">·</span>
                      <span>{trade.leverage}×</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatDate(trade.openedAt)}</span>
                      {trade.tags.map((tag) => (
                        <span key={tag} className="text-2xs">
                          #{tag}
                        </span>
                      ))}
                    </span>
                  </span>

                  <span className="col-span-2 flex min-w-0 flex-wrap items-center gap-x-2 text-xs text-on-surface-variant sm:col-span-1 sm:col-start-2 sm:row-start-1 sm:flex-col sm:items-start sm:gap-0 sm:text-sm">
                    <span className="tabular text-on-surface" dir={isOpen ? undefined : 'ltr'}>
                      {levels}
                    </span>
                    <span className="text-xs text-on-surface-variant">
                      {t('journal.columns.size')} {size}
                    </span>
                  </span>

                  <span className="col-start-2 row-start-1 flex shrink-0 flex-col items-end gap-0.5 text-end sm:col-start-3 sm:row-start-1">
                    {isOpen ? (
                      <>
                        <span className="tabular text-sm font-medium">
                          {formatPrice(trade.entryPrice)}
                        </span>
                        <span className="text-xs text-on-surface-variant">
                          {t('journal.columns.entry')}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className={cn('tabular text-sm font-medium', valueTone(pnl))}>
                          {pnl === null ? '—' : formatCurrency(pnl, currency)}
                        </span>
                        <span className={cn('tabular text-xs', valueTone(rMultiple))}>
                          {rMultiple === null
                            ? '—'
                            : t('journal.rValue', {
                                value: formatNumber(rMultiple, {
                                  maximumFractionDigits: 2,
                                }),
                              })}
                        </span>
                      </>
                    )}
                  </span>
                </span>
                <ChevronRight
                  aria-hidden="true"
                  className="size-4 shrink-0 text-on-surface-variant rtl:rotate-180"
                />
              </button>

              <div className="flex shrink-0 items-center gap-0.5 pe-2">
                <IconButton
                  label={t('journal.editAria', { symbol: trade.symbol })}
                  size="sm"
                  onClick={() => onEdit(trade)}
                >
                  <Pencil />
                </IconButton>
                <IconButton
                  label={t('journal.deleteAria', { symbol: trade.symbol })}
                  size="sm"
                  onClick={() => onDelete(trade)}
                >
                  <Trash2 />
                </IconButton>
              </div>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
