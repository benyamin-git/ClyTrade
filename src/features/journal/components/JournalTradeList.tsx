import type { ReactNode } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import type { Trade } from '@/data/models/trade'
import { useI18n } from '@/i18n/I18nContext'
import { cn } from '@/lib/cn'
import { formatDate } from '@/lib/dates'
import { formatCurrency, formatNumber, formatPercent, formatPrice } from '@/lib/format'
import { type ProviderPrice } from '@/market/types'
import { Chip } from '@/ui/components/Chip'
import { IconButton } from '@/ui/components/IconButton'
import {
  tradeCardMetrics,
  tradePriceMovePercent,
  tradeQuoteState,
  type TradeRow,
} from '../logic/tradeRows'

export interface JournalTradeListProps {
  rows: readonly TradeRow[]
  currency: string
  prices: ReadonlyMap<string, ProviderPrice>
  now: number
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

function PriceWithMove({
  price,
  move,
  stale = false,
}: {
  price: number
  move: number | null
  stale?: boolean
}) {
  return (
    <span className="flex min-w-0 flex-wrap items-baseline gap-x-1.5">
      <span className="truncate">{formatPrice(price)}</span>
      {move !== null ? (
        <span
          className={cn(
            'text-2xs font-medium',
            stale ? 'text-on-surface-variant' : valueTone(move),
          )}
        >
          {formatPercent(move)}
        </span>
      ) : null}
    </span>
  )
}

export function JournalTradeList({
  rows,
  currency,
  prices,
  now,
  onEdit,
  onDelete,
  empty,
}: JournalTradeListProps) {
  const { t } = useI18n()
  const nowMs = now

  if (rows.length === 0 && empty) return <>{empty}</>

  return (
    <ul className="flex flex-col gap-2">
      {rows.map((row) => {
        const { trade, metrics } = row
        const exitPrice = trade.exitPrice
        const isOpen = exitPrice === null
        const { currentPrice, stale } = tradeQuoteState(trade, prices, nowMs)
        const priceMove = tradePriceMovePercent(currentPrice, trade.entryPrice, trade.direction)
        const exitMove = tradePriceMovePercent(exitPrice, trade.entryPrice, trade.direction)
        const { netPnl: pnl, rMultiple } = tradeCardMetrics(trade, metrics, currentPrice)
        const side = trade.direction === 'long' ? t('direction.long') : t('direction.short')
        const status = isOpen ? t('status.open') : t('status.closed')
        const openedDate = formatDate(trade.openedAt)
        const size = formatNumber(trade.size, { maximumFractionDigits: 6 })
        const tags = trade.tags

        return (
          <li key={trade.id} className="min-w-0">
            <article
              aria-label={t('journal.tradeCardAria', {
                symbol: trade.symbol,
                side,
                status,
                date: openedDate,
              })}
              className="glass-sub p-3 sm:px-4 sm:py-3"
            >
              <header className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                  <span className="truncate text-sm font-semibold text-on-surface">
                    {trade.symbol}
                  </span>
                  <Chip tone={isOpen ? 'primary' : 'neutral'}>{status}</Chip>
                  {stale ? <Chip tone="warning">{t('journal.staleBadge')}</Chip> : null}
                  <span className="text-2xs text-on-surface-variant">
                    {side} · {trade.leverage}× · {openedDate}
                  </span>
                </div>
                <div className="-mt-[calc((var(--app-control-h)-1.5rem)/2)] flex shrink-0 items-center gap-0.5">
                  <IconButton
                    label={t('journal.editAria', {
                      symbol: trade.symbol,
                      side,
                      status,
                      date: openedDate,
                    })}
                    size="sm"
                    onClick={() => onEdit(trade)}
                  >
                    <Pencil />
                  </IconButton>
                  <IconButton
                    label={t('journal.deleteAria', {
                      symbol: trade.symbol,
                      side,
                      status,
                      date: openedDate,
                    })}
                    size="sm"
                    onClick={() => onDelete(trade)}
                  >
                    <Trash2 />
                  </IconButton>
                </div>
              </header>

              <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                <p
                  className={cn(
                    'tabular text-lg font-bold',
                    stale ? 'text-on-surface-variant' : valueTone(pnl),
                  )}
                >
                  {pnl === null ? '—' : formatCurrency(pnl, currency)}
                </p>
                <p
                  className={cn(
                    'tabular text-2xs',
                    stale ? 'text-on-surface-variant' : valueTone(rMultiple),
                  )}
                >
                  {rMultiple === null
                    ? '—'
                    : t('journal.rValue', {
                        value: formatNumber(rMultiple, {
                          maximumFractionDigits: 2,
                        }),
                      })}
                </p>
              </div>

              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
                <TradeMetric
                  label={t('journal.columns.entry')}
                  value={formatPrice(trade.entryPrice)}
                  ltr
                />
                {isOpen ? (
                  <TradeMetric
                    label={t('journal.columns.currentPrice')}
                    ltr
                    value={
                      currentPrice === null ? (
                        '—'
                      ) : (
                        <PriceWithMove price={currentPrice} move={priceMove} stale={stale} />
                      )
                    }
                  />
                ) : (
                  <TradeMetric
                    label={t('journal.columns.exit')}
                    ltr
                    value={<PriceWithMove price={exitPrice ?? trade.entryPrice} move={exitMove} />}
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

              {trade.strategy || tags.length > 0 || trade.notes ? (
                <footer className="mt-3 flex flex-col gap-2 border-t border-outline-soft pt-3">
                  {trade.strategy || tags.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {trade.strategy ? <Chip wrap>{trade.strategy}</Chip> : null}
                      {tags.map((tag) => (
                        <span key={tag} className="text-2xs break-words text-on-surface-variant">
                          #{tag}
                        </span>
                      ))}
                    </div>
                  ) : null}
                  {trade.notes ? (
                    <p className="text-sm break-words whitespace-pre-wrap text-on-surface-variant [overflow-wrap:anywhere]">
                      {trade.notes}
                    </p>
                  ) : null}
                </footer>
              ) : null}
            </article>
          </li>
        )
      })}
    </ul>
  )
}
