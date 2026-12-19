import type { ReactNode } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import type { Trade } from '@/data/models/trade'
import { useI18n } from '@/i18n/I18nContext'
import { cn } from '@/lib/cn'
import { formatDate } from '@/lib/dates'
import { formatCurrency, formatNumber, formatPrice } from '@/lib/format'
import { Chip } from '@/ui/components/Chip'
import { IconButton } from '@/ui/components/IconButton'
import type { TradeRow } from '../logic/tradeRows'

export interface JournalTradeListProps {
  rows: readonly TradeRow[]
  currency: string
  onEdit: (trade: Trade) => void
  onDelete: (trade: Trade) => void
  empty?: ReactNode
}

function valueTone(value: number | null): string {
  if (value === null || value === 0) return 'text-on-surface'
  return value > 0 ? 'text-profit' : 'text-loss'
}

interface TradeMetricProps {
  label: string
  value: ReactNode
  tone?: string
  ltr?: boolean
}

function TradeMetric({ label, value, tone, ltr = false }: TradeMetricProps) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="type-label text-on-surface-variant">{label}</dt>
      <dd className={cn('tabular truncate text-sm text-on-surface', tone)}>
        {ltr ? <span dir="ltr">{value}</span> : value}
      </dd>
    </div>
  )
}

export function JournalTradeList({
  rows,
  currency,
  onEdit,
  onDelete,
  empty,
}: JournalTradeListProps) {
  const { t } = useI18n()

  if (rows.length === 0 && empty) return <>{empty}</>

  return (
    <ul className="flex flex-col gap-2">
      {rows.map((row) => {
        const { trade, metrics } = row
        const isOpen = trade.exitPrice === null
        const pnl = metrics?.netPnl ?? null
        const rMultiple = metrics?.rMultiple ?? null
        const side = trade.direction === 'long' ? t('direction.long') : t('direction.short')
        const size = formatNumber(trade.size, { maximumFractionDigits: 6 })
        const tags = trade.tags

        return (
          <li key={trade.id} className="min-w-0">
            <article className="glass-sub p-4">
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  aria-label={t('journal.tradeCardAria', {
                    symbol: trade.symbol,
                    side,
                    status: isOpen ? t('status.open') : t('status.closed'),
                  })}
                  onClick={() => onEdit(trade)}
                  className="min-w-0 flex-1 text-start"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-semibold text-on-surface">
                      {trade.symbol}
                    </span>
                    <Chip tone={isOpen ? 'primary' : 'neutral'}>
                      {isOpen ? t('status.open') : t('status.closed')}
                    </Chip>
                    <span className="text-2xs text-on-surface-variant">
                      {side} · {trade.leverage}× · {formatDate(trade.openedAt)}
                    </span>
                  </div>

                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
                    {isOpen ? null : (
                      <TradeMetric
                        label={t('journal.columns.entry')}
                        value={formatPrice(trade.entryPrice)}
                        ltr
                      />
                    )}
                    {isOpen ? null : (
                      <TradeMetric
                        label={t('journal.columns.exit')}
                        value={formatPrice(trade.exitPrice ?? trade.entryPrice)}
                        ltr
                      />
                    )}
                    <TradeMetric
                      label={t('journal.columns.target')}
                      value={trade.targetPrice === null ? '—' : formatPrice(trade.targetPrice)}
                      ltr
                    />
                    <TradeMetric
                      label={t('journal.columns.stop')}
                      value={trade.stopPrice === null ? '—' : formatPrice(trade.stopPrice)}
                      ltr
                    />
                    <TradeMetric label={t('journal.columns.size')} value={size} />
                    <TradeMetric
                      label={t('journal.columns.fees')}
                      value={formatCurrency(trade.fees, currency)}
                    />
                  </dl>

                  {trade.strategy || tags.length > 0 ? (
                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-outline-soft pt-3">
                      {trade.strategy ? <Chip>{trade.strategy}</Chip> : null}
                      {tags.map((tag) => (
                        <span key={tag} className="text-2xs text-on-surface-variant">
                          #{tag}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </button>

                <div className="flex shrink-0 flex-col items-end gap-2">
                  <div className="text-end">
                    {isOpen ? (
                      <>
                        <p className="tabular text-lg font-bold text-on-surface">
                          {formatPrice(trade.entryPrice)}
                        </p>
                        <p className="type-label text-on-surface-variant">
                          {t('journal.columns.entry')}
                        </p>
                      </>
                    ) : (
                      <>
                        <p className={cn('tabular text-lg font-bold', valueTone(pnl))}>
                          {pnl === null ? '—' : formatCurrency(pnl, currency)}
                        </p>
                        <p className={cn('tabular text-2xs', valueTone(rMultiple))}>
                          {rMultiple === null
                            ? '—'
                            : t('journal.rValue', {
                                value: formatNumber(rMultiple, {
                                  maximumFractionDigits: 2,
                                }),
                              })}
                        </p>
                      </>
                    )}
                  </div>
                  <div className="flex items-center gap-0.5">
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
              </div>
            </article>
          </li>
        )
      })}
    </ul>
  )
}
