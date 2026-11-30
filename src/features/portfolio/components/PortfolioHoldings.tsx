import type { ReactNode } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import type { Asset } from '@/data/models/asset'
import { useI18n } from '@/i18n/I18nContext'
import { cn } from '@/lib/cn'
import { formatTime } from '@/lib/dates'
import { formatCurrency, formatNumber, formatPercent, formatPrice } from '@/lib/format'
import { STALE_MS, priceKeyFor, type ProviderPrice } from '@/market/types'
import { IconButton } from '@/ui/components/IconButton'
import type { AssetRow } from '../logic/assetFilters'
import { pnlToneClass, type AllocationLookupEntry } from '../logic/portfolioDisplay'
import { portfolioColor } from './portfolioColors'

const DESKTOP_COLUMNS =
  'sm:grid-cols-[minmax(0,2.2fr)_minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,0.8fr)]'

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
  prices,
  now,
  currency,
  onEdit,
  onDelete,
}: PortfolioHoldingRowProps) {
  const { t } = useI18n()
  const { asset, metrics } = row
  const autoPriced = asset.market === 'crypto' && asset.autoPrice
  const price = autoPriced ? prices.get(priceKeyFor(asset)) : undefined
  const stale = price !== undefined && now - price.fetchedAt >= STALE_MS
  const displayPrice = price !== undefined && !stale ? price.price : asset.currentPrice
  const missingMapping = autoPriced && asset.binanceSymbol === null && asset.coingeckoId === null
  const manual = !autoPriced && displayPrice !== null
  const pnl = metrics?.pnl ?? null
  const pnlPercent = metrics?.pnlPercent ?? null

  return (
    <li className="border-b border-outline-variant/30 last:border-0">
      <div className="flex items-stretch">
        <button
          type="button"
          onClick={() => onEdit(asset)}
          className={cn(
            'state-layer grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] grid-rows-[auto_auto_auto] items-baseline gap-x-3 gap-y-1 px-3 py-2.5 text-start sm:grid-rows-[auto_auto] sm:items-center',
            DESKTOP_COLUMNS,
          )}
        >
          <span className="col-start-1 row-start-1 flex min-w-0 items-center gap-1.5 sm:col-start-1 sm:row-start-1">
            {allocation ? (
              <span
                aria-hidden="true"
                className="size-2.5 shrink-0 rounded-full ring-1 ring-outline/60"
                style={{ backgroundColor: portfolioColor(allocation.colorIndex) }}
              />
            ) : null}
            <span className="truncate text-sm font-medium text-on-surface">{asset.symbol}</span>
            {asset.name ? (
              <span className="hidden truncate text-2xs text-on-surface-variant sm:inline">
                {asset.name}
              </span>
            ) : null}
            <span className="hidden truncate text-2xs text-on-surface-variant sm:inline">
              {t(`markets.${asset.market}`)}
            </span>
          </span>

          <span className="col-start-1 row-start-3 flex min-w-0 flex-col gap-0.5 text-xs sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:self-center sm:text-sm">
            <span className="tabular text-on-surface">
              {displayPrice === null ? (
                <span className="text-on-surface-variant">{t('portfolio.atCost')}</span>
              ) : (
                formatPrice(displayPrice)
              )}
            </span>
            {price ? (
              <span className="flex flex-wrap items-center gap-1 text-2xs text-on-surface-variant">
                <time
                  dateTime={new Date(price.fetchedAt).toISOString()}
                  aria-label={t('portfolio.priceUpdatedAt', {
                    time: formatTime(price.fetchedAt),
                  })}
                >
                  {formatTime(price.fetchedAt)}
                </time>
                {stale ? (
                  <span className="rounded-app-full bg-error-container px-1.5 py-0.5 font-medium text-on-error-container">
                    {t('portfolio.staleBadge')}
                  </span>
                ) : null}
              </span>
            ) : missingMapping ? (
              <span
                className="text-2xs text-on-surface-variant"
                title={t('portfolio.priceUnavailable')}
              >
                {t('portfolio.priceMissing')}
              </span>
            ) : manual ? (
              <span className="text-2xs text-on-surface-variant">
                {t('portfolio.autoPriceOff')}
              </span>
            ) : null}
          </span>

          <span
            className={cn(
              'col-start-2 row-start-1 justify-self-end truncate tabular text-sm font-medium sm:col-start-3 sm:row-span-2 sm:row-start-1 sm:self-center',
              metrics === null ? 'text-on-surface-variant' : 'text-on-surface',
            )}
          >
            {metrics === null ? '—' : formatCurrency(metrics.value, currency)}
          </span>

          <span className="col-start-2 row-start-2 flex items-baseline justify-self-end gap-2 tabular text-xs sm:col-start-4 sm:row-span-2 sm:row-start-1 sm:self-center sm:text-sm">
            {metrics === null ? (
              <span className="text-on-surface-variant">—</span>
            ) : (
              <>
                <span className={pnlToneClass(pnl)}>{formatCurrency(metrics.pnl, currency)}</span>
                <span className={cn('text-2xs sm:text-xs', pnlToneClass(pnlPercent))}>
                  {pnlPercent === null ? '—' : formatPercent(pnlPercent)}
                </span>
              </>
            )}
          </span>

          <span
            className={cn(
              'col-start-2 row-start-3 justify-self-end truncate tabular text-xs sm:col-start-5 sm:row-span-2 sm:row-start-1 sm:self-center sm:text-sm',
              allocation === undefined ? 'text-on-surface-variant' : 'text-on-surface',
            )}
          >
            {allocation === undefined ? '—' : formatPercent(allocation.sharePercent, 1)}
          </span>

          <span className="col-start-1 row-start-2 truncate tabular text-xs text-on-surface-variant sm:col-start-1 sm:row-start-2">
            <span dir="ltr" className="inline-block">
              {formatNumber(asset.quantity, { maximumFractionDigits: 8 })} @{' '}
              {formatPrice(asset.averageCost)}
            </span>
          </span>
        </button>

        <div className="flex shrink-0 items-center gap-0.5 pe-2">
          <span className="hidden sm:inline-flex">
            <IconButton
              label={t('portfolio.editAria', { symbol: asset.symbol })}
              size="sm"
              onClick={() => onEdit(asset)}
            >
              <Pencil />
            </IconButton>
          </span>
          <IconButton
            label={t('portfolio.deleteAria', { symbol: asset.symbol })}
            size="sm"
            onClick={() => onDelete(asset)}
          >
            <Trash2 />
          </IconButton>
        </div>
      </div>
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
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="hidden shrink-0 items-center gap-3 border-b border-outline-variant/60 bg-surface-container px-3 py-2.5 text-2xs font-semibold tracking-wide text-on-surface-variant uppercase sm:flex">
        <div className={cn('grid min-w-0 flex-1 gap-3', DESKTOP_COLUMNS)}>
          <span>{t('portfolio.columns.asset')}</span>
          <span>{t('portfolio.columns.price')}</span>
          <span className="text-end">{t('portfolio.columns.value')}</span>
          <span className="text-end">{t('portfolio.columns.pnl')}</span>
          <span className="text-end">{t('portfolio.stats.allocation')}</span>
        </div>
        <span aria-hidden="true" className="w-20 shrink-0" />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <ul aria-label={t('portfolio.holdings')}>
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
      </div>
    </div>
  )
}
