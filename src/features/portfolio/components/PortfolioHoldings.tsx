import type { ReactNode } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import type { Asset } from '@/data/models/asset'
import { useI18n } from '@/i18n/I18nContext'
import { cn } from '@/lib/cn'
import { formatCurrency, formatNumber, formatPercent, formatPrice } from '@/lib/format'
import type { ProviderPrice } from '@/market/types'
import { Chip } from '@/ui/components/Chip'
import { IconButton } from '@/ui/components/IconButton'
import type { AssetRow } from '../logic/assetFilters'
import {
  pnlToneClass,
  priceMovePercent,
  type AllocationLookupEntry,
} from '../logic/portfolioDisplay'
import { portfolioColor } from './portfolioColors'

export interface PortfolioHoldingsProps {
  rows: readonly AssetRow[]
  allocationById: ReadonlyMap<string, AllocationLookupEntry>
  prices: ReadonlyMap<string, ProviderPrice>
  now: number
  currency: string
  onEdit: (asset: Asset) => void
  onDelete: (asset: Asset) => void
  empty?: ReactNode
}

interface HoldingMetricProps {
  label: string
  value: ReactNode
  tone?: string
  hint?: ReactNode
}

function HoldingMetric({ label, value, tone, hint }: HoldingMetricProps) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="type-label text-on-surface-variant">{label}</dt>
      <dd className="flex min-w-0 flex-col gap-0.5">
        <span className={cn('tabular truncate text-sm text-on-surface', tone)}>{value}</span>
        {hint ? <span className="text-2xs text-on-surface-variant">{hint}</span> : null}
      </dd>
    </div>
  )
}

interface PortfolioHoldingRowProps {
  row: AssetRow
  allocation: AllocationLookupEntry | undefined
  prices: ReadonlyMap<string, ProviderPrice>
  now: number
  currency: string
  onEdit: (asset: Asset) => void
  onDelete: (asset: Asset) => void
}

function PortfolioHoldingRow({
  row,
  allocation,
  currency,
  onEdit,
  onDelete,
}: PortfolioHoldingRowProps) {
  const { t } = useI18n()
  const { asset, metrics } = row
  const effective = row.effectivePrice
  const autoPriced = effective.autoPriced
  const stale = effective.stale
  const displayPrice = effective.price
  const missingMapping = autoPriced && asset.binanceSymbol === null && asset.coingeckoId === null
  const priceMove = priceMovePercent(displayPrice, asset.averageCost)
  const pnl = metrics?.pnl ?? null
  const pnlPercent = metrics?.pnlPercent ?? null
  const quantityLabel = formatNumber(asset.quantity, { maximumFractionDigits: 8 })
  const marketLabel = t(`markets.${asset.market}`)

  return (
    <li className="min-w-0">
      <article
        aria-label={t('portfolio.holdingCardAria', {
          symbol: asset.symbol,
          market: marketLabel,
          quantity: quantityLabel,
        })}
        className="glass-sub p-3 sm:px-4 sm:py-3"
      >
        <header className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            {allocation ? (
              <span
                aria-hidden="true"
                className="size-2.5 shrink-0 rounded-app-full ring-1 ring-outline/60"
                style={{ backgroundColor: portfolioColor(allocation.colorIndex) }}
              />
            ) : null}
            <span className="truncate text-sm font-semibold text-on-surface">{asset.symbol}</span>
            {asset.name ? (
              <span className="truncate text-2xs text-on-surface-variant">{asset.name}</span>
            ) : null}
            <Chip>{marketLabel}</Chip>
            {stale ? <Chip tone="warning">{t('portfolio.staleBadge')}</Chip> : null}
          </div>
          <div className="-mt-[calc((var(--app-control-h)-1.5rem)/2)] flex shrink-0 items-center gap-0.5">
            <IconButton
              label={t('portfolio.editAria', {
                symbol: asset.symbol,
                market: marketLabel,
                quantity: quantityLabel,
              })}
              size="sm"
              onClick={() => onEdit(asset)}
            >
              <Pencil />
            </IconButton>
            <IconButton
              label={t('portfolio.deleteAria', {
                symbol: asset.symbol,
                market: marketLabel,
                quantity: quantityLabel,
              })}
              size="sm"
              onClick={() => onDelete(asset)}
            >
              <Trash2 />
            </IconButton>
          </div>
        </header>

        <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
          <p className="tabular text-lg font-bold text-on-surface">
            {metrics === null ? '—' : formatCurrency(metrics.value, currency)}
          </p>
          <p className="flex items-center gap-1 tabular text-2xs">
            <span className={pnlToneClass(pnl)}>
              {metrics === null ? '—' : formatCurrency(metrics.pnl, currency)}
            </span>
            {metrics === null || pnlPercent === null ? null : (
              <>
                <span aria-hidden="true">·</span>
                <span className={pnlToneClass(pnlPercent)}>{formatPercent(pnlPercent)}</span>
              </>
            )}
          </p>
        </div>

        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
          <HoldingMetric label={t('portfolio.columns.quantity')} value={quantityLabel} />
          <HoldingMetric
            label={t('portfolio.columns.avgCost')}
            value={formatPrice(asset.averageCost)}
          />
          <HoldingMetric
            label={t('portfolio.columns.price')}
            value={
              displayPrice === null ? (
                <span className="text-on-surface-variant">{t('portfolio.atCost')}</span>
              ) : (
                <span className="flex min-w-0 flex-wrap items-baseline gap-x-1.5">
                  <span className="truncate">{formatPrice(displayPrice)}</span>
                  {priceMove !== null ? (
                    <span className={cn('text-2xs font-medium', pnlToneClass(priceMove))}>
                      {formatPercent(priceMove)}
                    </span>
                  ) : null}
                </span>
              )
            }
          />
          <HoldingMetric
            label={t('portfolio.stats.allocation')}
            value={allocation === undefined ? '—' : formatPercent(allocation.sharePercent, 1)}
          />
        </dl>

        {missingMapping ? (
          <p className="mt-2 flex flex-wrap items-center gap-x-2 text-2xs text-on-surface-variant">
            <span title={t('portfolio.priceUnavailable')}>{t('portfolio.priceMissing')}</span>
          </p>
        ) : null}

        {asset.notes ? (
          <p className="mt-3 border-t border-outline-soft pt-3 text-sm break-words whitespace-pre-wrap text-on-surface-variant [overflow-wrap:anywhere]">
            {asset.notes}
          </p>
        ) : null}
      </article>
    </li>
  )
}

export function PortfolioHoldings({
  rows,
  allocationById,
  prices,
  now,
  currency,
  onEdit,
  onDelete,
  empty,
}: PortfolioHoldingsProps) {
  const { t } = useI18n()

  if (rows.length === 0) return <>{empty}</>

  return (
    <ul aria-label={t('portfolio.holdings')} className="flex flex-col gap-2">
      {rows.map((row) => (
        <PortfolioHoldingRow
          key={row.asset.id}
          row={row}
          allocation={allocationById.get(row.asset.id)}
          prices={prices}
          now={now}
          currency={currency}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ))}
    </ul>
  )
}
